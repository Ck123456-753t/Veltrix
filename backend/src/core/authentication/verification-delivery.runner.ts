import {
  processNextVerificationDelivery,
  type VerificationDeliveryProvider
} from './verification-delivery.worker.js';

export interface VerificationDeliveryRunnerOptions {
  signal: AbortSignal;
  pollIntervalMs?: number;
  onError?: (error: unknown) => void;
}

function waitForNextPoll(
  milliseconds: number,
  signal: AbortSignal
): Promise<void> {
  return new Promise((resolve) => {
    if (signal.aborted) {
      resolve();
      return;
    }

    const finish = () => {
      clearTimeout(timer);
      signal.removeEventListener('abort', finish);
      resolve();
    };

    const timer = setTimeout(finish, milliseconds);

    signal.addEventListener('abort', finish, { once: true });
  });
}

/**
 * Runs the delivery queue until the supplied AbortSignal is aborted.
 * A provider must be explicitly supplied. No default or fake provider
 * is used in production.
 */
export async function runVerificationDeliveryWorker(
  provider: VerificationDeliveryProvider,
  options: VerificationDeliveryRunnerOptions
): Promise<void> {
  const pollIntervalMs = options.pollIntervalMs ?? 2000;

  if (
    !Number.isInteger(pollIntervalMs) ||
    pollIntervalMs < 100 ||
    pollIntervalMs > 60_000
  ) {
    throw new Error('Worker poll interval must be between 100 and 60000 ms.');
  }

  while (!options.signal.aborted) {
    try {
      const result = await processNextVerificationDelivery(provider);

      if (result.status === 'empty') {
        await waitForNextPoll(pollIntervalMs, options.signal);
      }
    } catch (error) {
      options.onError?.(error);
      await waitForNextPoll(pollIntervalMs, options.signal);
    }
  }
}
