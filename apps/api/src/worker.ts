import { Worker } from 'bullmq';
import { redis } from './redis.ts';

// One queue for now. Phases 5-7 add jobs: reminders, invoices, webhooks.
const worker = new Worker(
  'default',
  async (job) => {
    console.log(`job ${job.id} (${job.name})`, job.data);
  },
  { connection: redis },
);

worker.on('ready', () => console.log('worker ready, waiting for jobs'));
worker.on('failed', (job, err) => console.error(`job ${job?.id} failed`, err.message));

async function shutdown() {
  await worker.close();
  redis.disconnect();
  process.exit(0);
}
process.once('SIGTERM', shutdown);
process.once('SIGINT', shutdown);
