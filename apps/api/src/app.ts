import nodeCrypto from 'node:crypto';
import vitalsRoutes from './modules/vitals.js';
import Fastify, { FastifyError } from 'fastify';
import cookie from '@fastify/cookie';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import compress from '@fastify/compress';
import multipart from '@fastify/multipart';
import swagger from '@fastify/swagger';
import swaggerUi from '@fastify/swagger-ui';
import { ZodError } from 'zod';
import { config, isProd } from './lib/config.js';
import { HttpError } from './lib/errors.js';
import { redis, redisPing } from './lib/redis.js';
import { processDue } from './lib/queue.js';
import { requireAuth } from './lib/context.js';
import { registerResource } from './lib/resource.js';
import { one, q } from './lib/db.js';
import { ALL } from './modules/resources.js';
import { authRoutes } from './modules/auth.js';
import { crmRoutes } from './modules/crm.js';
import { salesRoutes } from './modules/sales.js';
import { marketingRoutes } from './modules/marketing.js';
import { clientRoutes } from './modules/clients.js';
import { funnelRoutes } from './modules/funnel.js';
import { automationRoutes } from './modules/automation.js';
import { serviceRoutes } from './modules/service.js';
import { commerceRoutes } from './modules/commerce.js';
import { analyticsRoutes } from './modules/analytics.js';
import { adminRoutes } from './modules/admin.js';
import { fileRoutes } from './modules/files.js';
import { aiRoutes } from './modules/ai-routes.js';
import { connectorRoutes } from './modules/connectors.js';
import { socialRoutes } from './modules/social.js';
import { prospectionRoutes } from './modules/prospection.js';

export async function buildApp(opts: { rewriteUrl?: (url: string) => string } = {}) {
  const app = Fastify({
    logger: config.NODE_ENV === 'test' ? false : { level: isProd ? 'info' : 'debug', redact: ['req.headers.authorization', 'req.headers.cookie', 'req.headers["x-csrf-token"]'] },
    rewriteUrl: opts.rewriteUrl ? (req) => opts.rewriteUrl!(req.url ?? '/') : undefined,
    trustProxy: true, bodyLimit: 2 * 1024 * 1024, requestTimeout: 30_000,
    // Corrélation : chaque requête porte un identifiant, renvoyé dans X-Request-Id (traçabilité des lenteurs et erreurs).
    genReqId: (req) => String(req.headers['x-request-id'] ?? crypto.randomUUID()), requestIdHeader: 'x-request-id',
  });

  // Corps brut conservé pour vérifier les signatures des webhooks entrants (Stripe, Meta).
  app.addContentTypeParser('application/json', { parseAs: 'string' }, (req, body, done) => {
    (req as any).rawBody = body;
    try { done(null, body ? JSON.parse(body as string) : {}); } catch { done(Object.assign(new Error('JSON invalide'), { statusCode: 400 }), undefined); }
  });
  app.addContentTypeParser('application/x-www-form-urlencoded', { parseAs: 'string' }, (req, body, done) => { (req as any).rawBody = body; done(null, Object.fromEntries(new URLSearchParams(body as string))); });

  await app.register(helmet, { contentSecurityPolicy: false, crossOriginResourcePolicy: { policy: config.CROSS_SITE ? 'cross-origin' : 'same-site' }, hsts: isProd ? { maxAge: 31536000, includeSubDomains: true } : false });
  await app.register(cookie);
  // Interface sur un autre domaine que l'API (GitHub Pages + Supabase) : seule l'adresse de l'interface est autorisée, avec cookies.
  if (config.CROSS_SITE) await app.register(cors, { origin: new URL(config.APP_URL).origin, credentials: true, maxAge: 86400, methods: ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['content-type', 'x-csrf-token', 'idempotency-key', 'x-request-id'], exposedHeaders: ['x-request-id', 'server-timing', 'content-disposition'] });
  // Règle 9 : compression Brotli/gzip des réponses JSON et HTML (> 1 Ko). Sur Supabase, la passerelle compresse déjà.
  if (config.PLATFORM !== 'supabase') await app.register(compress, { encodings: ['br', 'gzip'], threshold: 1024 });
  await app.register(rateLimit, { global: true, max: 300, timeWindow: '1 minute', ...(redis ? { redis } : {}), keyGenerator: (req) => req.ip, nameSpace: 'kolo-rl:' });
  await app.register(multipart, { limits: { fileSize: 15 * 1024 * 1024, files: 1 } });
  await app.register(swagger, { openapi: { info: { title: 'KOLO CRM API', version: '1.0.0', description: 'API REST versionnée de KOLO CRM. Authentification : cookie de session (interface) ou `Authorization: Bearer kolo_…` (clé API à portée limitée). Les écritures acceptent `Idempotency-Key`.' },
    components: { securitySchemes: { apiKey: { type: 'http', scheme: 'bearer' } } }, security: [{ apiKey: [] }] } });
  // L'interface Swagger sert des fichiers statiques depuis le disque, interdit sur Supabase : seule la spécification JSON y est exposée.
  if (config.PLATFORM === 'supabase') app.get('/api/docs/json', { schema: { hide: true } }, async () => app.swagger());
  else await app.register(swaggerUi, { routePrefix: '/api/docs' });

  app.setErrorHandler((err: FastifyError | HttpError | ZodError, req, rep) => {
    if (err instanceof ZodError) return rep.code(400).send({ error: 'validation', message: 'Données invalides', details: err.issues.map((i) => ({ path: i.path.join('.'), message: i.message })) });
    if (err instanceof HttpError) return rep.code(err.status).send({ error: err.code, message: err.message, details: err.details });
    const status = (err as FastifyError).statusCode ?? 500;
    if (status === 429) return rep.code(429).send({ error: 'rate_limited', message: 'Trop de requêtes, réessayez dans un instant.' });
    if (status < 500) return rep.code(status).send({ error: 'bad_request', message: err.message });
    if ((err as any).code === '23505') return rep.code(409).send({ error: 'conflict', message: 'Cette valeur existe déjà.' });
    if (['22P02', '22007', '22008', '23503'].includes((err as any).code)) return rep.code(400).send({ error: 'bad_request', message: 'Valeur ou référence invalide.' });
    req.log.error(err);
    return rep.code(500).send({ error: 'internal', message: 'Erreur interne', requestId: req.id });
  });

  // Idempotence : une écriture rejouée avec la même Idempotency-Key renvoie la même réponse sans re-créer la ressource.
  app.addHook('preHandler', async (req, rep) => {
    const key = req.headers['idempotency-key'];
    if (!key || req.method !== 'POST' || !req.ctx) return;
    const hit = await one<any>(`select status_code, response from idempotency_keys where workspace_id=$1 and key=$2 and created_at > now() - interval '24 hours'`, [req.ctx.workspaceId, String(key).slice(0, 120)]);
    if (hit) { rep.header('idempotent-replay', 'true'); return rep.code(hit.status_code).send(hit.response); }
  });
  app.addHook('onSend', async (req, rep, payload) => {
    const key = req.headers['idempotency-key'];
    if (key && req.method === 'POST' && req.ctx && rep.statusCode < 300 && !rep.getHeader('idempotent-replay') && typeof payload === 'string')
      await q(`insert into idempotency_keys (key, workspace_id, method, path, status_code, response) values ($1,$2,$3,$4,$5,$6) on conflict do nothing`, [String(key).slice(0, 120), req.ctx.workspaceId, req.method, req.url, rep.statusCode, payload]).catch(() => {});
    // Temps serveur exposé pour le diagnostic des lenteurs (règle 18, complément aux traces).
    rep.header('server-timing', `app;dur=${rep.elapsedTime.toFixed(1)}`);
    return payload;
  });

  app.get('/health', async () => ({ ok: true }));
  app.get('/ready', async () => { await one('select 1'); await redisPing(); return { ok: true }; });

  // Tâches planifiées appelées par Vercel Cron (voir apps/web/vercel.json). Vercel envoie « Authorization: Bearer <CRON_SECRET> ».
  // En mode serveur, ces tâches tournent dans le worker BullMQ : les routes restent utilisables pour un déclenchement manuel.
  const cronGuard = async (req: any) => {
    const secret = config.CRON_SECRET;
    if (!secret) throw Object.assign(new Error('CRON_SECRET manquante dans les variables du projet.'), { statusCode: 503 });
    const given = String(req.headers.authorization ?? '');
    const expected = `Bearer ${secret}`;
    if (given.length !== expected.length || !nodeCrypto.timingSafeEqual(Buffer.from(given), Buffer.from(expected))) throw Object.assign(new Error('Accès refusé'), { statusCode: 401 });
  };
  app.get('/api/cron/tick', { preHandler: cronGuard, config: { rateLimit: false } }, async () => {
    const t0 = Date.now();
    const { tick } = await import('./workers/maintenance.js');
    await tick();
    const jobs = config.QUEUE_DRIVER === 'postgres' ? await processDue(Math.max(5_000, 50_000 - (Date.now() - t0))) : null;
    return { ok: true, jobs, ms: Date.now() - t0 };
  });
  app.get('/api/cron/daily', { preHandler: cronGuard, config: { rateLimit: false } }, async () => {
    const { daily } = await import('./workers/maintenance.js');
    await daily(); return { ok: true };
  });

  await app.register(authRoutes);
  // Les routes publiques (formulaires, pages, suivi, réservation, chat, webhooks fournisseurs) sont déclarées dans leurs modules
  // avec un préfixe /public, /t, /u, /p ou /api/v1/hooks et sont exclues de l'authentification ci-dessous.
  // Tout le reste exige une session ou une clé API, puis une permission vérifiée côté serveur.
  await app.register(async (priv) => {
    priv.addHook('preHandler', async (req, rep) => {
      const url = req.routeOptions.url ?? '';
      if (/^\/(public|t|u|p)\//.test(url) || url.startsWith('/api/v1/hooks/')) return;
      await requireAuth()(req, rep);
    });
    // Métadonnées des ressources : l'interface construit ses tableaux et formulaires à partir du schéma serveur (une seule source de vérité).
    const meta = ALL.map((d) => ({ name: d.name, module: d.module, label: d.label, softDelete: !!d.softDelete,
      fields: d.fields.map(({ name, type, values, required, ref }) => ({ name, type, values, required, ref })),
      list: d.list, filters: d.filters ?? [], sorts: d.sorts ?? [], search: !!d.search?.length,
      readOnly: d.name === 'events', noCreate: d.name === 'payments' || d.name === 'events' }));
    priv.get('/api/v1/meta/resources', async (_req, rep) => { rep.header('cache-control', 'private, max-age=300'); return meta; });
    for (const def of ALL) registerResource(priv, def, def.name === 'events' ? { skip: ['create', 'update', 'delete'] } : def.name === 'payments' ? { skip: ['create', 'delete'] } : {});
    await priv.register(crmRoutes); await priv.register(salesRoutes); await priv.register(marketingRoutes); await priv.register(funnelRoutes); await priv.register(clientRoutes); await priv.register(automationRoutes);
    await priv.register(serviceRoutes); await priv.register(commerceRoutes); await priv.register(analyticsRoutes); await priv.register(adminRoutes);
    await priv.register(fileRoutes); await priv.register(aiRoutes); await priv.register(vitalsRoutes); await priv.register(connectorRoutes); await priv.register(socialRoutes); await priv.register(prospectionRoutes);
  });
  return app;
}
