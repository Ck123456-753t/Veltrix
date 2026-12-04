import { z } from 'zod';
import { PersonModel } from '../identity/person.model.js';
import { CredentialModel } from './credential.model.js';
import { hashPassword } from './password.service.js';

const common = {
  password: z.string().min(12).max(128)
};

export const createCredentialSchema = z.discriminatedUnion(
  'identifierType',
  [
    z.object({
      identifierType: z.literal('email'),
      identifier: z.string().trim().email().max(254),
      ...common
    }).strict(),

    z.object({
      identifierType: z.literal('phone'),
      identifier: z.string().trim().regex(
        /^\+[1-9]\d{7,14}$/,
        'Phone number must use international E.164 format'
      ),
      ...common
    }).strict(),

    z.object({
      identifierType: z.literal('username'),
      identifier: z.string().trim().min(3).max(32).regex(
        /^[a-zA-Z0-9._-]+$/,
        'Username contains unsupported characters'
      ),
      ...common
    }).strict()
  ]
);

export type CreateCredentialInput =
  z.infer<typeof createCredentialSchema>;

export class CredentialConflictError extends Error {
  constructor() {
    super('This login identifier is already registered');
    this.name = 'CredentialConflictError';
  }
}

export class PersonUnavailableError extends Error {
  constructor() {
    super('Person does not exist or is unavailable');
    this.name = 'PersonUnavailableError';
  }
}

export async function createCredential(
  personId: string,
  input: CreateCredentialInput
) {
  if (!/^[a-f\d]{24}$/i.test(personId)) {
    throw new PersonUnavailableError();
  }

  const validated = createCredentialSchema.parse(input);

  const person = await PersonModel.findById(personId)
    .select('_id status')
    .exec();

  if (!person || ['suspended', 'archived'].includes(person.status)) {
    throw new PersonUnavailableError();
  }

  const normalizedIdentifier =
    validated.identifierType === 'phone'
      ? validated.identifier
      : validated.identifier.toLowerCase();

  const passwordHash = await hashPassword(validated.password);

  try {
    const credential = await CredentialModel.create({
      personId: person._id,
      identifierType: validated.identifierType,
      identifierNormalized: normalizedIdentifier,
      identifierDisplay: validated.identifier,
      passwordHash,
      verificationStatus: 'unverified',
      credentialStatus: 'pending'
    });

    // Return an explicit safe DTO. Never return the credential document.
    return {
      id: credential._id.toString(),
      personId: credential.personId.toString(),
      identifierType: credential.identifierType,
      identifierDisplay: credential.identifierDisplay,
      verificationStatus: credential.verificationStatus,
      credentialStatus: credential.credentialStatus,
      createdAt: credential.createdAt
    };
  } catch (error) {
    if (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      error.code === 11000
    ) {
      throw new CredentialConflictError();
    }

    throw error;
  }
}
