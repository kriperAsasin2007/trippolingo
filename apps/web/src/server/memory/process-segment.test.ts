import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { asc, eq } from 'drizzle-orm';

const hasDb = Boolean(process.env.DATABASE_URL);

describe.skipIf(!hasDb)('processSegment', async () => {
  const { db } = await import('@/server/db');
  const schema = await import('@/server/db/schema');
  const { createChat, saveMessage } = await import('@/server/chat/mutations');
  const { segmentChat } = await import('./segment-chat');
  const { processSegment } = await import('./process-segment');
  const { hashEmbedding } = await import('./hash-embedding');
  const { memoryConfig } = await import('./config');

  const userId = `test-${crypto.randomUUID()}`;
  let chatId = '';
  const start = Date.UTC(2026, 11, 1, 10, 0);

  const texts = [
    'Vorrei ordinare un cappuccino e un cornetto al bar, per favore.',
    'Perfetto! Al bar si dice anche "un caffè macchiato" se vuoi poco latte.',
    'Adesso parliamo del treno: come compro un biglietto per Firenze?',
    'Chiedi "un biglietto di andata e ritorno per Firenze" alla biglietteria.',
  ];

  beforeAll(async () => {
    await db.insert(schema.user).values({
      id: userId,
      name: 'Process Test',
      email: `${userId}@trippolingo.test`,
    });
    chatId = await createChat(userId);
    for (const [index, text] of texts.entries()) {
      await saveMessage({
        userId,
        chatId,
        role: index % 2 ? 'assistant' : 'user',
        parts: [{ type: 'text', text }],
        text,
        at: new Date(start + index * 60_000),
      });
    }
  });

  afterAll(async () => {
    await db.delete(schema.user).where(eq(schema.user.id, userId));
  });

  const splittingAi = async () => ({
    summarize: async () => [
      { startIndex: 0, title: 'Al bar', summary: 'Ordering coffee.' },
      { startIndex: 2, title: 'In treno', summary: 'Train tickets.' },
    ],
    embedMany: async (values: string[]) =>
      values.map((value) => hashEmbedding(value, 1536)),
    embeddingModel: 'test/hash',
  });
  let segmentId = '';

  test('the segment job groups new messages into one open segment', async () => {
    const closed = await segmentChat(
      { db, config: memoryConfig },
      { userId, chatId },
    );
    expect(closed).toEqual([]);
    const rows = await db
      .select({ segmentId: schema.chatMessage.segmentId })
      .from(schema.chatMessage)
      .where(eq(schema.chatMessage.chatId, chatId));
    segmentId = rows[0]?.segmentId ?? '';
    expect(segmentId).toBeTruthy();
    expect(rows.every((row) => row.segmentId === segmentId)).toBe(true);
  });

  test('an idle gap closes the segment, and processing saves a split as two segments', async () => {
    const later = 'Ciao di nuovo! Oggi vorrei parlare di musica italiana.';
    await saveMessage({
      userId,
      chatId,
      role: 'user',
      parts: [{ type: 'text', text: later }],
      text: later,
      at: new Date(start + 3 * 60 * 60_000),
    });
    const closed = await segmentChat(
      { db, config: memoryConfig },
      { userId, chatId },
    );
    expect(closed).toEqual([segmentId]);
    const result = await processSegment(
      { db, config: memoryConfig, ai: splittingAi },
      segmentId,
    );
    expect(result.status).toBe('processed');
    const ids = result.status === 'processed' ? result.segmentIds : [];
    expect(ids).toHaveLength(2);
    expect(ids[0]).toBe(segmentId);

    const segments = await db
      .select({
        id: schema.chatSegment.id,
        status: schema.chatSegment.status,
        title: schema.chatSegment.title,
        embeddingModel: schema.chatSegment.embeddingModel,
      })
      .from(schema.chatSegment)
      .where(eq(schema.chatSegment.chatId, chatId))
      .orderBy(asc(schema.chatSegment.startedAt));
    expect(segments.map((segment) => segment.title)).toEqual([
      'Al bar',
      'In treno',
      null,
    ]);
    expect(segments.map((segment) => segment.status)).toEqual([
      'processed',
      'processed',
      'open',
    ]);

    const messages = await db
      .select({
        segmentId: schema.chatMessage.segmentId,
        embeddingModel: schema.chatMessage.embeddingModel,
      })
      .from(schema.chatMessage)
      .where(eq(schema.chatMessage.chatId, chatId))
      .orderBy(asc(schema.chatMessage.createdAt));
    const [s0, s1, s2, s3, next] = messages;
    expect([s0, s1, s2, s3].map((message) => message?.segmentId)).toEqual([
      ids[0],
      ids[0],
      ids[1],
      ids[1],
    ]);
    expect(next?.segmentId).toBeTruthy();
    expect(ids).not.toContain(next?.segmentId);
    expect(
      [s0, s1, s2, s3].every((m) => m?.embeddingModel === 'test/hash'),
    ).toBe(true);
  });

  test('a second run of the same job does nothing', async () => {
    const again = await processSegment(
      {
        db,
        config: memoryConfig,
        ai: async () => {
          throw new Error('should not be called');
        },
      },
      segmentId,
    );
    expect(again.status).toBe('skipped');
  });
});
