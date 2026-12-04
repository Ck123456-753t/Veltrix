import test from 'node:test';
import assert from 'node:assert/strict';

import {
  calculateDeliveryRetryDelay
} from '../dist/core/authentication/verification-delivery.worker.js';

test('first delivery retry waits 30 seconds', () => {
  assert.equal(calculateDeliveryRetryDelay(1), 30_000);
});

test('retry delay doubles after each attempt', () => {
  assert.equal(calculateDeliveryRetryDelay(2), 60_000);
  assert.equal(calculateDeliveryRetryDelay(3), 120_000);
  assert.equal(calculateDeliveryRetryDelay(4), 240_000);
});

test('retry delay is capped at one hour', () => {
  assert.equal(calculateDeliveryRetryDelay(8), 3_600_000);
  assert.equal(calculateDeliveryRetryDelay(20), 3_600_000);
});

test('retry calculation handles invalid low attempt values', () => {
  assert.equal(calculateDeliveryRetryDelay(0), 30_000);
});
