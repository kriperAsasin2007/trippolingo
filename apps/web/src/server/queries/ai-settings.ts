import 'server-only';
import { eq } from 'drizzle-orm';
import {
  USER_AI_PROVIDERS,
  type AiSettingsDto,
  type UserAiProvider,
} from '@/lib/ai-settings';
import { serverEnv } from '@/env/server';
import type { AiProviderId } from '@/env/schema';
import {
  PROVIDERS,
  supportsEmbeddings,
} from '@/server/agents/shared/models/catalog';
import { db } from '@/server/db';
import { userAiSettings, userProviderCredential } from '@/server/db/schema';

function isUserProvider(value: AiProviderId | null): value is UserAiProvider {
  return (
    value !== null && (USER_AI_PROVIDERS as readonly string[]).includes(value)
  );
}

function appDefaultLabel(provider: AiProviderId | undefined): string | null {
  return provider ? PROVIDERS[provider].label : null;
}

export async function getAiSettings(userId: string): Promise<AiSettingsDto> {
  const [settings, keys] = await Promise.all([
    db
      .select()
      .from(userAiSettings)
      .where(eq(userAiSettings.userId, userId))
      .limit(1)
      .then((rows) => rows[0]),
    db
      .select({
        provider: userProviderCredential.provider,
        hint: userProviderCredential.keyHint,
        updatedAt: userProviderCredential.updatedAt,
      })
      .from(userProviderCredential)
      .where(eq(userProviderCredential.userId, userId)),
  ]);

  return {
    providers: USER_AI_PROVIDERS.map((id) => ({
      id,
      label: PROVIDERS[id].label,
      keyLabel: PROVIDERS[id].keyLabel,
      keyPlaceholder: PROVIDERS[id].keyPlaceholder,
      supportsEmbeddings: supportsEmbeddings(id),
      chatModel: PROVIDERS[id].models.chat,
      embeddingModel: PROVIDERS[id].models.embedding,
    })),
    keys: keys.flatMap((key) =>
      isUserProvider(key.provider)
        ? [
            {
              provider: key.provider,
              hint: key.hint,
              updatedAt: key.updatedAt.toISOString(),
            },
          ]
        : [],
    ),
    chatProvider: isUserProvider(settings?.chatProvider ?? null)
      ? (settings?.chatProvider as UserAiProvider)
      : null,
    embeddingProvider: isUserProvider(settings?.embeddingProvider ?? null)
      ? (settings?.embeddingProvider as UserAiProvider)
      : null,
    appDefault: {
      chat: appDefaultLabel(serverEnv.AI_CHAT_PROVIDER),
      embedding: appDefaultLabel(serverEnv.AI_EMBEDDING_PROVIDER),
    },
  };
}
