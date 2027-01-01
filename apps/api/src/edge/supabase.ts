// Point d'entrée de l'API sur Supabase Edge Functions (Deno), fonction « kolo ».
// Hébergement « sans action manuelle » : interface statique (GitHub Pages) + cette fonction + base Supabase.
//  - La connexion à la base est fournie par Supabase (SUPABASE_DB_URL), aucune clé à saisir.
//  - Les secrets de l'application (ENCRYPTION_KEY, CRON_SECRET, APP_URL…) sont générés dans la base, table privée
//    kolo_private.settings, jamais exposée par l'API de données Supabase ni écrite dans le code.
//  - Au démarrage : migrations SQL (une seule fois, sous verrou) puis initialisation (organisation, rôles, administrateur).
//  - Les tâches planifiées passent par pg_cron + pg_net, qui appellent /api/cron/tick et /api/cron/daily.
import pg from 'pg';
import m001 from '../db/migrations/001_schema.sql';
import m002 from '../db/migrations/002_web_vitals.sql';
import m003 from '../db/migrations/003_serverless.sql';
import m004 from '../db/migrations/004_clients.sql';
import m005 from '../db/migrations/005_meta_ads.sql';
import m006 from '../db/migrations/006_social.sql';
import m007 from '../db/migrations/007_prospection.sql';
import m008 from '../db/migrations/008_social_manuel.sql';

const MIGRATIONS = [{ name: '001_schema.sql', sql: m001 }, { name: '002_web_vitals.sql', sql: m002 }, { name: '003_serverless.sql', sql: m003 }, { name: '004_clients.sql', sql: m004 }, { name: '005_meta_ads.sql', sql: m005 }, { name: '006_social.sql', sql: m006 }, { name: '007_prospection.sql', sql: m007 }, { name: '008_social_manuel.sql', sql: m008 }];
const env = (globalThis as any).Deno?.env;
const dbUrl: string = env?.get('SUPABASE_DB_URL') ?? process.env.SUPABASE_DB_URL ?? '';

async function loadSettings() {
  const c = new pg.Client({ connectionString: dbUrl });
  await c.connect();
  try {
    const { rows } = await c.query<{ key: string; value: string }>('select key, value from kolo_private.settings');
    return Object.fromEntries(rows.map((r) => [r.key, r.value]));
  } finally { await c.end(); }
}

async function boot() {
  const settings = await loadSettings();
  // process.env est en lecture seule dans Supabase Edge Runtime : la configuration passe par un objet global lu par lib/config.ts.
  const base: Record<string, string> = env?.toObject?.() ?? {};
  (globalThis as any).__KOLO_ENV = { ...base, ...settings, KOLO_PLATFORM: 'supabase', NODE_ENV: 'production', DATABASE_URL: dbUrl, DB_POOL_MAX: settings.DB_POOL_MAX ?? '3' };
  const { migrate } = await import('../db/migrate-core.js');
  await migrate(MIGRATIONS);
  const { one } = await import('../lib/db.js');
  const admins = await one<{ n: number }>('select count(*)::int as n from users');
  if (!admins?.n && settings.SEED_ADMIN_PASSWORD) {
    const { seed } = await import('../db/seed-core.js');
    await seed({ demo: false });
  }
  const { buildApp } = await import('../app.js');
  // La passerelle Supabase transmet « /kolo/… » : le préfixe du nom de la fonction est retiré.
  const app = await buildApp({ rewriteUrl: (url) => url.replace(/^\/kolo(?=\/|\?|$)/, '') || '/' });
  await app.listen({ port: 8000, host: '0.0.0.0' });
}

boot().catch(async (e) => {
  console.error('[kolo] démarrage impossible', e);
  const msg = JSON.stringify({ error: 'unavailable', message: 'KOLO CRM démarre ou rencontre une erreur de configuration.', detail: String((e as Error)?.message ?? e).slice(0, 300) });
  const http = await import('node:http');
  http.createServer((_req, res) => { res.writeHead(503, { 'content-type': 'application/json' }); res.end(msg); }).listen(8000, '0.0.0.0');
});
