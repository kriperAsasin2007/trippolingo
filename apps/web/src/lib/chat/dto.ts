import type { ChatUIMessage } from './message';

export const CHAT_TITLE_MAX_CHARS = 60;
export const CHAT_PAGE_SIZE = 30;

export type ChatListItemDto = {
  id: string;
  title: string | null;
  lastMessageAt: string;
};

export type ChatDto = {
  id: string;
  title: string | null;
};

export type MessagesPageDto = {
  messages: ChatUIMessage[];
  hasMore: boolean;
};

export function titleFromText(text: string): string {
  const oneLine = text.replace(/\s+/g, ' ').trim();
  if (oneLine.length <= CHAT_TITLE_MAX_CHARS) return oneLine;
  const cut = oneLine.slice(0, CHAT_TITLE_MAX_CHARS - 1);
  const lastSpace = cut.lastIndexOf(' ');
  return `${(lastSpace > 30 ? cut.slice(0, lastSpace) : cut).trimEnd()}…`;
}

export function displayTitle(title: string | null): string {
  return title?.trim() || 'New chat';
}
