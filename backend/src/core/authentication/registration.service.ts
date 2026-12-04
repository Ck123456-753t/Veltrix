import mongoose from 'mongoose';

import { config } from '../../config/env.js';
import { PersonModel } from '../identity/person.model.js';
import { createPersonSchema } from '../identity/person.service.js';
import { CredentialModel } from './credential.model.js';
import {
  createCredentialSchema,
  CredentialConflictError
} from './credential.service.js';
import { hashPassword } from './password.service.js';
import { VerificationTokenModel } from './verification-token.model.js';
import {
  generateVerificationToken,
  hashVerificationToken
} from './verification.service.js';
import { AuthenticationEventModel } from './authentication-event.model.js';
import { VerificationDeliveryModel } from './verification-delivery.model.js';
import { encryptDeliveryPayload } from './delivery-encryption.service.js';

export class RegistrationError extends Error {
  constructor(message = 'Account registration could not be completed.') {
    super(message);
    this.name = 'RegistrationError';
  }
}

function isDuplicateKeyError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    error.code === 11000
  );
}

export async function registerAccount(input: {
  person: unknown;
  credential: unknown;
}) {
  const personInput = createPersonSchema.parse(input.person);
  const credentialInput = createCredentialSchema.parse(input.credential);

  if (credentialInput.identifierType === 'username') {
    throw new RegistrationError(
      'Username-only credentials must be provisioned through an institutional account workflow.'
    );
  }

  if (!config.VERIFICATION_DELIVERY_ENCRYPTION_KEY) {
    throw new RegistrationError(
      'Verification delivery encryption is not configured.'
    );
  }

  const normalizedIdentifier =
    credentialInput.identifierType === 'phone'
      ? credentialInput.identifier
      : credentialInput.identifier.toLowerCase();

  const passwordHash = await hashPassword(credentialInput.password);
  const rawToken = generateVerificationToken();
  const now = new Date();
  const expiresAt = new Date(now.getTime() + 30 * 60 * 1000);

  const encryptedPayload = encryptDeliveryPayload({
    token: rawToken,
    recipient: credentialInput.identifier
  });

  const session = await mongoose.startSession();

  let result:
    | {
        person: {
          id: string;
          displayName: string;
          status: string;
        };
        credential: {
          id: string;
          identifierType: string;
          verificationStatus: string;
          credentialStatus: string;
        };
        verificationDelivery: {
          status: string;
          channel: string;
          expiresAt: Date;
        };
      }
    | undefined;

  try {
    await session.withTransaction(async () => {
      const [person] = await PersonModel.create(
        [{
          ...personInput,
          status: 'pending',
          identityVerificationStatus: 'pending'
        }],
        { session }
      );

      if (!person) {
        throw new RegistrationError();
      }

      const [credential] = await CredentialModel.create(
        [{
          personId: person._id,
          identifierType: credentialInput.identifierType,
          identifierNormalized: normalizedIdentifier,
          identifierDisplay: credentialInput.identifier,
          passwordHash,
          verificationStatus: 'pending',
          credentialStatus: 'pending'
        }],
        { session }
      );

      if (!credential) {
        throw new RegistrationError();
      }

      const [verificationToken] = await VerificationTokenModel.create(
        [{
          personId: person._id,
          credentialId: credential._id,
          tokenHash: hashVerificationToken(rawToken),
          expiresAt
        }],
        { session }
      );

      if (!verificationToken) {
        throw new RegistrationError();
      }

      await VerificationDeliveryModel.create(
        [{
          verificationTokenId: verificationToken._id,
          personId: person._id,
          credentialId: credential._id,
          channel: credentialInput.identifierType === 'email' ? 'email' : 'sms',
          ...encryptedPayload,
          status: 'pending',
          attempts: 0,
          maxAttempts: 8,
          nextAttemptAt: now
        }],
        { session }
      );

      await AuthenticationEventModel.create(
        [{
          personId: person._id,
          credentialId: credential._id,
          eventType: 'credential_verification_issued',
          outcome: 'success',
          details: 'Account registered and verification delivery queued.',
          occurredAt: now
        }],
        { session }
      );

      result = {
        person: {
          id: person._id.toString(),
          displayName: person.displayName,
          status: person.status
        },
        credential: {
          id: credential._id.toString(),
          identifierType: credential.identifierType,
          verificationStatus: credential.verificationStatus,
          credentialStatus: credential.credentialStatus
        },
        verificationDelivery: {
          status: 'pending',
          channel: credentialInput.identifierType === 'email' ? 'email' : 'sms',
          expiresAt
        }
      };
    });

    if (!result) {
      throw new RegistrationError();
    }

    return result;
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      throw new CredentialConflictError();
    }

    throw error;
  } finally {
    await session.endSession();
  }
}
