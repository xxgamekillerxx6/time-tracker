import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { requireEnv } from '../env.ts';
import * as schema from './schema/index.ts';

export const sqlClient = postgres(requireEnv('DATABASE_URL'));
export const db = drizzle(sqlClient, { schema });
