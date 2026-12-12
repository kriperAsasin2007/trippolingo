import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { serverEnv } from '../../env/server';
import * as schema from './schema';

const globalForDb = globalThis as unknown as {
  trippolingoSql?: ReturnType<typeof postgres>;
};

const client = globalForDb.trippolingoSql ?? postgres(serverEnv.DATABASE_URL);

if (serverEnv.NODE_ENV !== 'production') {
  globalForDb.trippolingoSql = client;
}

export const db = drizzle(client, { schema });
export type Db = typeof db;
export { client as sql };
