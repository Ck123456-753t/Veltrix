import test from 'node:test';
import assert from 'node:assert/strict';

// Isolated test-only key. Never used by application or production configuration.
process.env.VERIFICATION_DELIVERY_ENCRYPTION_KEY =
  Buffer.alloc(32, 7).toString('base64');


const { VerificationDeliveryModel } = await import('../dist/core/authentication/verification-delivery.model.js');
const { VerificationTokenModel } = await import('../dist/core/authentication/verification-token.model.js');
const { encryptDeliveryPayload } = await import('../dist/core/authentication/delivery-encryption.service.js');
const {
  processNextVerificationDelivery
} = await import('../dist/core/authentication/verification-delivery.worker.js');

function queryResult(value) {
  return {
    select() {
      return this;
    },
    async exec() {
      return value;
    }
  };
}

function createDelivery(overrides = {}) {
  const encrypted = encryptDeliveryPayload({
    token: 'verification-token-for-testing',
    recipient: 'test@example.com'
  });

  return {
    _id: { toString: () => 'delivery-test-id' },
    verificationTokenId: 'verification-token-id',
    channel: 'email',
    attempts: 1,
    maxAttempts: 8,
    ...encrypted,
    ...overrides
  };
}

function installMocks({ delivery, token, updateOneCalls }) {
  const originals = {
    updateMany: VerificationDeliveryModel.updateMany,
    findOneAndUpdate: VerificationDeliveryModel.findOneAndUpdate,
    updateOne: VerificationDeliveryModel.updateOne,
    findById: VerificationTokenModel.findById
  };

  VerificationDeliveryModel.updateMany = () => queryResult({ modifiedCount: 0 });

  VerificationDeliveryModel.findOneAndUpdate = () => queryResult(delivery);

  VerificationDeliveryModel.updateOne = (filter, update) => {
    updateOneCalls.push({ filter, update });
    return queryResult({ modifiedCount: 1 });
  };

  VerificationTokenModel.findById = () => queryResult(token);

  return () => {
    Object.assign(VerificationDeliveryModel, {
      updateMany: originals.updateMany,
      findOneAndUpdate: originals.findOneAndUpdate,
      updateOne: originals.updateOne
    });

    VerificationTokenModel.findById = originals.findById;
  };
}

test('worker sends a valid verification delivery and clears encrypted payload', async () => {
  const updateOneCalls = [];
  const delivery = createDelivery();

  const restore = installMocks({
    delivery,
    token: {
      expiresAt: new Date(Date.now() + 60_000),
      consumedAt: null,
      revokedAt: null
    },
    updateOneCalls
  });

  let sentInput;

  try {
    const result = await processNextVerificationDelivery({
      async send(input) {
        sentInput = input;
        return { messageId: 'provider-message-123' };
      }
    });

    assert.deepEqual(result, {
      processed: true,
      status: 'sent'
    });

    assert.equal(sentInput.channel, 'email');
    assert.equal(sentInput.recipient, 'test@example.com');
    assert.equal(sentInput.token, 'verification-token-for-testing');
    assert.equal(sentInput.idempotencyKey, 'delivery-test-id');

    assert.equal(updateOneCalls.length, 1);
    assert.equal(updateOneCalls[0].update.$set.status, 'sent');
    assert.ok(updateOneCalls[0].update.$set.payloadClearedAt);
    assert.equal(updateOneCalls[0].update.$set.providerMessageId, 'provider-message-123');
    assert.ok(updateOneCalls[0].update.$unset.encryptedPayload);
    assert.ok(updateOneCalls[0].update.$unset.encryptionIv);
    assert.ok(updateOneCalls[0].update.$unset.encryptionAuthTag);
  } finally {
    restore();
  }
});

test('worker rejects an expired verification token without sending', async () => {
  const updateOneCalls = [];
  const delivery = createDelivery();

  const restore = installMocks({
    delivery,
    token: {
      expiresAt: new Date(Date.now() - 60_000),
      consumedAt: null,
      revokedAt: null
    },
    updateOneCalls
  });

  let providerCalled = false;

  try {
    const result = await processNextVerificationDelivery({
      async send() {
        providerCalled = true;
        return {};
      }
    });

    assert.deepEqual(result, {
      processed: true,
      status: 'failed'
    });

    assert.equal(providerCalled, false);
    assert.equal(updateOneCalls.length, 1);
    assert.equal(updateOneCalls[0].update.$set.status, 'failed');
    assert.equal(
      updateOneCalls[0].update.$set.lastError,
      'VerificationTokenUnavailable'
    );
  } finally {
    restore();
  }
});

test('worker schedules a retry when the delivery provider fails', async () => {
  const updateOneCalls = [];
  const delivery = createDelivery();

  const restore = installMocks({
    delivery,
    token: {
      expiresAt: new Date(Date.now() + 60_000),
      consumedAt: null,
      revokedAt: null
    },
    updateOneCalls
  });

  try {
    const result = await processNextVerificationDelivery({
      async send() {
        throw new Error('Provider temporarily unavailable');
      }
    });

    assert.deepEqual(result, {
      processed: true,
      status: 'retry'
    });

    assert.equal(updateOneCalls.length, 1);
    assert.equal(updateOneCalls[0].update.$set.status, 'retry');
    assert.ok(updateOneCalls[0].update.$set.nextAttemptAt);
    assert.equal(
      updateOneCalls[0].update.$set.lastError,
      'Error'
    );
    assert.ok(updateOneCalls[0].update.$unset.lockedAt);
  } finally {
    restore();
  }
});
