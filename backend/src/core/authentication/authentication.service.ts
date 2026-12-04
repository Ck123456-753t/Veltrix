import { z } from 'zod';
import { CredentialModel } from './credential.model.js';
import { verifyPassword } from './password.service.js';
import { PersonModel } from '../identity/person.model.js';
import { createSession } from '../sessions/session.service.js';
import { recordAuthenticationEvent } from './authentication-event.service.js';

const MAX_FAILED_ATTEMPTS = 5;
const LOCK_DURATION_MS = 15 * 60 * 1000;

const loginSchema = z.object({
  identifierType: z.enum(['email', 'phone', 'username']),
  identifier: z.string().trim().min(1).max(254),
  password: z.string().min(1).max(128),
  ipAddress: z.string().max(64).optional(),
  userAgent: z.string().max(512).optional(),
  deviceLabel: z.string().max(100).optional()
});

export class AuthenticationError extends Error {
  constructor(message = 'Invalid login credentials.') {
    super(message);
    this.name = 'AuthenticationError';
  }
}

function normalizeIdentifier(
  type: 'email' | 'phone' | 'username',
  value: string
): string {
  const normalized = value.trim();

  if (type === 'email' || type === 'username') {
    return normalized.toLowerCase();
  }

  return normalized;
}

export async function login(input: unknown) {
  const parsed = loginSchema.safeParse(input);

  if (!parsed.success) {
    throw new AuthenticationError();
  }

  const data = parsed.data;
  const identifierNormalized = normalizeIdentifier(
    data.identifierType,
    data.identifier
  );

  const credential = await CredentialModel.findOne({
    identifierType: data.identifierType,
    identifierNormalized
  }).select('+passwordHash');

  if (!credential) {
    await recordAuthenticationEvent({
      eventType: 'login_failure',
      outcome: 'failure',
      ipAddress: data.ipAddress,
      userAgent: data.userAgent,
      details: 'Login attempt used an unrecognized identifier.'
    });

    throw new AuthenticationError();
  }

  if (credential.credentialStatus !== 'active') {
    await recordAuthenticationEvent({
      personId: credential.personId.toString(),
      credentialId: credential._id.toString(),
      eventType: 'login_failure',
      outcome: 'blocked',
      ipAddress: data.ipAddress,
      userAgent: data.userAgent,
      details: 'Credential is not active.'
    });

    throw new AuthenticationError();
  }

  const now = new Date();

  if (credential.lockedUntil && credential.lockedUntil > now) {
    await recordAuthenticationEvent({
      personId: credential.personId.toString(),
      credentialId: credential._id.toString(),
      eventType: 'login_failure',
      outcome: 'blocked',
      ipAddress: data.ipAddress,
      userAgent: data.userAgent,
      details: 'Login blocked by active account lock.'
    });

    throw new AuthenticationError();
  }

  const passwordIsValid = await verifyPassword(
    data.password,
    credential.passwordHash
  );

  if (!passwordIsValid) {
    const updated = await CredentialModel.findOneAndUpdate(
      {
        _id: credential._id,
        credentialStatus: 'active'
      },
      {
        $inc: { failedLoginAttempts: 1 },
        $set: { lastFailedLoginAt: now }
      },
      { new: true }
    ).select('failedLoginAttempts');

    await recordAuthenticationEvent({
      personId: credential.personId.toString(),
      credentialId: credential._id.toString(),
      eventType: 'login_failure',
      outcome: 'failure',
      ipAddress: data.ipAddress,
      userAgent: data.userAgent,
      details: 'Password verification failed.'
    });

    if (
      updated &&
      updated.failedLoginAttempts >= MAX_FAILED_ATTEMPTS
    ) {
      await CredentialModel.updateOne(
        { _id: credential._id },
        {
          $set: {
            lockedUntil: new Date(now.getTime() + LOCK_DURATION_MS)
          }
        }
      );

      await recordAuthenticationEvent({
        personId: credential.personId.toString(),
        credentialId: credential._id.toString(),
        eventType: 'account_locked',
        outcome: 'blocked',
        ipAddress: data.ipAddress,
        userAgent: data.userAgent,
        details: 'Account locked after repeated failed login attempts.'
      });
    }

    throw new AuthenticationError();
  }

  const person = await PersonModel.findById(credential.personId)
    .select('_id displayName status');

  if (!person || person.status !== 'active') {
    await recordAuthenticationEvent({
      personId: credential.personId.toString(),
      credentialId: credential._id.toString(),
      eventType: 'login_failure',
      outcome: 'blocked',
      ipAddress: data.ipAddress,
      userAgent: data.userAgent,
      details: 'Person account is not active.'
    });

    throw new AuthenticationError();
  }

  await CredentialModel.updateOne(
    { _id: credential._id },
    {
      $set: {
        failedLoginAttempts: 0,
        lastAuthenticatedAt: now
      },
      $unset: {
        lockedUntil: 1
      }
    }
  );

  const session = await createSession({
    personId: person._id.toString(),
    credentialId: credential._id.toString(),
    ipAddress: data.ipAddress,
    userAgent: data.userAgent,
    deviceLabel: data.deviceLabel
  });

  await recordAuthenticationEvent({
    personId: person._id.toString(),
    credentialId: credential._id.toString(),
    eventType: 'login_success',
    outcome: 'success',
    ipAddress: data.ipAddress,
    userAgent: data.userAgent,
    details: 'Authentication completed and session issued.'
  });

  return {
    authenticated: true,
    person: {
      id: person._id.toString(),
      displayName: person.displayName
    },
    session: {
      id: session.sessionId,
      token: session.token,
      expiresAt: session.expiresAt
    }
  };
}
