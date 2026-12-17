import { tool, type Tool } from 'ai';
import {
  recallInputSchema,
  recallOutputSchema,
  type RecallInput,
  type RecallOutput,
} from '../../../../lib/chat/message';
import { memoryConfig } from '../../../memory/config';
import { recall } from '../../../memory/recall';
import { embedderFor } from '../ai-runtime';
import type { AgentContext } from '../types';
import { TURN_STATUS } from '@/lib/chat/constants';

export type RecallTool = Tool<RecallInput, RecallOutput>;

export function createRecallTool(ctx: AgentContext): RecallTool {
  const embedder = embedderFor(ctx.models);
  return tool({
    description:
      'Search this learner’s earlier conversations. Use it when the learner refers to something from before that is not in the current context. Pass segmentId to read one recalled segment in full.',
    inputSchema: recallInputSchema,
    outputSchema: recallOutputSchema,
    execute: async ({ query, segmentId }): Promise<RecallOutput> => {
      ctx.status(TURN_STATUS.searching);
      const { segments } = await recall(ctx.db, memoryConfig, {
        userId: ctx.userId,
        chatId: ctx.chatId,
        query,
        segmentId,
        excludeSegmentIds: ctx.excludeSegmentIds,
        embed: embedder.one,
        embeddingModel: embedder.key,
        mode: 'tool',
      });
      ctx.status(TURN_STATUS.writing);
      return {
        results: segments.map((segment) => ({
          segmentId: segment.segmentId,
          chatId: segment.chatId,
          title: segment.title,
          startedAt: segment.startedAt.toISOString(),
          mode: segment.mode,
          summary: segment.summary,
          messages: segment.messages.map((message) => ({
            role: message.role,
            text: message.text,
            createdAt: message.createdAt.toISOString(),
          })),
        })),
      };
    },
  });
}
