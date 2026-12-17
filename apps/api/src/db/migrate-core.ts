import { pool, q } from '../lib/db.js';

/** Applique, dans l'ordre et une seule fois chacune, les migrations SQL fournies. Verrou consultatif : un seul exécutant à la fois. */
export async function migrate(files: { name: string; sql: string }[], log: (m: string) => void = console.log) {
  const c = await pool.connect();
  try {
    await c.query('select pg_advisory_lock(727001)');
    await c.query('create table if not exists schema_migrations (name text primary key, applied_at timestamptz not null default now())');
    const done = new Set((await c.query<{ name: string }>('select name from schema_migrations')).rows.map((r) => r.name));
    for (const f of [...files].sort((a, b) => a.name.localeCompare(b.name))) {
      if (done.has(f.name)) continue;
      try { await c.query('begin'); await c.query(f.sql); await c.query('insert into schema_migrations (name) values ($1)', [f.name]); await c.query('commit'); log(`✔ migration ${f.name}`); }
      catch (e) { await c.query('rollback'); throw Object.assign(new Error(`Migration ${f.name} échouée : ${(e as Error).message}`), { cause: e }); }
    }
  } finally { await c.query('select pg_advisory_unlock(727001)').catch(() => {}); c.release(); }
}
export { q };
