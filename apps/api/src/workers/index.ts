import '../lib/tracing.js';
import { Worker, Job } from 'bullmq';
import { redis } from '../lib/redis.js';
import { queue } from '../lib/queue.js';
import { dispatchEvent, deliverWebhook, runExecution, markExecutionFailed } from './engine.js';
import { sendCampaign } from './campaigns.js';
import { runExport, commitImport } from './data-jobs.js';
import { tick, daily, backup } from './maintenance.js';

const opts = { connection: redis, concurrency: 10 };
const workers = [
  new Worker('events', async (j: Job) => dispatchEvent(j.data.eventId), opts),
  new Worker('messaging', async (j: Job) => sendCampaign(j.data.campaignId), { ...opts, concurrency: 2 }),
  new Worker('automation', async (j: Job) => runExecution(j.data.executionId), opts),
  new Worker('webhooks', async (j: Job) => deliverWebhook(j.data.deliveryId, j.attemptsMade + 1), opts),
  new Worker('exports', async (j: Job) => (j.name === 'export' ? runExport(j.data.exportId) : j.name === 'import-commit' ? commitImport(j.data) : null), { ...opts, concurrency: 2 }),
  new Worker('maintenance', async (j: Job) => (j.name === 'tick' ? tick() : j.name === 'daily' ? daily() : j.name === 'backup' ? backup() : null), { ...opts, concurrency: 1 }),
];
for (const w of workers) w.on('failed', async (j, err) => {
  console.error(`[${w.name}] job ${j?.id} échec (${j?.attemptsMade}/${j?.opts.attempts}) : ${err.message}`);
  if (w.name === 'automation' && j && j.attemptsMade >= (j.opts.attempts ?? 1)) await markExecutionFailed(j.data.executionId, err.message);
});
// Planification : toutes les minutes, chaque nuit à 2 h (Abidjan = UTC), sauvegarde toutes les 6 h.
await queue('maintenance').upsertJobScheduler('tick', { every: 60_000 }, { name: 'tick' });
await queue('maintenance').upsertJobScheduler('daily', { pattern: '0 2 * * *' }, { name: 'daily' });
await queue('maintenance').upsertJobScheduler('backup', { pattern: process.env.BACKUP_CRON ?? '*/15 * * * *' }, { name: 'backup' });
console.log('KOLO CRM worker démarré : events, messaging, automation, webhooks, exports, maintenance');
const stop = async () => { await Promise.all(workers.map((w) => w.close())); process.exit(0); };
process.on('SIGTERM', stop); process.on('SIGINT', stop);
