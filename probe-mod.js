import pg from 'npm:pg@8';
import Fastify from 'npm:fastify@5';
export async function start() {
  const pool = new pg.Pool({ connectionString: Deno.env.get('SUPABASE_DB_URL'), max: 1 });
  const app = Fastify();
  app.get('/*', async (req, rep) => { const r = await pool.query('select 1 as one'); rep.type('text/html'); return '<p>remote-ok ' + r.rows[0].one + '</p>'; });
  await app.listen({ port: 8000, host: '0.0.0.0' });
}
