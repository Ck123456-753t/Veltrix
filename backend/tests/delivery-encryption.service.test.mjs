import test from 'node:test';
import assert from 'node:assert/strict';

// Isolated test-only key. Never used by application or production configuration.
process.env.VERIFICATION_DELIVERY_ENCRYPTION_KEY =
  Buffer.alloc(32, 7).toString('base64');


const {
  encryptDeliveryPayload,
  decryptDeliveryPayload
} = await import('../dist/core/authentication/delivery-encryption.service.js');

test('encrypted delivery payload can be decrypted', () => {
  const payload = {
    token: 'test-verification-token-123456789',
    recipient: 'test@example.com'
  };

  const encrypted = encryptDeliveryPayload(payload);
  const decrypted = decryptDeliveryPayload(encrypted);

  assert.deepEqual(decrypted, payload);
  assert.notEqual(encrypted.encryptedPayload, JSON.stringify(payload));
});

test('encryption uses a fresh IV for every payload', () => {
  const payload = { token: 'same-token', recipient: 'test@example.com' };

  const first = encryptDeliveryPayload(payload);
  const second = encryptDeliveryPayload(payload);

  assert.notEqual(first.encryptionIv, second.encryptionIv);
  assert.notEqual(first.encryptedPayload, second.encryptedPayload);
});

test('tampered ciphertext is rejected', () => {
  const encrypted = encryptDeliveryPayload({
    token: 'test-token',
    recipient: 'test@example.com'
  });

  const tampered = {
    ...encrypted,
    encryptedPayload: encrypted.encryptedPayload.slice(0, -4) + 'AAAA'
  };

  assert.throws(() => decryptDeliveryPayload(tampered));
});

test('tampered authentication tag is rejected', () => {
  const encrypted = encryptDeliveryPayload({
    token: 'test-token',
    recipient: 'test@example.com'
  });

  const tampered = {
    ...encrypted,
    encryptionAuthTag: Buffer.alloc(16).toString('base64')
  };

  assert.throws(() => decryptDeliveryPayload(tampered));
});
