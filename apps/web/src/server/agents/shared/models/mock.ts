import type {
  EmbeddingModelV4,
  LanguageModelV4,
  LanguageModelV4CallOptions,
  LanguageModelV4StreamPart,
} from '@ai-sdk/provider';
import { simulateReadableStream } from 'ai';
import { MockEmbeddingModelV4, MockLanguageModelV4 } from 'ai/test';
import { hashEmbedding } from '../../../memory/hash-embedding';
import { unescapeXml } from '../prompts/xml';
import { MESSAGE_ROLE } from '@/lib/chat/constants';

const usage = (input: number, output: number) => ({
  inputTokens: {
    total: input,
    noCache: input,
    cacheRead: undefined,
    cacheWrite: undefined,
  },
  outputTokens: { total: output, text: output, reasoning: undefined },
});

function messageOf(text: string): string {
  const match = /<message>([\s\S]*)<\/message>\s*$/.exec(text);
  return match?.[1] ? unescapeXml(match[1]) : text;
}

function lastUserText(options: LanguageModelV4CallOptions): string {
  for (let i = options.prompt.length - 1; i >= 0; i -= 1) {
    const message = options.prompt[i];
    if (message?.role !== MESSAGE_ROLE.user) continue;
    return message.content
      .flatMap((part) => (part.type === 'text' ? [part.text] : []))
      .join(' ');
  }
  return '';
}

export function mockReplyFor(input: string): string {
  const userText = messageOf(input);
  const echo = userText.length > 120 ? `${userText.slice(0, 117)}…` : userText;
  return `**Mock tutor:** you said “${echo}”. Prova a rispondere in italiano!`;
}

function streamText(text: string): LanguageModelV4StreamPart[] {
  const words = text.split(/(?<= )/);
  return [
    { type: 'stream-start', warnings: [] },
    { type: 'text-start', id: 't1' },
    ...words.map((delta): LanguageModelV4StreamPart => ({
      type: 'text-delta',
      id: 't1',
      delta,
    })),
    { type: 'text-end', id: 't1' },
    {
      type: 'finish',
      finishReason: { unified: 'stop', raw: undefined },
      usage: usage(10, words.length),
    },
  ];
}

export function createMockChatModel(modelId = 'mock-chat'): LanguageModelV4 {
  return new MockLanguageModelV4({
    provider: 'mock',
    modelId,
    doStream: async (options) => ({
      stream: simulateReadableStream({
        chunks: streamText(mockReplyFor(lastUserText(options))),
        initialDelayInMs: 50,
        chunkDelayInMs: 15,
      }),
    }),
    doGenerate: async (options) => ({
      content: [{ type: 'text', text: mockReplyFor(lastUserText(options)) }],
      finishReason: { unified: 'stop', raw: undefined },
      usage: usage(10, 10),
      warnings: [],
    }),
  });
}

export function createMockSmallModel(modelId = 'mock-small'): LanguageModelV4 {
  return new MockLanguageModelV4({
    provider: 'mock',
    modelId,
    doGenerate: async (options) => {
      const text = lastUserText(options);
      const firstMessage = /<message index="0"[^>]*>([^<]*)<\/message>/.exec(
        text,
      )?.[1];
      const title = unescapeXml(firstMessage ?? '')
        .split(/\s+/)
        .slice(0, 6)
        .join(' ');
      const output = {
        parts: [
          {
            startIndex: 0,
            title: title || 'Conversation',
            summary: `Summary (mock): ${text.slice(0, 400)}`,
          },
        ],
      };
      return {
        content: [{ type: 'text', text: JSON.stringify(output) }],
        finishReason: { unified: 'stop', raw: undefined },
        usage: usage(10, 10),
        warnings: [],
      };
    },
  });
}

export function createMockEmbeddingModel(
  modelId = 'mock-embedding',
  dimensions = 1536,
): EmbeddingModelV4 {
  return new MockEmbeddingModelV4({
    provider: 'mock',
    modelId,
    maxEmbeddingsPerCall: 128,
    doEmbed: async ({ values }) => ({
      embeddings: values.map((value) => hashEmbedding(value, dimensions)),
      usage: { tokens: values.join(' ').length },
      warnings: [],
    }),
  });
}
