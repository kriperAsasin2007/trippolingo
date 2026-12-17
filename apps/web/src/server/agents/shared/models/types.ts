import type { EmbeddingModel, LanguageModel } from 'ai';
import type { AiProviderId } from '../../../../env/schema';

export type ModelSource = 'user' | 'env';

export type ResolvedLanguageModel = {
  model: LanguageModel;
  provider: AiProviderId;
  modelId: string;
  source: ModelSource;
};

export type ResolvedEmbeddingModel = {
  model: EmbeddingModel;
  provider: AiProviderId;
  modelId: string;
  key: string;
  dimensions: number;
  source: ModelSource;
};

export type ResolvedModels = {
  chat: ResolvedLanguageModel;
  small: ResolvedLanguageModel;
  embedding: ResolvedEmbeddingModel;
};

export type AiConfigErrorCode =
  'NOT_CONFIGURED' | 'MISSING_USER_KEY' | 'NO_EMBEDDINGS' | 'BAD_STORED_KEY';

export class AiConfigError extends Error {
  constructor(
    readonly code: AiConfigErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'AiConfigError';
  }
}
