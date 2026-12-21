// Table unique des tâches de fond, partagée par les deux moteurs de file :
// BullMQ (mode serveur, workers/index.ts) et PostgreSQL (Vercel, lib/queue.ts → processDue).
import { dispatchEvent, deliverWebhook, runExecution, markExecutionFailed } from './engine.js';
import { sendCampaign } from './campaigns.js';
import { runExport, commitImport } from './data-jobs.js';
import { tick, daily, backup } from './maintenance.js';

export type JobRun = { queue: string; name: string; data: any; attempt: number };

export async function runJob(j: JobRun) {
  switch (j.queue) {
    case 'events': return dispatchEvent(j.data.eventId);
    case 'messaging': return sendCampaign(j.data.campaignId);
    case 'automation': return runExecution(j.data.executionId);
    case 'webhooks': return deliverWebhook(j.data.deliveryId, j.attempt);
    case 'exports': return j.name === 'export' ? runExport(j.data.exportId) : j.name === 'import-commit' ? commitImport(j.data) : null;
    case 'maintenance': return j.name === 'tick' ? tick() : j.name === 'daily' ? daily() : j.name === 'backup' ? backup() : j.name === 'client-report' ? import('../modules/clients.js').then((m) => m.generateReport(j.data.workspaceId, j.data.accountId, j.data.start, j.data.end, null, true))
      : j.name === 'meta-ads-sync' ? import('../modules/clients.js').then((m) => m.syncClientMeta(j.data.workspaceId, j.data.accountId)) : null;
    default: throw new Error(`File inconnue : ${j.queue}`);
  }
}

// Appelé quand une tâche a épuisé ses tentatives.
export async function onJobExhausted(j: JobRun, message: string) {
  if (j.queue === 'automation') await markExecutionFailed(j.data.executionId, message);
}
