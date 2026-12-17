import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { q, one } from '../lib/db.js';
import { requirePerm, ctxOf } from '../lib/context.js';
import { cached } from '../lib/redis.js';
import { badRequest } from '../lib/errors.js';

const Period = z.object({ from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(), to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional() });
function range(qy: any) {
  const p = Period.parse(qy);
  const to = p.to ? new Date(p.to + 'T23:59:59Z') : new Date();
  const from = p.from ? new Date(p.from + 'T00:00:00Z') : new Date(to.getTime() - 30 * 86400_000);
  return { from, to };
}

export async function dashboardData(ws: string, userId: string, from: Date, to: Date) {
  // Toutes les requêtes indépendantes partent en parallèle (règle 16), le résultat est mis en cache Redis 60 s (règle 10).
  const P = [ws, from, to];
  const [contacts, deals, campaigns, msgs, tasks, meetings, activity, team, tickets, revenueByMonth, automations] = await Promise.all([
    one(`select count(*) filter (where archived_at is null)::int as total, count(*) filter (where created_at between $2 and $3)::int as new,
           count(*) filter (where status='qualified' and archived_at is null)::int as qualified, count(*) filter (where status='customer' and archived_at is null)::int as customers from contacts where workspace_id=$1`, P),
    one(`select count(*) filter (where status='open' and archived_at is null)::int as open, count(*) filter (where status='won' and closed_at between $2 and $3)::int as won,
           count(*) filter (where status='lost' and closed_at between $2 and $3)::int as lost, coalesce(sum(value) filter (where status='won' and closed_at between $2 and $3),0)::float as revenue,
           coalesce(sum(d.value * coalesce(d.probability, s.probability)/100.0) filter (where d.status='open' and d.archived_at is null),0)::float as forecast
         from deals d join pipeline_stages s on s.id=d.stage_id where d.workspace_id=$1`, P),
    one(`select count(*) filter (where status in ('sending','scheduled'))::int as active, count(*) filter (where status='sent' and sent_at between $2 and $3)::int as sent from campaigns where workspace_id=$1`, P),
    one(`select count(*)::int as sent, count(*) filter (where m.status in ('delivered','read'))::int as delivered,
           count(distinct e.message_id) filter (where e.type='clicked')::int as clicked, count(distinct e.message_id) filter (where e.type='bounced')::int as bounced
         from messages m left join message_events e on e.message_id=m.id where m.workspace_id=$1 and m.created_at between $2 and $3 and m.transactional=false`, P),
    one(`select count(*) filter (where due_at < now() and status in ('todo','in_progress'))::int as overdue, count(*) filter (where status in ('todo','in_progress'))::int as open from tasks where workspace_id=$1 and (assignee_id=$2 or $2 is null)`, [ws, userId]),
    q(`select m.id, m.title, m.starts_at, coalesce(c.first_name,'')||' '||coalesce(c.last_name,'') as contact_name from meetings m left join contacts c on c.id=m.contact_id
       where m.workspace_id=$1 and m.starts_at > now() and m.status='confirmed' order by m.starts_at limit 5`, [ws]),
    q(`select a.id, a.type, a.subject, a.occurred_at, u.name as user_name, a.contact_id from activities a left join users u on u.id=a.user_id where a.workspace_id=$1 order by a.occurred_at desc limit 8`, [ws]),
    q(`select u.name, count(d.id) filter (where d.status='won' and d.closed_at between $2 and $3)::int as won, coalesce(sum(d.value) filter (where d.status='won' and d.closed_at between $2 and $3),0)::float as revenue,
         (select count(*)::int from tasks t where t.assignee_id=u.id and t.status='done' and t.completed_at between $2 and $3) as tasks_done
       from users u left join deals d on d.owner_id=u.id where u.workspace_id=$1 and u.status='active' group by u.id order by revenue desc limit 8`, P),
    one(`select count(*) filter (where status in ('open','pending'))::int as open, count(*) filter (where due_at < now() and status in ('open','pending'))::int as breached from tickets where workspace_id=$1`, [ws]),
    q(`select to_char(date_trunc('month', closed_at), 'YYYY-MM') as month, sum(value)::float as revenue from deals where workspace_id=$1 and status='won' and closed_at > now() - interval '12 months' group by 1 order by 1`, [ws]),
    one(`select count(*) filter (where status='active')::int as active, (select count(*)::int from workflow_executions e where e.workspace_id=$1 and e.status='failed' and e.updated_at > now() - interval '7 days') as failed_7d from workflows where workspace_id=$1`, [ws]),
  ]);
  const m: any = msgs, d: any = deals;
  return {
    period: { from, to }, contacts, deals, campaigns, tasks, meetings, activity, team, tickets, revenueByMonth, automations,
    email: { ...m, deliverability: m.sent ? Math.round((m.delivered / m.sent) * 1000) / 10 : null, clickRate: m.sent ? Math.round((m.clicked / m.sent) * 1000) / 10 : null },
    conversion: d.won + d.lost ? Math.round((d.won / (d.won + d.lost)) * 1000) / 10 : null,
  };
}

export async function analyticsRoutes(app: FastifyInstance) {
  app.get('/api/v1/analytics/dashboard', { preHandler: requirePerm('analytics', 'read') }, async (req) => {
    const ctx = ctxOf(req); const { from, to } = range(req.query);
    return cached(`dash:${ctx.workspaceId}:${ctx.userId}:${from.toISOString().slice(0, 10)}:${to.toISOString().slice(0, 13)}`, 60, () => dashboardData(ctx.workspaceId, ctx.userId!, from, to));
  });

  // Rapports prédéfinis et personnalisés : dimension × mesure sur une entité, avec filtres de période.
  const DIMENSIONS: Record<string, Record<string, string>> = {
    contacts: { source: "coalesce(t.source,'—')", status: 't.status', city: "coalesce(t.city,'—')", month: "to_char(date_trunc('month', t.created_at),'YYYY-MM')", owner: "coalesce(u.name,'Non attribué')" },
    deals: { stage: 's.name', owner: "coalesce(u.name,'Non attribué')", source: "coalesce(t.source,'—')", service: "coalesce(t.service,'—')", status: 't.status', month: "to_char(date_trunc('month', t.created_at),'YYYY-MM')" },
    tickets: { status: 't.status', priority: 't.priority', category: "coalesce(t.category,'—')", owner: "coalesce(u.name,'Non attribué')" },
    orders: { status: 't.status', source: 't.source', month: "to_char(date_trunc('month', t.created_at),'YYYY-MM')" },
  };
  const MEASURES: Record<string, Record<string, string>> = {
    contacts: { count: 'count(*)::int', avg_score: 'round(avg(t.score))::int' },
    deals: { count: 'count(*)::int', value: 'coalesce(sum(t.value),0)::float', avg_value: 'round(avg(t.value))::float', win_rate: "round(100.0 * count(*) filter (where t.status='won') / nullif(count(*) filter (where t.status in ('won','lost')),0), 1)::float" },
    tickets: { count: 'count(*)::int' }, orders: { count: 'count(*)::int', revenue: 'coalesce(sum(t.total),0)::float' },
  };
  const JOINS: Record<string, string> = { contacts: 'left join users u on u.id=t.owner_id', deals: 'left join users u on u.id=t.owner_id join pipeline_stages s on s.id=t.stage_id', tickets: 'left join users u on u.id=t.assignee_id', orders: '' };
  app.post('/api/v1/analytics/run', { preHandler: requirePerm('analytics', 'read') }, async (req) => {
    const ws = ctxOf(req).workspaceId;
    const b = z.object({ entity: z.enum(['contacts', 'deals', 'tickets', 'orders']), dimension: z.string(), measure: z.string(), from: z.string().optional(), to: z.string().optional() }).parse(req.body);
    const dim = DIMENSIONS[b.entity][b.dimension], mea = MEASURES[b.entity][b.measure];
    if (!dim || !mea) throw badRequest('Dimension ou mesure non disponible');
    const { from, to } = range(b);
    return { rows: await q(`select ${dim} as label, ${mea} as value from ${b.entity} t ${JOINS[b.entity]} where t.workspace_id=$1 and t.created_at between $2 and $3 group by 1 order by 2 desc nulls last limit 50`, [ws, from, to]) };
  });
  app.get('/api/v1/analytics/meta', { preHandler: requirePerm('analytics', 'read') }, async () => ({ dimensions: Object.fromEntries(Object.entries(DIMENSIONS).map(([k, v]) => [k, Object.keys(v)])), measures: Object.fromEntries(Object.entries(MEASURES).map(([k, v]) => [k, Object.keys(v)])) }));

  app.get('/api/v1/analytics/marketing', { preHandler: requirePerm('analytics', 'read') }, async (req) => {
    const ws = ctxOf(req).workspaceId; const { from, to } = range(req.query);
    const [byChannel, campaigns, sources] = await Promise.all([
      q(`select m.channel, count(*)::int as sent, count(*) filter (where m.status in ('delivered','read'))::int as delivered, count(*) filter (where m.status='failed')::int as failed from messages m where m.workspace_id=$1 and m.created_at between $2 and $3 group by 1`, [ws, from, to]),
      q(`select c.id, c.name, c.channel, c.sent_at, (c.stats->>'sent')::int as sent, (c.stats->>'clicked')::int as clicked from campaigns c where c.workspace_id=$1 and c.status='sent' order by c.sent_at desc limit 10`, [ws]),
      q(`select coalesce(source,'—') as source, count(*)::int as contacts, count(*) filter (where status='customer')::int as customers from contacts where workspace_id=$1 and created_at between $2 and $3 group by 1 order by 2 desc limit 10`, [ws, from, to]),
    ]);
    return { byChannel, campaigns, sources };
  });

  // Recherche globale (contacts, entreprises, opportunités, tickets) — une requête UNION.
  app.get('/api/v1/search', { preHandler: requirePerm('crm', 'read') }, async (req) => {
    const ws = ctxOf(req).workspaceId; const term = String((req.query as any).q ?? '').trim();
    if (term.length < 2) return [];
    const like = `%${term.replace(/[%_\\]/g, (m) => '\\' + m)}%`;
    return q(`(select 'contact' as kind, id, coalesce(first_name,'')||' '||coalesce(last_name,'') as label, email::text as sub from contacts where workspace_id=$1 and archived_at is null and (email ilike $2 or (coalesce(first_name,'')||' '||coalesce(last_name,'')) ilike $2 or phone ilike $2) limit 6)
      union all (select 'company', id, name, city from companies where workspace_id=$1 and archived_at is null and name ilike $2 limit 4)
      union all (select 'deal', id, name, status from deals where workspace_id=$1 and archived_at is null and name ilike $2 limit 4)
      union all (select 'ticket', id, '#'||number||' '||subject, status from tickets where workspace_id=$1 and subject ilike $2 limit 3)`, [ws, like]);
  });
}
