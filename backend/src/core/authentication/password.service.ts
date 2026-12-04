import {
  randomBytes,
  scrypt as scryptCallback,
  timingSafeEqual
} from 'node:crypto';
import { z } from 'zod';

const PASSWORD_KEY_LENGTH = 64;
const SALT_LENGTH = 16;
const SCRYPT_COST = 16384;
const SCRYPT_BLOCK_SIZE = 8;
const SCRYPT_PARALLELIZATION = 1;
const SCRYPT_MAX_MEMORY = 64 * 1024 * 1024;

const passwordSchema = z.string()
  .min(12, 'Password must contain at least 12 characters')
  .max(128, 'Password cannot exceed 128 characters')
  .refine(
    value => Buffer.byteLength(value, 'utf8') <= 512,
    'Password is too large'
  );

function deriveKey(password: string, salt: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scryptCallback(
      password,
      salt,
      PASSWORD_KEY_LENGTH,
      {
        N: SCRYPT_COST,
        r: SCRYPT_BLOCK_SIZE,
        p: SCRYPT_PARALLELIZATION,
        maxmem: SCRYPT_MAX_MEMORY
      },
      (error, derivedKey) => {
        if (error) {
          reject(error);
          return;
        }

        resolve(derivedKey);
      }
    );
  });
}

export async function hashPassword(password: string): Promise<string> {
  const validatedPassword = passwordSchema.parse(password);
  const salt = randomBytes(SALT_LENGTH);

  const derivedKey = await deriveKey(validatedPassword, salt);

  return [
    'scrypt',
    '1',
    String(SCRYPT_COST),
    String(SCRYPT_BLOCK_SIZE),
    String(SCRYPT_PARALLELIZATION),
    salt.toString('base64url'),
    derivedKey.toString('base64url')
  ].join('$');
}

export async function verifyPassword(
  password: string,
  storedHash: string
): Promise<boolean> {
  if (typeof password !== 'string' || typeof storedHash !== 'string') {
    return false;
  }

  if (password.length > 128 || Buffer.byteLength(password, 'utf8') > 512) {
    return false;
  }

  const parts = storedHash.split('$');

  if (parts.length !== 7) return false;

  const [
    algorithm,
    version,
    cost,
    blockSize,
    parallelization,
    encodedSalt,
    encodedHash
  ] = parts;

  if (
    algorithm !== 'scrypt' ||
    version !== '1' ||
    cost !== String(SCRYPT_COST) ||
    blockSize !== String(SCRYPT_BLOCK_SIZE) ||
    parallelization !== String(SCRYPT_PARALLELIZATION)
  ) {
    return false;
  }

  if (!encodedSalt || !encodedHash) {
    return false;
  }

  const salt = Buffer.from(encodedSalt, 'base64url');
  const expectedHash = Buffer.from(encodedHash, 'base64url');

  if (
    salt.length !== SALT_LENGTH ||
    expectedHash.length !== PASSWORD_KEY_LENGTH
  ) {
    return false;
  }

  try {
    const actualHash = await deriveKey(password, salt);

    return timingSafeEqual(actualHash, expectedHash);
  } catch {
    return false;
  }
}
