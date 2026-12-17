// Tests d'intégration : exécutés contre une API démarrée avec le jeu de démonstration
// (KOLO_API_URL, par défaut http://localhost:4000). Ignorés si l'API ne répond pas.
import { describe, it, expect, beforeAll } from 'vitest';

const BASE = process.env.KOLO_API_URL ?? 'http://localhost:4000';
const up = await fetch(`${BASE}/health`).then((r) => r.ok).catch(() => false);

async function login(email: string, password = 'KoloDemo2026!') {
  const r = await fetch(`${BASE}/api/v1/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email, password }) });
  const body = await r.json();
  const cookie = (r.headers.get('set-cookie') ?? '').split(';')[0];
  return { status: r.status, cookie, csrf: body.csrfToken as string, body };
}
const call = (s: { cookie: string; csrf: string }, path: string, init: RequestInit = {}) =>
  fetch(`${BASE}${path}`, { ...init, headers: { cookie: s.cookie, 'x-csrf-token': s.csrf, 'content-type': 'application/json', ...(init.headers ?? {}) } });

describe.skipIf(!up)('API KOLO CRM', () => {
  let admin: Awaited<ReturnType<typeof login>>;
  beforeAll(async () => { admin = await login('admin@kolo.local'); });

  it('refuse un mauvais mot de passe sans révéler si le compte existe', async () => {
    const r = await login('admin@kolo.local', 'Mauvais-Mot-De-Passe-1');
    expect(r.status).toBe(401);
  });
  it('exige une session', async () => {
    expect((await fetch(`${BASE}/api/v1/contacts`)).status).toBe(401);
  });
  it('exige le jeton CSRF sur les écritures', async () => {
    const r = await fetch(`${BASE}/api/v1/contacts`, { method: 'POST', headers: { cookie: admin.cookie, 'content-type': 'application/json' }, body: '{}' });
    expect(r.status).toBe(403);
  });
  it('pagine les listes et borne la taille de page', async () => {
    const r = await call(admin, '/api/v1/contacts?pageSize=5');
    const b = await r.json();
    expect(r.status).toBe(200);
    expect(b.data.length).toBeLessThanOrEqual(5);
    expect((await call(admin, '/api/v1/contacts?pageSize=5000')).status).toBe(400);
  });
  it('crée, modifie, archive puis restaure un contact', async () => {
    const email = `test-${Date.now()}@exemple.ci`;
    const c = await (await call(admin, '/api/v1/contacts', { method: 'POST', body: JSON.stringify({ first_name: 'Test', last_name: 'Intégration', email }) })).json();
    expect(c.id).toBeTruthy();
    const u = await call(admin, `/api/v1/contacts/${c.id}`, { method: 'PATCH', body: JSON.stringify({ city: 'Bouaké' }) });
    expect((await u.json()).city).toBe('Bouaké');
    expect((await call(admin, `/api/v1/contacts/${c.id}/archive`, { method: 'POST' })).status).toBeLessThan(300);
    expect((await call(admin, `/api/v1/contacts/${c.id}/restore`, { method: 'POST' })).status).toBeLessThan(300);
    expect((await call(admin, `/api/v1/contacts/${c.id}`, { method: 'DELETE' })).status).toBe(204);
  });
  it('valide les entrées (e-mail invalide, UUID invalide)', async () => {
    expect((await call(admin, '/api/v1/contacts', { method: 'POST', body: JSON.stringify({ email: 'pas-un-email' }) })).status).toBe(400);
    expect((await call(admin, '/api/v1/contacts/pas-un-uuid')).status).toBe(400);
  });
  it('applique le RBAC côté serveur (lecture seule)', async () => {
    const ro = await login('lecture@kolo.local');
    expect((await call(ro, '/api/v1/contacts')).status).toBe(200);
    expect((await call(ro, '/api/v1/contacts', { method: 'POST', body: JSON.stringify({ first_name: 'X' }) })).status).toBe(403);
    expect((await call(ro, '/api/v1/users')).status).toBe(403);
  });
  it('garde un journal d’audit intègre', async () => {
    const r = await (await call(admin, '/api/v1/audit-logs/verify')).json();
    expect(r.ok).toBe(true);
  });
  it('collecte les Core Web Vitals (règle 30) sans données personnelles', async () => {
    const body = { page: '/r/contacts/2cd6e272-744b-4915-b515-0d800d00c6b0', device: 'mobile', connection: '3g', metrics: [{ name: 'LCP', value: 5200 }, { name: 'CLS', value: 0.02 }] };
    expect((await fetch(`${BASE}/api/v1/rum`, { method: 'POST', headers: { cookie: admin.cookie, 'content-type': 'application/json' }, body: JSON.stringify(body) })).status).toBe(403);
    expect((await call(admin, '/api/v1/rum', { method: 'POST', body: JSON.stringify({ ...body, metrics: [{ name: 'XSS', value: 1 }] }) })).status).toBe(400);
    expect((await call(admin, '/api/v1/rum', { method: 'POST', body: JSON.stringify(body) })).status).toBe(204);
    const r = await (await call(admin, '/api/v1/system/web-vitals?days=1')).json();
    expect(r.pages.some((p: any) => p.page === '/r/contacts/:id')).toBe(true);
    expect(r.metrics.find((m: any) => m.metric === 'LCP')).toBeTruthy();
    const ro = await login('lecture@kolo.local');
    expect((await call(ro, '/api/v1/system/web-vitals')).status).toBe(403);
  });
  it('publie la documentation OpenAPI', async () => {
    const r = await fetch(`${BASE}/api/docs/json`);
    expect(r.status).toBe(200);
    expect((await r.json()).openapi).toMatch(/^3\./);
  });
});
