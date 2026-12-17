import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { q, one, tx } from '../lib/db.js';
import { requirePerm, ctxOf } from '../lib/context.js';
import { badRequest, notFound } from '../lib/errors.js';
import { audit } from '../lib/audit.js';

export const TRIGGERS = ['contact.created', 'contact.updated', 'form.submitted', 'contact.subscribed', 'email.clicked', 'order.created', 'cart.abandoned', 'deal.created', 'deal.updated', 'deal.won', 'deal.lost', 'meeting.booked', 'date.birthday', 'api.event', 'payment.succeeded', 'ticket.created', 'whatsapp.received', 'loyalty.points_earned', 'loyalty.tier_reached', 'loyalty.reward_redeemed'] as const;
export const STEP_TYPES = ['send_email', 'send_sms', 'send_whatsapp', 'notify', 'set_attribute', 'add_tag', 'remove_tag', 'create_task', 'create_deal', 'assign', 'webhook', 'wait', 'condition', 'add_to_list', 'add_points', 'create_coupon', 'end'] as const;

const StepZ = z.object({
  key: z.string().regex(/^[a-z0-9_-]{1,40}$/), type: z.enum(STEP_TYPES), config: z.record(z.string(), z.any()).default({}),
  next_key: z.string().nullable().optional(), else_key: z.string().nullable().optional(),
});
const WorkflowZ = z.object({
  name: z.string().min(1).max(200),
  trigger: z.object({ type: z.enum(TRIGGERS), filter: z.record(z.string(), z.any()).optional() }),
  allow_reentry: z.boolean().default(false),
  steps: z.array(StepZ).max(100),
});

// Validation du graphe : clés uniques, liens existants, pas de cycle sans délai (protection anti-boucle).
export function validateGraph(steps: z.infer<typeof StepZ>[]) {
  const keys = new Set(steps.map((s) => s.key));
  if (keys.size !== steps.length) throw badRequest('Clés d\'étapes en double');
  for (const s of steps) for (const k of [s.next_key, s.else_key]) if (k && !keys.has(k)) throw badRequest(`Étape inconnue : ${k}`);
  const byKey = new Map(steps.map((s) => [s.key, s]));
  const visit = (k: string, seen: Set<string>): void => {
    const s = byKey.get(k); if (!s) return;
    if (s.type === 'wait') return; // un délai casse la boucle instantanée
    if (seen.has(k)) throw badRequest('Boucle détectée sans délai dans le scénario');
    const n = new Set(seen).add(k);
    for (const nx of [s.next_key, s.else_key]) if (nx) visit(nx, n);
  };
  for (const s of steps) visit(s.key, new Set());
}

export async function automationRoutes(app: FastifyInstance) {
  app.get('/api/v1/workflows', { preHandler: requirePerm('automation', 'read') }, async (req) =>
    q(`select w.id, w.name, w.status, w.trigger, w.version, w.updated_at,
        (select count(*)::int from workflow_executions e where e.workflow_id=w.id) as executions,
        (select count(*)::int from workflow_executions e where e.workflow_id=w.id and e.status in ('running','waiting')) as active_runs,
        (select count(*)::int from workflow_executions e where e.workflow_id=w.id and e.status='failed') as failed
      from workflows w where w.workspace_id=$1 order by w.updated_at desc limit 200`, [ctxOf(req).workspaceId]));
  app.get('/api/v1/workflows/:id', { preHandler: requirePerm('automation', 'read') }, async (req) => {
    const ws = ctxOf(req).workspaceId, id = (req.params as any).id;
    const [w, steps] = await Promise.all([
      one('select id, name, status, trigger, allow_reentry, version, stats, created_at, updated_at from workflows where id=$1 and workspace_id=$2', [id, ws]),
      q('select key, type, config, next_key, else_key, position from workflow_steps where workflow_id=$1 and workspace_id=$2 order by position', [id, ws]),
    ]);
    if (!w) throw notFound('Scénario'); return { ...w, steps };
  });
  const save = async (req: any, id?: string) => {
    const ctx = ctxOf(req); const b = WorkflowZ.parse(req.body);
    validateGraph(b.steps);
    return tx(async (c) => {
      const w = id
        ? await one<any>(`update workflows set name=$3, trigger=$4, allow_reentry=$5, version=version+1 where id=$1 and workspace_id=$2 returning id, version`, [id, ctx.workspaceId, b.name, b.trigger, b.allow_reentry], c)
        : await one<any>(`insert into workflows (workspace_id, name, trigger, allow_reentry) values ($1,$2,$3,$4) returning id, version`, [ctx.workspaceId, b.name, b.trigger, b.allow_reentry], c);
      if (!w) throw notFound('Scénario');
      await q('delete from workflow_steps where workflow_id=$1', [w.id], c);
      for (const [i, s] of b.steps.entries())
        await q('insert into workflow_steps (workspace_id, workflow_id, key, type, config, next_key, else_key, position) values ($1,$2,$3,$4,$5,$6,$7,$8)', [ctx.workspaceId, w.id, s.key, s.type, s.config, s.next_key ?? null, s.else_key ?? null, i], c);
      await audit({ workspaceId: ctx.workspaceId, actorId: ctx.userId, action: id ? 'update' : 'create', entity: 'workflows', entityId: w.id, ip: req.ip }, c);
      return w;
    });
  };
  app.post('/api/v1/workflows', { preHandler: requirePerm('automation', 'create') }, async (req, rep) => { rep.code(201); return save(req); });
  app.put('/api/v1/workflows/:id', { preHandler: requirePerm('automation', 'update') }, async (req) => save(req, (req.params as any).id));
  app.delete('/api/v1/workflows/:id', { preHandler: requirePerm('automation', 'delete') }, async (req, rep) => {
    const ctx = ctxOf(req);
    const r = await one('delete from workflows where id=$1 and workspace_id=$2 returning id', [(req.params as any).id, ctx.workspaceId]); if (!r) throw notFound('Scénario');
    await audit({ workspaceId: ctx.workspaceId, actorId: ctx.userId, action: 'delete', entity: 'workflows', entityId: (req.params as any).id, ip: req.ip }); rep.code(204);
  });
  for (const [verb, status] of [['activate', 'active'], ['pause', 'paused']] as const) {
    app.post(`/api/v1/workflows/:id/${verb}`, { preHandler: requirePerm('automation', 'update') }, async (req) => {
      const ctx = ctxOf(req), id = (req.params as any).id;
      if (verb === 'activate') { const n = await one<any>('select count(*)::int n from workflow_steps where workflow_id=$1', [id]); if (!n?.n) throw badRequest('Ajoutez au moins une étape'); }
      const r = await one(`update workflows set status=$3 where id=$1 and workspace_id=$2 returning id`, [id, ctx.workspaceId, status]); if (!r) throw notFound('Scénario');
      // Suspension : les exécutions en attente sont mises en pause ; reprise : elles repartent.
      if (verb === 'pause') await q(`update workflow_executions set status='paused' where workflow_id=$1 and status='waiting'`, [id]);
      else await q(`update workflow_executions set status='waiting', next_run_at = greatest(coalesce(next_run_at, now()), now()) where workflow_id=$1 and status='paused'`, [id]);
      await audit({ workspaceId: ctx.workspaceId, actorId: ctx.userId, action: `workflow.${verb}`, entity: 'workflows', entityId: id, ip: req.ip });
      return { ok: true, status };
    });
  }
  app.get('/api/v1/workflows/:id/executions', { preHandler: requirePerm('automation', 'read') }, async (req) =>
    q(`select e.id, e.status, e.current_step, e.steps_run, e.error, e.next_run_at, e.created_at, e.updated_at, coalesce(c.first_name,'')||' '||coalesce(c.last_name,'') as contact_name, c.email
       from workflow_executions e left join contacts c on c.id=e.contact_id where e.workflow_id=$1 and e.workspace_id=$2 order by e.created_at desc limit 100`, [(req.params as any).id, ctxOf(req).workspaceId]));
  app.get('/api/v1/workflow-executions/:id/logs', { preHandler: requirePerm('automation', 'read') }, async (req) =>
    q(`select l.step_key, l.status, l.message, l.created_at from workflow_logs l join workflow_executions e on e.id=l.execution_id where l.execution_id=$1 and e.workspace_id=$2 order by l.created_at`, [(req.params as any).id, ctxOf(req).workspaceId]));
  app.get('/api/v1/workflows-meta', { preHandler: requirePerm('automation', 'read') }, async () => ({ triggers: TRIGGERS, steps: STEP_TYPES }));
}
