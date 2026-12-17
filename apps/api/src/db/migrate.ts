import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pool } from '../lib/db.js';
import { migrate } from './migrate-core.js';

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), 'migrations');
const files = await Promise.all((await fs.readdir(dir)).filter((f) => f.endsWith('.sql')).map(async (name) => ({ name, sql: await fs.readFile(path.join(dir, name), 'utf8') })));
try { await migrate(files); console.log('Base à jour.'); }
catch (e) { console.error('✘', (e as Error).message); process.exitCode = 1; }
await pool.end();
