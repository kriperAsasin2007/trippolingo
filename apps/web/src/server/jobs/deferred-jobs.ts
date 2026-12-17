import type { JobHandlers, JobName, JobPayloads, Jobs } from './types';

type QueuedJob = {
  [N in JobName]: { name: N; payload: JobPayloads[N] };
}[JobName];

export type DeferredJobsOptions = {
  handlers: JobHandlers;
  maxAttempts?: number;
  backoffMs?: (attempt: number) => number;
  sleep?: (ms: number) => Promise<void>;
  onError?: (job: QueuedJob, error: unknown, attempt: number) => void;
};

export type DeferredJobs = Jobs & {
  drain: () => Promise<void>;
  pending: () => number;
};

export function createDeferredJobs(options: DeferredJobsOptions): DeferredJobs {
  const queue: QueuedJob[] = [];
  const maxAttempts = options.maxAttempts ?? 3;
  const backoff = options.backoffMs ?? ((attempt) => 500 * 2 ** (attempt - 1));
  const sleep =
    options.sleep ??
    ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)));
  const report =
    options.onError ??
    ((job, error, attempt) =>
      console.error(`[jobs] ${job.name} failed (attempt ${attempt})`, error));

  async function run(job: QueuedJob) {
    const handler = options.handlers[job.name] as (
      payload: QueuedJob['payload'],
      meta: { attempt: number; jobs: Jobs },
    ) => Promise<void>;
    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      try {
        await handler(job.payload, { attempt, jobs });
        return;
      } catch (error) {
        report(job, error, attempt);
        if (attempt < maxAttempts) await sleep(backoff(attempt));
      }
    }
  }

  const jobs: DeferredJobs = {
    async enqueue(name, payload) {
      const exists = queue.some(
        (job) =>
          job.name === name &&
          JSON.stringify(job.payload) === JSON.stringify(payload),
      );
      if (!exists) queue.push({ name, payload } as QueuedJob);
    },
    async drain() {
      while (queue.length > 0) {
        const job = queue.shift() as QueuedJob;
        await run(job);
      }
    },
    pending: () => queue.length,
  };
  return jobs;
}
