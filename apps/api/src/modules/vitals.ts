import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { q } from '../lib/db.js';
import { ctxOf, requirePerm } from '../lib/context.js';

// Règle 30 — Monitoring de la vitesse réelle (Core Web Vitals).
// Seuils officiels web.dev : au-delà de « poor », l'utilisateur perçoit l'écran comme lent ou instable.
export const THRESHOLDS: Record<string, [number, number]> = { LCP: [2500, 4000], FCP: [1800, 3000], CLS: [0.1, 0.25], INP: [200, 500], TTFB: [800, 1800] };
export const rate = (metric: string, v: number) => { const [g, p] = THRESHOLDS[metric]; return v <= g ? 'good' : v <= p ? 'needs-improvement' : 'poor'; };
// Les identifiants dans l'URL sont remplacés : on mesure un écran, pas une fiche précise.
export const normalizePage = (p: string) => p.split('?')[0].replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, ':id').slice(0, 120) || '/';

const Body = z.object({
  page: z.string().max(500),
  connection: z.string().max(12).optional(),
  device: z.enum(['mobile', 'desktop']).optional(),
  metrics: z.array(z.object({ name: z.enum(['LCP', 'FCP', 'CLS', 'INP', 'TTFB']), value: z.number().min(0).max(120_000) })).min(1).max(10),
});

export default async function vitalsRoutes(app: FastifyInstance) {
  app.post('/api/v1/rum', { config: { rateLimit: { max: 60, timeWindow: '1 minute' } } }, async (req, rep) => {
    const ctx = ctxOf(req); const b = Body.parse(req.body); const page = normalizePage(b.page);
    const rows = b.metrics.filter((m) => m.name !== 'CLS' || m.value <= 10);
    if (rows.length) {
      await q(`insert into web_vitals (workspace_id, page, metric, value, rating, connection, device)
        select $1, $2, m->>'name', (m->>'value')::float8, m->>'rating', $3, $4 from jsonb_array_elements($5::jsonb) m`,
        [ctx.workspaceId, page, b.connection ?? null, b.device ?? null, JSON.stringify(rows.map((m) => ({ ...m, rating: rate(m.name, m.value) })))]);
    }
    rep.code(204);
  });

  // Synthèse au 75e centile (référence Google) sur la période, globale et par écran.
  app.get('/api/v1/system/web-vitals', { preHandler: requirePerm('admin', 'read') }, async (req) => {
    const ws = ctxOf(req).workspaceId;
    const days = Math.min(90, Math.max(1, Number((req.query as any)?.days) || 7));
    const [global, pages] = await Promise.all([
      q(`select metric, count(*)::int as samples, percentile_cont(0.75) within group (order by value) as p75,
           round(100.0 * avg((rating = 'good')::int), 1) as good_pct
         from web_vitals where workspace_id=$1 and created_at > now() - ($2 || ' days')::interval group by metric`, [ws, days]),
      q(`select page, metric, count(*)::int as samples, percentile_cont(0.75) within group (order by value) as p75
         from web_vitals where workspace_id=$1 and created_at > now() - ($2 || ' days')::interval and metric in ('LCP', 'INP', 'CLS')
         group by page, metric order by page`, [ws, days]),
    ]);
    const byPage: Record<string, any> = {};
    for (const r of pages as any[]) { byPage[r.page] ??= { page: r.page, samples: 0 }; byPage[r.page][r.metric] = r.p75; byPage[r.page].samples = Math.max(byPage[r.page].samples, r.samples); }
    return {
      days, thresholds: THRESHOLDS,
      metrics: (global as any[]).map((r) => ({ ...r, rating: rate(r.metric, r.p75) })),
      pages: Object.values(byPage).sort((a: any, b: any) => (b.LCP ?? 0) - (a.LCP ?? 0)).slice(0, 20),
    };
  });
}
