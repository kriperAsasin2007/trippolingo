import { sql } from 'drizzle-orm';
import {
  boolean,
  customType,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  vector,
} from 'drizzle-orm/pg-core';
import type { ChatMessagePart } from '../../../lib/chat/message';
import { user } from './auth';
import {
  MESSAGE_ROLES,
  SEGMENT_STATUS,
  SEGMENT_STATUSES,
} from '@/lib/chat/constants';

export const EMBEDDING_DIMENSIONS = 1536;

const tsvector = customType<{ data: string }>({
  dataType: () => 'tsvector',
});

const uuidv7Id = () =>
  uuid('id')
    .primaryKey()
    .default(sql`uuidv7()`);

export const messageRole = pgEnum('message_role', MESSAGE_ROLES);

export const segmentStatus = pgEnum('segment_status', SEGMENT_STATUSES);

export const chat = pgTable(
  'chat',
  {
    id: uuidv7Id(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    title: text('title'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
    lastMessageAt: timestamp('last_message_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index('chat_user_last_message_idx').on(t.userId, t.lastMessageAt.desc()),
  ],
);

export const chatSegment = pgTable(
  'chat_segment',
  {
    id: uuidv7Id(),
    chatId: uuid('chat_id')
      .notNull()
      .references(() => chat.id, { onDelete: 'cascade' }),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    status: segmentStatus('status').notNull().default(SEGMENT_STATUS.open),
    startMessageId: uuid('start_message_id'),
    endMessageId: uuid('end_message_id'),
    title: text('title'),
    summary: text('summary'),
    embedding: vector('embedding', { dimensions: EMBEDDING_DIMENSIONS }),
    embeddingModel: text('embedding_model'),
    tokenCount: integer('token_count').notNull().default(0),
    startedAt: timestamp('started_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    endedAt: timestamp('ended_at', { withTimezone: true }),
    claimedAt: timestamp('claimed_at', { withTimezone: true }),
    processedAt: timestamp('processed_at', { withTimezone: true }),
    attempts: integer('attempts').notNull().default(0),
    lastError: text('last_error'),
    search: tsvector('search').generatedAlwaysAs(
      sql`to_tsvector('simple', coalesce(title, '') || ' ' || coalesce(summary, ''))`,
    ),
  },
  (t) => [
    uniqueIndex('chat_segment_one_open_idx')
      .on(t.chatId)
      .where(sql`${t.status} = ${sql.raw(`'${SEGMENT_STATUS.open}'`)}`),
    index('chat_segment_user_chat_started_idx').on(
      t.userId,
      t.chatId,
      t.startedAt,
    ),
    index('chat_segment_embedding_idx').using(
      'hnsw',
      t.embedding.op('vector_cosine_ops'),
    ),
    index('chat_segment_search_idx').using('gin', t.search),
  ],
);

export const chatMessage = pgTable(
  'chat_message',
  {
    id: uuidv7Id(),
    chatId: uuid('chat_id')
      .notNull()
      .references(() => chat.id, { onDelete: 'cascade' }),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    segmentId: uuid('segment_id').references(() => chatSegment.id, {
      onDelete: 'set null',
    }),
    role: messageRole('role').notNull(),
    parts: jsonb('parts').$type<ChatMessagePart[]>().notNull(),
    text: text('text').notNull(),
    tokenCount: integer('token_count').notNull(),
    isShort: boolean('is_short').notNull().default(false),
    embedding: vector('embedding', { dimensions: EMBEDDING_DIMENSIONS }),
    embeddingModel: text('embedding_model'),
    search: tsvector('search').generatedAlwaysAs(
      sql`to_tsvector('simple', text)`,
    ),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index('chat_message_chat_created_idx').on(t.chatId, t.createdAt),
    index('chat_message_segment_idx').on(t.segmentId),
    index('chat_message_user_idx').on(t.userId),
    index('chat_message_embedding_idx').using(
      'hnsw',
      t.embedding.op('vector_cosine_ops'),
    ),
    index('chat_message_search_idx').using('gin', t.search),
  ],
);
