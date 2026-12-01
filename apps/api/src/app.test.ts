import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildApp } from './app.ts';

test('GET /api/health answers ok', async () => {
  const app = buildApp({ logger: false });

  const res = await app.inject({ method: 'GET', url: '/api/health' });

  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.json(), { status: 'ok' });
});

test('GET /api/ready is 503 when a dependency is down', async () => {
  const app = buildApp({
    logger: false,
    checks: {
      db: async () => {},
      redis: async () => {
        throw new Error('connection refused');
      },
    },
  });

  const res = await app.inject({ method: 'GET', url: '/api/ready' });

  assert.equal(res.statusCode, 503);
  assert.deepEqual(res.json(), { status: 'degraded', checks: { db: 'ok', redis: 'down' } });
});
