import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { mock } from 'bun:test';

const localEnv = resolve(import.meta.dir, '../.env.local');
if (existsSync(localEnv)) process.loadEnvFile(localEnv);

mock.module('server-only', () => ({}));
