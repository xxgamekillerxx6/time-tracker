import { buildApp } from './app.ts';
import { sqlClient } from './db/client.ts';
import { redis } from './redis.ts';

const app = buildApp({
  checks: {
    db: () => sqlClient`select 1`,
    redis: () => redis.ping(),
  },
});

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
