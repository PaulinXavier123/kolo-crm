import { Redis } from 'ioredis';
import { config } from './config.js';
import { one, q } from './db.js';

// Redis est obligatoire en mode serveur (files BullMQ) et facultatif sur Vercel (cache seulement).
export const redis: Redis | null = config.REDIS_URL
  ? new Redis(config.REDIS_URL, config.SERVERLESS ? { maxRetriesPerRequest: 2, connectTimeout: 3_000 } : { maxRetriesPerRequest: null, lazyConnect: false })
  : null;
redis?.on('error', (e) => console.error('[redis]', e.message));

export const redisPing = async () => (redis ? redis.ping() : 'non utilisé');

// Règle 10 : cache Redis pour les données chaudes (lues souvent, modifiées rarement). Sans Redis : lecture directe.
export async function cached<T>(key: string, ttlSec: number, load: () => Promise<T>): Promise<T> {
  if (!redis) return load();
  try {
    const hit = await redis.get(key);
    if (hit) return JSON.parse(hit) as T;
  } catch { /* cache indisponible : on lit la base */ }
  const val = await load();
  redis.set(key, JSON.stringify(val), 'EX', ttlSec).catch(() => {});
  return val;
}
export const invalidate = async (...keys: string[]) => (redis ? redis.del(...keys).catch(() => 0) : 0);
export async function invalidatePrefix(prefix: string) {
  if (!redis) return;
  const stream = redis.scanStream({ match: `${prefix}*`, count: 200 });
  for await (const keys of stream) if ((keys as string[]).length) await redis.del(...(keys as string[]));
}

// Petites valeurs temporaires partagées (jetons d'import…) : Redis s'il existe, sinon PostgreSQL.
export const kv = {
  async get(key: string): Promise<string | null> {
    if (redis) return redis.get(key);
    const r = await one<{ value: string }>(`select value from kv_store where key=$1 and expires_at > now()`, [key]);
    return r?.value ?? null;
  },
  async set(key: string, value: string, ttlSec: number) {
    if (redis) { await redis.set(key, value, 'EX', ttlSec); return; }
    await q(`insert into kv_store (key, value, expires_at) values ($1,$2, now() + make_interval(secs => $3))
      on conflict (key) do update set value=excluded.value, expires_at=excluded.expires_at`, [key, value, ttlSec]);
  },
  async del(key: string) {
    if (redis) { await redis.del(key); return; }
    await q(`delete from kv_store where key=$1`, [key]);
  },
};
