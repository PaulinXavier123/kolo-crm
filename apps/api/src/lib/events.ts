import { one, Queryable, pool } from './db.js';
import { enqueue } from './queue.js';

export const WEBHOOK_EVENTS = ['contact.created', 'contact.updated', 'company.created', 'deal.created', 'deal.updated', 'deal.won', 'deal.lost',
  'campaign.sent', 'email.delivered', 'email.opened', 'email.clicked', 'form.submitted', 'meeting.booked', 'payment.succeeded', 'order.created',
  'ticket.created', 'cart.abandoned', 'page.viewed', 'contact.subscribed'] as const;

// Enregistre l'événement puis délègue la diffusion (webhooks, automatisations, scoring) à la file « events ».
export async function emit(workspaceId: string, type: string, payload: Record<string, unknown> = {}, opts: { contactId?: string | null; source?: string; idempotencyKey?: string } = {}, db: Queryable = pool) {
  const ev = await one<{ id: string }>(
    `insert into events (workspace_id, type, contact_id, payload, source, idempotency_key) values ($1,$2,$3,$4,$5,$6)
     on conflict (workspace_id, idempotency_key) do nothing returning id`,
    [workspaceId, type, opts.contactId ?? null, payload, opts.source ?? 'app', opts.idempotencyKey ?? null], db);
  if (!ev) return null; // doublon ignoré
  await enqueue('events', 'dispatch', { eventId: ev.id }, { jobId: `ev-${ev.id}` }).catch((e) => console.error('[events] file indisponible', e.message));
  return ev.id;
}
