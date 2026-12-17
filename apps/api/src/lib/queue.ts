import { Queue, JobsOptions } from 'bullmq';
import { redis } from './redis.js';

// Règle 7 : tout ce qui est lent (envois, exports, webhooks, automatisations, IA par lot) part en file de jobs.
export const QUEUES = ['events', 'messaging', 'automation', 'webhooks', 'exports', 'maintenance'] as const;
export type QueueName = (typeof QUEUES)[number];

const defaults: JobsOptions = { attempts: 5, backoff: { type: 'exponential', delay: 5_000 }, removeOnComplete: 1000, removeOnFail: 5000 };
const queues = new Map<string, Queue>();
export function queue(name: QueueName) {
  if (!queues.has(name)) queues.set(name, new Queue(name, { connection: redis, defaultJobOptions: defaults }));
  return queues.get(name)!;
}
export const enqueue = (name: QueueName, job: string, data: unknown, opts: JobsOptions = {}) => queue(name).add(job, data, opts);

export async function queueHealth() {
  const out: Record<string, unknown> = {};
  await Promise.all(QUEUES.map(async (n) => { out[n] = await queue(n).getJobCounts('waiting', 'active', 'delayed', 'failed', 'completed'); }));
  return out;
}
