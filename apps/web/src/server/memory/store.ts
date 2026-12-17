import {
  and,
  asc,
  cosineDistance,
  desc,
  eq,
  inArray,
  isNotNull,
  isNull,
  lt,
  lte,
  notInArray,
  or,
  sql,
} from 'drizzle-orm';
import type { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core';
import { chatMessage, chatSegment } from '../db/schema/chat';
import type { MemoryConfig } from './config';
import type { PlannedSegment, UnsegmentedMessage } from './segments';
import type {
  LoadedSegment,
  OpenSegment,
  SearchHit,
  StoredMessage,
} from './types';
import {
  MESSAGE_ROLE,
  SEGMENT_STATUS,
  type MessageRole,
} from '@/lib/chat/constants';

export type MemoryDb = PgDatabase<PgQueryResultHKT, Record<string, unknown>>;

const messageColumns = {
  id: chatMessage.id,
  chatId: chatMessage.chatId,
  segmentId: chatMessage.segmentId,
  role: chatMessage.role,
  text: chatMessage.text,
  tokenCount: chatMessage.tokenCount,
  isShort: chatMessage.isShort,
  createdAt: chatMessage.createdAt,
};

type MessageRow = Omit<StoredMessage, 'role'> & {
  role: MessageRole;
};

function toStored(rows: MessageRow[]): StoredMessage[] {
  return rows.flatMap((row) =>
    row.role === MESSAGE_ROLE.system ? [] : [{ ...row, role: row.role }],
  );
}

export async function getOpenSegment(
  db: MemoryDb,
  userId: string,
  chatId: string,
): Promise<OpenSegment | null> {
  const [row] = await db
    .select({
      id: chatSegment.id,
      chatId: chatSegment.chatId,
      userId: chatSegment.userId,
      tokenCount: chatSegment.tokenCount,
      startedAt: chatSegment.startedAt,
      lastMessageAt:
        sql<Date | null>`(select max(m.created_at) from chat_message m where m.segment_id = "chat_segment"."id")`.mapWith(
          (value) => (value ? new Date(value) : null),
        ),
    })
    .from(chatSegment)
    .where(
      and(
        eq(chatSegment.userId, userId),
        eq(chatSegment.chatId, chatId),
        eq(chatSegment.status, SEGMENT_STATUS.open),
      ),
    )
    .limit(1);
  return row ?? null;
}

export async function lockChat(db: MemoryDb, chatId: string): Promise<void> {
  await db.execute(
    sql`select pg_advisory_xact_lock(hashtextextended(${`chat-segment:${chatId}`}, 0))`,
  );
}

export async function getUnsegmentedMessages(
  db: MemoryDb,
  userId: string,
  chatId: string,
): Promise<UnsegmentedMessage[]> {
  const rows = await db
    .select({
      id: chatMessage.id,
      role: chatMessage.role,
      tokenCount: chatMessage.tokenCount,
      isShort: chatMessage.isShort,
      createdAt: chatMessage.createdAt,
    })
    .from(chatMessage)
    .where(
      and(
        eq(chatMessage.userId, userId),
        eq(chatMessage.chatId, chatId),
        isNull(chatMessage.segmentId),
      ),
    )
    .orderBy(asc(chatMessage.createdAt), asc(chatMessage.id));
  return rows.flatMap((row) =>
    row.role === MESSAGE_ROLE.system ? [] : [{ ...row, role: row.role }],
  );
}

export async function applySegmentPlan(
  db: MemoryDb,
  userId: string,
  chatId: string,
  plan: PlannedSegment[],
): Promise<string[]> {
  const valuesOf = (segment: PlannedSegment) => ({
    status: segment.closed ? SEGMENT_STATUS.closed : SEGMENT_STATUS.open,
    tokenCount: segment.tokenCount,
    endedAt: segment.endedAt,
  });
  const existing = plan.find((segment) => segment.segmentId !== null);
  const created = plan.filter((segment) => segment.segmentId === null);

  if (existing) {
    const segment = existing;
    await db
      .update(chatSegment)
      .set({
        ...valuesOf(segment),
        startMessageId: sql`coalesce(${chatSegment.startMessageId}, ${segment.messageIds[0] ?? null}::uuid)`,
        endMessageId: sql`coalesce(${segment.messageIds.at(-1) ?? null}::uuid, ${chatSegment.endMessageId})`,
      })
      .where(
        and(
          eq(chatSegment.id, segment.segmentId as string),
          eq(chatSegment.userId, userId),
          eq(chatSegment.status, SEGMENT_STATUS.open),
        ),
      );
  }

  const inserted =
    created.length > 0
      ? await db
          .insert(chatSegment)
          .values(
            created.map((segment) => ({
              ...valuesOf(segment),
              userId,
              chatId,
              startedAt: segment.startedAt,
              startMessageId: segment.messageIds[0] ?? null,
              endMessageId: segment.messageIds.at(-1) ?? null,
            })),
          )
          .returning({
            id: chatSegment.id,
            startMessageId: chatSegment.startMessageId,
          })
      : [];
  const idByStart = new Map(
    inserted.map((row) => [row.startMessageId, row.id]),
  );

  const saved = plan.map((segment) => {
    const id =
      segment.segmentId ?? idByStart.get(segment.messageIds[0] ?? null);
    if (!id) throw new Error('Could not save segment.');
    return { id, segment };
  });
  const rows = saved.flatMap(({ id, segment }) =>
    segment.messageIds.map(
      (messageId) => sql`(${messageId}::uuid, ${id}::uuid)`,
    ),
  );
  if (rows.length > 0) {
    await db.execute(sql`
      update chat_message as m set segment_id = v.segment_id
      from (values ${sql.join(rows, sql`, `)}) as v(id, segment_id)
      where m.id = v.id and m.user_id = ${userId} and m.segment_id is null
    `);
  }
  return saved.flatMap(({ id, segment }) => (segment.closed ? [id] : []));
}

export async function getSegmentMessages(
  db: MemoryDb,
  userId: string,
  segmentId: string,
): Promise<StoredMessage[]> {
  const rows = await db
    .select(messageColumns)
    .from(chatMessage)
    .where(
      and(eq(chatMessage.userId, userId), eq(chatMessage.segmentId, segmentId)),
    )
    .orderBy(asc(chatMessage.createdAt), asc(chatMessage.id));
  return toStored(rows);
}

export async function getMessagesBefore(
  db: MemoryDb,
  userId: string,
  chatId: string,
  before: Date,
  limit: number,
): Promise<StoredMessage[]> {
  const rows = await db
    .select(messageColumns)
    .from(chatMessage)
    .where(
      and(
        eq(chatMessage.userId, userId),
        eq(chatMessage.chatId, chatId),
        lt(chatMessage.createdAt, before),
      ),
    )
    .orderBy(desc(chatMessage.createdAt), desc(chatMessage.id))
    .limit(limit);
  return toStored(rows.reverse());
}

export type SearchScope = {
  userId: string;
  chatId?: string;
  segmentId?: string;
  excludeSegmentIds: string[];
  embeddingModel: string;
  efSearch: number;
};

function messageScope(scope: SearchScope) {
  return and(
    eq(chatMessage.userId, scope.userId),
    isNotNull(chatMessage.segmentId),
    scope.chatId ? eq(chatMessage.chatId, scope.chatId) : undefined,
    scope.segmentId ? eq(chatMessage.segmentId, scope.segmentId) : undefined,
    scope.excludeSegmentIds.length > 0
      ? notInArray(chatMessage.segmentId, scope.excludeSegmentIds)
      : undefined,
  );
}

function segmentScope(scope: SearchScope) {
  return and(
    eq(chatSegment.userId, scope.userId),
    eq(chatSegment.status, SEGMENT_STATUS.processed),
    scope.chatId ? eq(chatSegment.chatId, scope.chatId) : undefined,
    scope.segmentId ? eq(chatSegment.id, scope.segmentId) : undefined,
    scope.excludeSegmentIds.length > 0
      ? notInArray(chatSegment.id, scope.excludeSegmentIds)
      : undefined,
  );
}

async function withEfSearch<T>(
  db: MemoryDb,
  efSearch: number,
  run: (tx: MemoryDb) => Promise<T>,
): Promise<T> {
  return db.transaction(async (tx) => {
    await tx.execute(
      sql.raw(`SET LOCAL hnsw.ef_search = ${Math.floor(efSearch)}`),
    );
    return run(tx);
  });
}

export async function searchMessagesByVector(
  db: MemoryDb,
  scope: SearchScope,
  embedding: number[],
  limit: number,
): Promise<SearchHit[]> {
  const distance = cosineDistance(chatMessage.embedding, embedding);
  const rows = await withEfSearch(db, scope.efSearch, (tx) =>
    tx
      .select({
        messageId: chatMessage.id,
        segmentId: chatMessage.segmentId,
        distance: sql<number>`${distance}`.mapWith(Number),
      })
      .from(chatMessage)
      .where(
        and(
          messageScope(scope),
          isNotNull(chatMessage.embedding),
          eq(chatMessage.embeddingModel, scope.embeddingModel),
        ),
      )
      .orderBy(distance)
      .limit(limit),
  );
  return rows.flatMap((row) =>
    row.segmentId
      ? [
          {
            segmentId: row.segmentId,
            messageId: row.messageId,
            similarity: 1 - row.distance,
          },
        ]
      : [],
  );
}

export async function searchSegmentsByVector(
  db: MemoryDb,
  scope: SearchScope,
  embedding: number[],
  limit: number,
): Promise<SearchHit[]> {
  const distance = cosineDistance(chatSegment.embedding, embedding);
  const rows = await withEfSearch(db, scope.efSearch, (tx) =>
    tx
      .select({
        segmentId: chatSegment.id,
        distance: sql<number>`${distance}`.mapWith(Number),
      })
      .from(chatSegment)
      .where(
        and(
          segmentScope(scope),
          isNotNull(chatSegment.embedding),
          eq(chatSegment.embeddingModel, scope.embeddingModel),
        ),
      )
      .orderBy(distance)
      .limit(limit),
  );
  return rows.map((row) => ({
    segmentId: row.segmentId,
    similarity: 1 - row.distance,
  }));
}

function anyOf(terms: string[]) {
  return sql`to_tsquery('simple', ${terms.join(' | ')})`;
}

function similarityTo(
  column: typeof chatMessage.embedding | typeof chatSegment.embedding,
  modelColumn:
    typeof chatMessage.embeddingModel | typeof chatSegment.embeddingModel,
  embedding: number[],
  embeddingModel: string,
) {
  return sql<
    number | null
  >`case when ${modelColumn} = ${embeddingModel} then 1 - (${cosineDistance(column, embedding)}) end`.mapWith(
    (value) => (value === null ? null : Number(value)),
  );
}

export async function searchMessagesByText(
  db: MemoryDb,
  scope: SearchScope,
  terms: string[],
  embedding: number[],
  limit: number,
): Promise<SearchHit[]> {
  if (terms.length === 0) return [];
  const query = anyOf(terms);
  const rows = await db
    .select({
      messageId: chatMessage.id,
      segmentId: chatMessage.segmentId,
      similarity: similarityTo(
        chatMessage.embedding,
        chatMessage.embeddingModel,
        embedding,
        scope.embeddingModel,
      ),
    })
    .from(chatMessage)
    .where(and(messageScope(scope), sql`${chatMessage.search} @@ ${query}`))
    .orderBy(desc(sql`ts_rank_cd(${chatMessage.search}, ${query})`))
    .limit(limit);
  return rows.flatMap((row) =>
    row.segmentId
      ? [
          {
            segmentId: row.segmentId,
            messageId: row.messageId,
            similarity: row.similarity ?? undefined,
          },
        ]
      : [],
  );
}

export async function searchSegmentsByText(
  db: MemoryDb,
  scope: SearchScope,
  terms: string[],
  embedding: number[],
  limit: number,
): Promise<SearchHit[]> {
  if (terms.length === 0) return [];
  const query = anyOf(terms);
  const rows = await db
    .select({
      segmentId: chatSegment.id,
      similarity: similarityTo(
        chatSegment.embedding,
        chatSegment.embeddingModel,
        embedding,
        scope.embeddingModel,
      ),
    })
    .from(chatSegment)
    .where(and(segmentScope(scope), sql`${chatSegment.search} @@ ${query}`))
    .orderBy(desc(sql`ts_rank_cd(${chatSegment.search}, ${query})`))
    .limit(limit);
  return rows.map((row) => ({
    segmentId: row.segmentId,
    similarity: row.similarity ?? undefined,
  }));
}

export async function reserveMessageId(db: MemoryDb): Promise<string> {
  const [row] = await db
    .select({ id: sql<string>`uuidv7()` })
    .from(sql`(values (1)) as one(x)`);
  if (!row) throw new Error('Could not reserve a message id.');
  return row.id;
}

export async function loadSegments(
  db: MemoryDb,
  userId: string,
  segmentIds: string[],
): Promise<Map<string, LoadedSegment>> {
  const result = new Map<string, LoadedSegment>();
  if (segmentIds.length === 0) return result;
  const segments = await db
    .select({
      id: chatSegment.id,
      chatId: chatSegment.chatId,
      title: chatSegment.title,
      summary: chatSegment.summary,
      startedAt: chatSegment.startedAt,
      tokenCount: chatSegment.tokenCount,
    })
    .from(chatSegment)
    .where(
      and(eq(chatSegment.userId, userId), inArray(chatSegment.id, segmentIds)),
    );
  const messages = toStored(
    await db
      .select(messageColumns)
      .from(chatMessage)
      .where(
        and(
          eq(chatMessage.userId, userId),
          inArray(chatMessage.segmentId, segmentIds),
        ),
      )
      .orderBy(asc(chatMessage.createdAt), asc(chatMessage.id)),
  );
  for (const segment of segments) {
    result.set(segment.id, {
      ...segment,
      messages: messages.filter((message) => message.segmentId === segment.id),
    });
  }
  return result;
}

export type ClaimedSegment = {
  id: string;
  chatId: string;
  userId: string;
  startedAt: Date;
  endedAt: Date | null;
  attempts: number;
};

export async function claimSegment(
  db: MemoryDb,
  segmentId: string,
  now: Date,
  processing: Pick<
    MemoryConfig['processing'],
    'staleClaimMinutes' | 'maxAttempts'
  >,
): Promise<ClaimedSegment | null> {
  const staleBefore = new Date(
    now.getTime() - processing.staleClaimMinutes * 60_000,
  );
  const [claimed] = await db
    .update(chatSegment)
    .set({
      status: SEGMENT_STATUS.processing,
      claimedAt: now,
      attempts: sql`${chatSegment.attempts} + 1`,
    })
    .where(
      and(
        eq(chatSegment.id, segmentId),
        lt(chatSegment.attempts, processing.maxAttempts),
        or(
          eq(chatSegment.status, SEGMENT_STATUS.closed),
          and(
            eq(chatSegment.status, SEGMENT_STATUS.processing),
            lte(chatSegment.claimedAt, staleBefore),
          ),
        ),
      ),
    )
    .returning({
      id: chatSegment.id,
      chatId: chatSegment.chatId,
      userId: chatSegment.userId,
      startedAt: chatSegment.startedAt,
      endedAt: chatSegment.endedAt,
      attempts: chatSegment.attempts,
    });
  return claimed ?? null;
}

export async function releaseSegment(
  db: MemoryDb,
  segmentId: string,
  error: string,
): Promise<void> {
  await db
    .update(chatSegment)
    .set({
      status: SEGMENT_STATUS.closed,
      claimedAt: null,
      lastError: error.slice(0, 2000),
    })
    .where(
      and(
        eq(chatSegment.id, segmentId),
        eq(chatSegment.status, SEGMENT_STATUS.processing),
      ),
    );
}

export type ProcessedPart = {
  segmentId: string | null;
  messageIds: string[];
  title: string;
  summary: string;
  embedding: number[];
  tokenCount: number;
  startedAt: Date;
  endedAt: Date;
};

function vectorLiteral(embedding: number[] | undefined) {
  return embedding ? JSON.stringify(embedding) : null;
}

export async function saveProcessedSegment(
  db: MemoryDb,
  claimed: ClaimedSegment,
  parts: ProcessedPart[],
  messageEmbeddings: Map<string, number[]>,
  embeddingModel: string,
  now: Date,
): Promise<string[]> {
  const valuesOf = (part: ProcessedPart) => ({
    status: SEGMENT_STATUS.processed,
    title: part.title,
    summary: part.summary,
    embedding: part.embedding,
    embeddingModel,
    tokenCount: part.tokenCount,
    startMessageId: part.messageIds[0] ?? null,
    endMessageId: part.messageIds.at(-1) ?? null,
    startedAt: part.startedAt,
    endedAt: part.endedAt,
    processedAt: now,
    claimedAt: null,
    lastError: null,
  });
  const [first, ...rest] = parts;

  return db.transaction(async (tx) => {
    const updated = await tx
      .update(chatSegment)
      .set(
        first
          ? valuesOf(first)
          : {
              status: SEGMENT_STATUS.processed,
              processedAt: now,
              claimedAt: null,
            },
      )
      .where(
        and(
          eq(chatSegment.id, claimed.id),
          eq(chatSegment.status, SEGMENT_STATUS.processing),
        ),
      )
      .returning({ id: chatSegment.id });
    if (updated.length === 0) {
      throw new Error('Segment claim was lost before saving.');
    }

    const inserted =
      rest.length > 0
        ? await tx
            .insert(chatSegment)
            .values(
              rest.map((part) => ({
                ...valuesOf(part),
                chatId: claimed.chatId,
                userId: claimed.userId,
              })),
            )
            .returning({
              id: chatSegment.id,
              startMessageId: chatSegment.startMessageId,
            })
        : [];
    const idByStart = new Map(
      inserted.map((row) => [row.startMessageId, row.id]),
    );
    const ids = [
      claimed.id,
      ...rest.map((part) => {
        const id = idByStart.get(part.messageIds[0] ?? null);
        if (!id) throw new Error('Could not save segment.');
        return id;
      }),
    ];

    const rows = parts.flatMap((part, index) =>
      part.messageIds.map(
        (messageId) =>
          sql`(${messageId}::uuid, ${ids[index]}::uuid, ${vectorLiteral(messageEmbeddings.get(messageId))}::vector)`,
      ),
    );
    if (rows.length > 0) {
      await tx.execute(sql`
        update chat_message as m set
          segment_id = v.segment_id,
          embedding = coalesce(v.embedding, m.embedding),
          embedding_model = case when v.embedding is null then m.embedding_model else ${embeddingModel} end
        from (values ${sql.join(rows, sql`, `)}) as v(id, segment_id, embedding)
        where m.id = v.id and m.user_id = ${claimed.userId}
      `);
    }
    return ids;
  });
}
