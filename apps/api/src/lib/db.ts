import pg from 'pg';
import { config } from './config.js';

// Règle 25 : un pool unique et partagé, jamais une connexion par requête.
export const pool = new pg.Pool({
  // Migrations et création du compte : connexion directe (KOLO_DB_DIRECT=1), sans le pooler de Neon.
  connectionString: process.env.KOLO_DB_DIRECT === '1' && config.DATABASE_URL_UNPOOLED ? config.DATABASE_URL_UNPOOLED : config.DATABASE_URL,
  max: config.DB_POOL_MAX,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 5_000,
  statement_timeout: 15_000,
  application_name: 'kolo-crm-api',
});
pg.types.setTypeParser(1700, (v) => Number(v)); // numeric -> number
pg.types.setTypeParser(20, (v) => Number(v)); // bigint -> number

export type Queryable = pg.Pool | pg.PoolClient;

export async function q<T = any>(text: string, params: unknown[] = [], db: Queryable = pool): Promise<T[]> {
  const res = await db.query(text, params as any[]);
  return res.rows as T[];
}
export async function one<T = any>(text: string, params: unknown[] = [], db: Queryable = pool): Promise<T | null> {
  const rows = await q<T>(text, params, db);
  return rows[0] ?? null;
}
export async function tx<T>(fn: (c: pg.PoolClient) => Promise<T>): Promise<T> {
  const c = await pool.connect();
  try {
    await c.query('begin');
    const r = await fn(c);
    await c.query('commit');
    return r;
  } catch (e) {
    await c.query('rollback');
    throw e;
  } finally {
    c.release();
  }
}
