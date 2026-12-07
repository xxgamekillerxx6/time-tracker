// Integration-test helpers: a real Postgres + Redis, but a separate test database
// ("<name>_test") and Redis database 1, so tests never touch your dev data.
import { drizzle } from 'drizzle-orm/postgres-js';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import { Redis } from 'ioredis';
import postgres from 'postgres';
import { buildApp } from '../app.ts';
import { hashPassword } from '../auth/password.ts';
import { createDb } from '../db/client.ts';
import { users } from '../db/schema/index.ts';
import { requireEnv } from '../env.ts';
import { apiRoutes } from '../routes/index.ts';

export const PASSWORD = 'test password 123';

export async function setupTestApp() {
  const devUrl = new URL(requireEnv('DATABASE_URL'));
  const testDbName = `${devUrl.pathname.slice(1)}_test`;

  // Create the test database once (CREATE DATABASE can't use IF NOT EXISTS in Postgres).
  const admin = postgres(devUrl.href, { max: 1, onnotice: () => {} });
  const [exists] = await admin`select 1 from pg_database where datname = ${testDbName}`;
  if (!exists) await admin.unsafe(`create database "${testDbName}"`);
  await admin.end();

  const testUrl = new URL(devUrl.href);
  testUrl.pathname = `/${testDbName}`;
  const migrator = postgres(testUrl.href, { max: 1, onnotice: () => {} });
  await migrate(drizzle(migrator), { migrationsFolder: './drizzle' });
  await migrator.end();

  const { sqlClient, db } = createDb(testUrl.href);
  const redis = new Redis(requireEnv('REDIS_URL'), { db: 1 });
  const app = buildApp({ logger: false });
  await app.register(apiRoutes, { prefix: '/api', db, redis });

  return {
    app,
    db,
    /** Empty every table and Redis db 1. Call before each test. */
    async reset() {
      const tables = await sqlClient<{ tablename: string }[]>`
        select tablename from pg_tables where schemaname = 'public'`;
      await sqlClient.unsafe(
        `truncate ${tables.map((t) => `"${t.tablename}"`).join(', ')} restart identity cascade`,
      );
      await redis.flushdb();
    },
    async createUser(email: string, role: 'admin' | 'user' = 'user') {
      const [user] = await db
        .insert(users)
        .values({
          email,
          name: email.split('@')[0]!,
          role,
          passwordHash: await hashPassword(PASSWORD),
        })
        .returning({ id: users.id });
      return user!;
    },
    /** Logs in and returns the Cookie header to send with later requests. */
    async login(email: string, password = PASSWORD) {
      const res = await app.inject({
        method: 'POST',
        url: '/api/auth/login',
        payload: { email, password },
      });
      if (res.statusCode !== 200) throw new Error(`login failed: ${res.statusCode} ${res.body}`);
      const sid = res.cookies.find((c) => c.name === 'sid')!;
      return `sid=${sid.value}`;
    },
    async close() {
      await app.close();
      await sqlClient.end();
      redis.disconnect();
    },
  };
}

export type TestContext = Awaited<ReturnType<typeof setupTestApp>>;
