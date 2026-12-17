import type { MemoryConfig } from './config';
import type { RecalledSegment, StoredMessage } from './types';
import { MESSAGE_ROLE } from '@/lib/chat/constants';

export type ContextSelectionInput = {
  systemTokens: number;
  inputEnvelopeTokens: number;
  recent: StoredMessage[];
  recalled: RecalledSegment[];
  recalledCost: (segment: RecalledSegment) => number;
  config: Pick<MemoryConfig, 'context'>;
};

export type ContextSelection = {
  recent: StoredMessage[];
  recalled: RecalledSegment[];
  usage: {
    system: number;
    input: number;
    recent: number;
    recalled: number;
    total: number;
    budget: number;
  };
};

function takeNewestWithin(
  messages: StoredMessage[],
  budget: number,
): { kept: StoredMessage[]; used: number } {
  const kept: StoredMessage[] = [];
  let used = 0;
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    const message = messages[i] as StoredMessage;
    if (used + message.tokenCount > budget) break;
    kept.unshift(message);
    used += message.tokenCount;
  }
  while (kept[0]?.role === MESSAGE_ROLE.assistant) {
    used -= kept.shift()?.tokenCount ?? 0;
  }
  return { kept, used };
}

function takeInOrderWithin(
  segments: RecalledSegment[],
  budget: number,
  cost: (segment: RecalledSegment) => number,
): { kept: RecalledSegment[]; used: number } {
  const kept: RecalledSegment[] = [];
  let used = 0;
  for (const segment of segments) {
    const segmentCost = cost(segment);
    if (used + segmentCost > budget) continue;
    kept.push(segment);
    used += segmentCost;
  }
  return { kept, used };
}

export function selectContext(input: ContextSelectionInput): ContextSelection {
  const { context } = input.config;
  const budget = context.totalBudgetTokens;
  const fixed = input.systemTokens + input.inputEnvelopeTokens;
  let remaining = Math.max(0, budget - fixed);

  const recent = takeNewestWithin(
    input.recent,
    Math.min(remaining, context.recentMaxTokens),
  );
  remaining -= recent.used;

  const recalled = takeInOrderWithin(
    input.recalled,
    Math.min(remaining, context.recallMaxTokens),
    input.recalledCost,
  );

  return {
    recent: recent.kept,
    recalled: recalled.kept,
    usage: {
      system: input.systemTokens,
      input: input.inputEnvelopeTokens,
      recent: recent.used,
      recalled: recalled.used,
      total: fixed + recent.used + recalled.used,
      budget,
    },
  };
}
