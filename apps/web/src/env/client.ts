import { clientEnvSchema, parseEnv } from './schema';

export const clientEnv = parseEnv(
  clientEnvSchema,
  {
    NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL,
  },
  'client',
);
