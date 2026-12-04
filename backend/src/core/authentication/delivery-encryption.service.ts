import {
  createCipheriv,
  createDecipheriv,
  randomBytes
} from 'node:crypto';

import { config } from '../../config/env.js';

export class DeliveryEncryptionError extends Error {
  constructor(message = 'Verification delivery encryption is not configured.') {
    super(message);
    this.name = 'DeliveryEncryptionError';
  }
}

function getEncryptionKey(): Buffer {
  const encoded = config.VERIFICATION_DELIVERY_ENCRYPTION_KEY;

  if (!encoded) {
    throw new DeliveryEncryptionError();
  }

  const key = Buffer.from(encoded, 'base64');

  if (
    key.length !== 32 ||
    key.toString('base64').replace(/=+$/, '') !== encoded.replace(/=+$/, '')
  ) {
    throw new DeliveryEncryptionError(
      'Verification delivery encryption key must be a valid Base64-encoded 32-byte key.'
    );
  }

  return key;
}

export function encryptDeliveryPayload(payload: unknown) {
  const key = getEncryptionKey();
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);

  const plaintext = Buffer.from(JSON.stringify(payload), 'utf8');
  const ciphertext = Buffer.concat([
    cipher.update(plaintext),
    cipher.final()
  ]);

  return {
    encryptedPayload: ciphertext.toString('base64'),
    encryptionIv: iv.toString('base64'),
    encryptionAuthTag: cipher.getAuthTag().toString('base64')
  };
}

export function decryptDeliveryPayload<T>(record: {
  encryptedPayload: string;
  encryptionIv: string;
  encryptionAuthTag: string;
}): T {
  const key = getEncryptionKey();

  try {
    const decipher = createDecipheriv(
      'aes-256-gcm',
      key,
      Buffer.from(record.encryptionIv, 'base64')
    );

    decipher.setAuthTag(
      Buffer.from(record.encryptionAuthTag, 'base64')
    );

    const plaintext = Buffer.concat([
      decipher.update(Buffer.from(record.encryptedPayload, 'base64')),
      decipher.final()
    ]);

    return JSON.parse(plaintext.toString('utf8')) as T;
  } catch {
    throw new DeliveryEncryptionError(
      'Verification delivery payload could not be decrypted.'
    );
  }
}
