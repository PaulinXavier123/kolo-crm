import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { one, q } from '../lib/db.js';
import { config, isProd } from '../lib/config.js';
import { hashPassword, verifyPassword, randomToken, sha256, randomCode, newTotpSecret, verifyTotp, encrypt, decrypt, passwordPolicy, safeEqual } from '../lib/crypto.js';
import { audit } from '../lib/audit.js';
import { badRequest, HttpError, unauthorized } from '../lib/errors.js';
import { SESSION_COOKIE, requireAuth, ctxOf } from '../lib/context.js';
import { sendEmail } from '../providers/email.js';

const MAX_FAILS = 5, LOCK_MIN = 15;
const authLimit = { config: { rateLimit: { max: 10, timeWindow: '1 minute' } } };

async function createSession(rep: FastifyReply, req: FastifyRequest, userId: string, mfaPassed: boolean) {
  const token = randomToken(32), csrf = randomToken(24);
  await q(`insert into sessions (user_id, token_hash, csrf_token, ip, user_agent, mfa_passed, expires_at) values ($1,$2,$3,$4,$5,$6, now() + ($7 || ' hours')::interval)`,
    [userId, sha256(token), csrf, req.ip, String(req.headers['user-agent'] ?? '').slice(0, 300), mfaPassed, config.SESSION_TTL_HOURS]);
  rep.setCookie(SESSION_COOKIE, token, { httpOnly: true, secure: isProd, sameSite: 'strict', path: '/', maxAge: config.SESSION_TTL_HOURS * 3600 });
  return csrf;
}

async function registerFailure(user: any, req: FastifyRequest) {
  const fails = user.failed_logins + 1;
  await q(`update users set failed_logins=$2, locked_until = case when $2 >= ${MAX_FAILS} then now() + interval '${LOCK_MIN} minutes' else locked_until end where id=$1`, [user.id, fails]);
  await audit({ workspaceId: user.workspace_id, actorId: user.id, action: 'login.failed', entity: 'users', entityId: user.id, ip: req.ip, metadata: { fails } });
}
function assertNotLocked(user: any) {
  if (user.locked_until && new Date(user.locked_until) > new Date()) throw new HttpError(423, 'locked', `Compte verrouillé temporairement après ${MAX_FAILS} échecs. Réessayez dans ${LOCK_MIN} minutes.`);
  if (user.status !== 'active') throw unauthorized('Compte inactif');
}
async function loginSuccess(user: any, req: FastifyRequest, rep: FastifyReply, method: string) {
  await q('update users set failed_logins=0, locked_until=null, last_login_at=now() where id=$1', [user.id]);
  const csrf = await createSession(rep, req, user.id, !user.mfa_enabled);
  await audit({ workspaceId: user.workspace_id, actorId: user.id, action: user.mfa_enabled ? 'login.mfa_pending' : 'login', entity: 'users', entityId: user.id, ip: req.ip, metadata: { method } });
  return user.mfa_enabled ? { mfaRequired: true } : { ok: true, csrfToken: csrf };
}
const userByEmail = (email: string) => one<any>('select id, workspace_id, name, email, password_hash, status, mfa_enabled, mfa_secret, failed_logins, locked_until from users where email=$1 and deleted_at is null', [email]);

export async function authRoutes(app: FastifyInstance) {
  app.post('/api/v1/auth/login', authLimit, async (req, rep) => {
    const { email, password } = z.object({ email: z.string().email(), password: z.string().min(1).max(200) }).parse(req.body);
    const user = await userByEmail(email);
    // Hash factice pour un temps de réponse constant (pas d'énumération des comptes).
    if (!user?.password_hash) { await verifyPassword('$argon2id$v=19$m=19456,t=2,p=1$c29tZXNhbHQ$9sTbSlTio3Biev89thdrlKKiCaYsjjYVJxGAL3swxpQ', password); throw unauthorized('Identifiants invalides'); }
    assertNotLocked(user);
    if (!(await verifyPassword(user.password_hash, password))) { await registerFailure(user, req); throw unauthorized('Identifiants invalides'); }
    return loginSuccess(user, req, rep, 'password');
  });

  // Connexion par code à usage unique envoyé par e-mail (10 minutes, 5 essais).
  app.post('/api/v1/auth/otp/request', authLimit, async (req) => {
    const { email } = z.object({ email: z.string().email() }).parse(req.body);
    const user = await userByEmail(email);
    if (user && user.status === 'active') {
      const code = randomCode(6);
      await q(`insert into login_codes (user_id, purpose, code_hash, expires_at) values ($1,'login',$2, now() + interval '10 minutes')`, [user.id, sha256(code)]);
      await sendEmail(user.workspace_id, { to: user.email, subject: 'Votre code de connexion KOLO CRM', html: `<p>Votre code : <b style="font-size:20px">${code}</b></p><p>Valable 10 minutes. Si vous n'êtes pas à l'origine de cette demande, ignorez ce message.</p>` });
      if (!isProd) req.log.info({ code }, 'code OTP (dev uniquement)');
    }
    return { ok: true }; // réponse identique que le compte existe ou non
  });
  app.post('/api/v1/auth/otp/verify', authLimit, async (req, rep) => {
    const { email, code } = z.object({ email: z.string().email(), code: z.string().regex(/^\d{6}$/) }).parse(req.body);
    const user = await userByEmail(email);
    if (!user) throw unauthorized('Code invalide');
    assertNotLocked(user);
    const lc = await one<any>(`select id, code_hash, attempts from login_codes where user_id=$1 and purpose='login' and used_at is null and expires_at > now() order by created_at desc limit 1`, [user.id]);
    if (!lc || lc.attempts >= 5) throw unauthorized('Code expiré');
    if (!safeEqual(lc.code_hash, sha256(code))) { await q('update login_codes set attempts=attempts+1 where id=$1', [lc.id]); await registerFailure(user, req); throw unauthorized('Code invalide'); }
    await q('update login_codes set used_at=now() where id=$1', [lc.id]);
    return loginSuccess(user, req, rep, 'otp');
  });

  // Deuxième facteur (TOTP) après mot de passe ou code.
  app.post('/api/v1/auth/mfa/verify', authLimit, async (req) => {
    const { code } = z.object({ code: z.string().regex(/^\d{6}$/) }).parse(req.body);
    const token = req.cookies[SESSION_COOKIE];
    if (!token) throw unauthorized();
    const s = await one<any>(`select s.id, s.csrf_token, u.id as user_id, u.workspace_id, u.mfa_secret, u.failed_logins, u.locked_until, u.status from sessions s join users u on u.id=s.user_id
      where s.token_hash=$1 and s.revoked_at is null and s.expires_at > now()`, [sha256(token)]);
    if (!s) throw unauthorized();
    assertNotLocked(s);
    if (!s.mfa_secret || !verifyTotp(decrypt(s.mfa_secret), code)) { await registerFailure({ ...s, id: s.user_id }, req); throw unauthorized('Code MFA invalide'); }
    await q('update sessions set mfa_passed=true where id=$1', [s.id]);
    await audit({ workspaceId: s.workspace_id, actorId: s.user_id, action: 'login', entity: 'users', entityId: s.user_id, ip: req.ip, metadata: { method: 'mfa' } });
    return { ok: true, csrfToken: s.csrf_token };
  });

  app.post('/api/v1/auth/password/forgot', authLimit, async (req) => {
    const { email } = z.object({ email: z.string().email() }).parse(req.body);
    const user = await userByEmail(email);
    if (user && user.status === 'active') {
      const code = randomCode(8);
      await q(`insert into login_codes (user_id, purpose, code_hash, expires_at) values ($1,'reset',$2, now() + interval '30 minutes')`, [user.id, sha256(code)]);
      await sendEmail(user.workspace_id, { to: user.email, subject: 'Réinitialisation de votre mot de passe KOLO CRM', html: `<p>Code de réinitialisation : <b>${code}</b> (30 minutes).</p>` });
      if (!isProd) req.log.info({ code }, 'code de réinitialisation (dev uniquement)');
    }
    return { ok: true };
  });
  app.post('/api/v1/auth/password/reset', authLimit, async (req) => {
    const { email, code, password } = z.object({ email: z.string().email(), code: z.string().regex(/^\d{8}$/), password: z.string().max(200) }).parse(req.body);
    const pol = passwordPolicy(password); if (pol) throw badRequest(pol);
    const user = await userByEmail(email); if (!user) throw unauthorized('Code invalide');
    const lc = await one<any>(`select id, code_hash, attempts from login_codes where user_id=$1 and purpose='reset' and used_at is null and expires_at > now() order by created_at desc limit 1`, [user.id]);
    if (!lc || lc.attempts >= 5 || !safeEqual(lc.code_hash, sha256(code))) { if (lc) await q('update login_codes set attempts=attempts+1 where id=$1', [lc.id]); throw unauthorized('Code invalide'); }
    await q('update login_codes set used_at=now() where id=$1', [lc.id]);
    await q('update users set password_hash=$2, failed_logins=0, locked_until=null where id=$1', [user.id, await hashPassword(password)]);
    await q('update sessions set revoked_at=now() where user_id=$1 and revoked_at is null', [user.id]); // toutes les sessions sont révoquées
    await audit({ workspaceId: user.workspace_id, actorId: user.id, action: 'password.reset', entity: 'users', entityId: user.id, ip: req.ip });
    return { ok: true };
  });

  app.post('/api/v1/auth/invite/accept', authLimit, async (req, rep) => {
    const { token, name, password } = z.object({ token: z.string().min(20), name: z.string().min(2).max(120), password: z.string().max(200) }).parse(req.body);
    const pol = passwordPolicy(password); if (pol) throw badRequest(pol);
    const lc = await one<any>(`select lc.id, u.id as user_id, u.workspace_id from login_codes lc join users u on u.id = lc.user_id
      where lc.purpose='invite' and lc.code_hash=$1 and lc.used_at is null and lc.expires_at > now()`, [sha256(token)]);
    if (!lc) throw unauthorized('Invitation invalide ou expirée');
    await q('update login_codes set used_at=now() where id=$1', [lc.id]);
    await q(`update users set name=$2, password_hash=$3, status='active' where id=$1`, [lc.user_id, name, await hashPassword(password)]);
    await audit({ workspaceId: lc.workspace_id, actorId: lc.user_id, action: 'invite.accepted', entity: 'users', entityId: lc.user_id, ip: req.ip });
    const csrf = await createSession(rep, req, lc.user_id, true);
    return { ok: true, csrfToken: csrf };
  });

  // ——— Routes authentifiées ———
  app.register(async (r) => {
    r.addHook('preHandler', requireAuth());
    r.get('/api/v1/auth/me', async (req) => {
      const ctx = ctxOf(req);
      const u = await one<any>(`select u.id, u.name, u.email, u.mfa_enabled, u.team_id, r.key as role, r.name as role_name, r.permissions, w.id as workspace_id, w.name as workspace_name, w.currency, w.timezone, w.locale, w.ai_enabled, s.csrf_token
        from users u join roles r on r.id=u.role_id join workspaces w on w.id=u.workspace_id left join sessions s on s.id=$2 where u.id=$1`, [ctx.userId, ctx.sessionId ?? null]);
      return u;
    });
    r.post('/api/v1/auth/logout', async (req, rep) => {
      const ctx = ctxOf(req);
      if (ctx.sessionId) await q('update sessions set revoked_at=now() where id=$1', [ctx.sessionId]);
      await audit({ workspaceId: ctx.workspaceId, actorId: ctx.userId, action: 'logout', ip: req.ip });
      rep.clearCookie(SESSION_COOKIE, { path: '/' });
      return { ok: true };
    });
    r.get('/api/v1/auth/sessions', async (req) => q(`select id, ip, user_agent, created_at, last_seen_at, expires_at, (id = $2) as current from sessions where user_id=$1 and revoked_at is null and expires_at > now() order by last_seen_at desc`, [ctxOf(req).userId, ctxOf(req).sessionId ?? null]));
    r.delete('/api/v1/auth/sessions/:id', async (req) => {
      const ctx = ctxOf(req);
      await q('update sessions set revoked_at=now() where id=$1 and user_id=$2', [(req.params as any).id, ctx.userId]);
      await audit({ workspaceId: ctx.workspaceId, actorId: ctx.userId, action: 'session.revoked', entityId: (req.params as any).id, ip: req.ip });
      return { ok: true };
    });
    r.post('/api/v1/auth/mfa/setup', async (req) => {
      const ctx = ctxOf(req);
      const secret = newTotpSecret();
      await q('update users set mfa_secret=$2 where id=$1 and mfa_enabled=false', [ctx.userId, encrypt(secret)]);
      return { secret, otpauth: `otpauth://totp/KOLO%20CRM:${encodeURIComponent(ctx.email ?? '')}?secret=${secret}&issuer=KOLO%20CRM` };
    });
    r.post('/api/v1/auth/mfa/enable', async (req) => {
      const ctx = ctxOf(req);
      const { code } = z.object({ code: z.string().regex(/^\d{6}$/) }).parse(req.body);
      const u = await one<any>('select mfa_secret from users where id=$1', [ctx.userId]);
      if (!u?.mfa_secret || !verifyTotp(decrypt(u.mfa_secret), code)) throw badRequest('Code invalide');
      await q('update users set mfa_enabled=true where id=$1', [ctx.userId]);
      await audit({ workspaceId: ctx.workspaceId, actorId: ctx.userId, action: 'mfa.enabled', ip: req.ip });
      return { ok: true };
    });
    r.post('/api/v1/auth/password/change', async (req) => {
      const ctx = ctxOf(req);
      const { current, password } = z.object({ current: z.string(), password: z.string().max(200) }).parse(req.body);
      const pol = passwordPolicy(password); if (pol) throw badRequest(pol);
      const u = await one<any>('select password_hash from users where id=$1', [ctx.userId]);
      if (!u?.password_hash || !(await verifyPassword(u.password_hash, current))) throw unauthorized('Mot de passe actuel incorrect');
      await q('update users set password_hash=$2 where id=$1', [ctx.userId, await hashPassword(password)]);
      await q('update sessions set revoked_at=now() where user_id=$1 and id <> $2 and revoked_at is null', [ctx.userId, ctx.sessionId]);
      await audit({ workspaceId: ctx.workspaceId, actorId: ctx.userId, action: 'password.changed', ip: req.ip });
      return { ok: true };
    });
  });
}
