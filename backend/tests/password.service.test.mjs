import test from 'node:test';
import assert from 'node:assert/strict';

import {
  hashPassword,
  verifyPassword
} from '../dist/core/authentication/password.service.js';

test('password hashing produces a versioned scrypt hash', async () => {
  const hash = await hashPassword('VELTRIX-Secure-Password-2026');

  assert.match(hash, /^scrypt\$1\$16384\$8\$1\$/);
});

test('password verification accepts the correct password', async () => {
  const password = 'VELTRIX-Secure-Password-2026';
  const hash = await hashPassword(password);

  assert.equal(await verifyPassword(password, hash), true);
});

test('password verification rejects an incorrect password', async () => {
  const hash = await hashPassword('VELTRIX-Secure-Password-2026');

  assert.equal(
    await verifyPassword('Incorrect-Password-2026', hash),
    false
  );
});

test('each password hash receives a different random salt', async () => {
  const password = 'VELTRIX-Secure-Password-2026';

  const first = await hashPassword(password);
  const second = await hashPassword(password);

  assert.notEqual(first, second);
});

test('password hashing rejects passwords shorter than 12 characters', async () => {
  await assert.rejects(
    () => hashPassword('short'),
    /Password must contain at least 12 characters/
  );
});

test('password verification rejects malformed hashes', async () => {
  assert.equal(
    await verifyPassword('VELTRIX-Secure-Password-2026', 'invalid-hash'),
    false
  );
});

test('password verification rejects unsupported hash parameters', async () => {
  const hash = await hashPassword('VELTRIX-Secure-Password-2026');
  const modified = hash.replace('$16384$', '$999999999$');

  assert.equal(
    await verifyPassword('VELTRIX-Secure-Password-2026', modified),
    false
  );
});
