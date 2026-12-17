import { embed, embedMany } from 'ai';
import { memoryConfig } from '../../memory/config';
import type { MemoryAi } from '../../memory/process-segment';
import { summarizeSegment } from '../segment-summarizer/agent';
import type { ResolvedModels } from './models/types';

export function embedderFor(models: ResolvedModels) {
  const { model, dimensions } = models.embedding;
  return {
    key: models.embedding.key,
    one: async (value: string) =>
      (await embed({ model, value, dimensions })).embedding,
    many: async (values: string[]) =>
      values.length === 0
        ? []
        : (
            await embedMany({
              model,
              values,
              dimensions,
              maxParallelCalls: memoryConfig.processing.embedMaxParallelCalls,
            })
          ).embeddings,
  };
}

export function memoryAiFor(models: ResolvedModels): MemoryAi {
  const embedder = embedderFor(models);
  return {
    summarize: (messages) => summarizeSegment(models.small.model, messages),
    embedMany: embedder.many,
    embeddingModel: embedder.key,
  };
}
