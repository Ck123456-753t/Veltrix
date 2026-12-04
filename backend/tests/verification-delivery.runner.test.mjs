import test from 'node:test';
import assert from 'node:assert/strict';

import {
  runVerificationDeliveryWorker
} from '../dist/core/authentication/verification-delivery.runner.js';

test('worker runner exits immediately when its signal is already aborted', async () => {
  const controller = new AbortController();
  controller.abort();

  let providerCalled = false;

  await runVerificationDeliveryWorker({
    async send() {
      providerCalled = true;
      return {};
    }
  }, {
    signal: controller.signal
  });

  assert.equal(providerCalled, false);
});

test('worker runner rejects an invalid polling interval', async () => {
  const controller = new AbortController();

  await assert.rejects(
    runVerificationDeliveryWorker({
      async send() {
        return {};
      }
    }, {
      signal: controller.signal,
      pollIntervalMs: 50
    }),
    /poll interval/
  );
});

test('worker runner rejects polling intervals above the maximum', async () => {
  const controller = new AbortController();

  await assert.rejects(
    runVerificationDeliveryWorker({
      async send() {
        return {};
      }
    }, {
      signal: controller.signal,
      pollIntervalMs: 120000
    }),
    /poll interval/
  );
});
