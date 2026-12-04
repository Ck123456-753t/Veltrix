import { VerificationDeliveryModel } from './verification-delivery.model.js';
import { VerificationTokenModel } from './verification-token.model.js';
import { decryptDeliveryPayload } from './delivery-encryption.service.js';

export interface VerificationDeliveryProvider {
  send(input: {
    channel: 'email' | 'sms';
    recipient: string;
    token: string;
    idempotencyKey: string;
  }): Promise<{ messageId?: string }>;
}

interface DeliveryPayload {
  token: string;
  recipient: string;
}

const LOCK_TIMEOUT_MS = 5 * 60 * 1000;
const BASE_RETRY_MS = 30 * 1000;
const MAX_RETRY_MS = 60 * 60 * 1000;

export function calculateDeliveryRetryDelay(attempt: number): number {
  const safeAttempt = Math.max(1, Math.min(attempt, 10));

  return Math.min(
    BASE_RETRY_MS * 2 ** (safeAttempt - 1),
    MAX_RETRY_MS
  );
}

async function failExhaustedStaleDeliveries(staleLock: Date) {
  await VerificationDeliveryModel.updateMany(
    {
      status: 'processing',
      lockedAt: { $lte: staleLock },
      $expr: { $gte: ['$attempts', '$maxAttempts'] }
    },
    {
      $set: {
        status: 'failed',
        lastError: 'WorkerLockExpiredAfterFinalAttempt'
      },
      $unset: { lockedAt: 1 }
    }
  ).exec();
}

/**
 * Atomically claims one due delivery.
 * Stale locks are reclaimable after a worker crash.
 */
export async function claimVerificationDelivery() {
  const now = new Date();
  const staleLock = new Date(now.getTime() - LOCK_TIMEOUT_MS);

  await failExhaustedStaleDeliveries(staleLock);

  return VerificationDeliveryModel.findOneAndUpdate(
    {
      $expr: { $lt: ['$attempts', '$maxAttempts'] },
      $or: [
        {
          status: { $in: ['pending', 'retry'] },
          nextAttemptAt: { $lte: now }
        },
        {
          status: 'processing',
          lockedAt: { $lte: staleLock }
        }
      ]
    },
    {
      $set: {
        status: 'processing',
        lockedAt: now
      },
      $inc: { attempts: 1 }
    },
    {
      new: true,
      sort: { nextAttemptAt: 1, createdAt: 1 }
    }
  )
    .select('+encryptedPayload +encryptionIv +encryptionAuthTag')
    .exec();
}

async function markDeliveryFailed(
  deliveryId: string,
  reason: string
) {
  await VerificationDeliveryModel.updateOne(
    { _id: deliveryId, status: 'processing' },
    {
      $set: {
        status: 'failed',
        lastError: reason.slice(0, 500)
      },
      $unset: { lockedAt: 1 }
    }
  ).exec();
}

async function scheduleRetry(
  delivery: {
    _id: { toString(): string };
    attempts: number;
    maxAttempts: number;
  },
  error: unknown
) {
  const deliveryId = delivery._id.toString();
  const reason =
    error instanceof Error ? error.name : 'DeliveryProviderError';

  if (delivery.attempts >= delivery.maxAttempts) {
    await markDeliveryFailed(deliveryId, reason);
    return 'failed' as const;
  }

  const nextAttemptAt = new Date(
    Date.now() + calculateDeliveryRetryDelay(delivery.attempts)
  );

  await VerificationDeliveryModel.updateOne(
    { _id: deliveryId, status: 'processing' },
    {
      $set: {
        status: 'retry',
        nextAttemptAt,
        lastError: reason.slice(0, 500)
      },
      $unset: { lockedAt: 1 }
    }
  ).exec();

  return 'retry' as const;
}

/**
 * Processes one job.
 * Providers must honour idempotencyKey to reduce duplicate messages
 * if a worker crashes after the provider accepts a message.
 */
export async function processNextVerificationDelivery(
  provider: VerificationDeliveryProvider
) {
  const delivery = await claimVerificationDelivery();

  if (!delivery) {
    return { processed: false as const, status: 'empty' as const };
  }

  const deliveryId = delivery._id.toString();

  try {
    const verificationToken = await VerificationTokenModel.findById(
      delivery.verificationTokenId
    )
      .select('_id expiresAt consumedAt revokedAt')
      .exec();

    if (
      !verificationToken ||
      verificationToken.expiresAt <= new Date() ||
      verificationToken.consumedAt ||
      verificationToken.revokedAt
    ) {
      await markDeliveryFailed(
        deliveryId,
        'VerificationTokenUnavailable'
      );

      return { processed: true as const, status: 'failed' as const };
    }

    if (
      !delivery.encryptedPayload ||
      !delivery.encryptionIv ||
      !delivery.encryptionAuthTag
    ) {
      throw new Error('DeliveryPayloadUnavailable');
    }

    const payload = decryptDeliveryPayload<DeliveryPayload>({
      encryptedPayload: delivery.encryptedPayload,
      encryptionIv: delivery.encryptionIv,
      encryptionAuthTag: delivery.encryptionAuthTag
    });

    if (
      typeof payload.token !== 'string' ||
      typeof payload.recipient !== 'string' ||
      !payload.token ||
      !payload.recipient
    ) {
      throw new Error('InvalidDeliveryPayload');
    }

    const response = await provider.send({
      channel: delivery.channel,
      recipient: payload.recipient,
      token: payload.token,
      idempotencyKey: deliveryId
    });

    await VerificationDeliveryModel.updateOne(
      { _id: delivery._id, status: 'processing' },
      {
        $set: {
          status: 'sent',
          sentAt: new Date(),
          payloadClearedAt: new Date(),
          ...(response.messageId
            ? { providerMessageId: response.messageId }
            : {})
        },
        $unset: {
          lockedAt: 1,
          encryptedPayload: 1,
          encryptionIv: 1,
          encryptionAuthTag: 1,
          lastError: 1
        }
      }
    ).exec();

    return { processed: true as const, status: 'sent' as const };
  } catch (error) {
    const status = await scheduleRetry(delivery, error);

    return { processed: true as const, status };
  }
}
