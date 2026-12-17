import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pool, q } from '../lib/db.js';

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), 'migrations');
await q('create table if not exists schema_migrations (name text primary key, applied_at timestamptz not null default now())');
const done = new Set((await q<{ name: string }>('select name from schema_migrations')).map((r) => r.name));
for (const f of (await fs.readdir(dir)).filter((f) => f.endsWith('.sql')).sort()) {
  if (done.has(f)) continue;
  const sql = await fs.readFile(path.join(dir, f), 'utf8');
  const c = await pool.connect();
  try { await c.query('begin'); await c.query(sql); await c.query('insert into schema_migrations (name) values ($1)', [f]); await c.query('commit'); console.log(`✔ migration ${f}`); }
  catch (e) { await c.query('rollback'); console.error(`✘ migration ${f}`, e); process.exit(1); }
  finally { c.release(); }
}
console.log('Base à jour.');
await pool.end();
