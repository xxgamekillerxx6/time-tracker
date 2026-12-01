import { Redis } from 'ioredis';
import { requireEnv } from './env.ts';

// maxRetriesPerRequest: null is required by BullMQ for blocking connections.
export const redis = new Redis(requireEnv('REDIS_URL'), { maxRetriesPerRequest: null });
