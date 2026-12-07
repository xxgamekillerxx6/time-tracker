import type { Redis } from 'ioredis';
import type { Db } from './db/client.ts';

/** What the routes need from the outside world. Tests pass their own (a test database). */
export interface Deps {
  db: Db;
  redis: Redis;
}
