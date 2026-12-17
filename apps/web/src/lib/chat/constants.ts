import type { ChatStatus } from 'ai';

export const MESSAGE_ROLE = {
  user: 'user',
  assistant: 'assistant',
  system: 'system',
} as const;
export type MessageRole = (typeof MESSAGE_ROLE)[keyof typeof MESSAGE_ROLE];
export const MESSAGE_ROLES = [
  MESSAGE_ROLE.user,
  MESSAGE_ROLE.assistant,
  MESSAGE_ROLE.system,
] as const;

export type ConversationRole = Exclude<MessageRole, typeof MESSAGE_ROLE.system>;
export const CONVERSATION_ROLES = [
  MESSAGE_ROLE.user,
  MESSAGE_ROLE.assistant,
] as const;

export const SEGMENT_STATUS = {
  open: 'open',
  closed: 'closed',
  processing: 'processing',
  processed: 'processed',
} as const;
export type SegmentStatus =
  (typeof SEGMENT_STATUS)[keyof typeof SEGMENT_STATUS];
export const SEGMENT_STATUSES = [
  SEGMENT_STATUS.open,
  SEGMENT_STATUS.closed,
  SEGMENT_STATUS.processing,
  SEGMENT_STATUS.processed,
] as const;

export const TURN_STATUS = {
  searching: 'Searching earlier lessons…',
  writing: 'Writing…',
} as const;

const BUSY_CHAT_STATUSES: ReadonlySet<ChatStatus> = new Set([
  'submitted',
  'streaming',
]);

export function isChatBusy(status: ChatStatus): boolean {
  return BUSY_CHAT_STATUSES.has(status);
}
