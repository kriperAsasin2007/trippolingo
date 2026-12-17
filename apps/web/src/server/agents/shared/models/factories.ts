import { createAnthropic } from '@ai-sdk/anthropic';
import { createGoogleGenerativeAI } from '@ai-sdk/google';
import { createOpenAI } from '@ai-sdk/openai';
import { createGateway, type EmbeddingModel, type LanguageModel } from 'ai';
import type { AiProviderId } from '../../../../env/schema';
import {
  createMockChatModel,
  createMockEmbeddingModel,
  createMockSmallModel,
} from './mock';

type ModelRole = 'chat' | 'small';

type LanguageModelFactory = (
  apiKey: string,
  modelId: string,
  role: ModelRole,
) => LanguageModel;

type EmbeddingModelFactory = (
  apiKey: string,
  modelId: string,
  dimensions: number,
) => EmbeddingModel;

const LANGUAGE_MODEL_FACTORIES: Record<AiProviderId, LanguageModelFactory> = {
  gateway: (apiKey, modelId) =>
    createGateway({ apiKey }).languageModel(modelId),
  openai: (apiKey, modelId) => createOpenAI({ apiKey }).languageModel(modelId),
  anthropic: (apiKey, modelId) =>
    createAnthropic({ apiKey }).languageModel(modelId),
  google: (apiKey, modelId) =>
    createGoogleGenerativeAI({ apiKey }).languageModel(modelId),
  mock: (_apiKey, modelId, role) =>
    role === 'chat'
      ? createMockChatModel(modelId)
      : createMockSmallModel(modelId),
};

const EMBEDDING_MODEL_FACTORIES: Partial<
  Record<AiProviderId, EmbeddingModelFactory>
> = {
  gateway: (apiKey, modelId) =>
    createGateway({ apiKey }).embeddingModel(modelId),
  openai: (apiKey, modelId) => createOpenAI({ apiKey }).embeddingModel(modelId),
  google: (apiKey, modelId) =>
    createGoogleGenerativeAI({ apiKey }).embeddingModel(modelId),
  mock: (_apiKey, modelId, dimensions) =>
    createMockEmbeddingModel(modelId, dimensions),
};

export function createLanguageModel(
  provider: AiProviderId,
  apiKey: string,
  modelId: string,
  role: ModelRole,
): LanguageModel {
  return LANGUAGE_MODEL_FACTORIES[provider](apiKey, modelId, role);
}

export function createEmbeddingModel(
  provider: AiProviderId,
  apiKey: string,
  modelId: string,
  dimensions: number,
): EmbeddingModel {
  const factory = EMBEDDING_MODEL_FACTORIES[provider];
  if (!factory) throw new Error(`${provider} has no embedding models.`);
  return factory(apiKey, modelId, dimensions);
}

export function embeddingModelKey(
  provider: AiProviderId,
  modelId: string,
): string {
  return provider === 'gateway' ? modelId : `${provider}/${modelId}`;
}
