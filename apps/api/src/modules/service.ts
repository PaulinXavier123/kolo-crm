import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { q, one, tx } from '../lib/db.js';
import { requirePerm, ctxOf } from '../lib/context.js';
import { badRequest, notFound } from '../lib/errors.js';
import { audit } from '../lib/audit.js';
import { sendEmail } from '../providers/email.js';
import { sendSms } from '../providers/sms.js';
import { sendWhatsApp } from '../providers/whatsapp.js';
import { notify } from './notify.js';

export async function serviceRoutes(app: FastifyInstance) {
  // ——— Boîte de réception centralisée ———
  app.get('/api/v1/conversations/:id/messages', { preHandler: requirePerm('conversations', 'read') }, async (req) => {
    const ws = ctxOf(req).workspaceId, id = (req.params as any).id;
    const conv = await one<any>(`select c.id, c.channel, c.subject, c.status, c.priority, c.assignee_id, c.labels, c.contact_id, ct.first_name, ct.last_name, ct.email, ct.phone
      from conversations c left join contacts ct on ct.id=c.contact_id where c.id=$1 and c.workspace_id=$2`, [id, ws]);
    if (!conv) throw notFound('Conversation');
    const messages = await q(`select m.id, m.direction, m.body, m.status, m.created_at, u.name as author_name from conversation_messages m left join users u on u.id=m.author_id where m.conversation_id=$1 order by m.created_at limit 500`, [id]);
    q('update conversations set unread=false where id=$1', [id]).catch(() => {});
    return { conversation: conv, messages };
  });
  app.post('/api/v1/conversations/:id/reply', { preHandler: requirePerm('conversations', 'update') }, async (req) => {
    const ctx = ctxOf(req), id = (req.params as any).id;
    const { body, internal } = z.object({ body: z.string().min(1).max(10000), internal: z.boolean().default(false) }).parse(req.body);
    const c = await one<any>(`select c.id, c.channel, c.subject, ct.email::text as email, ct.phone, c.last_message_at,
        (select max(created_at) from conversation_messages m where m.conversation_id=c.id and m.direction='in') as last_in
      from conversations c left join contacts ct on ct.id=c.contact_id where c.id=$1 and c.workspace_id=$2`, [id, ctx.workspaceId]);
    if (!c) throw notFound('Conversation');
    let status = 'sent';
    if (!internal) {
      try {
        if (c.channel === 'email' && c.email) await sendEmail(ctx.workspaceId, { to: c.email, subject: `Re: ${c.subject ?? 'Votre message'}`, html: `<p>${body.replace(/</g, '&lt;').replace(/\n/g, '<br>')}</p>` });
        else if (c.channel === 'sms' && c.phone) await sendSms(ctx.workspaceId, c.phone, body);
        else if (c.channel === 'whatsapp' && c.phone) {
          // Fenêtre de 24 h de Meta : hors fenêtre, un message libre est refusé (utiliser un modèle approuvé).
          if (!c.last_in || Date.now() - new Date(c.last_in).getTime() > 24 * 3600_000) throw badRequest('Fenêtre WhatsApp de 24 h fermée : envoyez un modèle approuvé.');
          await sendWhatsApp(ctx.workspaceId, c.phone, { text: body });
        }
      } catch (e: any) { if (e.status === 400) throw e; status = 'failed'; }
    }
    const m = await one(`insert into conversation_messages (workspace_id, conversation_id, direction, body, author_id, status) values ($1,$2,$3,$4,$5,$6) returning id, direction, body, status, created_at`,
      [ctx.workspaceId, id, internal ? 'note' : 'out', body, ctx.userId, status]);
    if (!internal) await q(`update conversations set last_message_at=now(), status = case when status='closed' then 'open' else status end where id=$1`, [id]);
    return m;
  });
  app.post('/api/v1/conversations/:id/assign', { preHandler: requirePerm('conversations', 'update') }, async (req) => {
    const ctx = ctxOf(req), id = (req.params as any).id;
    const { assigneeId } = z.object({ assigneeId: z.string().uuid().nullable() }).parse(req.body);
    if (assigneeId && !(await one('select 1 from users where id=$1 and workspace_id=$2', [assigneeId, ctx.workspaceId]))) throw badRequest('Utilisateur inconnu');
    const r = await one(`update conversations set assignee_id=$3 where id=$1 and workspace_id=$2 returning id, subject`, [id, ctx.workspaceId, assigneeId]); if (!r) throw notFound('Conversation');
    if (assigneeId && assigneeId !== ctx.userId) await notify(ctx.workspaceId, assigneeId, 'Conversation transférée', (r as any).subject ?? '', `/conversations?id=${id}`);
    await audit({ workspaceId: ctx.workspaceId, actorId: ctx.userId, action: 'conversation.assign', entity: 'conversations', entityId: id, ip: req.ip, metadata: { assigneeId } });
    return { ok: true };
  });
  // Chat web public : un visiteur démarre une conversation (widget).
  app.post('/public/chat', { config: { rateLimit: { max: 10, timeWindow: '1 minute' } } }, async (req) => {
    const b = z.object({ workspace: z.string().uuid(), email: z.string().email(), name: z.string().max(120).optional(), message: z.string().min(1).max(4000) }).parse(req.body);
    return tx(async (c) => {
      const ws = await one('select id from workspaces where id=$1', [b.workspace], c); if (!ws) throw notFound();
      const ct = await one<any>(`select id from contacts where workspace_id=$1 and email=$2 and archived_at is null limit 1`, [b.workspace, b.email.toLowerCase()], c)
        ?? await one<any>(`insert into contacts (workspace_id, email, first_name, source) values ($1,$2,$3,'chat') returning id`, [b.workspace, b.email.toLowerCase(), b.name ?? null], c);
      const conv = await one<any>(`insert into conversations (workspace_id, channel, contact_id, subject) values ($1,'chat',$2,$3) returning id`, [b.workspace, ct.id, b.message.slice(0, 80)], c);
      await q(`insert into conversation_messages (workspace_id, conversation_id, direction, body) values ($1,$2,'in',$3)`, [b.workspace, conv.id, b.message], c);
      return { ok: true, conversationId: conv.id };
    });
  });

  // ——— Tickets ———
  app.get('/api/v1/tickets/:id/replies', { preHandler: requirePerm('support', 'read') }, async (req) =>
    q(`select r.id, r.body, r.internal, r.created_at, u.name as author_name, f.name as file_name, r.file_id from ticket_replies r left join users u on u.id=r.author_id left join files f on f.id=r.file_id
       where r.ticket_id=$1 and r.workspace_id=$2 order by r.created_at`, [(req.params as any).id, ctxOf(req).workspaceId]));
  app.post('/api/v1/tickets/:id/replies', { preHandler: requirePerm('support', 'update') }, async (req) => {
    const ctx = ctxOf(req), id = (req.params as any).id;
    const b = z.object({ body: z.string().min(1).max(20000), internal: z.boolean().default(false), fileId: z.string().uuid().optional() }).parse(req.body);
    const t = await one<any>(`select t.id, t.number, t.subject, t.first_response_at, ct.email::text as email from tickets t left join contacts ct on ct.id=t.contact_id where t.id=$1 and t.workspace_id=$2`, [id, ctx.workspaceId]);
    if (!t) throw notFound('Ticket');
    const r = await one(`insert into ticket_replies (workspace_id, ticket_id, body, internal, author_id, file_id) values ($1,$2,$3,$4,$5,$6) returning id, body, internal, created_at`, [ctx.workspaceId, id, b.body, b.internal, ctx.userId, b.fileId ?? null]);
    if (!b.internal) {
      await q(`update tickets set first_response_at = coalesce(first_response_at, now()), status = case when status='open' then 'pending' else status end where id=$1`, [id]);
      if (t.email) await sendEmail(ctx.workspaceId, { to: t.email, subject: `[Ticket #${t.number}] ${t.subject}`, html: `<p>${b.body.replace(/</g, '&lt;').replace(/\n/g, '<br>')}</p>` }).catch(() => {});
    }
    return r;
  });
  app.get('/api/v1/tickets-report', { preHandler: requirePerm('support', 'read') }, async (req) => {
    const ws = ctxOf(req).workspaceId;
    const [byStatus, sla, byCategory] = await Promise.all([
      q(`select status, count(*)::int as n from tickets where workspace_id=$1 group by status`, [ws]),
      one(`select count(*) filter (where due_at < now() and status in ('open','pending'))::int as breached, count(*) filter (where status in ('open','pending'))::int as open,
           round(avg(extract(epoch from (first_response_at - created_at))/3600)::numeric, 1)::float as avg_first_response_h, round(avg(extract(epoch from (resolved_at - created_at))/3600)::numeric, 1)::float as avg_resolution_h
           from tickets where workspace_id=$1`, [ws]),
      q(`select coalesce(category,'Sans catégorie') as category, count(*)::int as n from tickets where workspace_id=$1 group by 1 order by 2 desc limit 10`, [ws]),
    ]);
    return { byStatus, sla, byCategory };
  });
}
