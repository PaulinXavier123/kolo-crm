import { appHref, appPath, apiUrl, credentials } from './site';

// Client HTTP unique : cookie de session httpOnly + jeton CSRF en en-tête pour toute écriture.
let csrf = '';
export const setCsrf = (t: string) => { csrf = t; };
export const getCsrf = () => csrf;

export class ApiError extends Error {
  constructor(message: string, public status: number, public details?: { path: string; message: string }[]) { super(message); }
}

type Opts = { method?: string; body?: unknown; signal?: AbortSignal };

export async function api<T = any>(path: string, opts: Opts = {}): Promise<T> {
  const method = opts.method ?? (opts.body !== undefined ? 'POST' : 'GET');
  const isForm = typeof FormData !== 'undefined' && opts.body instanceof FormData;
  const headers: Record<string, string> = {};
  if (opts.body !== undefined && !isForm) headers['content-type'] = 'application/json';
  if (method !== 'GET') headers['x-csrf-token'] = csrf;
  const res = await fetch(apiUrl(`/api/v1${path}`), {
    method, headers, credentials, signal: opts.signal,
    body: opts.body === undefined ? undefined : isForm ? (opts.body as FormData) : JSON.stringify(opts.body),
  });
  if (res.status === 401 && !path.startsWith('/auth/')) {
    if (typeof window !== 'undefined' && !appPath().startsWith('/login')) location.href = appHref(`/login?next=${encodeURIComponent(appPath())}`);
    throw new ApiError('Session expirée', 401);
  }
  if (!res.ok) {
    const j = await res.json().catch(() => ({} as any));
    throw new ApiError(j.message || `Erreur ${res.status}`, res.status, j.details);
  }
  if (res.status === 204) return undefined as T;
  const ct = res.headers.get('content-type') ?? '';
  return (ct.includes('json') ? res.json() : res.text()) as Promise<T>;
}

export const qs = (o: Record<string, unknown>) => {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(o)) if (v !== undefined && v !== null && v !== '') p.set(k, String(v));
  const s = p.toString(); return s ? `?${s}` : '';
};

/** Flux SSE de l'assistant IA : appelle onToken pour chaque fragment reçu (règle 13). */
export async function streamAI(body: Record<string, unknown>, onToken: (t: string) => void, signal?: AbortSignal) {
  const res = await fetch(apiUrl('/api/v1/ai/stream'), {
    method: 'POST', credentials, signal,
    headers: { 'content-type': 'application/json', 'x-csrf-token': csrf }, body: JSON.stringify(body),
  });
  if (!res.ok || !res.body) { const j = await res.json().catch(() => ({} as any)); throw new ApiError(j.message || 'IA indisponible', res.status); }
  const reader = res.body.getReader(); const dec = new TextDecoder(); let buf = '';
  for (;;) {
    const { done, value } = await reader.read(); if (done) break;
    buf += dec.decode(value, { stream: true });
    let i;
    while ((i = buf.indexOf('\n\n')) >= 0) {
      const chunk = buf.slice(0, i); buf = buf.slice(i + 2);
      const line = chunk.split('\n').find((l) => l.startsWith('data: ')); if (!line) continue;
      const d = JSON.parse(line.slice(6));
      if (d.error) throw new ApiError(d.error, 500);
      if (d.t) onToken(d.t);
    }
  }
}

/** Ouvre ou télécharge une ressource protégée de l'API (fichier, aperçu HTML) avec la session courante. */
export async function openApi(path: string, opts: { download?: boolean; html?: boolean } = {}) {
  const res = await fetch(apiUrl(path), { credentials });
  if (!res.ok) { const j = await res.json().catch(() => ({} as any)); throw new ApiError(j.message || `Erreur ${res.status}`, res.status); }
  // Certains hébergeurs (Supabase) renvoient le HTML en text/plain : le type attendu est rétabli pour l'aperçu.
  const blob = opts.html ? new Blob([await res.arrayBuffer()], { type: 'text/html;charset=utf-8' }) : await res.blob();
  const url = URL.createObjectURL(blob);
  if (opts.download) {
    const name = /filename\*?=(?:UTF-8'')?"?([^";]+)/i.exec(res.headers.get('content-disposition') ?? '')?.[1];
    const a = Object.assign(document.createElement('a'), { href: url, download: name ? decodeURIComponent(name) : 'fichier' });
    document.body.appendChild(a); a.click(); a.remove();
  } else window.open(url, '_blank', 'noopener');
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
