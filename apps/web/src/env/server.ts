import { parseEnv, serverEnvSchema } from './schema';

export const serverEnv = parseEnv(serverEnvSchema, process.env, 'server');

export const googleAuthEnabled = Boolean(
  serverEnv.GOOGLE_CLIENT_ID && serverEnv.GOOGLE_CLIENT_SECRET,
);
