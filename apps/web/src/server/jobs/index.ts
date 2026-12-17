import 'server-only';
import { after } from 'next/server';
import { createDeferredJobs, type DeferredJobs } from './deferred-jobs';
import { jobHandlers } from './handlers';

export type { Jobs, JobName, JobPayloads } from './types';

export function createRequestJobs(): DeferredJobs {
  return createDeferredJobs({ handlers: jobHandlers });
}

const MAX_WAIT_MS = 5 * 60_000;

export function runJobsAfterResponse(
  jobs: DeferredJobs,
  waitFor?: Promise<unknown>,
): void {
  after(async () => {
    if (waitFor) {
      let timer: ReturnType<typeof setTimeout> | undefined;
      await Promise.race([
        waitFor.catch(() => undefined),
        new Promise((resolve) => {
          timer = setTimeout(resolve, MAX_WAIT_MS);
        }),
      ]);
      clearTimeout(timer);
    }
    await jobs.drain();
  });
}
