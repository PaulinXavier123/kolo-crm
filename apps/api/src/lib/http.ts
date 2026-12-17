import { config } from './config.js';

// Règle 12 : tout appel à une API externe a un délai maximal. Une API lente ne bloque jamais une page.
export async function fetchWithTimeout(url: string, init: RequestInit = {}, timeoutMs = config.EXTERNAL_TIMEOUT_MS) {
  const res = await fetch(url, { ...init, signal: AbortSignal.timeout(timeoutMs) });
  return res;
}

// Protection SSRF : les URLs sortantes définies par l'utilisateur (webhooks, actions API) doivent être publiques et en HTTPS.
import dns from 'node:dns/promises';
import net from 'node:net';
const PRIVATE = [/^10\./, /^127\./, /^169\.254\./, /^172\.(1[6-9]|2\d|3[01])\./, /^192\.168\./, /^0\./, /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./, /^::1$/, /^f[cd]/i, /^fe80/i, /^::ffff:(10|127|192\.168|169\.254)\./];
export async function assertPublicUrl(raw: string) {
  let u: URL;
  try { u = new URL(raw); } catch { throw new Error('URL invalide'); }
  if (u.protocol !== 'https:' && !(config.NODE_ENV !== 'production' && u.protocol === 'http:')) throw new Error('Seules les URLs HTTPS sont autorisées');
  if (['localhost', 'metadata.google.internal'].includes(u.hostname)) throw new Error('Hôte interdit');
  const addrs = net.isIP(u.hostname) ? [u.hostname] : (await dns.lookup(u.hostname, { all: true })).map((a) => a.address);
  if (config.NODE_ENV === 'production' && addrs.some((a) => PRIVATE.some((r) => r.test(a)))) throw new Error('Adresse réseau privée interdite');
  return u;
}
