import type { FastifyReply, FastifyRequest } from 'fastify';
import { one, q } from './db.js';
import { sha256, safeEqual } from './crypto.js';
import { can } from './permissions.js';
import { forbidden, unauthorized } from './errors.js';
import { config, isProd } from './config.js';

export type Ctx = { workspaceId: string; userId: string | null; perms: string[]; via: 'session' | 'apikey'; sessionId?: string; name?: string; email?: string; roleKey?: string };
declare module 'fastify' { interface FastifyRequest { ctx?: Ctx } }

export const SESSION_COOKIE = 'kolo_session';
/** Attributs du cookie de session. Interface et API sur deux domaines : SameSite=None + Partitioned (CHIPS), sinon SameSite=Strict. */
export const sessionCookieOptions = () => (config.CROSS_SITE
  ? { httpOnly: true, secure: true, sameSite: 'none' as const, partitioned: true, path: '/' }
  : { httpOnly: true, secure: isProd, sameSite: 'strict' as const, path: '/' });
const MUTATING = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export async function resolveContext(req: FastifyRequest): Promise<Ctx | null> {
  const auth = req.headers.authorization;
  if (auth?.startsWith('Bearer kolo_')) {
    const key = auth.slice(7);
    const row = await one<any>(`update api_keys set last_used_at = now() where key_hash=$1 and revoked_at is null
      returning id, workspace_id, scopes, created_by`, [sha256(key)]);
    if (!row) return null;
    return { workspaceId: row.workspace_id, userId: row.created_by, perms: row.scopes, via: 'apikey' };
  }
  const token = req.cookies?.[SESSION_COOKIE];
  if (!token) return null;
  // Une seule requête pour session + utilisateur + rôle (pas de N+1 sur le chemin chaud).
  const s = await one<any>(`select s.id, s.csrf_token, s.mfa_passed, u.id as user_id, u.workspace_id, u.name, u.email, u.status, r.permissions, r.key as role_key
    from sessions s join users u on u.id = s.user_id join roles r on r.id = u.role_id
    where s.token_hash=$1 and s.revoked_at is null and s.expires_at > now()`, [sha256(token)]);
  if (!s || s.status !== 'active' || !s.mfa_passed) return null;
  if (MUTATING.has(req.method)) {
    const header = String(req.headers['x-csrf-token'] ?? '');
    if (!header || !safeEqual(header, s.csrf_token)) throw forbidden('Jeton CSRF invalide');
  }
  q('update sessions set last_seen_at=now() where id=$1 and last_seen_at < now() - interval \'1 minute\'', [s.id]).catch(() => {});
  return { workspaceId: s.workspace_id, userId: s.user_id, perms: s.permissions, via: 'session', sessionId: s.id, name: s.name, email: s.email, roleKey: s.role_key };
}

export function requireAuth() {
  return async (req: FastifyRequest, _rep: FastifyReply) => {
    const ctx = await resolveContext(req);
    if (!ctx) throw unauthorized();
    req.ctx = ctx;
  };
}
export function requirePerm(module: string, action: string) {
  return async (req: FastifyRequest) => {
    if (!req.ctx) throw unauthorized();
    if (!can(req.ctx.perms, module, action)) throw forbidden(`Permission requise : ${module}:${action}`);
  };
}
export const ctxOf = (req: FastifyRequest) => { if (!req.ctx) throw unauthorized(); return req.ctx; };
