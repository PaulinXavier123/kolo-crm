import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import fs from 'node:fs/promises';
import path from 'node:path';
import { q, one, pool } from '../lib/db.js';
import { config } from '../lib/config.js';
import { requirePerm, ctxOf } from '../lib/context.js';
import { badRequest, forbidden, notFound } from '../lib/errors.js';
import { audit, verifyAuditChain } from '../lib/audit.js';
import { randomToken, sha256, encrypt, decrypt } from '../lib/crypto.js';
import { MODULES, ACTIONS, can } from '../lib/permissions.js';
import { assertPublicUrl } from '../lib/http.js';
import { WEBHOOK_EVENTS } from '../lib/events.js';
import { enqueue, queueHealth } from '../lib/queue.js';
import { invalidate, redisPing as pingRedis } from '../lib/redis.js';
import { sendEmail } from '../providers/email.js';
import { sendWhatsApp } from '../providers/whatsapp.js';
import { sendSms } from '../providers/sms.js';

// Catalogue des connecteurs : chacun est configurable, testable, remplaçable. Les coûts sont ceux des fournisseurs, pas du CRM.
export const CATALOG = [
  { provider: 'brevo', category: 'E-mail', label: 'Brevo (API e-mail transactionnel et marketing)', fields: ['api_key', 'sender_email', 'sender_name'], labels: { api_key: 'Clé API Brevo (commence par xkeysib-)', sender_email: 'Adresse d\'expéditeur validée dans Brevo', sender_name: 'Nom d\'expéditeur (ex. : Kolo Brand Studio)' }, help: 'Brevo → menu en haut à droite → SMTP et API → onglet Clés API → Générer une nouvelle clé. Plan gratuit : 300 e-mails par jour.', cost: 'Gratuit jusqu\'à 300 e-mails/jour, puis selon volume Brevo' },
  { provider: 'smtp', category: 'E-mail', label: 'Serveur SMTP (Google Workspace, Microsoft 365, Mailjet, SES…)', fields: ['url'], cost: 'Inclus ou au volume' },
  { provider: 'orange_sms', category: 'SMS', label: 'Orange SMS API (Côte d\'Ivoire)', fields: ['client_id', 'client_secret', 'sender'], cost: 'Bundles SMS Orange' },
  { provider: 'brevo_sms', category: 'SMS', label: 'Brevo SMS (même compte que les e-mails)', fields: ['sender', 'api_key'], labels: { sender: 'Nom d\'expéditeur affiché (11 caractères max, ex. KoloBrand)', api_key: 'Clé API Brevo (facultatif : reprend celle du connecteur Brevo e-mail)' }, help: 'Achetez des crédits SMS dans Brevo (menu de votre compte → Plans et facturation → SMS), puis indiquez ici le nom d\'expéditeur. La clé API du connecteur Brevo e-mail est réutilisée.', cost: 'Crédits SMS Brevo, prix par SMS selon le pays' },
  { provider: 'twilio', category: 'SMS / Voix', label: 'Twilio (SMS international, VoIP)', fields: ['account_sid', 'auth_token', 'from'], cost: 'Au message / à la minute' },
  { provider: 'whatsapp', category: 'WhatsApp', label: 'WhatsApp Business Platform (Cloud API Meta)', fields: ['token', 'phone_number_id', 'waba_id', 'app_secret'], labels: { token: 'Jeton d\'accès permanent (utilisateur système Meta)', phone_number_id: 'Identifiant du numéro de téléphone (Phone number ID)', waba_id: 'Identifiant du compte WhatsApp Business (WABA ID)', app_secret: 'Clé secrète de l\'application Meta (App secret)' }, help: 'Ces valeurs se trouvent sur developers.facebook.com → votre application → WhatsApp → Configuration de l\'API, et Paramètres de l\'app → Général pour la clé secrète.', cost: 'Messages de service gratuits ; modèles marketing facturés par Meta à l\'unité' },
  { provider: 'meta', category: 'Réseaux sociaux', label: 'Meta (Messenger, Instagram)', fields: ['page_token', 'app_secret'], cost: 'Gratuit (API)' },
  { provider: 'stripe', category: 'Paiement', label: 'Stripe', fields: ['secret_key', 'webhook_secret'], cost: 'Commission par transaction' },
  { provider: 'cinetpay', category: 'Paiement', label: 'CinetPay (Mobile Money CI : Orange, MTN, Moov, Wave)', fields: ['api_key', 'site_id'], cost: 'Commission par transaction' },
  { provider: 'paypal', category: 'Paiement', label: 'PayPal', fields: ['client_id', 'client_secret'], cost: 'Commission par transaction' },
  { provider: 'google', category: 'Agenda & e-mail', label: 'Google Workspace (Calendar, Gmail)', fields: ['client_id', 'client_secret'], cost: 'Inclus dans Workspace' },
  { provider: 'microsoft', category: 'Agenda & e-mail', label: 'Microsoft 365 (Outlook, Calendar)', fields: ['tenant_id', 'client_id', 'client_secret'], cost: 'Inclus dans Microsoft 365' },
  { provider: 'woocommerce', category: 'E-commerce', label: 'WooCommerce', fields: ['store_url', 'consumer_key', 'consumer_secret'], cost: 'Gratuit (API)' },
  { provider: 'shopify', category: 'E-commerce', label: 'Shopify', fields: ['shop', 'access_token'], cost: 'Inclus dans l\'abonnement Shopify' },
  { provider: 'anthropic', category: 'Intelligence artificielle', label: 'Anthropic Claude', fields: ['api_key'], cost: 'Au volume de tokens' },
  { provider: 'yousign', category: 'Signature électronique', label: 'Yousign / DocuSign', fields: ['api_key'], cost: 'Par signature' },
  { provider: 'make', category: 'Automatisation', label: 'Make / n8n / Zapier (via webhooks et API KOLO)', fields: [], cost: 'Selon l\'outil' },
] as const;

export async function adminRoutes(app: FastifyInstance) {
  // ——— Utilisateurs ———
  app.get('/api/v1/users', { preHandler: requirePerm('admin', 'read') }, async (req) =>
    q(`select u.id, u.name, u.email, u.status, u.mfa_enabled, u.last_login_at, u.created_at, r.key as role, r.name as role_name, u.role_id, t.name as team_name, u.team_id
       from users u join roles r on r.id=u.role_id left join teams t on t.id=u.team_id where u.workspace_id=$1 and u.deleted_at is null order by u.name`, [ctxOf(req).workspaceId]));
  // Liste légère pour les sélecteurs (responsable, assignation) accessible à tous les utilisateurs connectés.
  app.get('/api/v1/users/directory', async (req) => q(`select id, name from users where workspace_id=$1 and status='active' and deleted_at is null order by name`, [ctxOf(req).workspaceId]));
  app.post('/api/v1/users/invite', { preHandler: requirePerm('admin', 'create') }, async (req) => {
    const ctx = ctxOf(req);
    const b = z.object({ email: z.string().email(), name: z.string().min(1).max(120), roleId: z.string().uuid(), teamId: z.string().uuid().nullable().optional() }).parse(req.body);
    const role = await one<any>('select key, permissions from roles where id=$1 and workspace_id=$2', [b.roleId, ctx.workspaceId]); if (!role) throw badRequest('Rôle inconnu');
    if (role.permissions.includes('*') && !ctx.perms.includes('*')) throw forbidden('Seul un administrateur principal peut nommer un administrateur principal');
    const u = await one<any>(`insert into users (workspace_id, email, name, role_id, team_id, status) values ($1,$2,$3,$4,$5,'invited') on conflict (email) do nothing returning id`, [ctx.workspaceId, b.email.toLowerCase(), b.name, b.roleId, b.teamId ?? null]);
    if (!u) throw badRequest('Cet e-mail est déjà utilisé');
    const token = randomToken(32);
    await q(`insert into login_codes (user_id, purpose, code_hash, expires_at) values ($1,'invite',$2, now() + interval '7 days')`, [u.id, sha256(token)]);
    const link = `${config.APP_URL}/invitation?token=${token}`;
    await sendEmail(ctx.workspaceId, { to: b.email, subject: 'Invitation à rejoindre KOLO CRM', html: `<p>Bonjour ${b.name},</p><p>Vous êtes invité(e) à rejoindre KOLO CRM. Ce lien est valable 7 jours :</p><p><a href="${link}">Activer mon compte</a></p>` });
    await audit({ workspaceId: ctx.workspaceId, actorId: ctx.userId, action: 'user.invite', entity: 'users', entityId: u.id, ip: req.ip, metadata: { email: b.email, role: role.key } });
    return { id: u.id, inviteLink: config.NODE_ENV === 'production' ? undefined : link };
  });
  app.patch('/api/v1/users/:id', { preHandler: requirePerm('admin', 'update') }, async (req) => {
    const ctx = ctxOf(req), id = (req.params as any).id;
    const b = z.object({ name: z.string().min(1).max(120).optional(), roleId: z.string().uuid().optional(), teamId: z.string().uuid().nullable().optional(), status: z.enum(['active', 'disabled']).optional() }).parse(req.body);
    if (id === ctx.userId && (b.status === 'disabled' || b.roleId)) throw badRequest('Vous ne pouvez pas modifier votre propre rôle ou vous désactiver');
    if (b.roleId) { const r = await one<any>('select permissions from roles where id=$1 and workspace_id=$2', [b.roleId, ctx.workspaceId]); if (!r) throw badRequest('Rôle inconnu'); if (r.permissions.includes('*') && !ctx.perms.includes('*')) throw forbidden(); }
    const u = await one(`update users set name=coalesce($3,name), role_id=coalesce($4,role_id), team_id=case when $6 then $5 else team_id end, status=coalesce($7,status) where id=$1 and workspace_id=$2 and deleted_at is null returning id`,
      [id, ctx.workspaceId, b.name ?? null, b.roleId ?? null, b.teamId ?? null, b.teamId !== undefined, b.status ?? null]);
    if (!u) throw notFound('Utilisateur');
    if (b.status === 'disabled') await q('update sessions set revoked_at=now() where user_id=$1 and revoked_at is null', [id]);
    await audit({ workspaceId: ctx.workspaceId, actorId: ctx.userId, action: b.roleId ? 'permission.change' : 'user.update', entity: 'users', entityId: id, ip: req.ip, metadata: b });
    return { ok: true };
  });
  // Suppression contrôlée : désactivation + anonymisation, les données métier restent rattachées (historique intact).
  app.delete('/api/v1/users/:id', { preHandler: requirePerm('admin', 'delete') }, async (req, rep) => {
    const ctx = ctxOf(req), id = (req.params as any).id;
    if (id === ctx.userId) throw badRequest('Impossible de supprimer votre propre compte');
    const u = await one(`update users set status='disabled', deleted_at=now(), email = 'supprime+' || id || '@kolo.invalid', password_hash=null, mfa_secret=null where id=$1 and workspace_id=$2 and deleted_at is null returning id`, [id, ctx.workspaceId]);
    if (!u) throw notFound('Utilisateur');
    await q('update sessions set revoked_at=now() where user_id=$1', [id]);
    await audit({ workspaceId: ctx.workspaceId, actorId: ctx.userId, action: 'user.delete', entity: 'users', entityId: id, ip: req.ip });
    rep.code(204);
  });

  // ——— Rôles & permissions ———
  app.get('/api/v1/roles', { preHandler: requirePerm('admin', 'read') }, async (req) => ({
    roles: await q(`select r.id, r.key, r.name, r.permissions, r.is_system, (select count(*)::int from users u where u.role_id=r.id and u.deleted_at is null) as users from roles r where r.workspace_id=$1 order by r.is_system desc, r.name`, [ctxOf(req).workspaceId]),
    modules: MODULES, actions: ACTIONS,
  }));
  app.post('/api/v1/roles', { preHandler: requirePerm('admin', 'create') }, async (req) => {
    const ctx = ctxOf(req);
    const b = z.object({ name: z.string().min(1), permissions: z.array(z.string().regex(/^[a-z]+:[a-z]+$/)) }).parse(req.body);
    const r = await one(`insert into roles (workspace_id, key, name, permissions) values ($1,$2,$3,$4) returning id`, [ctx.workspaceId, 'custom_' + randomToken(4).toLowerCase().replace(/[^a-z0-9]/g, ''), b.name, b.permissions]);
    await audit({ workspaceId: ctx.workspaceId, actorId: ctx.userId, action: 'permission.change', entity: 'roles', entityId: (r as any).id, ip: req.ip, metadata: b });
    return r;
  });
  app.patch('/api/v1/roles/:id', { preHandler: requirePerm('admin', 'update') }, async (req) => {
    const ctx = ctxOf(req);
    const b = z.object({ name: z.string().min(1).optional(), permissions: z.array(z.string().regex(/^([a-z]+:[a-z]+|\*)$/)).optional() }).parse(req.body);
    if (b.permissions?.includes('*')) throw forbidden('Le droit total est réservé au rôle système');
    const r = await one(`update roles set name=coalesce($3,name), permissions=coalesce($4,permissions) where id=$1 and workspace_id=$2 and key <> 'owner' returning id`, [(req.params as any).id, ctx.workspaceId, b.name ?? null, b.permissions ?? null]);
    if (!r) throw badRequest('Rôle introuvable ou protégé');
    await audit({ workspaceId: ctx.workspaceId, actorId: ctx.userId, action: 'permission.change', entity: 'roles', entityId: (req.params as any).id, ip: req.ip, metadata: b });
    return { ok: true };
  });

  // ——— Audit ———
  app.get('/api/v1/audit-logs', { preHandler: requirePerm('admin', 'read') }, async (req) => {
    const ws = ctxOf(req).workspaceId; const { before, action } = req.query as any;
    return q(`select a.id, a.action, a.entity, a.entity_id, a.ip, a.metadata, a.created_at, a.actor_type, u.name as actor_name from audit_logs a left join users u on u.id=a.actor_id
      where a.workspace_id=$1 and ($2::bigint is null or a.id < $2) and ($3::text is null or a.action like $3 || '%') order by a.id desc limit 50`, [ws, before ?? null, action ?? null]);
  });
  app.get('/api/v1/audit-logs/verify', { preHandler: requirePerm('admin', 'read') }, async (req) => verifyAuditChain(ctxOf(req).workspaceId));

  // ——— Paramètres de l'organisation ———
  app.get('/api/v1/settings', async (req) => one(`select id, name, legal_name, timezone, currency, locale, ai_enabled, settings from workspaces where id=$1`, [ctxOf(req).workspaceId]));
  app.patch('/api/v1/settings', { preHandler: requirePerm('admin', 'update') }, async (req) => {
    const ctx = ctxOf(req);
    const b = z.object({ name: z.string().min(1).optional(), legal_name: z.string().optional(), timezone: z.string().optional(), currency: z.string().length(3).optional(), locale: z.string().optional(),
      ai_enabled: z.boolean().optional(), settings: z.record(z.string(), z.any()).optional() }).parse(req.body);
    const keys = Object.keys(b) as (keyof typeof b)[];
    if (!keys.length) return { ok: true };
    await q(`update workspaces set ${keys.map((k, i) => k === 'settings' ? `settings = settings || $${i + 2}` : `${k} = $${i + 2}`).join(', ')} where id=$1`, [ctx.workspaceId, ...keys.map((k) => b[k])]);
    await audit({ workspaceId: ctx.workspaceId, actorId: ctx.userId, action: 'settings.change', ip: req.ip, metadata: b });
    return { ok: true };
  });

  // ——— Clés API ———
  app.get('/api/v1/api-keys', { preHandler: requirePerm('integrations', 'read') }, async (req) =>
    q(`select id, name, prefix, scopes, last_used_at, revoked_at, created_at from api_keys where workspace_id=$1 order by created_at desc`, [ctxOf(req).workspaceId]));
  app.post('/api/v1/api-keys', { preHandler: requirePerm('integrations', 'create') }, async (req) => {
    const ctx = ctxOf(req);
    const b = z.object({ name: z.string().min(1).max(80), scopes: z.array(z.string().regex(/^[a-z]+:[a-z]+$/)).min(1) }).parse(req.body);
    if (b.scopes.some((s) => { const [m, a] = s.split(':'); return !can(ctx.perms, m, a); })) throw forbidden('Une clé ne peut pas avoir plus de droits que vous');
    if (b.scopes.some((s) => s.startsWith('admin:'))) throw forbidden('Les droits d\'administration ne sont pas délégables à une clé API');
    const key = `kolo_${randomToken(32)}`;
    const r = await one(`insert into api_keys (workspace_id, name, prefix, key_hash, scopes, created_by) values ($1,$2,$3,$4,$5,$6) returning id`, [ctx.workspaceId, b.name, key.slice(0, 12), sha256(key), b.scopes, ctx.userId]);
    await audit({ workspaceId: ctx.workspaceId, actorId: ctx.userId, action: 'apikey.create', entity: 'api_keys', entityId: (r as any).id, ip: req.ip, metadata: { name: b.name, scopes: b.scopes } });
    return { ...(r as any), key, warning: 'Copiez cette clé maintenant : elle ne sera plus jamais affichée.' };
  });
  app.post('/api/v1/api-keys/:id/revoke', { preHandler: requirePerm('integrations', 'update') }, async (req) => {
    const ctx = ctxOf(req);
    await q(`update api_keys set revoked_at=now() where id=$1 and workspace_id=$2`, [(req.params as any).id, ctx.workspaceId]);
    await audit({ workspaceId: ctx.workspaceId, actorId: ctx.userId, action: 'apikey.revoke', entity: 'api_keys', entityId: (req.params as any).id, ip: req.ip });
    return { ok: true };
  });

  // ——— Webhooks sortants (signés HMAC, rejouables) ———
  app.get('/api/v1/webhooks', { preHandler: requirePerm('integrations', 'read') }, async (req) => ({
    webhooks: await q(`select w.id, w.url, w.events, w.active, w.created_at, (select count(*)::int from webhook_deliveries d where d.webhook_id=w.id and d.status='failed') as failed from webhooks w where w.workspace_id=$1 order by w.created_at desc`, [ctxOf(req).workspaceId]),
    events: WEBHOOK_EVENTS,
  }));
  app.post('/api/v1/webhooks', { preHandler: requirePerm('integrations', 'create') }, async (req) => {
    const ctx = ctxOf(req);
    const b = z.object({ url: z.string().url(), events: z.array(z.enum(WEBHOOK_EVENTS)).min(1) }).parse(req.body);
    try { await assertPublicUrl(b.url); } catch (e: any) { throw badRequest(e.message); }
    const secret = `whsec_${randomToken(24)}`;
    const r = await one(`insert into webhooks (workspace_id, url, events, secret_encrypted) values ($1,$2,$3,$4) returning id`, [ctx.workspaceId, b.url, b.events, encrypt(secret)]);
    await audit({ workspaceId: ctx.workspaceId, actorId: ctx.userId, action: 'webhook.create', entity: 'webhooks', entityId: (r as any).id, ip: req.ip, metadata: { url: b.url } });
    return { ...(r as any), secret, warning: 'Conservez ce secret : il sert à vérifier l\'en-tête X-Kolo-Signature.' };
  });
  app.patch('/api/v1/webhooks/:id', { preHandler: requirePerm('integrations', 'update') }, async (req) => {
    const ctx = ctxOf(req); const b = z.object({ active: z.boolean().optional(), events: z.array(z.enum(WEBHOOK_EVENTS)).optional() }).parse(req.body);
    await q(`update webhooks set active=coalesce($3,active), events=coalesce($4,events) where id=$1 and workspace_id=$2`, [(req.params as any).id, ctx.workspaceId, b.active ?? null, b.events ?? null]);
    return { ok: true };
  });
  app.delete('/api/v1/webhooks/:id', { preHandler: requirePerm('integrations', 'delete') }, async (req, rep) => {
    const ctx = ctxOf(req); await q(`delete from webhooks where id=$1 and workspace_id=$2`, [(req.params as any).id, ctx.workspaceId]);
    await audit({ workspaceId: ctx.workspaceId, actorId: ctx.userId, action: 'webhook.delete', entity: 'webhooks', entityId: (req.params as any).id, ip: req.ip }); rep.code(204);
  });
  app.get('/api/v1/webhooks/:id/deliveries', { preHandler: requirePerm('integrations', 'read') }, async (req) =>
    q(`select d.id, d.event, d.status, d.response_code, d.attempts, d.last_error, d.created_at from webhook_deliveries d where d.webhook_id=$1 and d.workspace_id=$2 order by d.created_at desc limit 50`, [(req.params as any).id, ctxOf(req).workspaceId]));
  app.post('/api/v1/webhook-deliveries/:id/replay', { preHandler: requirePerm('integrations', 'update') }, async (req) => {
    const ctx = ctxOf(req);
    const d = await one<any>(`update webhook_deliveries set status='pending', attempts=0 where id=$1 and workspace_id=$2 returning id`, [(req.params as any).id, ctx.workspaceId]); if (!d) throw notFound('Livraison');
    await enqueue('webhooks', 'deliver', { deliveryId: d.id });
    await audit({ workspaceId: ctx.workspaceId, actorId: ctx.userId, action: 'webhook.replay', entity: 'webhook_deliveries', entityId: d.id, ip: req.ip });
    return { ok: true };
  });

  // ——— Intégrations ———
  app.get('/api/v1/integrations', { preHandler: requirePerm('integrations', 'read') }, async (req) => {
    const rows = await q<any>(`select provider, status, last_check_at, last_error, monthly_cost_estimate, config_encrypted is not null as configured from integrations where workspace_id=$1`, [ctxOf(req).workspaceId]);
    const envConfigured: Record<string, boolean> = { brevo: !!config.BREVO_API_KEY, smtp: !!config.SMTP_URL, twilio: !!config.TWILIO_ACCOUNT_SID, orange_sms: !!config.ORANGE_SMS_CLIENT_ID, whatsapp: !!config.WHATSAPP_TOKEN, stripe: !!config.STRIPE_SECRET_KEY, cinetpay: !!config.CINETPAY_API_KEY, anthropic: !!config.ANTHROPIC_API_KEY };
    const ws = await one<any>(`select settings from workspaces where id=$1`, [ctxOf(req).workspaceId]);
    let waToken = ws?.settings?.wa_verify_token as string | undefined;
    if (!waToken) { waToken = randomToken(16); await q(`update workspaces set settings = coalesce(settings,'{}'::jsonb) || jsonb_build_object('wa_verify_token', $2::text) where id=$1`, [ctxOf(req).workspaceId, waToken]); }
    const info: Record<string, { label: string; value: string }[]> = {
      whatsapp: [{ label: 'URL de rappel (Callback URL) à coller dans Meta', value: `${config.API_PUBLIC_URL}/api/v1/hooks/whatsapp` }, { label: 'Jeton de vérification (Verify token) à coller dans Meta', value: waToken }],
      ...(ws?.settings?.brevo_hook_token ? { brevo: [{ label: 'Webhook Brevo (statistiques de délivrance), facultatif', value: `${config.API_PUBLIC_URL}/api/v1/hooks/brevo/${ws.settings.brevo_hook_token}` }] } : {}),
    };
    return CATALOG.map((c) => { const r = rows.find((x) => x.provider === c.provider); return { ...c, info: info[c.provider], status: r?.status ?? (envConfigured[c.provider] ? 'connected' : 'disconnected'), configured: !!r?.configured || !!envConfigured[c.provider], lastCheckAt: r?.last_check_at, lastError: r?.last_error, costEstimate: r?.monthly_cost_estimate }; });
  });
  app.put('/api/v1/integrations/:provider', { preHandler: requirePerm('integrations', 'update') }, async (req) => {
    const ctx = ctxOf(req); const provider = (req.params as any).provider;
    const cat = CATALOG.find((c) => c.provider === provider); if (!cat) throw notFound('Connecteur');
    const b = z.object({ config: z.record(z.string(), z.string().max(4000)), monthly_cost_estimate: z.string().max(120).optional(), status: z.enum(['connected', 'disabled']).default('connected') }).parse(req.body);
    const prev = await one<any>('select config_encrypted from integrations where workspace_id=$1 and provider=$2', [ctx.workspaceId, provider]);
    const merged = { ...(prev?.config_encrypted ? JSON.parse(decrypt(prev.config_encrypted)) : {}), ...Object.fromEntries(Object.entries(b.config).filter(([, v]) => v !== '')) };
    await q(`insert into integrations (workspace_id, provider, category, status, config_encrypted, monthly_cost_estimate) values ($1,$2,$3,$4,$5,$6)
      on conflict (workspace_id, provider) do update set status=excluded.status, config_encrypted=excluded.config_encrypted, monthly_cost_estimate=coalesce(excluded.monthly_cost_estimate, integrations.monthly_cost_estimate)`,
      [ctx.workspaceId, provider, cat.category, b.status, encrypt(JSON.stringify(merged)), b.monthly_cost_estimate ?? null]);
    await invalidate(`intg:${ctx.workspaceId}:${provider}`);
    await audit({ workspaceId: ctx.workspaceId, actorId: ctx.userId, action: 'integration.connect', entity: 'integrations', entityId: provider, ip: req.ip, metadata: { keys: Object.keys(b.config) } }); // jamais les valeurs
    return { ok: true };
  });
  app.post('/api/v1/integrations/:provider/test', { preHandler: requirePerm('integrations', 'update') }, async (req) => {
    const ctx = ctxOf(req); const provider = (req.params as any).provider;
    let ok = true, error: string | null = null;
    try {
      const body = z.object({ to: z.string().max(200).optional() }).parse(req.body ?? {});
      if (['brevo_sms', 'orange_sms', 'twilio'].includes(provider)) {
        if (!body.to) throw new Error('Indiquez le numéro qui recevra le SMS de test.');
        const r = await sendSms(ctx.workspaceId, body.to, 'Test KOLO CRM : les SMS fonctionnent.');
        if (r.provider === 'sandbox') throw new Error('Aucun fournisseur SMS actif : l\'envoi est resté en mode test.');
      }
      if (provider === 'whatsapp') {
        if (!body.to) throw new Error('Indiquez le numéro WhatsApp qui recevra le test.');
        // Modèle « hello_world » si le compte l'a ; sinon message texte (accepté si le destinataire a écrit au numéro dans les 24 h).
        let r;
        try { r = await sendWhatsApp(ctx.workspaceId, body.to, { template: 'hello_world', lang: 'en_US' }); }
        catch (e: any) {
          if (!/introuvable/.test(String(e.message))) throw e;
          try { r = await sendWhatsApp(ctx.workspaceId, body.to, { text: 'Test KOLO CRM : la connexion WhatsApp fonctionne.' }); }
          catch (e2: any) { throw new Error(/24 h/.test(String(e2.message)) ? 'Envoyez d\'abord « Bonjour » depuis votre WhatsApp au numéro de test Meta, puis cliquez de nouveau sur Tester.' : e2.message); }
        }
        if (r.provider === 'sandbox') throw new Error('WhatsApp n\'est pas configuré : l\'envoi est resté en mode test.');
      }
      const to = body.to && ['brevo', 'smtp'].includes(provider) ? z.string().email('Adresse e-mail invalide').parse(body.to) : ctx.email!;
      if (['brevo', 'smtp'].includes(provider)) {
        const r = await sendEmail(ctx.workspaceId, { to, subject: 'Test de connexion KOLO CRM', html: '<p>Bonjour,</p><p>Le connecteur e-mail de KOLO CRM fonctionne : vos campagnes et notifications partiront réellement.</p><p>— KOLO CRM</p>' });
        if (r.provider === 'sandbox') throw new Error('Aucun fournisseur e-mail actif : l\'envoi est resté en mode test.');
      }
      else if (provider === 'anthropic') { /* testé via l'assistant */ }
    } catch (e: any) { ok = false; error = String(e.message).slice(0, 300); }
    await q(`insert into integrations (workspace_id, provider, category, status, last_check_at, last_error) values ($1,$2,'—',$3,now(),$4)
      on conflict (workspace_id, provider) do update set last_check_at=now(), last_error=$4, status = case when $4 is null then integrations.status else 'error' end`, [ctx.workspaceId, provider, ok ? 'connected' : 'error', error]);
    return { ok, error };
  });

  // ——— Santé, supervision, sauvegardes ———
  app.get('/api/v1/system/health', { preHandler: requirePerm('admin', 'read') }, async () => {
    const t0 = Date.now();
    const [db, redisPing, queues, size, backups] = await Promise.all([
      one('select 1 as ok').then(() => Date.now() - t0).catch(() => -1), pingRedis().catch(() => 'KO'), queueHealth().catch(() => ({})),
      one<any>(`select pg_size_pretty(pg_database_size(current_database())) as size`), q(`select file_name, size, status, verified_at, created_at from backups order by created_at desc limit 10`),
    ]);
    const disk = config.STORAGE_DRIVER === 'postgres' ? null : await fs.statfs(path.resolve(config.STORAGE_DIR)).then((s) => ({ freeGb: Math.round((s.bavail * s.bsize) / 1e9) })).catch(() => null);
    return { platform: config.PLATFORM, queueDriver: config.QUEUE_DRIVER, storageDriver: config.STORAGE_DRIVER, dbLatencyMs: db, redis: redisPing, queues, dbSize: size?.size, pool: { total: pool.totalCount, idle: pool.idleCount, waiting: pool.waitingCount }, disk, backups, uptimeSec: Math.round(process.uptime()), memoryMb: Math.round(process.memoryUsage().rss / 1e6) };
  });
  app.post('/api/v1/system/backups', { preHandler: requirePerm('admin', 'create') }, async (req) => {
    const ctx = ctxOf(req);
    if (config.SERVERLESS) throw badRequest(config.PLATFORM === 'supabase' ? 'Les sauvegardes sont assurées automatiquement chaque jour par Supabase (tableau de bord Supabase → Database → Backups).' : 'Sur Vercel, les sauvegardes sont assurées par Neon (restauration à une minute précise depuis la console Neon).');
    await enqueue('maintenance', 'backup', { requestedBy: ctx.userId });
    await audit({ workspaceId: ctx.workspaceId, actorId: ctx.userId, action: 'backup.request', ip: req.ip }); return { ok: true, status: 'queued' };
  });

  // ——— Tableaux de bord personnalisés, notifications ———
  app.get('/api/v1/dashboards', async (req) => q(`select id, name, layout, is_default from dashboards where user_id=$1 order by is_default desc, created_at`, [ctxOf(req).userId]));
  app.put('/api/v1/dashboards', async (req) => {
    const ctx = ctxOf(req);
    const b = z.object({ id: z.string().uuid().optional(), name: z.string().min(1).max(80), layout: z.array(z.object({ widget: z.string().max(40), size: z.enum(['s', 'm', 'l']) })).max(40), is_default: z.boolean().default(false) }).parse(req.body);
    if (b.is_default) await q(`update dashboards set is_default=false where user_id=$1`, [ctx.userId]);
    if (b.id) return one(`update dashboards set name=$3, layout=$4, is_default=$5 where id=$1 and user_id=$2 returning id`, [b.id, ctx.userId, b.name, JSON.stringify(b.layout), b.is_default]);
    return one(`insert into dashboards (workspace_id, user_id, name, layout, is_default) values ($1,$2,$3,$4,$5) returning id`, [ctx.workspaceId, ctx.userId, b.name, JSON.stringify(b.layout), b.is_default]);
  });
  app.get('/api/v1/notifications', async (req) => q(`select id, title, body, link, read_at, created_at from notifications where user_id=$1 order by created_at desc limit 30`, [ctxOf(req).userId]));
  app.post('/api/v1/notifications/read', async (req) => { await q(`update notifications set read_at=now() where user_id=$1 and read_at is null`, [ctxOf(req).userId]); return { ok: true }; });

  // ——— Dépendances externes & coûts (affichage requis par le cahier des charges §43) ———
  app.get('/api/v1/system/dependencies', { preHandler: requirePerm('admin', 'read') }, async (req) => {
    const ws = ctxOf(req).workspaceId;
    const usage = await q<any>(`select channel, provider, count(*)::int as n from messages where workspace_id=$1 and created_at > date_trunc('month', now()) group by 1,2`, [ws]);
    const ai = await one<any>(`select count(*)::int as calls, coalesce(sum(input_chars + output_chars),0)::bigint as chars from ai_logs where workspace_id=$1 and created_at > date_trunc('month', now())`, [ws]);
    return { infrastructure: [
      { name: 'Hébergement (VPS / cloud)', cost: 'Selon fournisseur choisi' }, { name: 'Base PostgreSQL + sauvegardes', cost: 'Inclus dans l\'hébergement' },
      { name: 'Redis (files et cache)', cost: 'Inclus dans l\'hébergement' }, { name: 'Nom de domaine + certificat TLS', cost: 'Domaine annuel ; TLS Let\'s Encrypt gratuit' } ],
      messagingThisMonth: usage, aiThisMonth: ai, licence: 'Aucun abonnement logiciel, aucun coût par utilisateur : KOLO CRM est la propriété de Kolo Brand Studio.' };
  });
}
