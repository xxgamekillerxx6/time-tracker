import type { Redis } from 'ioredis';
import type { Db } from './db/client.ts';

export interface Deps {
  db: Db;
  redis: Redis;
}
