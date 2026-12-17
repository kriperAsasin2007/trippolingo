import { afterAll, beforeAll, describe, expect, mock, test } from 'bun:test';
import type { LanguageModelV4StreamPart } from '@ai-sdk/provider';
import { simulateReadableStream } from 'ai';
import { MockLanguageModelV4 } from 'ai/test';
import { and, eq, sql } from 'drizzle-orm';
import type { DeferredJobs } from '@/server/jobs/deferred-jobs';

const hasDb = Boolean(process.env.DATABASE_URL);
const REPLY = ['Ciao! ', 'Oggi ', 'parliamo ', 'del ', 'passato ', 'prossimo.'];

let currentUserId: string | null = null;
const afterQueue: { jobs: DeferredJobs; waitFor?: Promise<unknown> }[] = [];

function replyStream(): LanguageModelV4StreamPart[] {
  return [
    { type: 'stream-start', warnings: [] },
    { type: 'text-start', id: 't' },
    ...REPLY.map((delta): LanguageModelV4StreamPart => ({
      type: 'text-delta',
      id: 't',
      delta,
    })),
    { type: 'text-end', id: 't' },
    {
      type: 'finish',
      finishReason: { unified: 'stop', raw: undefined },
      usage: {
        inputTokens: {
          total: 50,
          noCache: 50,
          cacheRead: undefined,
          cacheWrite: undefined,
        },
        outputTokens: { total: 6, text: 6, reasoning: undefined },
      },
    },
  ];
}

const chatModel = new MockLanguageModelV4({
  provider: 'test',
  modelId: 'test-chat',
  doStream: async () => ({
    stream: simulateReadableStream({
      chunks: replyStream(),
      chunkDelayInMs: 20,
    }),
  }),
});

async function drainAfter() {
  while (afterQueue.length > 0) {
    const item = afterQueue.shift();
    if (!item) break;
    if (item.waitFor) await item.waitFor;
    await item.jobs.drain();
  }
}

type SseEvent = { type: string; [key: string]: unknown };

async function readEvents(response: Response): Promise<SseEvent[]> {
  const text = await response.text();
  return text
    .split('\n')
    .filter((line) => line.startsWith('data: ') && !line.includes('[DONE]'))
    .map((line) => JSON.parse(line.slice(6)) as SseEvent);
}

describe.skipIf(!hasDb)('POST /api/chat', async () => {
  const { createMockEmbeddingModel, createMockSmallModel } =
    await import('@/server/agents/shared/models/mock');
  const models = {
    chat: {
      model: chatModel,
      provider: 'mock',
      modelId: 'test-chat',
      source: 'env',
    },
    small: {
      model: createMockSmallModel(),
      provider: 'mock',
      modelId: 'mock-small',
      source: 'env',
    },
    embedding: {
      model: createMockEmbeddingModel(),
      provider: 'mock',
      modelId: 'mock-embedding',
      key: 'mock/mock-embedding',
      dimensions: 1536,
      source: 'env',
    },
  } as const;

  const realResolve = await import('@/server/agents/shared/models/resolve');
  mock.module('@/server/agents/shared/models/resolve', () => ({
    ...realResolve,
    resolveModels: async () => models,
  }));

  mock.module('@/server/dal', () => ({
    getSession: async () => null,
    requirePageSession: async () => {
      throw new Error('not available in tests');
    },
    authedAction: () => async () => ({ ok: false, code: 'UNAUTHENTICATED' }),
    authedRoute:
      (handler: (request: Request, ctx: Record<string, unknown>) => unknown) =>
      async (request: Request, ctx: Record<string, unknown>) =>
        currentUserId
          ? handler(request, { ...ctx, userId: currentUserId, session: {} })
          : new Response(null, { status: 401 }),
  }));

  const { createDeferredJobs } = await import('@/server/jobs/deferred-jobs');
  const { jobHandlers } = await import('@/server/jobs/handlers');
  mock.module('@/server/jobs', () => ({
    createRequestJobs: () =>
      createDeferredJobs({
        handlers: jobHandlers,
        sleep: async () => undefined,
      }),
    runJobsAfterResponse: (jobs: DeferredJobs, waitFor?: Promise<unknown>) => {
      afterQueue.push({ jobs, waitFor });
    },
  }));

  const { POST } = await import('./route');
  const { db } = await import('@/server/db');
  const schema = await import('@/server/db/schema');
  const { createChat } = await import('@/server/chat/mutations');
  const { createRequestJobs } = await import('@/server/jobs');
  const { recall } = await import('@/server/memory/recall');
  const { memoryConfig } = await import('@/server/memory/config');
  const { embedderFor } = await import('@/server/agents/shared/ai-runtime');

  const userId = `test-${crypto.randomUUID()}`;
  const otherUserId = `test-${crypto.randomUUID()}`;
  let chatId = '';
  let otherChatId = '';

  const post = (body: unknown) =>
    POST(
      new Request('http://localhost/api/chat', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      }),
      { params: Promise.resolve({}) },
    );

  beforeAll(async () => {
    for (const id of [userId, otherUserId]) {
      await db.insert(schema.user).values({
        id,
        name: 'Route Test',
        email: `${id}@trippolingo.test`,
      });
    }
    chatId = await createChat(userId);
    otherChatId = await createChat(otherUserId);
    currentUserId = userId;
  });

  afterAll(async () => {
    await db.delete(schema.user).where(eq(schema.user.id, userId));
    await db.delete(schema.user).where(eq(schema.user.id, otherUserId));
  });

  test('rejects a request without plain text', async () => {
    expect((await post({ chatId, text: '   ' })).status).toBe(400);
    expect(
      (await post({ chatId, message: { role: 'user', parts: [] } })).status,
    ).toBe(400);
    expect((await post({ chatId: 'not-a-uuid', text: 'ciao' })).status).toBe(
      400,
    );
  });

  test("does not let a user write to someone else's chat", async () => {
    const response = await post({
      chatId: otherChatId,
      text: 'Ciao, posso entrare?',
    });
    expect(response.status).toBe(404);
  });

  test('without a chatId the first message creates the chat', async () => {
    const text = 'Ciao, cominciamo una chat nuova.';
    const response = await post({ text });
    expect(response.status).toBe(200);
    const events = await readEvents(response);
    await drainAfter();

    const created = events.find((event) => event.type === 'data-chat');
    const newChatId = (created?.data as { id: string } | undefined)?.id;
    expect(newChatId).toBeTruthy();

    const [row] = await db
      .select()
      .from(schema.chat)
      .where(eq(schema.chat.id, newChatId as string));
    expect(row?.userId).toBe(userId);
    expect(row?.title).toBe(text);
    const saved = await db
      .select({ role: schema.chatMessage.role })
      .from(schema.chatMessage)
      .where(eq(schema.chatMessage.chatId, newChatId as string));
    expect(saved.map((message) => message.role).sort()).toEqual([
      'assistant',
      'user',
    ]);

    const again = await readEvents(
      await post({ chatId: newChatId, text: 'E adesso?' }),
    );
    await drainAfter();
    expect(again.some((event) => event.type === 'data-chat')).toBe(false);
  });

  test('streams the reply with statuses and saves both messages', async () => {
    const text =
      'Puoi spiegarmi quando si usa il passato prossimo in italiano?';
    const response = await post({ chatId, text: text });
    expect(response.status).toBe(200);
    const events = await readEvents(response);
    await drainAfter();

    const start = events.find((event) => event.type === 'start');
    const statuses = events
      .filter((event) => event.type === 'data-status')
      .map((event) => (event.data as { label: string }).label);
    const streamed = events
      .filter((event) => event.type === 'text-delta')
      .map((event) => event.delta)
      .join('');
    expect(statuses).toEqual(['Searching earlier lessons…', 'Writing…']);
    expect(streamed).toBe(REPLY.join(''));

    const rows = await db
      .select()
      .from(schema.chatMessage)
      .where(eq(schema.chatMessage.chatId, chatId))
      .orderBy(schema.chatMessage.createdAt);
    expect(rows.map((row) => row.role)).toEqual(['user', 'assistant']);
    expect(rows[0]?.id).toBeTruthy();
    expect(rows[1]?.id).toBe(start?.messageId as string);
    expect(rows[1]?.text).toBe(REPLY.join(''));
    expect(rows[0]?.segmentId).toBe(rows[1]?.segmentId as string);

    const [chatRow] = await db
      .select()
      .from(schema.chat)
      .where(eq(schema.chat.id, chatId));
    expect(chatRow?.title).toBe(text.slice(0, 59).replace(/\s+\S*$/, '') + '…');

    const lastCall = chatModel.doStreamCalls.at(-1);
    const prompt = JSON.stringify(lastCall?.prompt);
    expect(prompt).toContain('passato prossimo');
    expect(lastCall?.prompt.filter((m) => m.role === 'user')).toHaveLength(1);
    expect(prompt).toContain('<message>Puoi spiegarmi');
  });

  test('a short message skips auto-recall', async () => {
    const response = await post({ chatId, text: 'grazie!' });
    const events = await readEvents(response);
    await drainAfter();
    const statuses = events
      .filter((event) => event.type === 'data-status')
      .map((event) => (event.data as { label: string }).label);
    expect(statuses).toEqual(['Writing…']);
    const [shortRow] = await db
      .select()
      .from(schema.chatMessage)
      .where(
        and(
          eq(schema.chatMessage.chatId, chatId),
          eq(schema.chatMessage.text, 'grazie!'),
        ),
      );
    expect(shortRow?.isShort).toBe(true);
  });

  test('still saves the full answer when the client disconnects', async () => {
    const response = await post({
      chatId,
      text: 'E come si forma con i verbi di movimento?',
    });
    const reader = response.body?.getReader();
    await reader?.read();
    await reader?.cancel();
    await drainAfter();
    const rows = await db
      .select()
      .from(schema.chatMessage)
      .where(
        and(
          eq(schema.chatMessage.chatId, chatId),
          eq(schema.chatMessage.role, 'assistant'),
        ),
      );
    expect(rows).toHaveLength(3);
    expect(rows.every((row) => row.text === REPLY.join(''))).toBe(true);
  });

  test('a turn after an idle gap closes the segment, processes it and makes it recallable', async () => {
    await db.execute(
      sql`update chat_message set created_at = created_at - interval '3 hours' where chat_id = ${chatId}`,
    );
    await readEvents(
      await post({
        chatId,
        text: 'Ciao di nuovo! Oggi parliamo di musica italiana.',
      }),
    );
    await drainAfter();

    const [segment] = await db
      .select()
      .from(schema.chatSegment)
      .where(eq(schema.chatSegment.chatId, chatId))
      .orderBy(schema.chatSegment.startedAt);
    expect(segment?.status).toBe('processed');
    expect(segment?.title).toBeTruthy();
    expect(segment?.summary).toContain('Summary (mock)');
    expect(segment?.embeddingModel).toBe('mock/mock-embedding');

    const embedded = await db
      .select({
        text: schema.chatMessage.text,
        isShort: schema.chatMessage.isShort,
      })
      .from(schema.chatMessage)
      .where(
        and(
          eq(schema.chatMessage.chatId, chatId),
          eq(schema.chatMessage.embeddingModel, 'mock/mock-embedding'),
        ),
      );
    expect(embedded.length).toBeGreaterThan(0);
    expect(embedded.some((row) => row.isShort)).toBe(false);

    const embedder = embedderFor(models as never);
    const found = await recall(db, memoryConfig, {
      userId,
      chatId,
      query: 'quando si usa il passato prossimo',
      embed: embedder.one,
      embeddingModel: embedder.key,
      mode: 'tool',
    });
    expect(found.segments[0]?.segmentId).toBe(segment?.id as string);

    const stranger = await recall(db, memoryConfig, {
      userId: otherUserId,
      chatId: otherChatId,
      query: 'quando si usa il passato prossimo',
      embed: embedder.one,
      embeddingModel: embedder.key,
      mode: 'tool',
    });
    expect(stranger.segments).toHaveLength(0);

    const jobs = createRequestJobs();
    await jobs.enqueue('chat.segment', { userId, chatId });
    await (jobs as DeferredJobs).drain();
    const [unchanged] = await db
      .select({ attempts: schema.chatSegment.attempts })
      .from(schema.chatSegment)
      .where(eq(schema.chatSegment.id, segment?.id as string));
    expect(unchanged?.attempts).toBe(1);
  });
});
