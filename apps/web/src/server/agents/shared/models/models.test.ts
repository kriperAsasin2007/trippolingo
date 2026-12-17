import { describe, expect, test } from 'bun:test';
import { decryptSecret, encryptSecret, keyHint } from './credentials';
import { resolveModelsFrom, type ModelEnv } from './resolve';
import { AiConfigError } from './types';

const secret = Buffer.alloc(32, 7).toString('base64');

describe('credentials', () => {
  test('round-trips and never stores the key in clear', () => {
    const encrypted = encryptSecret('sk-test-1234567890', secret);
    expect(encrypted).not.toContain('sk-test');
    expect(decryptSecret(encrypted, secret)).toBe('sk-test-1234567890');
  });

  test('rejects a tampered payload', () => {
    const encrypted = encryptSecret('sk-test-1234567890', secret);
    const parts = encrypted.split(':');
    parts[3] = Buffer.from('tampered').toString('base64');
    expect(() => decryptSecret(parts.join(':'), secret)).toThrow();
  });

  test('hints show only the last 4 characters', () => {
    expect(keyHint('sk-abcdef9876')).toBe('••••9876');
  });
});

const env: ModelEnv = {
  NODE_ENV: 'test',
  AI_CHAT_PROVIDER: 'gateway',
  AI_EMBEDDING_PROVIDER: 'gateway',
  AI_CHAT_MODEL: 'openai/gpt-5.5',
  AI_SMALL_MODEL: undefined,
  AI_EMBEDDING_MODEL: undefined,
  AI_GATEWAY_API_KEY: 'gw-key',
  OPENAI_API_KEY: undefined,
  ANTHROPIC_API_KEY: undefined,
  GOOGLE_GENERATIVE_AI_API_KEY: undefined,
};

describe('resolveModelsFrom', () => {
  test('falls back to the app defaults from env', () => {
    const models = resolveModelsFrom(
      { chatProvider: null, embeddingProvider: null, keys: {} },
      env,
    );
    expect(models.chat).toMatchObject({
      provider: 'gateway',
      modelId: 'openai/gpt-5.5',
      source: 'env',
    });
    expect(models.small.modelId).toBe('anthropic/claude-haiku-5-5');
    expect(models.embedding.key).toBe('openai/text-embedding-3-small');
    expect(models.embedding.dimensions).toBe(1536);
  });

  test('uses the user provider and key first, ignoring env model overrides', () => {
    const models = resolveModelsFrom(
      {
        chatProvider: 'anthropic',
        embeddingProvider: 'openai',
        keys: { anthropic: 'sk-ant', openai: 'sk-oa' },
      },
      env,
    );
    expect(models.chat).toMatchObject({
      provider: 'anthropic',
      modelId: 'claude-sonnet-5-5',
      source: 'user',
    });
    expect(models.embedding.key).toBe('openai/text-embedding-3-small');
  });

  test('does not silently fall back when the user key is missing', () => {
    expect(() =>
      resolveModelsFrom(
        { chatProvider: 'openai', embeddingProvider: null, keys: {} },
        env,
      ),
    ).toThrow(AiConfigError);
  });

  test('refuses a provider without embeddings for embeddings', () => {
    expect(() =>
      resolveModelsFrom(
        {
          chatProvider: null,
          embeddingProvider: 'anthropic',
          keys: { anthropic: 'sk-ant' },
        },
        env,
      ),
    ).toThrow(/does not offer embeddings/);
  });

  test('reports when nothing is configured', () => {
    expect(() =>
      resolveModelsFrom(
        { chatProvider: null, embeddingProvider: null, keys: {} },
        { ...env, AI_CHAT_PROVIDER: undefined },
      ),
    ).toThrow(/No AI provider/);
  });

  test('the mock provider is never available in production', () => {
    expect(() =>
      resolveModelsFrom(
        { chatProvider: null, embeddingProvider: null, keys: {} },
        {
          ...env,
          NODE_ENV: 'production',
          AI_CHAT_PROVIDER: 'mock',
          AI_EMBEDDING_PROVIDER: 'mock',
        },
      ),
    ).toThrow(AiConfigError);
  });
});
