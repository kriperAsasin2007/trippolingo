import type { AiProviderId } from '../../../../env/schema';

export type ModelRole = 'chat' | 'small' | 'embedding';

export type ProviderInfo = {
  id: AiProviderId;
  label: string;
  keyLabel: string;
  keyPlaceholder: string;
  userSelectable: boolean;
  models: {
    chat: string;
    small: string;
    embedding: string | null;
  };
};

export const PROVIDERS: Record<AiProviderId, ProviderInfo> = {
  gateway: {
    id: 'gateway',
    label: 'Vercel AI Gateway',
    keyLabel: 'AI Gateway API key',
    keyPlaceholder: 'vck_…',
    userSelectable: true,
    models: {
      chat: 'anthropic/claude-sonnet-5-5',
      small: 'anthropic/claude-haiku-5-5',
      embedding: 'openai/text-embedding-3-small',
    },
  },
  openai: {
    id: 'openai',
    label: 'OpenAI',
    keyLabel: 'OpenAI API key',
    keyPlaceholder: 'sk-…',
    userSelectable: true,
    models: {
      chat: 'gpt-5.5',
      small: 'gpt-5.4-mini',
      embedding: 'text-embedding-3-small',
    },
  },
  anthropic: {
    id: 'anthropic',
    label: 'Anthropic',
    keyLabel: 'Anthropic API key',
    keyPlaceholder: 'sk-ant-…',
    userSelectable: true,
    models: {
      chat: 'claude-sonnet-5-5',
      small: 'claude-haiku-5-5',
      embedding: null,
    },
  },
  google: {
    id: 'google',
    label: 'Google Gemini',
    keyLabel: 'Gemini API key',
    keyPlaceholder: 'AIza…',
    userSelectable: true,
    models: {
      chat: 'gemini-3.5-flash',
      small: 'gemini-3.5-flash-lite',
      embedding: 'gemini-embedding-001',
    },
  },
  mock: {
    id: 'mock',
    label: 'Mock (dev only)',
    keyLabel: '',
    keyPlaceholder: '',
    userSelectable: false,
    models: {
      chat: 'mock-chat',
      small: 'mock-small',
      embedding: 'mock-embedding',
    },
  },
};

export const USER_SELECTABLE_PROVIDERS = Object.values(PROVIDERS).filter(
  (provider) => provider.userSelectable,
);

export function supportsEmbeddings(provider: AiProviderId): boolean {
  return PROVIDERS[provider].models.embedding !== null;
}
