import '../lib/tracing.js';
import { Worker, Job } from 'bullmq';
import { redis } from '../lib/redis.js';
import { queue } from '../lib/queue.js';
import { config } from '../lib/config.js';
import { runJob, onJobExhausted } from './handlers.js';

// Processus permanent du mode serveur (Docker, VPS). Sur Vercel, les tâches passent par PostgreSQL et Vercel Cron.
if (config.QUEUE_DRIVER !== 'bullmq' || !redis) {
  console.error('Ce worker sert au mode serveur (BullMQ + Redis). Sur Vercel, les tâches sont traitées par /api/cron/tick.');
  process.exit(1);
}

const opts = { connection: redis, concurrency: 10 };
const concurrency: Record<string, number> = { messaging: 2, exports: 2, maintenance: 1 };
const workers = (['events', 'messaging', 'automation', 'webhooks', 'exports', 'maintenance'] as const).map((name) =>
  new Worker(name, async (j: Job) => runJob({ queue: name, name: j.name, data: j.data, attempt: j.attemptsMade + 1 }), { ...opts, concurrency: concurrency[name] ?? 10 }));
for (const w of workers) w.on('failed', async (j, err) => {
  console.error(`[${w.name}] job ${j?.id} échec (${j?.attemptsMade}/${j?.opts.attempts}) : ${err.message}`);
  if (j && j.attemptsMade >= (j.opts.attempts ?? 1)) await onJobExhausted({ queue: w.name, name: j.name, data: j.data, attempt: j.attemptsMade }, err.message);
});
// Planification : toutes les minutes, chaque nuit à 2 h (Abidjan = UTC), sauvegarde toutes les 15 min (BACKUP_CRON).
const maintenance = await queue('maintenance');
await maintenance.upsertJobScheduler('tick', { every: 60_000 }, { name: 'tick' });
await maintenance.upsertJobScheduler('daily', { pattern: '0 2 * * *' }, { name: 'daily' });
await maintenance.upsertJobScheduler('backup', { pattern: process.env.BACKUP_CRON ?? '*/15 * * * *' }, { name: 'backup' });
console.log('KOLO CRM worker démarré : events, messaging, automation, webhooks, exports, maintenance');
const stop = async () => { await Promise.all(workers.map((w) => w.close())); process.exit(0); };
process.on('SIGTERM', stop); process.on('SIGINT', stop);
