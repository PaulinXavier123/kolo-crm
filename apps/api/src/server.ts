import './lib/tracing.js';
import { buildApp } from './app.js';
import { config } from './lib/config.js';
import { pool } from './lib/db.js';

const app = await buildApp();
await app.listen({ port: config.PORT, host: '0.0.0.0' });
const stop = async () => { await app.close(); await pool.end(); process.exit(0); };
process.on('SIGTERM', stop); process.on('SIGINT', stop);
