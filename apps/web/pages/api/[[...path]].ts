// Passerelle Vercel : le moteur Fastify de KOLO CRM (apps/api) est exécuté dans une fonction Vercel,
// sur le même domaine que l'interface (cookies SameSite=Strict, pas de CORS).
// Reçoit /api/* directement, et /public, /t, /u, /p, /health via les réécritures de next.config.ts (préfixe /api/__kolo).
import type { NextApiRequest, NextApiResponse } from 'next';
import type { FastifyInstance } from 'fastify';

export const config = {
  api: { bodyParser: false, responseLimit: false, externalResolver: true },
  maxDuration: 300,
};

let app: Promise<FastifyInstance> | null = null;
function engine() {
  app ??= (async () => {
    const { buildApp } = await import('@kolo/api/src/app');
    const a = await buildApp();
    await a.ready();
    return a;
  })().catch((e) => { app = null; throw e; });
  return app;
}

const PREFIX = '/api/__kolo';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  let fastify: FastifyInstance;
  try { fastify = await engine(); } catch (e: any) {
    console.error('[kolo] démarrage du moteur impossible :', e?.message);
    res.status(503).json({ error: 'Moteur indisponible', detail: String(e?.message ?? e).slice(0, 300) });
    return;
  }
  if (req.url?.startsWith(PREFIX)) req.url = req.url.slice(PREFIX.length) || '/';
  await new Promise<void>((resolve) => {
    res.once('finish', resolve); res.once('close', resolve);
    fastify.routing(req, res);
  });
}
