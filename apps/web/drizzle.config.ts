import { defineConfig } from 'drizzle-kit';
import { parseEnv, serverEnvSchema } from './src/env/schema';

const env = parseEnv(serverEnvSchema, process.env, 'server');

export default defineConfig({
  dialect: 'postgresql',
  schema: './src/server/db/schema/*.ts',
  out: './drizzle',
  dbCredentials: {
    url: env.DATABASE_URL,
  },
  strict: true,
  verbose: true,
});
