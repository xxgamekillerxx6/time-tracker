import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from './schema/index.ts';

export function createDb(url: string) {
  const sqlClient = postgres(url);
  return { sqlClient, db: drizzle(sqlClient, { schema }) };
}

export type Db = ReturnType<typeof createDb>['db'];
