export const USER_AI_PROVIDERS = [
  'gateway',
  'openai',
  'anthropic',
  'google',
] as const;

export type UserAiProvider = (typeof USER_AI_PROVIDERS)[number];

export type AiProviderOptionDto = {
  id: UserAiProvider;
  label: string;
  keyLabel: string;
  keyPlaceholder: string;
  supportsEmbeddings: boolean;
  chatModel: string;
  embeddingModel: string | null;
};

export type AiSettingsDto = {
  providers: AiProviderOptionDto[];
  keys: { provider: UserAiProvider; hint: string; updatedAt: string }[];
  chatProvider: UserAiProvider | null;
  embeddingProvider: UserAiProvider | null;
  appDefault: {
    chat: string | null;
    embedding: string | null;
  };
};
