import test from 'node:test';
import assert from 'node:assert/strict';

import {
  generateVerificationToken,
  hashVerificationToken
} from '../dist/core/authentication/verification.service.js';

import {
  VerificationTokenModel
} from '../dist/core/authentication/verification-token.model.js';

test('verification tokens are generated securely', () => {
  const token = generateVerificationToken();

  assert.equal(typeof token, 'string');
  assert.ok(token.length >= 40);
});

test('each generated verification token is different', () => {
  const first = generateVerificationToken();
  const second = generateVerificationToken();

  assert.notEqual(first, second);
});

test('verification token hashes are deterministic', () => {
  const token = generateVerificationToken();

  assert.equal(
    hashVerificationToken(token),
    hashVerificationToken(token)
  );
});

test('verification token hash does not expose the original token', () => {
  const token = generateVerificationToken();
  const hash = hashVerificationToken(token);

  assert.notEqual(hash, token);
  assert.match(hash, /^[a-f0-9]{64}$/);
});

test('different tokens produce different hashes', () => {
  const first = generateVerificationToken();
  const second = generateVerificationToken();

  assert.notEqual(
    hashVerificationToken(first),
    hashVerificationToken(second)
  );
});

test('verification token model has a unique token hash index', () => {
  const indexes = VerificationTokenModel.schema.indexes();

  assert.ok(indexes.some(([fields, options]) =>
    fields.tokenHash === 1 && options.unique === true
  ));
});

test('verification token model has a one-pending-token-per-credential index', () => {
  const indexes = VerificationTokenModel.schema.indexes();

  assert.ok(indexes.some(([fields, options]) =>
    fields.credentialId === 1 &&
    options.unique === true &&
    options.partialFilterExpression?.consumedAt === null &&
    options.partialFilterExpression?.revokedAt === null
  ));
});

test('verification token model has automatic expiry cleanup', () => {
  const indexes = VerificationTokenModel.schema.indexes();

  assert.ok(indexes.some(([fields, options]) =>
    fields.expiresAt === 1 &&
    options.expireAfterSeconds === 0
  ));
});
