import type { Queue, JobsOptions } from 'bullmq';
import { config } from './config.js';
import { redis } from './redis.js';
import { one, q } from './db.js';

// Règle 7 : tout ce qui est lent (envois, exports, webhooks, automatisations, IA par lot) part en file de jobs.
// Deux moteurs, même contrat :
//  - « bullmq »   (mode serveur) : Redis + processus worker permanent (workers/index.ts) ;
//  - « postgres » (Vercel)       : table jobs, traitée juste après la requête (waitUntil) et chaque minute par Vercel Cron.
export const QUEUES = ['events', 'messaging', 'automation', 'webhooks', 'exports', 'maintenance'] as const;
export type QueueName = (typeof QUEUES)[number];
export type EnqueueOptions = { delay?: number; jobId?: string; attempts?: number; backoff?: { type: 'exponential'; delay: number } };

const defaults = { attempts: 5, backoff: { type: 'exponential' as const, delay: 5_000 }, removeOnComplete: 1000, removeOnFail: 5000 };

// ——— BullMQ ———
const queues = new Map<string, Queue>();
let BullQueue: typeof Queue | null = null;
export async function queue(name: QueueName) {
  if (!BullQueue) BullQueue = (await import('bullmq')).Queue;
  if (!queues.has(name)) queues.set(name, new BullQueue(name, { connection: redis!, defaultJobOptions: defaults }));
  return queues.get(name)!;
}

// ——— PostgreSQL ———
async function enqueuePg(name: QueueName, job: string, data: unknown, opts: EnqueueOptions) {
  const row = await one<{ id: number }>(
    `insert into jobs (queue, name, data, job_key, run_at, max_attempts, backoff_ms)
     values ($1,$2,$3,$4, now() + make_interval(secs => $5::float8 / 1000), $6, $7)
     on conflict (job_key) do nothing returning id`,
    [name, job, JSON.stringify(data ?? {}), opts.jobId ?? null, Math.max(0, opts.delay ?? 0), opts.attempts ?? defaults.attempts, opts.backoff?.delay ?? defaults.backoff.delay]);
  if (!opts.delay) kick();
  return { id: row ? String(row.id) : opts.jobId ?? null };
}

export async function enqueue(name: QueueName, job: string, data: unknown, opts: EnqueueOptions = {}) {
  if (config.QUEUE_DRIVER === 'postgres') return enqueuePg(name, job, data, opts);
  return (await queue(name)).add(job, data, opts as JobsOptions);
}

// Vercel garde la fonction en vie jusqu'à la fin des promesses confiées à waitUntil (contexte de requête Vercel).
function waitUntil(p: Promise<unknown>) {
  const ctx = (globalThis as any)[Symbol.for('@vercel/request-context')]?.get?.();
  // Supabase Edge Runtime : EdgeRuntime.waitUntil garde la fonction active jusqu'à la fin de la tâche.
  const edge = (globalThis as any).EdgeRuntime;
  if (ctx?.waitUntil) ctx.waitUntil(p); else if (edge?.waitUntil) edge.waitUntil(p.catch(() => {})); else p.catch(() => {});
}
let kicking: Promise<unknown> | null = null;
function kick() {
  if (kicking) return;
  kicking = new Promise((r) => setTimeout(r, 50)).then(() => processDue(25_000)).catch((e) => console.error('[jobs]', e.message)).finally(() => { kicking = null; });
  waitUntil(kicking);
}

// Traite les tâches échues jusqu'à épuisement ou fin du budget de temps. Plusieurs fonctions peuvent tourner en même temps :
// « for update skip locked » garantit qu'une tâche n'est prise qu'une fois ; un verrou expiré (fonction coupée) la remet en jeu.
export async function processDue(budgetMs = 50_000) {
  const { runJob, onJobExhausted } = await import('../workers/handlers.js');
  const until = Date.now() + budgetMs; let done = 0;
  while (Date.now() < until) {
    const j = await one<any>(
      `update jobs set status='active', attempts=attempts+1, locked_until=now() + interval '5 minutes'
       where id = (select id from jobs where (status='waiting' and run_at <= now()) or (status='active' and locked_until < now())
                   order by run_at limit 1 for update skip locked)
       returning id, queue, name, data, attempts, max_attempts, backoff_ms`);
    if (!j) break;
    try {
      await runJob({ queue: j.queue, name: j.name, data: j.data, attempt: j.attempts });
      await q(`update jobs set status='completed', finished_at=now(), locked_until=null, last_error=null where id=$1`, [j.id]);
    } catch (e: any) {
      const message = String(e?.message ?? e).slice(0, 2000);
      console.error(`[${j.queue}] tâche ${j.id} échec (${j.attempts}/${j.max_attempts}) : ${message}`);
      if (j.attempts >= j.max_attempts) {
        await q(`update jobs set status='failed', finished_at=now(), locked_until=null, last_error=$2 where id=$1`, [j.id, message]);
        await onJobExhausted({ queue: j.queue, name: j.name, data: j.data, attempt: j.attempts }, message).catch(() => {});
      } else {
        const wait = j.backoff_ms * 2 ** (j.attempts - 1);
        await q(`update jobs set status='waiting', locked_until=null, last_error=$2, run_at=now() + make_interval(secs => $3::float8 / 1000) where id=$1`, [j.id, message, wait]);
      }
    }
    done++;
  }
  // Ménage : mêmes durées de conservation que BullMQ (environ).
  await q(`delete from jobs where (status='completed' and finished_at < now() - interval '2 days') or (status='failed' and finished_at < now() - interval '30 days')`);
  return { processed: done };
}

export async function queueHealth() {
  const out: Record<string, unknown> = {};
  if (config.QUEUE_DRIVER === 'postgres') {
    const rows = await q<any>(`select queue, status, count(*)::int as n from jobs group by 1,2`);
    for (const n of QUEUES) out[n] = { waiting: 0, active: 0, delayed: 0, failed: 0, completed: 0 };
    const delayed = await q<any>(`select queue, count(*)::int as n from jobs where status='waiting' and run_at > now() group by 1`);
    for (const r of rows) { const o: any = (out[r.queue] ??= {}); o[r.status] = r.n; }
    for (const d of delayed) { (out[d.queue] as any).delayed = d.n; (out[d.queue] as any).waiting -= d.n; }
    return out;
  }
  await Promise.all(QUEUES.map(async (n) => { out[n] = await (await queue(n)).getJobCounts('waiting', 'active', 'delayed', 'failed', 'completed'); }));
  return out;
}

// Annule une tâche programmée (par son identifiant de dédoublonnage), si elle n'a pas encore démarré.
export async function dequeue(name: QueueName, jobId: string) {
  if (config.QUEUE_DRIVER === 'postgres') { await q(`delete from jobs where queue=$1 and job_key=$2 and status='waiting'`, [name, jobId]); return; }
  await (await (await queue(name)).getJob(jobId))?.remove().catch(() => {});
}
