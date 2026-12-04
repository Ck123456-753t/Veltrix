import { createHash, randomBytes } from 'node:crypto';
import { PlatformAccountModel } from './platform-account.model.js';
import { PlatformSessionModel } from './platform-session.model.js';
import { verifyPassword } from '../authentication/password.service.js';

const SESSION_DURATION_MS = 12 * 60 * 60 * 1000;
const MAX_FAILED_ATTEMPTS = 5;
const LOCK_DURATION_MS = 15 * 60 * 1000;
const LAST_SEEN_INTERVAL_MS = 5 * 60 * 1000;

export class PlatformAuthenticationError extends Error {
  constructor() {
    super('Invalid platform login credentials.');
    this.name = 'PlatformAuthenticationError';
  }
}

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export interface PlatformLoginInput {
  email: unknown;
  password: unknown;
  ipAddress?: string;
  userAgent?: string;
}

export async function platformLogin(input: PlatformLoginInput) {
  if (
    typeof input.email !== 'string' ||
    typeof input.password !== 'string' ||
    input.email.length > 254 ||
    input.password.length > 128
  ) {
    throw new PlatformAuthenticationError();
  }

  const email = input.email.trim().toLowerCase();

  const account = await PlatformAccountModel.findOne({ email })
    .select('+passwordHash');

  if (!account || account.status !== 'active') {
    throw new PlatformAuthenticationError();
  }

  const now = new Date();

  if (account.lockedUntil && account.lockedUntil > now) {
    throw new PlatformAuthenticationError();
  }

  const validPassword = await verifyPassword(
    input.password,
    account.passwordHash
  );

  if (!validPassword) {
    const nextAttempts = account.failedLoginAttempts + 1;

    if (nextAttempts >= MAX_FAILED_ATTEMPTS) {
      await PlatformAccountModel.updateOne(
        { _id: account._id },
        {
          $set: {
            failedLoginAttempts: MAX_FAILED_ATTEMPTS,
            lockedUntil: new Date(now.getTime() + LOCK_DURATION_MS)
          }
        }
      );
    } else {
      await PlatformAccountModel.updateOne(
        { _id: account._id },
        { $inc: { failedLoginAttempts: 1 } }
      );
    }

    throw new PlatformAuthenticationError();
  }

  await PlatformAccountModel.updateOne(
    { _id: account._id },
    {
      $set: {
        failedLoginAttempts: 0,
        lockedUntil: null,
        lastLoginAt: now
      }
    }
  );

  const token = randomBytes(32).toString('base64url');
  const expiresAt = new Date(now.getTime() + SESSION_DURATION_MS);

  const session = await PlatformSessionModel.create({
    accountId: account._id,
    tokenHash: hashToken(token),
    expiresAt,
    lastSeenAt: now,
    ipAddress: input.ipAddress,
    userAgent: input.userAgent
  });

  return {
    account: {
      id: account._id.toString(),
      displayName: account.displayName,
      email: account.email,
      role: account.role,
      permissions: account.permissions
    },
    session: {
      id: session._id.toString(),
      token,
      expiresAt
    }
  };
}

export async function validatePlatformSession(token: string) {
  if (
    typeof token !== 'string' ||
    token.length < 32 ||
    token.length > 256
  ) {
    return null;
  }

  const now = new Date();

  const session = await PlatformSessionModel.findOne({
    tokenHash: hashToken(token),
    revokedAt: { $exists: false },
    expiresAt: { $gt: now }
  }).select('+tokenHash');

  if (!session) return null;

  const account = await PlatformAccountModel.findById(session.accountId)
    .select('_id displayName email role permissions status');

  if (!account || account.status !== 'active') {
    await PlatformSessionModel.updateOne(
      { _id: session._id, revokedAt: { $exists: false } },
      {
        $set: {
          revokedAt: now,
          revocationReason: 'account_suspended'
        }
      }
    );

    return null;
  }

  const lastSeen = session.lastSeenAt?.getTime() ?? 0;

  if (now.getTime() - lastSeen >= LAST_SEEN_INTERVAL_MS) {
    await PlatformSessionModel.updateOne(
      { _id: session._id },
      { $set: { lastSeenAt: now } }
    );
  }

  return {
    sessionId: session._id.toString(),
    accountId: account._id.toString(),
    displayName: account.displayName,
    email: account.email,
    role: account.role,
    permissions: account.permissions,
    expiresAt: session.expiresAt
  };
}

export async function revokePlatformSession(
  token: string
): Promise<boolean> {
  if (
    typeof token !== 'string' ||
    token.length < 32 ||
    token.length > 256
  ) {
    return false;
  }

  const result = await PlatformSessionModel.updateOne(
    {
      tokenHash: hashToken(token),
      revokedAt: { $exists: false }
    },
    {
      $set: {
        revokedAt: new Date(),
        revocationReason: 'logout'
      }
    }
  );

  return result.modifiedCount === 1;
}
