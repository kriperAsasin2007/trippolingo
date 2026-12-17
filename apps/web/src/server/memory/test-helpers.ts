import { memoryConfig, type MemoryConfig } from './config';
import type { StoredMessage } from './types';

export function testConfig(
  overrides: Partial<MemoryConfig> = {},
): MemoryConfig {
  return { ...memoryConfig, ...overrides };
}

let counter = 0;

export function message(
  partial: Partial<StoredMessage> & Pick<StoredMessage, 'role' | 'text'>,
): StoredMessage {
  counter += 1;
  return {
    id: partial.id ?? `m${counter}`,
    chatId: partial.chatId ?? 'chat-1',
    segmentId: partial.segmentId ?? 'seg-1',
    tokenCount: partial.tokenCount ?? Math.ceil(partial.text.length / 4),
    isShort: partial.isShort ?? false,
    createdAt:
      partial.createdAt ?? new Date(Date.UTC(2026, 11, 1, 10, counter)),
    ...partial,
  };
}
