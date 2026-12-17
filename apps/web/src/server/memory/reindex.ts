import {
  and,
  eq,
  isNotNull,
  isNull,
  ne,
  or,
  sql,
  type Column,
} from 'drizzle-orm';
import { chatMessage, chatSegment } from '../db/schema/chat';
import type { MemoryConfig } from './config';
import type { MemoryDb } from './store';
import { SEGMENT_STATUS } from '@/lib/chat/constants';

export type ReindexDeps = {
  db: MemoryDb;
  embedMany: (values: string[]) => Promise<number[][]>;
  embeddingModel: string;
  config: Pick<MemoryConfig, 'processing'>;
  batchSize?: number;
};

const stale = (column: Column, key: string) =>
  or(isNull(column), ne(column, key));

export async function reindexUserEmbeddings(
  deps: ReindexDeps,
  userId: string,
): Promise<{ segments: number; messages: number }> {
  const batchSize = deps.batchSize ?? 64;
  let segments = 0;
  let messages = 0;

  for (;;) {
    const rows = await deps.db
      .select({
        id: chatSegment.id,
        title: chatSegment.title,
        summary: chatSegment.summary,
      })
      .from(chatSegment)
      .where(
        and(
          eq(chatSegment.userId, userId),
          eq(chatSegment.status, SEGMENT_STATUS.processed),
          isNotNull(chatSegment.summary),
          stale(chatSegment.embeddingModel, deps.embeddingModel),
        ),
      )
      .limit(batchSize);
    if (rows.length === 0) break;
    const vectors = await deps.embedMany(
      rows.map((row) => `${row.title ?? ''}\n${row.summary ?? ''}`),
    );
    for (const [index, row] of rows.entries()) {
      await deps.db
        .update(chatSegment)
        .set({
          embedding: vectors[index],
          embeddingModel: deps.embeddingModel,
        })
        .where(eq(chatSegment.id, row.id));
    }
    segments += rows.length;
  }

  for (;;) {
    const rows = await deps.db
      .select({ id: chatMessage.id, text: chatMessage.text })
      .from(chatMessage)
      .innerJoin(chatSegment, eq(chatSegment.id, chatMessage.segmentId))
      .where(
        and(
          eq(chatMessage.userId, userId),
          eq(chatSegment.status, SEGMENT_STATUS.processed),
          eq(chatMessage.isShort, false),
          sql`char_length(trim("chat_message"."text")) >= ${deps.config.processing.minEmbedChars}`,
          stale(chatMessage.embeddingModel, deps.embeddingModel),
        ),
      )
      .limit(batchSize);
    if (rows.length === 0) break;
    const vectors = await deps.embedMany(
      rows.map((row) =>
        row.text.slice(0, deps.config.processing.maxCharsPerMessage),
      ),
    );
    for (const [index, row] of rows.entries()) {
      await deps.db
        .update(chatMessage)
        .set({
          embedding: vectors[index],
          embeddingModel: deps.embeddingModel,
        })
        .where(eq(chatMessage.id, row.id));
    }
    messages += rows.length;
  }

  return { segments, messages };
}
