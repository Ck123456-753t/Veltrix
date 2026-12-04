import { createHash, randomBytes } from 'node:crypto';
import { Types } from 'mongoose';
import { PersonModel } from '../identity/person.model.js';
import { CredentialModel } from '../authentication/credential.model.js';
import { SessionModel } from './session.model.js';

const DEFAULT_SESSION_DURATION_MS = 12 * 60 * 60 * 1000;
const MAX_SESSION_DURATION_MS = 30 * 24 * 60 * 60 * 1000;
const LAST_SEEN_UPDATE_INTERVAL_MS = 5 * 60 * 1000;

export class SessionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SessionError';
  }
}

function requireObjectId(value: string, field: string): Types.ObjectId {
  if (!Types.ObjectId.isValid(value)) {
    throw new SessionError(`Invalid ${field}.`);
  }

  return new Types.ObjectId(value);
}

function hashSessionToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export interface CreateSessionInput {
  personId: string;
  credentialId: string;
  ipAddress?: string;
  userAgent?: string;
  deviceLabel?: string;
  expiresInMs?: number;
}

export async function createSession(input: CreateSessionInput) {
  const personId = requireObjectId(input.personId, 'person ID');
  const credentialId = requireObjectId(input.credentialId, 'credential ID');

  const duration = input.expiresInMs ?? DEFAULT_SESSION_DURATION_MS;

  if (
    !Number.isSafeInteger(duration) ||
    duration <= 0 ||
    duration > MAX_SESSION_DURATION_MS
  ) {
    throw new SessionError('Session duration is outside the permitted range.');
  }

  const [person, credential] = await Promise.all([
    PersonModel.findById(personId).select('_id status'),
    CredentialModel.findOne({ _id: credentialId, personId })
      .select('_id personId credentialStatus')
  ]);

  if (!person || person.status !== 'active') {
    throw new SessionError('Person account is not active.');
  }

  if (!credential || credential.credentialStatus !== 'active') {
    throw new SessionError('Credential is not active.');
  }

  const token = randomBytes(32).toString('base64url');
  const expiresAt = new Date(Date.now() + duration);

  const session = await SessionModel.create({
    personId,
    credentialId,
    tokenHash: hashSessionToken(token),
    expiresAt,
    ipAddress: input.ipAddress,
    userAgent: input.userAgent,
    deviceLabel: input.deviceLabel
  });

  return {
    token,
    sessionId: session._id.toString(),
    expiresAt
  };
}

export async function validateSessionToken(token: string) {
  if (
    typeof token !== 'string' ||
    token.length < 32 ||
    token.length > 256
  ) {
    return null;
  }

  const tokenHash = hashSessionToken(token);
  const now = new Date();

  const session = await SessionModel.findOne({
    tokenHash,
    revokedAt: { $exists: false },
    expiresAt: { $gt: now }
  }).select('+tokenHash');

  if (!session) return null;

  const [person, credential] = await Promise.all([
    PersonModel.findById(session.personId).select('_id displayName status'),
    CredentialModel.findOne({
      _id: session.credentialId,
      personId: session.personId
    }).select('_id credentialStatus')
  ]);

  if (
    !person ||
    person.status !== 'active' ||
    !credential ||
    credential.credentialStatus !== 'active'
  ) {
    await session.updateOne({
      $set: {
        revokedAt: now,
        revocationReason: 'security_action'
      }
    });

    return null;
  }

  const lastSeen = session.lastSeenAt?.getTime() ?? 0;

  if (now.getTime() - lastSeen >= LAST_SEEN_UPDATE_INTERVAL_MS) {
    session.lastSeenAt = now;
    await session.save();
  }

  return {
    sessionId: session._id.toString(),
    personId: person._id.toString(),
    displayName: person.displayName,
    credentialId: credential._id.toString(),
    expiresAt: session.expiresAt
  };
}

export async function revokeSession(
  token: string,
  reason: 'user_logout' | 'password_changed' | 'account_suspended' |
    'security_action' | 'administrator_action' | 'expired' = 'user_logout'
): Promise<boolean> {
  if (typeof token !== 'string' || token.length < 32 || token.length > 256) {
    return false;
  }

  const result = await SessionModel.updateOne(
    {
      tokenHash: hashSessionToken(token),
      revokedAt: { $exists: false }
    },
    {
      $set: {
        revokedAt: new Date(),
        revocationReason: reason
      }
    }
  );

  return result.modifiedCount === 1;
}

export async function revokeAllPersonSessions(
  personIdValue: string,
  reason: 'password_changed' | 'account_suspended' |
    'security_action' | 'administrator_action'
): Promise<number> {
  const personId = requireObjectId(personIdValue, 'person ID');

  const result = await SessionModel.updateMany(
    {
      personId,
      revokedAt: { $exists: false }
    },
    {
      $set: {
        revokedAt: new Date(),
        revocationReason: reason
      }
    }
  );

  return result.modifiedCount;
}
