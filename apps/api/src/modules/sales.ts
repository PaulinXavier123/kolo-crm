import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { q, one, tx } from '../lib/db.js';
import { requirePerm, ctxOf } from '../lib/context.js';
import { badRequest, notFound } from '../lib/errors.js';
import { audit } from '../lib/audit.js';
import { emit } from '../lib/events.js';
import { invalidatePrefix } from '../lib/redis.js';
import { quoteHtml } from './render.js';

export async function salesRoutes(app: FastifyInstance) {
  // Pipeline complet (étapes + opportunités) en 2 requêtes parallèles, pas une par colonne (règles 8 et 16).
  app.get('/api/v1/pipelines/:id/board', { preHandler: requirePerm('sales', 'read') }, async (req) => {
    const ws = ctxOf(req).workspaceId, id = (req.params as any).id; const { owner_id, q: search } = req.query as any;
    const params: unknown[] = [id, ws]; let extra = '';
    if (owner_id) { params.push(owner_id); extra += ` and d.owner_id=$${params.length}`; }
    if (search) { params.push(`%${search}%`); extra += ` and d.name ilike $${params.length}`; }
    const [stages, deals] = await Promise.all([
      q('select id, name, position, probability, kind from pipeline_stages where pipeline_id=$1 and workspace_id=$2 order by position', [id, ws]),
      q(`select d.id, d.name, d.stage_id, d.value, d.currency, d.owner_id, u.name as owner_name, co.name as company_name, d.expected_close_date, d.status, d.position
         from deals d left join users u on u.id=d.owner_id left join companies co on co.id=d.company_id
         where d.pipeline_id=$1 and d.workspace_id=$2 and d.archived_at is null${extra} order by d.position, d.created_at limit 1000`, params),
    ]);
    if (!stages.length) throw notFound('Pipeline');
    return { stages, deals };
  });

  app.post('/api/v1/pipelines/with-stages', { preHandler: requirePerm('sales', 'create') }, async (req) => {
    const ctx = ctxOf(req);
    const b = z.object({ name: z.string().min(1), stages: z.array(z.object({ name: z.string().min(1), probability: z.number().int().min(0).max(100), kind: z.enum(['open', 'won', 'lost']).default('open') })).min(2).max(20) }).parse(req.body);
    return tx(async (c) => {
      const p = await one<any>('insert into pipelines (workspace_id, name) values ($1,$2) returning id, name', [ctx.workspaceId, b.name], c);
      for (const [i, s] of b.stages.entries()) await q('insert into pipeline_stages (workspace_id, pipeline_id, name, position, probability, kind) values ($1,$2,$3,$4,$5,$6)', [ctx.workspaceId, p.id, s.name, i, s.probability, s.kind], c);
      await audit({ workspaceId: ctx.workspaceId, actorId: ctx.userId, action: 'create', entity: 'pipelines', entityId: p.id, ip: req.ip }, c);
      return p;
    });
  });

  // Déplacement (glisser-déposer) : changement d'étape, statut gagné/perdu, historique et événements.
  app.post('/api/v1/deals/:id/move', { preHandler: requirePerm('sales', 'update') }, async (req) => {
    const ctx = ctxOf(req), id = (req.params as any).id;
    const b = z.object({ stageId: z.string().uuid(), position: z.number().optional(), lostReason: z.string().max(500).optional() }).parse(req.body);
    const result = await tx(async (c) => {
      const d = await one<any>('select id, name, stage_id, pipeline_id, value from deals where id=$1 and workspace_id=$2 for update', [id, ctx.workspaceId], c); if (!d) throw notFound('Opportunité');
      const st = await one<any>('select id, name, kind, probability from pipeline_stages where id=$1 and pipeline_id=$2', [b.stageId, d.pipeline_id], c); if (!st) throw badRequest('Étape invalide');
      if (st.kind === 'lost' && !b.lostReason) throw badRequest('Indiquez le motif de perte');
      const status = st.kind === 'open' ? 'open' : st.kind;
      await q(`update deals set stage_id=$2, status=$3, position=coalesce($4, position), probability=$5, lost_reason=coalesce($6, lost_reason), closed_at = case when $3='open' then null else coalesce(closed_at, now()) end where id=$1`,
        [id, st.id, status, b.position ?? null, st.probability, b.lostReason ?? null], c);
      const contacts = await q<any>('select contact_id from deal_contacts where deal_id=$1 order by created_at', [id], c);
      if (d.stage_id !== st.id) {
        await q(`insert into activities (workspace_id,type,subject,deal_id,contact_id,user_id,metadata) values ($1,'stage_change',$2,$3,$4,$5,$6)`,
          [ctx.workspaceId, `Étape : ${st.name}`, id, contacts[0]?.contact_id ?? null, ctx.userId, { from: d.stage_id, to: st.id }], c);
        if (status !== 'open') await q(`update contacts set status='customer' where id = any($1) and $2='won'`, [contacts.map((x) => x.contact_id), status], c);
      }
      return { d, st, status, changed: d.stage_id !== st.id, contactId: (contacts[0]?.contact_id ?? null) as string | null };
    });
    if (result.changed) {
      // Le contact principal de l'opportunité accompagne l'événement : sans lui, aucun scénario (remerciement, fidélisation) ne peut démarrer.
      const who = { contactId: result.contactId };
      await emit(ctx.workspaceId, 'deal.updated', { id, stage: result.st.name }, who);
      if (result.status === 'won') await emit(ctx.workspaceId, 'deal.won', { id, name: result.d.name, value: result.d.value }, who);
      if (result.status === 'lost') await emit(ctx.workspaceId, 'deal.lost', { id, name: result.d.name, reason: b.lostReason }, who);
      await invalidatePrefix(`dash:${ctx.workspaceId}`);
    }
    return { ok: true, status: result.status };
  });

  app.post('/api/v1/deals/:id/contacts', { preHandler: requirePerm('sales', 'update') }, async (req) => {
    const ctx = ctxOf(req), id = (req.params as any).id;
    const { contactId, remove } = z.object({ contactId: z.string().uuid(), remove: z.boolean().default(false) }).parse(req.body);
    const ok = await one(`select 1 from deals d, contacts c where d.id=$1 and c.id=$2 and d.workspace_id=$3 and c.workspace_id=$3`, [id, contactId, ctx.workspaceId]); if (!ok) throw notFound();
    if (remove) await q('delete from deal_contacts where deal_id=$1 and contact_id=$2', [id, contactId]);
    else await q('insert into deal_contacts (deal_id, contact_id) values ($1,$2) on conflict do nothing', [id, contactId]);
    return { ok: true };
  });
  app.get('/api/v1/deals/:id/related', { preHandler: requirePerm('sales', 'read') }, async (req) => {
    const ws = ctxOf(req).workspaceId, id = (req.params as any).id;
    const [contacts, activities, tasks, quotes] = await Promise.all([
      q(`select c.id, c.first_name, c.last_name, c.email from deal_contacts dc join contacts c on c.id=dc.contact_id where dc.deal_id=$1 and c.workspace_id=$2`, [id, ws]),
      q(`select a.id, a.type, a.subject, a.body, a.occurred_at, u.name as user_name from activities a left join users u on u.id=a.user_id where a.deal_id=$1 and a.workspace_id=$2 order by occurred_at desc limit 50`, [id, ws]),
      q(`select id, title, status, due_at, priority from tasks where deal_id=$1 and workspace_id=$2 order by due_at nulls last`, [id, ws]),
      q(`select id, number, status, total, currency from quotes where deal_id=$1 and workspace_id=$2 order by created_at desc`, [id, ws]),
    ]);
    return { contacts, activities, tasks, quotes };
  });

  // Prévisions : total, pondéré, gagné, perdu, par mois et par commercial, durée moyenne du cycle.
  app.get('/api/v1/forecast', { preHandler: requirePerm('sales', 'read') }, async (req) => {
    const ws = ctxOf(req).workspaceId; const { pipeline_id } = req.query as any;
    const params: unknown[] = [ws]; let f = '';
    if (pipeline_id) { params.push(pipeline_id); f = ` and d.pipeline_id=$2`; }
    const [totals, byMonth, byOwner, cycle] = await Promise.all([
      one(`select coalesce(sum(d.value) filter (where d.status='open'),0) as open_total, coalesce(sum(d.value * coalesce(d.probability, s.probability) / 100.0) filter (where d.status='open'),0) as weighted,
             coalesce(sum(d.value) filter (where d.status='won'),0) as won_total, count(*) filter (where d.status='won')::int as won_count,
             coalesce(sum(d.value) filter (where d.status='lost'),0) as lost_total, count(*) filter (where d.status='lost')::int as lost_count, count(*) filter (where d.status='open')::int as open_count
           from deals d join pipeline_stages s on s.id=d.stage_id where d.workspace_id=$1 and d.archived_at is null${f}`, params),
      q(`select to_char(date_trunc('month', coalesce(d.expected_close_date, d.created_at::date)), 'YYYY-MM') as month, sum(d.value)::float as total, sum(d.value * coalesce(d.probability, s.probability) / 100.0)::float as weighted
         from deals d join pipeline_stages s on s.id=d.stage_id where d.workspace_id=$1 and d.status='open' and d.archived_at is null${f} group by 1 order by 1 limit 12`, params),
      q(`select coalesce(u.name,'Non attribué') as owner, sum(d.value) filter (where d.status='open')::float as open_total, sum(d.value) filter (where d.status='won')::float as won_total,
         count(*) filter (where d.status='won')::int as won, count(*) filter (where d.status in ('won','lost'))::int as closed
         from deals d left join users u on u.id=d.owner_id where d.workspace_id=$1 and d.archived_at is null${f} group by 1 order by 3 desc nulls last`, params),
      one(`select round(avg(extract(epoch from (d.closed_at - d.created_at))/86400))::int as avg_days, round(avg(d.value))::float as avg_value from deals d where d.workspace_id=$1 and d.status='won'${f}`, params),
    ]);
    return { totals, byMonth, byOwner, cycle };
  });

  // Devis : rendu HTML imprimable (Export PDF via « Imprimer → PDF » ou via le rendu serveur Chromium en déploiement).
  app.get('/api/v1/quotes/:id/html', { preHandler: requirePerm('sales', 'read') }, async (req, rep) => {
    const ws = ctxOf(req).workspaceId;
    const qd = await one<any>(`select q.number, q.title, q.status, q.currency, q.valid_until, q.terms, q.items, q.subtotal, q.discount_total, q.tax_total, q.total, q.created_at,
        co.name as company_name, co.address as company_address, ct.first_name, ct.last_name, ct.email, w.name as ws_name
      from quotes q join workspaces w on w.id=q.workspace_id left join companies co on co.id=q.company_id left join contacts ct on ct.id=q.contact_id where q.id=$1 and q.workspace_id=$2`, [(req.params as any).id, ws]);
    if (!qd) throw notFound('Devis');
    rep.header('content-type', 'text/html; charset=utf-8').header('content-security-policy', "default-src 'none'; style-src 'unsafe-inline'; img-src data:");
    return quoteHtml(qd);
  });
  app.post('/api/v1/quotes/:id/duplicate', { preHandler: requirePerm('sales', 'create') }, async (req) => {
    const ctx = ctxOf(req);
    const src = await one<any>('select title, contact_id, company_id, deal_id, currency, terms, items, global_discount, subtotal, discount_total, tax_total, total from quotes where id=$1 and workspace_id=$2', [(req.params as any).id, ctx.workspaceId]);
    if (!src) throw notFound('Devis');
    const year = new Date().getFullYear();
    const n = await one<any>(`select count(*)::int + 1 as n from quotes where workspace_id=$1 and number like $2`, [ctx.workspaceId, `DEV-${year}-%`]);
    return one(`insert into quotes (workspace_id, number, title, contact_id, company_id, deal_id, currency, terms, items, global_discount, subtotal, discount_total, tax_total, total, created_by)
      values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15) returning id, number`,
      [ctx.workspaceId, `DEV-${year}-${String(n.n).padStart(4, '0')}`, src.title, src.contact_id, src.company_id, src.deal_id, src.currency, src.terms, JSON.stringify(src.items), src.global_discount, src.subtotal, src.discount_total, src.tax_total, src.total, ctx.userId]);
  });

  // Tâches : marquer terminée, liste « mes tâches » en retard / du jour.
  app.get('/api/v1/tasks/mine', { preHandler: requirePerm('sales', 'read') }, async (req) => {
    const ctx = ctxOf(req);
    return q(`select t.id, t.title, t.type, t.due_at, t.priority, t.status, t.contact_id, coalesce(c.first_name,'')||' '||coalesce(c.last_name,'') as contact_name, (t.due_at < now()) as overdue
      from tasks t left join contacts c on c.id=t.contact_id where t.workspace_id=$1 and t.assignee_id=$2 and t.status in ('todo','in_progress') order by t.due_at asc nulls last limit 50`, [ctx.workspaceId, ctx.userId]);
  });
}
