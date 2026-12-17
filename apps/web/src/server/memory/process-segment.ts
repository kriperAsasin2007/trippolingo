import type { MemoryConfig } from './config';
import {
  claimSegment,
  getSegmentMessages,
  releaseSegment,
  saveProcessedSegment,
  type MemoryDb,
  type ProcessedPart,
} from './store';
import type { StoredMessage } from './types';
import { SEGMENT_STATUS, type ConversationRole } from '@/lib/chat/constants';

export type SummarizerInput = {
  index: number;
  role: ConversationRole;
  at: Date;
  text: string;
}[];

export type SummarizedPart = {
  startIndex: number;
  title: string;
  summary: string;
};

export type MemoryAi = {
  summarize: (messages: SummarizerInput) => Promise<SummarizedPart[]>;
  embedMany: (values: string[]) => Promise<number[][]>;
  embeddingModel: string;
};

export type ProcessSegmentDeps = {
  db: MemoryDb;
  ai: (userId: string) => Promise<MemoryAi>;
  config: Pick<MemoryConfig, 'processing'>;
  now?: () => Date;
};

export type ProcessResult =
  | { status: typeof SEGMENT_STATUS.processed; segmentIds: string[] }
  | { status: 'skipped' };

function clip(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max)}…` : text;
}

function messagesOfPart(
  messages: StoredMessage[],
  parts: SummarizedPart[],
  index: number,
): StoredMessage[] {
  const start = parts[index]?.startIndex ?? 0;
  const end = parts[index + 1]?.startIndex ?? messages.length;
  return messages.slice(start, end);
}

export async function processSegment(
  deps: ProcessSegmentDeps,
  segmentId: string,
): Promise<ProcessResult> {
  const { processing } = deps.config;
  const now = deps.now?.() ?? new Date();

  const claimed = await claimSegment(deps.db, segmentId, now, processing);
  if (!claimed) return { status: 'skipped' };

  try {
    const messages = await getSegmentMessages(
      deps.db,
      claimed.userId,
      claimed.id,
    );
    const ai = await deps.ai(claimed.userId);

    const parts =
      messages.length > 0
        ? await ai.summarize(
            messages.map((message, index) => ({
              index,
              role: message.role,
              at: message.createdAt,
              text: clip(message.text, processing.maxCharsPerMessage),
            })),
          )
        : [];

    const substantive = messages.filter(
      (message) =>
        !message.isShort &&
        message.text.trim().length >= processing.minEmbedChars,
    );
    const vectors = await ai.embedMany([
      ...parts.map((part) => `${part.title}\n${part.summary}`),
      ...substantive.map((message) =>
        clip(message.text, processing.maxCharsPerMessage),
      ),
    ]);

    const processedParts: ProcessedPart[] = parts.map((part, index) => {
      const slice = messagesOfPart(messages, parts, index);
      const isFirst = index === 0;
      const isLast = index === parts.length - 1;
      return {
        segmentId: isFirst ? claimed.id : null,
        messageIds: slice.map((message) => message.id),
        title: part.title,
        summary: part.summary,
        embedding: vectors[index] as number[],
        tokenCount: slice.reduce((sum, message) => sum + message.tokenCount, 0),
        startedAt: isFirst
          ? claimed.startedAt
          : (slice[0] as StoredMessage).createdAt,
        endedAt:
          isLast && claimed.endedAt
            ? claimed.endedAt
            : (slice.at(-1) as StoredMessage).createdAt,
      };
    });
    const messageEmbeddings = new Map(
      substantive.map((message, index) => [
        message.id,
        vectors[parts.length + index] as number[],
      ]),
    );

    const segmentIds = await saveProcessedSegment(
      deps.db,
      claimed,
      processedParts,
      messageEmbeddings,
      ai.embeddingModel,
      now,
    );
    return { status: SEGMENT_STATUS.processed, segmentIds };
  } catch (error) {
    await releaseSegment(
      deps.db,
      claimed.id,
      error instanceof Error ? error.message : String(error),
    );
    throw error;
  }
}
