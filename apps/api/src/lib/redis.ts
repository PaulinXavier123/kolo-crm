import { Redis } from 'ioredis';
import { config } from './config.js';

export const redis = new Redis(config.REDIS_URL, { maxRetriesPerRequest: null, lazyConnect: false });
redis.on('error', (e) => console.error('[redis]', e.message));

// Règle 10 : cache Redis pour les données chaudes (lues souvent, modifiées rarement).
export async function cached<T>(key: string, ttlSec: number, load: () => Promise<T>): Promise<T> {
  try {
    const hit = await redis.get(key);
    if (hit) return JSON.parse(hit) as T;
  } catch { /* cache indisponible : on lit la base */ }
  const val = await load();
  redis.set(key, JSON.stringify(val), 'EX', ttlSec).catch(() => {});
  return val;
}
export const invalidate = (...keys: string[]) => redis.del(...keys).catch(() => 0);
export async function invalidatePrefix(prefix: string) {
  const stream = redis.scanStream({ match: `${prefix}*`, count: 200 });
  for await (const keys of stream) if ((keys as string[]).length) await redis.del(...(keys as string[]));
}
