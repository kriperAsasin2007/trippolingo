import 'server-only';
import {
  APICallError,
  consumeStream,
  createUIMessageStream,
  createUIMessageStreamResponse,
  toUIMessageStream,
} from 'ai';
import { eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import {
  textOfParts,
  type ChatRequest,
  type ChatUIMessage,
} from '@/lib/chat/message';
import { DEFAULT_PREFERENCES } from '@/lib/dto';
import { serverEnv } from '@/env/server';
import { embedderFor } from '@/server/agents/shared/ai-runtime';
import { PROVIDERS } from '@/server/agents/shared/models/catalog';
import { resolveModels } from '@/server/agents/shared/models/resolve';
import {
  AiConfigError,
  type ResolvedModels,
} from '@/server/agents/shared/models/types';
import type { AgentContext } from '@/server/agents/shared/types';
import { createTutorAgent } from '@/server/agents/tutor/agent';
import { buildTutorPrompt } from '@/server/agents/tutor/prompts/build';
import { db } from '@/server/db';
import { userPreferences } from '@/server/db/schema';
import type { DeferredJobs } from '@/server/jobs/deferred-jobs';
import { memoryConfig } from '@/server/memory/config';
import { buildRecallQuery } from '@/server/memory/query';
import { recall } from '@/server/memory/recall';
import { getMessagesBefore, reserveMessageId } from '@/server/memory/store';
import { estimateTokens } from '@/server/memory/tokens';
import type { RecalledSegment, StoredMessage } from '@/server/memory/types';
import { createChat, saveMessage, type SavedMessage } from './mutations';
import { getChat } from './queries';
import { MESSAGE_ROLE, TURN_STATUS } from '@/lib/chat/constants';

const RETRY_WINDOW_MS = 10 * 60_000;

export type ChatTurnDeps = {
  resolveModels: (userId: string) => Promise<ResolvedModels>;
  jobs: DeferredJobs;
  runAfter: (jobs: DeferredJobs, waitFor: Promise<unknown>) => void;
  now?: () => Date;
};

export function defaultResolveModels(userId: string) {
  return resolveModels({ db, env: serverEnv }, userId);
}

function jsonError(status: number, code: string, message: string) {
  return NextResponse.json({ ok: false, code, message }, { status });
}

export function describeAiError(
  error: unknown,
  models?: ResolvedModels,
): string {
  if (error instanceof AiConfigError) return error.message;
  if (APICallError.isInstance(error)) {
    const provider = models
      ? PROVIDERS[models.chat.provider].label
      : 'The AI provider';
    if (error.statusCode === 401 || error.statusCode === 403) {
      const whose =
        models?.chat.source === 'user' ? 'your' : "the app's default";
      return `${provider} rejected ${whose} API key. Check it in Settings.`;
    }
    if (error.statusCode === 429) {
      return `${provider} is rate limiting requests. Try again in a moment.`;
    }
    return `${provider} returned an error (${error.statusCode ?? 'network'}). Try again.`;
  }
  return 'Something went wrong while writing the answer. Try again.';
}

async function loadPreferences(userId: string) {
  const [row] = await db
    .select({
      nativeLanguage: userPreferences.nativeLanguage,
      targetLanguage: userPreferences.targetLanguage,
    })
    .from(userPreferences)
    .where(eq(userPreferences.userId, userId))
    .limit(1);
  return row ?? DEFAULT_PREFERENCES;
}

function findRetriedMessage(
  history: StoredMessage[],
  text: string,
  at: Date,
): SavedMessage | null {
  const last = history.at(-1);
  if (
    last?.role !== MESSAGE_ROLE.user ||
    last.text !== text ||
    at.getTime() - last.createdAt.getTime() >= RETRY_WINDOW_MS
  ) {
    return null;
  }
  return last;
}

async function autoRecall(
  userId: string,
  chatId: string,
  text: string,
  history: StoredMessage[],
  excludeSegmentIds: string[],
  models: ResolvedModels,
): Promise<RecalledSegment[]> {
  const embedder = embedderFor(models);
  try {
    const { segments } = await recall(db, memoryConfig, {
      userId,
      chatId,
      query: buildRecallQuery(text, history.slice(-2), memoryConfig),
      keywords: text,
      embed: embedder.one,
      embeddingModel: embedder.key,
      mode: 'auto',
      excludeSegmentIds,
    });
    return segments;
  } catch (error) {
    console.error('[chat] auto-recall failed', error);
    return [];
  }
}

export async function handleChatTurn(
  userId: string,
  request: ChatRequest,
  deps: ChatTurnDeps,
): Promise<Response> {
  const now = deps.now ?? (() => new Date());
  const { text } = request;

  const existing = request.chatId
    ? await getChat(userId, request.chatId)
    : null;
  if (request.chatId && !existing) {
    return jsonError(404, 'NOT_FOUND', 'Chat not found.');
  }

  let models: ResolvedModels;
  try {
    models = await deps.resolveModels(userId);
  } catch (error) {
    if (error instanceof AiConfigError) {
      return jsonError(409, `AI_${error.code}`, error.message);
    }
    throw error;
  }

  const chatId = existing?.id ?? (await createChat(userId));
  const userAt = now();
  const messagesWindow = await getMessagesBefore(
    db,
    userId,
    chatId,
    userAt,
    memoryConfig.context.recentTurns * 2 + 1,
  );
  const saved =
    findRetriedMessage(messagesWindow, text, userAt) ??
    (await saveMessage({
      userId,
      chatId,
      role: MESSAGE_ROLE.user,
      parts: [{ type: 'text', text }],
      text,
      at: userAt,
      setTitleFrom: existing?.title ? undefined : text,
    }));
  const history = messagesWindow.filter((message) => message.id !== saved.id);
  const segmentsInWindow = [
    ...new Set(
      history.flatMap((message) =>
        message.segmentId ? [message.segmentId] : [],
      ),
    ),
  ];
  const assistantId = await reserveMessageId(db);

  const assistantSaved = Promise.withResolvers<void>();
  deps.runAfter(deps.jobs, assistantSaved.promise);

  const stream = createUIMessageStream<ChatUIMessage>({
    execute: async ({ writer }) => {
      writer.write({ type: 'start', messageId: assistantId });
      if (!existing) {
        writer.write({
          type: 'data-chat',
          data: { id: chatId },
          transient: true,
        });
      }
      const status = (label: string) =>
        writer.write({
          type: 'data-status',
          id: 'status',
          data: { label },
          transient: true,
        });

      const preferences = await loadPreferences(userId);

      let recalled: RecalledSegment[] = [];
      if (!saved.isShort) {
        status(TURN_STATUS.searching);
        recalled = await autoRecall(
          userId,
          chatId,
          text,
          history,
          segmentsInWindow,
          models,
        );
      }

      const prompt = buildTutorPrompt({
        ...preferences,
        now: userAt,
        message: text,
        currentChatId: chatId,
        recent: history,
        recalled,
        countTokens: (value) => estimateTokens(value, memoryConfig),
        config: memoryConfig,
      });

      status(TURN_STATUS.writing);
      const ctx: AgentContext = {
        userId,
        chatId,
        excludeSegmentIds: segmentsInWindow,
        db,
        models,
        status,
      };
      const agent = createTutorAgent(ctx, prompt.system);
      const result = await agent.stream({ messages: prompt.messages });
      writer.merge(
        toUIMessageStream({
          stream: result.stream,
          sendStart: false,
          sendReasoning: false,
          onError: (error) => describeAiError(error, models),
        }),
      );
    },
    onError: (error) => describeAiError(error, models),
    onEnd: async ({ responseMessage }) => {
      try {
        const parts = responseMessage.parts.filter(
          (part) => part.type !== 'step-start',
        );
        const responseText = textOfParts(parts);
        if (parts.length === 0 && !responseText) return;
        await saveMessage({
          id: assistantId,
          userId,
          chatId,
          role: MESSAGE_ROLE.assistant,
          parts,
          text: responseText,
          at: now(),
        });
      } catch (error) {
        console.error('[chat] could not save assistant message', error);
      } finally {
        await deps.jobs.enqueue('chat.segment', { userId, chatId });
        assistantSaved.resolve();
      }
    },
  });

  return createUIMessageStreamResponse({
    stream,
    consumeSseStream: ({ stream: sseStream }) => {
      void consumeStream({ stream: sseStream });
    },
  });
}
