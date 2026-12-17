import { describe, expect, test } from 'bun:test';
import { planSegments, type UnsegmentedMessage } from './segments';
import { testConfig } from './test-helpers';
import type { OpenSegment } from './types';

const config = testConfig({
  segment: {
    maxTokens: 100,
    idleGapMinutes: 30,
  },
});
const t0 = Date.UTC(2026, 11, 1, 10, 0);
const at = (minutes: number) => new Date(t0 + minutes * 60_000);

let counter = 0;
function message(
  role: 'user' | 'assistant',
  minutes: number,
  extra: Partial<UnsegmentedMessage> = {},
): UnsegmentedMessage {
  counter += 1;
  return {
    id: `m${counter}`,
    role,
    tokenCount: 10,
    isShort: false,
    createdAt: at(minutes),
    ...extra,
  };
}

function open(partial: Partial<OpenSegment> = {}): OpenSegment {
  return {
    id: 'open',
    chatId: 'chat',
    userId: 'user',
    tokenCount: 20,
    startedAt: at(0),
    lastMessageAt: at(1),
    ...partial,
  };
}

describe('planSegments', () => {
  test('starts the first segment of a chat and keeps it open', () => {
    const user = message('user', 0);
    const reply = message('assistant', 1);
    expect(planSegments(null, [user, reply], config)).toEqual([
      {
        segmentId: null,
        messageIds: [user.id, reply.id],
        tokenCount: 20,
        startedAt: at(0),
        endedAt: null,
        closed: false,
      },
    ]);
  });

  test('adds new messages to the open segment', () => {
    const [plan] = planSegments(
      open(),
      [message('user', 5), message('assistant', 6)],
      config,
    );
    expect(plan?.segmentId).toBe('open');
    expect(plan?.tokenCount).toBe(40);
    expect(plan?.closed).toBe(false);
  });

  test('an idle gap closes the open segment and starts a new one', () => {
    const user = message('user', 40);
    const plan = planSegments(open(), [user], config);
    expect(plan.map((s) => [s.segmentId, s.closed, s.messageIds])).toEqual([
      ['open', true, []],
      [null, false, [user.id]],
    ]);
    expect(plan[0]?.endedAt).toEqual(at(1));
  });

  test('a short message never closes a segment after a gap', () => {
    const plan = planSegments(
      open(),
      [message('user', 300, { isShort: true })],
      config,
    );
    expect(plan).toHaveLength(1);
    expect(plan[0]?.segmentId).toBe('open');
  });

  test('the token limit closes after the assistant reply, keeping the pair together', () => {
    const user = message('user', 5, { tokenCount: 60 });
    const reply = message('assistant', 6, { tokenCount: 30 });
    const next = message('user', 7);
    const plan = planSegments(open(), [user, reply, next], config);
    expect(plan.map((s) => [s.segmentId, s.closed, s.messageIds])).toEqual([
      ['open', true, [user.id, reply.id]],
      [null, false, [next.id]],
    ]);
  });

  test('handles several closes in one run, so a late job catches up', () => {
    const plan = planSegments(
      null,
      [
        message('user', 0),
        message('assistant', 1),
        message('user', 60),
        message('assistant', 61),
        message('user', 200),
      ],
      config,
    );
    expect(plan.map((s) => [s.closed, s.messageIds.length])).toEqual([
      [true, 2],
      [true, 2],
      [false, 1],
    ]);
  });

  test('nothing to do without new messages', () => {
    expect(planSegments(open(), [], config)).toEqual([]);
    expect(planSegments(null, [], config)).toEqual([]);
  });
});
