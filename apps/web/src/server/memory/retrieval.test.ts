import { describe, expect, test } from 'bun:test';
import { fitRecallToBudget, fuseHits, passesGate } from './retrieval';
import { message } from './test-helpers';
import type { LoadedSegment, SearchHits } from './types';

const empty: SearchHits = {
  messageVector: [],
  segmentVector: [],
  messageText: [],
  segmentText: [],
};

describe('fuseHits', () => {
  test('ranks by summed reciprocal rank and de-duplicates segments', () => {
    const fused = fuseHits(
      {
        messageVector: [
          { segmentId: 'A', messageId: 'm1', similarity: 0.7 },
          { segmentId: 'A', messageId: 'm2', similarity: 0.65 },
          { segmentId: 'B', messageId: 'm3', similarity: 0.9 },
        ],
        segmentVector: [{ segmentId: 'A', similarity: 0.8 }],
        messageText: [{ segmentId: 'A', messageId: 'm1' }],
        segmentText: [{ segmentId: 'C' }],
      },
      60,
    );
    expect(fused.map((c) => c.segmentId)).toEqual(['A', 'C', 'B']);
    const a = fused[0];
    expect(a?.similarity).toBe(0.8);
    expect(a?.lexicalMatch).toBe(true);
    expect(a?.matchedMessageIds).toEqual(['m1', 'm2']);
    expect(a?.score).toBeCloseTo(1 / 61 + 1 / 61 + 1 / 61);
  });

  test('counts a segment once per leg', () => {
    const [only] = fuseHits(
      {
        ...empty,
        messageVector: [
          { segmentId: 'A', messageId: 'm1', similarity: 0.7 },
          { segmentId: 'A', messageId: 'm2', similarity: 0.6 },
        ],
      },
      60,
    );
    expect(only?.score).toBeCloseTo(1 / 61);
  });
});

describe('passesGate', () => {
  const gate = { minSimilarity: 0.55, lexicalMatchMinSimilarity: 0.35 };
  const candidate = (similarity: number, lexicalMatch: boolean) => ({
    segmentId: 'A',
    score: 0,
    similarity,
    lexicalMatch,
    matchedMessageIds: [],
  });

  test('needs a strong vector match on its own', () => {
    expect(passesGate(candidate(0.6, false), gate)).toBe(true);
    expect(passesGate(candidate(0.5, false), gate)).toBe(false);
  });

  test('a keyword match lowers the bar but never removes it', () => {
    expect(passesGate(candidate(0.4, true), gate)).toBe(true);
    expect(passesGate(candidate(0.2, true), gate)).toBe(false);
  });
});

describe('fitRecallToBudget', () => {
  const tokens = (text: string) => Math.ceil(text.length / 4);

  function segment(id: string, messageTokens: number[]): LoadedSegment {
    return {
      id,
      chatId: 'chat',
      title: id,
      summary: `Summary of ${id}`,
      startedAt: new Date(),
      tokenCount: messageTokens.reduce((a, b) => a + b, 0),
      messages: messageTokens.map((t, i) =>
        message({
          id: `${id}-${i}`,
          segmentId: id,
          role: i % 2 ? 'assistant' : 'user',
          text: 'x'.repeat(t * 4),
          tokenCount: t,
        }),
      ),
    };
  }

  const candidate = (segmentId: string, matchedMessageIds: string[] = []) => ({
    segmentId,
    score: 0.9,
    similarity: 0.9,
    lexicalMatch: false,
    matchedMessageIds,
  });

  test('returns original messages when the segment fits', () => {
    const [result] = fitRecallToBudget(
      [candidate('A')],
      new Map([['A', segment('A', [10, 10])]]),
      100,
      3,
      tokens,
    );
    expect(result?.mode).toBe('messages');
    expect(result?.messages).toHaveLength(2);
  });

  test('falls back to summary plus matched messages when too big', () => {
    const [result] = fitRecallToBudget(
      [candidate('A', ['A-2', 'A-0'])],
      new Map([['A', segment('A', [50, 50, 5, 50])]]),
      40,
      3,
      tokens,
    );
    expect(result?.mode).toBe('summary');
    expect(result?.messages.map((m) => m.id)).toEqual(['A-2']);
    expect(result?.tokenCount).toBeLessThanOrEqual(40);
  });

  test('respects maxSegments and the overall budget', () => {
    const segments = new Map(
      ['A', 'B', 'C'].map((id) => [id, segment(id, [20])]),
    );
    const candidates = ['A', 'B', 'C'].map((id) => candidate(id));
    expect(
      fitRecallToBudget(candidates, segments, 1000, 2, tokens),
    ).toHaveLength(2);
    const tight = fitRecallToBudget(candidates, segments, 45, 3, tokens);
    expect(tight.reduce((sum, s) => sum + s.tokenCount, 0)).toBeLessThanOrEqual(
      45,
    );
  });
});
