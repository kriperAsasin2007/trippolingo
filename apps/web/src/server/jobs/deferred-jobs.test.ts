import { describe, expect, test } from 'bun:test';
import { createDeferredJobs } from './deferred-jobs';

describe('createDeferredJobs', () => {
  test('runs nothing until drained, de-duplicates and retries', async () => {
    const calls: string[] = [];
    let failures = 1;
    const jobs = createDeferredJobs({
      sleep: async () => undefined,
      onError: () => undefined,
      handlers: {
        'segment.closed': async ({ segmentId }) => {
          calls.push(segmentId);
          if (segmentId === 'flaky' && failures-- > 0) throw new Error('boom');
        },
        'embeddings.reindex': async () => undefined,
      },
    });
    await jobs.enqueue('segment.closed', { segmentId: 'a' });
    await jobs.enqueue('segment.closed', { segmentId: 'a' });
    await jobs.enqueue('segment.closed', { segmentId: 'flaky' });
    expect(calls).toEqual([]);
    expect(jobs.pending()).toBe(2);
    await jobs.drain();
    expect(calls).toEqual(['a', 'flaky', 'flaky']);
    expect(jobs.pending()).toBe(0);
  });

  test('gives up after maxAttempts', async () => {
    let attempts = 0;
    const jobs = createDeferredJobs({
      maxAttempts: 3,
      sleep: async () => undefined,
      onError: () => undefined,
      handlers: {
        'segment.closed': async () => {
          attempts += 1;
          throw new Error('always');
        },
        'embeddings.reindex': async () => undefined,
      },
    });
    await jobs.enqueue('segment.closed', { segmentId: 'x' });
    await jobs.drain();
    expect(attempts).toBe(3);
  });
});
