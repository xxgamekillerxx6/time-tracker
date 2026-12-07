import { buildApp } from './app.ts';
import { createDb } from './db/client.ts';
import { requireEnv } from './env.ts';
import { redis } from './redis.ts';
import { apiRoutes } from './routes/index.ts';

const { sqlClient, db } = createDb(requireEnv('DATABASE_URL'));

const app = buildApp({
  checks: {
    db: () => sqlClient`select 1`,
    redis: () => redis.ping(),
  },
});
await app.register(apiRoutes, { prefix: '/api', db, redis });

// `docker stop` sends SIGTERM: finish in-flight requests, close connections, exit.
async function shutdown(signal: string) {
  app.log.info(`${signal} received, shutting down`);
  await app.close();
  await sqlClient.end();
  redis.disconnect();
  process.exit(0);
}
process.once('SIGTERM', shutdown);
process.once('SIGINT', shutdown);

await app.listen({ port: Number(process.env.PORT ?? 3000), host: '0.0.0.0' });
