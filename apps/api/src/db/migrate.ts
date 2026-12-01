import { drizzle } from 'drizzle-orm/postgres-js';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import postgres from 'postgres';
import { requireEnv } from '../env.ts';

// One connection is enough; migrations run one after another.
const sqlClient = postgres(requireEnv('DATABASE_URL'), { max: 1 });

try {
  await migrate(drizzle(sqlClient), { migrationsFolder: './drizzle' });
  console.log('migrations applied');
} finally {
  await sqlClient.end();
}
