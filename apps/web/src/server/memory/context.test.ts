import { describe, expect, test } from 'bun:test';
import { selectContext, type ContextSelectionInput } from './context';
import { message, testConfig } from './test-helpers';
import type { RecalledSegment } from './types';

function recalled(id: string, tokens: number): RecalledSegment {
  return {
    segmentId: id,
    chatId: 'chat-2',
    title: id,
    startedAt: new Date(Date.UTC(2026, 9, 1)),
    score: 0.8,
    mode: 'messages',
    summary: null,
    messages: [message({ role: 'user', text: 'x', tokenCount: tokens })],
    tokenCount: tokens,
  };
}

function input(
  overrides: Partial<ContextSelectionInput>,
): ContextSelectionInput {
  return {
    systemTokens: 100,
    inputEnvelopeTokens: 20,
    recent: [],
    recalled: [],
    recalledCost: (segment) => segment.tokenCount,
    config: testConfig(),
    ...overrides,
  };
}

const withContext = (
  overrides: Partial<ReturnType<typeof testConfig>['context']>,
) => testConfig({ context: { ...testConfig().context, ...overrides } });

describe('selectContext', () => {
  test('never exceeds the total budget', () => {
    const recent = Array.from({ length: 40 }, (_, i) =>
      message({
        role: i % 2 ? 'assistant' : 'user',
        text: 'm',
        tokenCount: 30,
      }),
    );
    const result = selectContext(
      input({
        config: withContext({ totalBudgetTokens: 600 }),
        recent,
        recalled: [recalled('a', 100), recalled('b', 100)],
      }),
    );
    expect(result.usage.total).toBeLessThanOrEqual(600);
    expect(result.recent.at(-1)?.id).toBe(recent.at(-1)?.id);
  });

  test('keeps the newest recent messages and never starts with the assistant', () => {
    const recent = [
      message({ role: 'user', text: 'a', tokenCount: 10 }),
      message({ role: 'assistant', text: 'b', tokenCount: 10 }),
      message({ role: 'user', text: 'c', tokenCount: 10 }),
      message({ role: 'assistant', text: 'd', tokenCount: 10 }),
    ];
    const result = selectContext(
      input({ config: withContext({ recentMaxTokens: 30 }), recent }),
    );
    expect(result.recent.map((m) => m.text)).toEqual(['c', 'd']);
    expect(result.usage.recent).toBe(20);
  });

  test('skips a recalled segment that does not fit but keeps smaller ones', () => {
    const result = selectContext(
      input({
        config: withContext({ recallMaxTokens: 90 }),
        recalled: [recalled('big', 200), recalled('small', 20)],
      }),
    );
    expect(result.recalled.map((segment) => segment.segmentId)).toEqual([
      'small',
    ]);
  });
});
