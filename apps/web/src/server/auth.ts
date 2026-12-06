import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { nextCookies } from 'better-auth/next-js';
import { serverEnv } from '../env/server';
import { APP_NAME, AUTH_COOKIE_PREFIX } from '../lib/auth-constants';
import { db } from './db';
import * as schema from './db/schema';

export const auth = betterAuth({
  appName: APP_NAME,
  baseURL: serverEnv.BETTER_AUTH_URL,
  secret: serverEnv.BETTER_AUTH_SECRET,
  database: drizzleAdapter(db, {
    provider: 'pg',
    schema,
    transaction: true,
  }),
  telemetry: { enabled: false },
  advanced: {
    cookiePrefix: AUTH_COOKIE_PREFIX,
  },
  emailAndPassword: {
    enabled: true,
    autoSignIn: true,
    minPasswordLength: 8,
  },
  socialProviders:
    serverEnv.GOOGLE_CLIENT_ID && serverEnv.GOOGLE_CLIENT_SECRET
      ? {
          google: {
            clientId: serverEnv.GOOGLE_CLIENT_ID,
            clientSecret: serverEnv.GOOGLE_CLIENT_SECRET,
            prompt: 'select_account',
          },
        }
      : {},
  rateLimit: {
    enabled: true,
    storage: 'database',
    window: 60,
    max: 100,
    customRules: {
      '/sign-in/email': { window: 60, max: 5 },
      '/sign-up/email': { window: 60, max: 3 },
    },
  },
  databaseHooks: {
    user: {
      create: {
        after: async (user) => {
          await db.transaction(async (tx) => {
            await tx
              .insert(schema.userPreferences)
              .values({ userId: user.id })
              .onConflictDoNothing();
            await tx
              .insert(schema.userStats)
              .values({ userId: user.id })
              .onConflictDoNothing();
          });
        },
      },
    },
  },
  plugins: [nextCookies()],
});

export type AuthSession = typeof auth.$Infer.Session;
