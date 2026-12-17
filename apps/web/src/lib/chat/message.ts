import type { UIMessage } from 'ai';
import { z } from 'zod';
import { CONVERSATION_ROLES } from '@/lib/chat/constants';

export const MAX_USER_MESSAGE_CHARS = 8000;

export const recallInputSchema = z.object({
  query: z
    .string()
    .min(1)
    .max(500)
    .describe('What to look for in earlier conversations, in plain words.'),
  segmentId: z
    .uuid()
    .optional()
    .describe(
      'Restrict the search to one earlier segment, by the id shown in recalled memory.',
    ),
});

export const recallOutputSchema = z.object({
  results: z.array(
    z.object({
      segmentId: z.string(),
      chatId: z.string(),
      title: z.string().nullable(),
      startedAt: z.string(),
      mode: z.enum(['messages', 'summary']),
      summary: z.string().nullable(),
      messages: z.array(
        z.object({
          role: z.enum(CONVERSATION_ROLES),
          text: z.string(),
          createdAt: z.string(),
        }),
      ),
    }),
  ),
});

export type RecallInput = z.infer<typeof recallInputSchema>;
export type RecallOutput = z.infer<typeof recallOutputSchema>;

export type ChatMessageMetadata = {
  createdAt?: string;
};

export type ChatDataParts = {
  status: { label: string };
  chat: { id: string };
};

export type ChatTools = {
  recall: { input: RecallInput; output: RecallOutput };
};

export type ChatUIMessage = UIMessage<
  ChatMessageMetadata,
  ChatDataParts,
  ChatTools
>;

export type ChatMessagePart = ChatUIMessage['parts'][number];

export const chatRequestSchema = z.object({
  chatId: z.uuid().optional(),
  text: z.string().trim().min(1).max(MAX_USER_MESSAGE_CHARS),
});

export type ChatRequest = z.infer<typeof chatRequestSchema>;

export function textOfParts(parts: readonly { type: string }[]): string {
  return parts
    .flatMap((part) =>
      part.type === 'text' && 'text' in part && typeof part.text === 'string'
        ? [part.text]
        : [],
    )
    .join('\n')
    .trim();
}
