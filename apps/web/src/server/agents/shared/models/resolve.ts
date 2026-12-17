import { and, eq } from 'drizzle-orm';
import type { AiProviderId, ServerEnv } from '../../../../env/schema';
import type { Db } from '../../../db';
import { userAiSettings, userProviderCredential } from '../../../db/schema/ai';
import { EMBEDDING_DIMENSIONS } from '../../../db/schema/chat';
import { PROVIDERS, supportsEmbeddings } from './catalog';
import { decryptSecret } from './credentials';
import {
  createEmbeddingModel,
  createLanguageModel,
  embeddingModelKey,
} from './factories';
import {
  AiConfigError,
  type ModelSource,
  type ResolvedEmbeddingModel,
  type ResolvedModels,
} from './types';

export type UserAiConfig = {
  chatProvider: AiProviderId | null;
  embeddingProvider: AiProviderId | null;
  keys: Partial<Record<AiProviderId, string>>;
};

export type ModelEnv = Pick<
  ServerEnv,
  | 'NODE_ENV'
  | 'AI_CHAT_PROVIDER'
  | 'AI_EMBEDDING_PROVIDER'
  | 'AI_CHAT_MODEL'
  | 'AI_SMALL_MODEL'
  | 'AI_EMBEDDING_MODEL'
  | 'AI_GATEWAY_API_KEY'
  | 'OPENAI_API_KEY'
  | 'ANTHROPIC_API_KEY'
  | 'GOOGLE_GENERATIVE_AI_API_KEY'
>;

const ENV_KEYS: Record<AiProviderId, (env: ModelEnv) => string | undefined> = {
  gateway: (env) => env.AI_GATEWAY_API_KEY,
  openai: (env) => env.OPENAI_API_KEY,
  anthropic: (env) => env.ANTHROPIC_API_KEY,
  google: (env) => env.GOOGLE_GENERATIVE_AI_API_KEY,
  mock: (env) => (env.NODE_ENV === 'production' ? undefined : 'mock'),
};

function envKey(env: ModelEnv, provider: AiProviderId): string | undefined {
  return ENV_KEYS[provider](env);
}

type Choice = {
  provider: AiProviderId;
  apiKey: string;
  source: ModelSource;
};

function choose(
  role: 'chat' | 'embedding',
  userProvider: AiProviderId | null,
  envProvider: AiProviderId | undefined,
  config: UserAiConfig,
  env: ModelEnv,
): Choice {
  const label = role === 'chat' ? 'chat' : 'embeddings';
  if (userProvider) {
    const apiKey = config.keys[userProvider];
    if (!apiKey) {
      throw new AiConfigError(
        'MISSING_USER_KEY',
        `You chose ${PROVIDERS[userProvider].label} for ${label} but have not added its API key. Add it in Settings.`,
      );
    }
    return { provider: userProvider, apiKey, source: 'user' };
  }
  if (!envProvider) {
    throw new AiConfigError(
      'NOT_CONFIGURED',
      `No AI provider is configured for ${label}. Add your own key in Settings.`,
    );
  }
  const apiKey = envKey(env, envProvider);
  if (!apiKey) {
    throw new AiConfigError(
      'NOT_CONFIGURED',
      `The app's default ${PROVIDERS[envProvider].label} provider has no API key. Add your own key in Settings.`,
    );
  }
  return { provider: envProvider, apiKey, source: 'env' };
}

export function resolveModelsFrom(
  config: UserAiConfig,
  env: ModelEnv,
): ResolvedModels {
  const chatChoice = choose(
    'chat',
    config.chatProvider,
    env.AI_CHAT_PROVIDER,
    config,
    env,
  );
  const embeddingChoice = choose(
    'embedding',
    config.embeddingProvider,
    env.AI_EMBEDDING_PROVIDER,
    config,
    env,
  );
  if (!supportsEmbeddings(embeddingChoice.provider)) {
    throw new AiConfigError(
      'NO_EMBEDDINGS',
      `${PROVIDERS[embeddingChoice.provider].label} does not offer embeddings. Choose another embeddings provider in Settings.`,
    );
  }

  const chatDefaults = PROVIDERS[chatChoice.provider].models;
  const chatOverride = chatChoice.source === 'env';
  const chatModelId = (chatOverride && env.AI_CHAT_MODEL) || chatDefaults.chat;
  const smallModelId =
    (chatOverride && env.AI_SMALL_MODEL) || chatDefaults.small;
  const embeddingModelId =
    (embeddingChoice.source === 'env' && env.AI_EMBEDDING_MODEL) ||
    (PROVIDERS[embeddingChoice.provider].models.embedding as string);

  const embedding: ResolvedEmbeddingModel = {
    model: createEmbeddingModel(
      embeddingChoice.provider,
      embeddingChoice.apiKey,
      embeddingModelId,
      EMBEDDING_DIMENSIONS,
    ),
    provider: embeddingChoice.provider,
    modelId: embeddingModelId,
    key: embeddingModelKey(embeddingChoice.provider, embeddingModelId),
    dimensions: EMBEDDING_DIMENSIONS,
    source: embeddingChoice.source,
  };

  return {
    chat: {
      model: createLanguageModel(
        chatChoice.provider,
        chatChoice.apiKey,
        chatModelId,
        'chat',
      ),
      provider: chatChoice.provider,
      modelId: chatModelId,
      source: chatChoice.source,
    },
    small: {
      model: createLanguageModel(
        chatChoice.provider,
        chatChoice.apiKey,
        smallModelId,
        'small',
      ),
      provider: chatChoice.provider,
      modelId: smallModelId,
      source: chatChoice.source,
    },
    embedding,
  };
}

export type ModelsDeps = {
  db: Db;
  env: ModelEnv & { AI_KEYS_SECRET: string };
};

export async function loadUserAiConfig(
  { db, env }: ModelsDeps,
  userId: string,
): Promise<UserAiConfig> {
  const [settings] = await db
    .select()
    .from(userAiSettings)
    .where(eq(userAiSettings.userId, userId))
    .limit(1);
  const wanted = [settings?.chatProvider, settings?.embeddingProvider].filter(
    (provider): provider is AiProviderId => Boolean(provider),
  );
  const keys: UserAiConfig['keys'] = {};
  for (const provider of new Set(wanted)) {
    const [row] = await db
      .select({ encryptedKey: userProviderCredential.encryptedKey })
      .from(userProviderCredential)
      .where(
        and(
          eq(userProviderCredential.userId, userId),
          eq(userProviderCredential.provider, provider),
        ),
      )
      .limit(1);
    if (!row) continue;
    try {
      keys[provider] = decryptSecret(row.encryptedKey, env.AI_KEYS_SECRET);
    } catch {
      throw new AiConfigError(
        'BAD_STORED_KEY',
        `Your saved ${PROVIDERS[provider].label} key could not be read. Save it again in Settings.`,
      );
    }
  }
  return {
    chatProvider: settings?.chatProvider ?? null,
    embeddingProvider: settings?.embeddingProvider ?? null,
    keys,
  };
}

export async function resolveModels(
  deps: ModelsDeps,
  userId: string,
): Promise<ResolvedModels> {
  return resolveModelsFrom(await loadUserAiConfig(deps, userId), deps.env);
}
