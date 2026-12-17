import { one, q, Queryable, pool, tx } from './db.js';
import { sha256 } from './crypto.js';

// JSON canonique (clés triées) : jsonb réordonne les clés, l'empreinte doit en être indépendante.
const canon = (v: unknown): unknown => Array.isArray(v) ? v.map(canon)
  : v && typeof v === 'object' && !(v instanceof Date) ? Object.fromEntries(Object.keys(v as object).sort().map((k) => [k, canon((v as any)[k])])) : v;
const digest = (parts: unknown[]) => sha256(JSON.stringify(canon(parts)));

// Journal d'audit chaîné : chaque entrée contient le hash de la précédente (toute altération casse la chaîne)
// et la table refuse UPDATE/DELETE (trigger SQL).
type AuditEntry = { workspaceId: string; actorId?: string | null; actorType?: string; action: string; entity?: string; entityId?: string; ip?: string; metadata?: unknown };
export async function audit(e: AuditEntry, db: Queryable = pool) {
  // Verrou transactionnel par espace : deux écritures simultanées ne peuvent pas lire le même maillon précédent.
  if (db === pool) return tx((c) => append(e, c));
  return append(e, db);
}
async function append(e: AuditEntry, db: Queryable) {
  await q(`select pg_advisory_xact_lock(hashtext('audit:' || $1))`, [e.workspaceId], db);
  const prev = await one<{ hash: string }>('select hash from audit_logs where workspace_id=$1 order by id desc limit 1', [e.workspaceId], db);
  const createdAt = new Date().toISOString();
  const hash = digest([e.workspaceId, e.actorId ?? null, e.action, e.entity ?? null, e.entityId ?? null, e.metadata ?? {}, createdAt, prev?.hash ?? null]);
  await q(`insert into audit_logs (workspace_id, actor_id, actor_type, action, entity, entity_id, ip, metadata, prev_hash, hash, created_at)
           values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
    [e.workspaceId, e.actorId ?? null, e.actorType ?? 'user', e.action, e.entity ?? null, e.entityId ?? null, e.ip ?? null, e.metadata ?? {}, prev?.hash ?? null, hash, createdAt], db);
}

export async function verifyAuditChain(workspaceId: string) {
  const rows = await q<any>('select id, actor_id, action, entity, entity_id, metadata, created_at, prev_hash, hash from audit_logs where workspace_id=$1 order by id', [workspaceId]);
  let prev: string | null = null;
  for (const r of rows) {
    const h = digest([workspaceId, r.actor_id, r.action, r.entity, r.entity_id, r.metadata, new Date(r.created_at).toISOString(), prev]);
    if (r.prev_hash !== prev || h !== r.hash) return { ok: false, brokenAt: r.id, checked: rows.length };
    prev = r.hash;
  }
  return { ok: true, checked: rows.length };
}
