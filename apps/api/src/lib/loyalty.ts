import { q, one, type Queryable } from './db.js';
import { emit } from './events.js';

type Tier = { name: string; min: number };
export const tierOf = (tiers: Tier[] | null | undefined, balance: number) =>
  [...(tiers ?? [])].sort((a, b) => a.min - b.min).filter((t) => balance >= t.min).pop()?.name ?? null;

// Mouvement de points : enregistré avec la date d'expiration du programme, puis annoncé aux scénarios
// (« loyalty.points_earned » à chaque gain, « loyalty.tier_reached » quand le solde franchit un palier).
export async function awardPoints(ws: string, prog: { id: string; name: string; expiry_days: number | null; tiers: Tier[] }, contactId: string, points: number, reason: string, key?: string, db?: Queryable) {
  const t = await one<any>(`insert into loyalty_transactions (workspace_id, program_id, contact_id, points, reason, expires_at)
    values ($1,$2,$3,$4,$5, case when $6::int is null then null else now() + ($6::int || ' days')::interval end) returning id`, [ws, prog.id, contactId, points, reason, prog.expiry_days], db);
  await announce(ws, prog, contactId, points, reason, t.id, key, db);
  return t!.id as string;
}

export async function announce(ws: string, prog: { id: string; name: string; tiers: Tier[] }, contactId: string, points: number, reason: string, txId: string, key?: string, db?: Queryable) {
  if (points <= 0) return;
  const bal = await one<any>(`select coalesce(sum(points) filter (where expires_at is null or expires_at > now()),0)::int as n from loyalty_transactions where program_id=$1 and contact_id=$2`, [prog.id, contactId], db);
  const before = tierOf(prog.tiers, bal.n - points), after = tierOf(prog.tiers, bal.n);
  const payload = { program: prog.name, programId: prog.id, points, reason, balance: bal.n, tier: after ?? '' };
  await emit(ws, 'loyalty.points_earned', payload, { contactId, source: 'loyalty', idempotencyKey: `pts-${key ?? txId}` }, db);
  if (after && after !== before) await emit(ws, 'loyalty.tier_reached', { ...payload, previousTier: before ?? '' }, { contactId, source: 'loyalty', idempotencyKey: `tier-${key ?? txId}` }, db);
}
