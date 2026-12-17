import type { ConversationRole } from '@/lib/chat/constants';

export type Role = ConversationRole;
export type { SegmentStatus } from '@/lib/chat/constants';

export type StoredMessage = {
  id: string;
  chatId: string;
  segmentId: string | null;
  role: Role;
  text: string;
  tokenCount: number;
  isShort: boolean;
  createdAt: Date;
};

export type OpenSegment = {
  id: string;
  chatId: string;
  userId: string;
  tokenCount: number;
  startedAt: Date;
  lastMessageAt: Date | null;
};

export type SearchLeg =
  'messageVector' | 'segmentVector' | 'messageText' | 'segmentText';

export type SearchHit = {
  segmentId: string;
  messageId?: string;
  similarity?: number;
};

export type SearchHits = Record<SearchLeg, SearchHit[]>;

export type RecallCandidate = {
  segmentId: string;
  score: number;
  similarity: number;
  lexicalMatch: boolean;
  matchedMessageIds: string[];
};

export type LoadedSegment = {
  id: string;
  chatId: string;
  title: string | null;
  summary: string | null;
  startedAt: Date;
  tokenCount: number;
  messages: StoredMessage[];
};

export type RecalledSegment = {
  segmentId: string;
  chatId: string;
  title: string | null;
  startedAt: Date;
  score: number;
  mode: 'messages' | 'summary';
  summary: string | null;
  messages: StoredMessage[];
  tokenCount: number;
};
