import { z } from 'zod';

export const AI_PROVIDER_IDS = [
  'gateway',
  'openai',
  'anthropic',
  'google',
  'mock',
] as const;
export type AiProviderId = (typeof AI_PROVIDER_IDS)[number];

const emptyToUndefined = (value: unknown) =>
  typeof value === 'string' && value.trim() === '' ? undefined : value;

const required = <T extends z.ZodType>(schema: T) =>
  z.preprocess(emptyToUndefined, schema);

const optional = <T extends z.ZodType>(schema: T) =>
  z.preprocess(emptyToUndefined, schema.optional());

export const serverEnvSchema = z
  .object({
    NODE_ENV: optional(z.enum(['development', 'test', 'production'])),
    DATABASE_URL: required(
      z.url({
        protocol: /^postgres(ql)?$/,
        error: 'must be a postgres:// URL',
      }),
    ),
    BETTER_AUTH_SECRET: required(
      z.string().min(32, 'must be at least 32 characters'),
    ),
    BETTER_AUTH_URL: required(z.url()),
    GOOGLE_CLIENT_ID: optional(z.string()),
    GOOGLE_CLIENT_SECRET: optional(z.string()),
    AI_CHAT_PROVIDER: optional(z.enum(AI_PROVIDER_IDS)),
    AI_EMBEDDING_PROVIDER: optional(z.enum(AI_PROVIDER_IDS)),
    AI_CHAT_MODEL: optional(z.string()),
    AI_SMALL_MODEL: optional(z.string()),
    AI_EMBEDDING_MODEL: optional(z.string()),
    AI_GATEWAY_API_KEY: optional(z.string()),
    OPENAI_API_KEY: optional(z.string()),
    ANTHROPIC_API_KEY: optional(z.string()),
    GOOGLE_GENERATIVE_AI_API_KEY: optional(z.string()),
    AI_KEYS_SECRET: required(
      z
        .base64()
        .refine(
          (value) => Buffer.from(value, 'base64').length === 32,
          'must be 32 bytes, base64-encoded',
        ),
    ),
  })
  .refine(
    (env) =>
      Boolean(env.GOOGLE_CLIENT_ID) === Boolean(env.GOOGLE_CLIENT_SECRET),
    {
      path: ['GOOGLE_CLIENT_SECRET'],
      message:
        'GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET must be set together (or both left empty)',
    },
  );

export const clientEnvSchema = z.object({
  NEXT_PUBLIC_APP_URL: required(z.url()),
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;
export type ClientEnv = z.infer<typeof clientEnvSchema>;

export function parseEnv<T extends z.ZodType>(
  schema: T,
  source: Record<string, unknown>,
  label: string,
): z.infer<T> {
  const result = schema.safeParse(source);
  if (result.success) return result.data;
  const lines = result.error.issues.map((issue) => {
    const key = issue.path.join('.') || '(root)';
    const value = source[key];
    const state =
      value === undefined || (typeof value === 'string' && value.trim() === '')
        ? 'missing'
        : 'invalid';
    if (issue.code === 'custom') return `  - ${key}: ${issue.message}`;
    return state === 'missing'
      ? `  - ${key}: missing (required)`
      : `  - ${key}: invalid (${issue.message})`;
  });
  throw new Error(
    `Invalid ${label} environment variables:\n${lines.join('\n')}\n` +
      'Copy apps/web/.env.example to apps/web/.env.local and fill in the values.',
  );
}
