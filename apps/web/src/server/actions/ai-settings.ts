'use server';

import { and, eq } from 'drizzle-orm';
import { z } from 'zod';
import { fail, ok } from '@/lib/action-result';
import { USER_AI_PROVIDERS, type AiSettingsDto } from '@/lib/ai-settings';
import { serverEnv } from '@/env/server';
import { supportsEmbeddings } from '@/server/agents/shared/models/catalog';
import {
  encryptSecret,
  keyHint,
} from '@/server/agents/shared/models/credentials';
import { embeddingModelKey } from '@/server/agents/shared/models/factories';
import { PROVIDERS } from '@/server/agents/shared/models/catalog';
import { authedAction } from '@/server/dal';
import { db } from '@/server/db';
import { userAiSettings, userProviderCredential } from '@/server/db/schema';
import { createRequestJobs, runJobsAfterResponse } from '@/server/jobs';
import { getAiSettings } from '@/server/queries/ai-settings';

const providerSchema = z.enum(USER_AI_PROVIDERS);

export const loadAiSettingsAction = authedAction(
  z.object({}),
  async (_input, { userId }) => ok<AiSettingsDto>(await getAiSettings(userId)),
);

export const saveProviderKeyAction = authedAction(
  z.object({
    provider: providerSchema,
    apiKey: z
      .string()
      .trim()
      .min(8, 'That key looks too short.')
      .max(500, 'That key looks too long.')
      .regex(/^\S+$/, 'Keys cannot contain spaces.'),
  }),
  async ({ provider, apiKey }, { userId }) => {
    const encryptedKey = encryptSecret(apiKey, serverEnv.AI_KEYS_SECRET);
    const hint = keyHint(apiKey);
    await db
      .insert(userProviderCredential)
      .values({ userId, provider, encryptedKey, keyHint: hint })
      .onConflictDoUpdate({
        target: [
          userProviderCredential.userId,
          userProviderCredential.provider,
        ],
        set: { encryptedKey, keyHint: hint, updatedAt: new Date() },
      });
    return ok<AiSettingsDto>(await getAiSettings(userId));
  },
);

async function currentEmbeddingKey(userId: string): Promise<string | null> {
  const [settings] = await db
    .select({ embeddingProvider: userAiSettings.embeddingProvider })
    .from(userAiSettings)
    .where(eq(userAiSettings.userId, userId))
    .limit(1);
  const provider =
    settings?.embeddingProvider ?? serverEnv.AI_EMBEDDING_PROVIDER ?? null;
  if (!provider) return null;
  const modelId =
    (!settings?.embeddingProvider && serverEnv.AI_EMBEDDING_MODEL) ||
    PROVIDERS[provider].models.embedding;
  return modelId ? embeddingModelKey(provider, modelId) : null;
}

function reindexIfChanged(
  userId: string,
  before: string | null,
  after: string | null,
) {
  if (!after || before === after) return;
  const jobs = createRequestJobs();
  void jobs.enqueue('embeddings.reindex', { userId });
  runJobsAfterResponse(jobs);
}

export const deleteProviderKeyAction = authedAction(
  z.object({ provider: providerSchema }),
  async ({ provider }, { userId }) => {
    const before = await currentEmbeddingKey(userId);
    await db.transaction(async (tx) => {
      await tx
        .delete(userProviderCredential)
        .where(
          and(
            eq(userProviderCredential.userId, userId),
            eq(userProviderCredential.provider, provider),
          ),
        );
      const [settings] = await tx
        .select()
        .from(userAiSettings)
        .where(eq(userAiSettings.userId, userId))
        .limit(1);
      if (!settings) return;
      await tx
        .update(userAiSettings)
        .set({
          chatProvider:
            settings.chatProvider === provider ? null : settings.chatProvider,
          embeddingProvider:
            settings.embeddingProvider === provider
              ? null
              : settings.embeddingProvider,
        })
        .where(eq(userAiSettings.userId, userId));
    });
    reindexIfChanged(userId, before, await currentEmbeddingKey(userId));
    return ok<AiSettingsDto>(await getAiSettings(userId));
  },
);

export const updateAiProvidersAction = authedAction(
  z.object({
    chatProvider: providerSchema.nullable(),
    embeddingProvider: providerSchema.nullable(),
  }),
  async ({ chatProvider, embeddingProvider }, { userId }) => {
    if (embeddingProvider && !supportsEmbeddings(embeddingProvider)) {
      return fail(
        'INVALID',
        `${PROVIDERS[embeddingProvider].label} does not offer embeddings.`,
      );
    }
    const saved = await db
      .select({ provider: userProviderCredential.provider })
      .from(userProviderCredential)
      .where(eq(userProviderCredential.userId, userId));
    const hasKey = (provider: string | null) =>
      provider === null || saved.some((row) => row.provider === provider);
    if (!hasKey(chatProvider) || !hasKey(embeddingProvider)) {
      return fail('INVALID', 'Add an API key for that provider first.');
    }
    const before = await currentEmbeddingKey(userId);
    await db
      .insert(userAiSettings)
      .values({ userId, chatProvider, embeddingProvider })
      .onConflictDoUpdate({
        target: userAiSettings.userId,
        set: { chatProvider, embeddingProvider },
      });
    reindexIfChanged(userId, before, await currentEmbeddingKey(userId));
    return ok<AiSettingsDto>(await getAiSettings(userId));
  },
);
