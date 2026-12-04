import { createHash, randomBytes } from 'node:crypto';
import { Types } from 'mongoose';

import { CredentialModel } from './credential.model.js';
import { VerificationTokenModel } from './verification-token.model.js';
import { PersonModel } from '../identity/person.model.js';
import { recordAuthenticationEvent } from './authentication-event.service.js';

const TOKEN_LIFETIME_MS = 30 * 60 * 1000;

export class CredentialVerificationError extends Error {
  constructor(message = 'Credential verification could not be completed.') {
    super(message);
    this.name = 'CredentialVerificationError';
  }
}

export function generateVerificationToken(): string {
  return randomBytes(32).toString('base64url');
}

export function hashVerificationToken(token: string): string {
  return createHash('sha256').update(token, 'utf8').digest('hex');
}

function isValidObjectId(value: string): boolean {
  return /^[a-f\d]{24}$/i.test(value);
}

/**
 * Issues a single-use verification token.
 *
 * The raw token is returned once for a future delivery adapter.
 * Only its SHA-256 hash is persisted.
 */
export async function issueCredentialVerification(
  credentialId: string
) {
  if (!isValidObjectId(credentialId)) {
    throw new CredentialVerificationError();
  }

  const credential = await CredentialModel.findById(credentialId)
    .select('_id personId verificationStatus credentialStatus')
    .exec();

  if (
    !credential ||
    credential.credentialStatus !== 'pending' ||
    credential.verificationStatus === 'verified' ||
    credential.verificationStatus === 'rejected'
  ) {
    throw new CredentialVerificationError();
  }

  const now = new Date();

  await VerificationTokenModel.updateMany(
    {
      credentialId: credential._id,
      consumedAt: { $exists: false },
      revokedAt: { $exists: false }
    },
    {
      $set: { revokedAt: now }
    }
  );

  const token = generateVerificationToken();
  const expiresAt = new Date(now.getTime() + TOKEN_LIFETIME_MS);

  await VerificationTokenModel.create({
    credentialId: credential._id,
    personId: credential.personId,
    tokenHash: hashVerificationToken(token),
    expiresAt
  });

  await CredentialModel.updateOne(
    { _id: credential._id, verificationStatus: 'unverified' },
    { $set: { verificationStatus: 'pending' } }
  );

  await recordAuthenticationEvent({
    personId: credential.personId.toString(),
    credentialId: credential._id.toString(),
    eventType: 'credential_verification_issued',
    outcome: 'success',
    details: 'A credential verification token was issued.'
  });

  return {
    token,
    expiresAt
  };
}

/**
 * Atomically consumes a valid token.
 * A token cannot be used twice, even by concurrent requests.
 */
export async function verifyCredentialToken(tokenInput: unknown) {
  if (
    typeof tokenInput !== 'string' ||
    tokenInput.length < 20 ||
    tokenInput.length > 200
  ) {
    throw new CredentialVerificationError();
  }

  const now = new Date();
  const tokenHash = hashVerificationToken(tokenInput);

  const token = await VerificationTokenModel.findOneAndUpdate(
    {
      tokenHash,
      expiresAt: { $gt: now },
      consumedAt: { $exists: false },
      revokedAt: { $exists: false }
    },
    {
      $set: { consumedAt: now }
    },
    {
      new: true
    }
  ).exec();

  if (!token) {
    throw new CredentialVerificationError(
      'The verification token is invalid, expired, or already used.'
    );
  }

  const person = await PersonModel.findById(token.personId)
    .select('_id status')
    .exec();

  if (!person || ['suspended', 'archived'].includes(person.status)) {
    throw new CredentialVerificationError(
      'The associated person account is unavailable.'
    );
  }

  const nextCredentialStatus =
    person.status === 'active' ? 'active' : 'pending';

  const updated = await CredentialModel.findOneAndUpdate(
    {
      _id: token.credentialId,
      personId: token.personId,
      credentialStatus: 'pending',
      verificationStatus: { $in: ['unverified', 'pending'] }
    },
    {
      $set: {
        verificationStatus: 'verified',
        verifiedAt: now,
        credentialStatus: nextCredentialStatus
      }
    },
    {
      new: true,
      runValidators: true
    }
  ).select('_id personId identifierType identifierDisplay verificationStatus credentialStatus verifiedAt').exec();

  if (!updated) {
    throw new CredentialVerificationError(
      'The credential is no longer eligible for verification.'
    );
  }

  await recordAuthenticationEvent({
    personId: token.personId.toString(),
    credentialId: token.credentialId.toString(),
    eventType: 'credential_verified',
    outcome: 'success',
    details: 'Credential ownership was successfully verified.'
  });

  if (nextCredentialStatus === 'active') {
    await recordAuthenticationEvent({
      personId: token.personId.toString(),
      credentialId: token.credentialId.toString(),
      eventType: 'credential_activated',
      outcome: 'success',
      details: 'Verified credential activated because the person account is active.'
    });
  }

  return {
    verified: true,
    activated: nextCredentialStatus === 'active',
    credential: {
      id: updated._id.toString(),
      personId: updated.personId.toString(),
      identifierType: updated.identifierType,
      identifierDisplay: updated.identifierDisplay,
      verificationStatus: updated.verificationStatus,
      credentialStatus: updated.credentialStatus,
      verifiedAt: updated.verifiedAt
    }
  };
}

/**
 * Allows a previously verified credential to become active
 * after its person account has been activated.
 */
export async function activateVerifiedCredential(
  credentialId: string
) {
  if (!isValidObjectId(credentialId)) {
    throw new CredentialVerificationError();
  }

  const credential = await CredentialModel.findById(credentialId)
    .select('_id personId verificationStatus credentialStatus')
    .exec();

  if (
    !credential ||
    credential.verificationStatus !== 'verified' ||
    credential.credentialStatus !== 'pending'
  ) {
    throw new CredentialVerificationError(
      'Only a verified pending credential can be activated.'
    );
  }

  const person = await PersonModel.findById(credential.personId)
    .select('_id status')
    .exec();

  if (!person || person.status !== 'active') {
    throw new CredentialVerificationError(
      'The person account must be active before credential activation.'
    );
  }

  const updated = await CredentialModel.findOneAndUpdate(
    {
      _id: credential._id,
      personId: person._id,
      verificationStatus: 'verified',
      credentialStatus: 'pending'
    },
    {
      $set: { credentialStatus: 'active' }
    },
    {
      new: true,
      runValidators: true
    }
  ).select('_id personId identifierType identifierDisplay verificationStatus credentialStatus verifiedAt').exec();

  if (!updated) {
    throw new CredentialVerificationError(
      'Credential activation could not be completed.'
    );
  }

  await recordAuthenticationEvent({
    personId: person._id.toString(),
    credentialId: credential._id.toString(),
    eventType: 'credential_activated',
    outcome: 'success',
    details: 'Verified credential activated after person account approval.'
  });

  return {
    activated: true,
    credential: {
      id: updated._id.toString(),
      personId: updated.personId.toString(),
      identifierType: updated.identifierType,
      identifierDisplay: updated.identifierDisplay,
      verificationStatus: updated.verificationStatus,
      credentialStatus: updated.credentialStatus,
      verifiedAt: updated.verifiedAt
    }
  };
}
