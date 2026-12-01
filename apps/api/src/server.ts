import { buildApp } from './app.ts';
import { redis } from './redis.ts';

const app = buildApp({
  checks: {
    redis: () => redis.ping(),
  },
});