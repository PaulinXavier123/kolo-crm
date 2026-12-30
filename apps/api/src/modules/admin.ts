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
import { streamAssistant } from '../providers/ai.js';
import { paypalCheck } from '../providers/payments.js';
import { googleMapsSearch } from '../providers/prospect-sources.js';
import { providerConfig } from '../providers/settings.js';
import { listAdAccounts } from '../providers/meta-ads.js';
import { listAccounts } from '../providers/social.js';
import { fetchWithTimeout } from '../lib/http.js';
import { ensureBrevoWebhook, workspaceToken } from './connectors.js';

// Catalogue des connecteurs : chacun est configurable, testable, remplaçable. Les coûts sont ceux des fournisseurs, pas du CRM.
export const CATALOG: { provider: string; category: string; label: string; fields: string[]; labels?: Record<string, string>; help?: string; cost: string; blocked?: string }[] = [
  { provider: 'brevo', category: 'E-mail', label: 'Brevo (API e-mail transactionnel et marketing)', fields: ['api_key', 'sender_email', 'sender_name'], labels: { api_key: 'Clé API Brevo (commence par xkeysib-)', sender_email: 'Adresse d\'expéditeur validée dans Brevo', sender_name: 'Nom d\'expéditeur (ex. : Kolo Brand Studio)' }, help: 'Brevo → menu en haut à droite → SMTP et API → onglet Clés API → Générer une nouvelle clé. Plan gratuit : 300 e-mails par jour.', cost: 'Gratuit jusqu\'à 300 e-mails/jour, puis selon volume Brevo' },
  { provider: 'smtp', category: 'E-mail', label: 'Serveur SMTP (Google Workspace, Microsoft 365, Mailjet, SES…)', fields: ['url'], cost: 'Inclus ou au volume' },
  { provider: 'brevo_sms', category: 'SMS', label: 'Brevo SMS (même compte que les e-mails)', fields: ['sender', 'api_key'], labels: { sender: 'Nom d\'expéditeur affiché (11 caractères max, ex. KoloBrand)', api_key: 'Clé API Brevo (facultatif : reprend celle du connecteur Brevo e-mail)' }, help: 'Achetez des crédits SMS dans Brevo (menu de votre compte → Plans et facturation → SMS), puis indiquez ici le nom d\'expéditeur. La clé API du connecteur Brevo e-mail est réutilisée.', cost: 'Crédits SMS Brevo, prix par SMS selon le pays' },
  { provider: 'orange_sms', category: 'SMS', label: 'Orange SMS API (Côte d\'Ivoire)', fields: ['client_id', 'client_secret', 'sender'], labels: { client_id: 'Client ID (developer.orange.com)', client_secret: 'Client secret', sender: 'Numéro d\'expéditeur fourni par Orange (ex. +2250000)' }, help: 'Alternative à Brevo SMS : compte sur developer.orange.com, API « SMS Côte d\'Ivoire », achat d\'un forfait SMS.', cost: 'Forfaits SMS Orange' },
  { provider: 'twilio', category: 'SMS / Voix', label: 'Twilio (SMS international, téléphonie VoIP)', fields: ['account_sid', 'auth_token', 'from'], labels: { account_sid: 'Account SID', auth_token: 'Auth token', from: 'Numéro ou nom d\'expéditeur' }, help: 'Console Twilio → Account Info : Account SID et Auth Token.', cost: 'Au message / à la minute' },
  { provider: 'whatsapp', category: 'WhatsApp', label: 'WhatsApp Business Platform (Cloud API Meta)', fields: ['token', 'phone_number_id', 'waba_id', 'app_secret'], labels: { token: 'Jeton d\'accès permanent (utilisateur système Meta)', phone_number_id: 'Identifiant du numéro de téléphone (Phone number ID)', waba_id: 'Identifiant du compte WhatsApp Business (WABA ID)', app_secret: 'Clé secrète de l\'application Meta (App secret)' }, help: 'Ces valeurs se trouvent sur developers.facebook.com → votre application → WhatsApp → Configuration de l\'API, et Paramètres de l\'app → Général pour la clé secrète.', cost: 'Messages de service gratuits ; modèles marketing facturés par Meta à l\'unité' },
  { provider: 'meta', category: 'Réseaux sociaux', label: 'Meta (Messenger, Instagram)', fields: ['page_token', 'app_secret'], labels: { page_token: 'Jeton de la Page Facebook', app_secret: 'Clé secrète de l\'application Meta' }, help: 'Même application Meta que WhatsApp.', cost: 'Gratuit (API)', blocked: 'Disponible après la vérification de l\'entreprise par Meta (même démarche que WhatsApp).' },
  { provider: 'buffer', category: 'Réseaux sociaux', label: 'Buffer (publication sur Instagram, LinkedIn, TikTok et Facebook)', fields: ['api_key'], labels: { api_key: 'Clé API Buffer' }, help: 'Dans Buffer, reliez uniquement les comptes de l\'entreprise, jamais un compte personnel. Puis publish.buffer.com → Settings → API → créez une clé valable 1 an, avec tous les droits « account », « posts » et « assets ». Collez-la ici, puis ouvrez Calendrier éditorial → Comptes reliés pour confirmer chaque compte.', cost: 'Gratuit jusqu\'à 3 comptes ; au-delà, environ 6 $ par compte et par mois' },
  { provider: 'facebook_page', category: 'Réseaux sociaux', label: 'Page Facebook en direct (par Meta, gratuit)', fields: ['token', 'app_secret'], labels: { token: 'Jeton de l\'utilisateur système Meta (droits pages_show_list, pages_read_engagement, pages_manage_posts et business_management)', app_secret: 'Clé secrète de l\'application Meta (facultatif)' }, help: 'Publie sur la Page sans passer par Buffer. business.facebook.com → Paramètres → Utilisateurs système → votre utilisateur → attribuez la Page Facebook de l\'entreprise → Générer un jeton (même application Meta que WhatsApp, sans expiration).', cost: 'Gratuit (API)' },
  { provider: 'meta_ads', category: 'Publicité', label: 'Meta Ads (import des campagnes de vos clients)', fields: ['token', 'app_secret'], labels: { token: 'Jeton de l\'utilisateur système Meta (droit ads_read)', app_secret: 'Clé secrète de l\'application Meta (facultatif, renforce la sécurité)' }, help: 'business.facebook.com → Paramètres de l\'entreprise → Utilisateurs → Utilisateurs système → votre utilisateur système → Générer un jeton : choisissez votre application, cochez ads_read, expiration « Jamais ». Ensuite, chaque client donne à Kolo un accès partenaire à son compte publicitaire. Lecture seule : le CRM ne crée ni ne paie aucune publicité.', cost: 'Gratuit (API Meta)' },
  { provider: 'stripe', category: 'Paiement', label: 'Stripe (cartes bancaires internationales)', fields: ['secret_key', 'webhook_secret'], labels: { secret_key: 'Clé secrète (sk_live_… ou sk_test_…)', webhook_secret: 'Secret de signature du webhook (whsec_…)' }, help: 'Stripe → Développeurs → Clés API, puis Webhooks → Ajouter un endpoint avec l\'URL ci-dessous et l\'événement checkout.session.completed.', cost: 'Commission par transaction' },
  { provider: 'cinetpay', category: 'Paiement', label: 'CinetPay (Mobile Money CI : Orange, MTN, Moov, Wave, cartes)', fields: ['api_key', 'site_id'], labels: { api_key: 'API Key', site_id: 'Site ID' }, help: 'Compte marchand sur cinetpay.com → Intégration : API Key et Site ID. La confirmation de paiement est vérifiée automatiquement auprès de CinetPay.', cost: 'Commission par transaction' },
  { provider: 'paypal', category: 'Paiement', label: 'PayPal (clients à l\'international, EUR / USD)', fields: ['client_id', 'client_secret', 'mode'], labels: { client_id: 'Client ID', client_secret: 'Secret', mode: 'Mode : sandbox (essai) ou live (réel)' }, help: 'developer.paypal.com → Apps & Credentials → Create App. Tapez « sandbox » pour essayer, « live » pour encaisser réellement. PayPal n\'accepte pas le franc CFA.', cost: 'Commission par transaction' },
  { provider: 'calendar', category: 'Agenda & e-mail', label: 'Agenda Google, Outlook, Apple (abonnement iCal)', fields: [], help: 'Copiez le lien ci-dessous puis : Google Agenda → Autres agendas → « + » → À partir de l\'URL ; Outlook → Ajouter un calendrier → S\'abonner à partir du web. Les rendez-vous du CRM s\'affichent dans votre agenda (mise à jour automatique toutes les quelques heures). Ne partagez pas ce lien.', cost: 'Gratuit' },
  { provider: 'woocommerce', category: 'E-commerce', label: 'WooCommerce (boutique WordPress)', fields: ['webhook_secret'], labels: { webhook_secret: 'Secret du webhook (choisi dans WooCommerce)' }, help: 'WordPress → WooCommerce → Réglages → Avancé → Webhooks → Ajouter : sujet « Commande créée » (puis un second « Commande mise à jour »), URL de livraison ci-dessous, secret au choix (le même ici). Les commandes et clients arrivent dans le CRM.', cost: 'Gratuit (API)' },
  { provider: 'shopify', category: 'E-commerce', label: 'Shopify', fields: ['webhook_secret'], labels: { webhook_secret: 'Clé de signature des webhooks Shopify' }, help: 'Shopify → Paramètres → Notifications → Webhooks → Créer : événement « Création de commande » (et « Mise à jour de commande »), format JSON, URL ci-dessous. Copiez ensuite la clé de signature affichée par Shopify.', cost: 'Inclus dans l\'abonnement Shopify' },
  { provider: 'google_places', category: 'Prospection', label: 'Google Maps (Places API) — recherche d\'entreprises pour l\'agent de prospection', fields: ['api_key'], labels: { api_key: 'Clé API Google (AIza…)' }, help: 'console.cloud.google.com → créez un projet « Kolo CRM » → Facturation : reliez une carte (Google offre chaque mois un crédit gratuit) → API et services → Bibliothèque → activez « Places API (New) » → Identifiants → Créer une clé API → Restreindre la clé à « Places API (New) ». Collez la clé ici.', cost: 'Crédit gratuit mensuel de Google, puis environ 0,03 $ par page de 20 entreprises' },
  { provider: 'apify', category: 'Prospection', label: 'Apify — recherches élargies (Google Maps détaillé, pages LinkedIn et Facebook d\'entreprises)', fields: ['api_token'], labels: { api_token: 'Jeton API Apify (apify_api_…)' }, help: 'console.apify.com → Settings → API & Integrations → copiez « Personal API token ». Collez-le ici. Le CRM n\'utilise que des pages publiques d\'entreprises : jamais de profils personnels.', cost: 'Payant à l\'usage : environ 1 à 5 $ pour 100 entreprises (5 $ offerts chaque mois)' },
  { provider: 'anthropic', category: 'Intelligence artificielle', label: 'Claude (Anthropic) — assistant IA du CRM', fields: ['api_key'], labels: { api_key: 'Clé API Anthropic (sk-ant-…)' }, help: 'console.anthropic.com → créer un compte → Billing : ajouter un crédit → API Keys → Create Key. Sans clé, l\'assistant fonctionne en mode démonstration.', cost: 'Au volume (quelques francs CFA par réponse)' },
  { provider: 'yousign', category: 'Signature électronique', label: 'Yousign (signature des devis)', fields: ['api_key'], labels: { api_key: 'Clé API Yousign' }, cost: 'Par signature', blocked: 'Prochaine étape : nécessite l\'export PDF des devis, en cours de développement.' },
  { provider: 'make', category: 'Automatisation', label: 'Make / n8n / Zapier (via webhooks et API KOLO)', fields: [], help: 'Onglets « Clés API » et « Webhooks » de cette page : créez une clé API pour que l\'outil lise ou écrive dans le CRM, et un webhook pour qu\'il soit prévenu des événements (contact créé, opportunité gagnée…).', cost: 'Selon l\'outil' },
];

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
    const link = `${config.APP_URL}/invitation/?token=${token}`;
    // L'invitation reste valable même si l'e-mail échoue : l'administrateur reçoit le lien pour l'envoyer lui-même (WhatsApp, etc.).
    let emailError: string | null = null;
    try { await sendEmail(ctx.workspaceId, { to: b.email, subject: 'Invitation à rejoindre KOLO CRM', html: `<p>Bonjour ${b.name},</p><p>Vous êtes invité(e) à rejoindre KOLO CRM. Ce lien est valable 7 jours :</p><p><a href="${link}">Activer mon compte</a></p>` }); }
    catch (e) { emailError = (e as Error).message; req.log.warn({ err: e }, 'invitation : e-mail non envoyé'); }
    await audit({ workspaceId: ctx.workspaceId, actorId: ctx.userId, action: 'user.invite', entity: 'users', entityId: u.id, ip: req.ip, metadata: { email: b.email, role: role.key } });
    return { id: u.id, inviteLink: link, emailSent: !emailError, emailError };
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
      ...(ws?.settings?.brevo_hook_token ? { brevo: [{ label: 'Webhook Brevo (statistiques de délivrance) — enregistré automatiquement chez Brevo', value: `${config.API_PUBLIC_URL}/api/v1/hooks/brevo/${ws.settings.brevo_hook_token}` }] } : {}),
      stripe: [{ label: 'URL du webhook à ajouter dans Stripe', value: `${config.API_PUBLIC_URL}/api/v1/hooks/stripe` }],
      woocommerce: [{ label: 'URL de livraison à coller dans WooCommerce', value: `${config.API_PUBLIC_URL}/api/v1/hooks/woocommerce` }],
      shopify: [{ label: 'URL à coller dans Shopify', value: `${config.API_PUBLIC_URL}/api/v1/hooks/shopify` }],
      calendar: [{ label: 'Lien d\'abonnement iCal (secret)', value: `${config.API_PUBLIC_URL}/public/calendar/${await workspaceToken(ctxOf(req).workspaceId, 'ical_token')}.ics` }],
    };
    return CATALOG.map((c) => { const r = rows.find((x) => x.provider === c.provider); return { ...c, info: info[c.provider], status: c.blocked ? 'en attente' : c.provider === 'calendar' || c.provider === 'make' ? 'connected' : r?.status ?? (envConfigured[c.provider] ? 'connected' : 'disconnected'), configured: !!r?.configured || !!envConfigured[c.provider], lastCheckAt: r?.last_check_at, lastError: r?.last_error, costEstimate: r?.monthly_cost_estimate }; });
  });
  app.put('/api/v1/integrations/:provider', { preHandler: requirePerm('integrations', 'update') }, async (req) => {
    const ctx = ctxOf(req); const provider = (req.params as any).provider;
    const cat = CATALOG.find((c) => c.provider === provider); if (!cat) throw notFound('Connecteur');
    const b = z.object({ config: z.record(z.string(), z.string().max(4000)), monthly_cost_estimate: z.string().max(120).optional(), status: z.enum(['connected', 'disabled']).default('connected') }).parse(req.body);
    const prev = await one<any>('select config_encrypted from integrations where workspace_id=$1 and provider=$2', [ctx.workspaceId, provider]);
    // Un gestionnaire de mots de passe peut remplir le champ de clé à la place de l'utilisateur : on refuse une clé Brevo mal formée.
    if (provider.startsWith('brevo') && b.config.api_key && !/^xkeysib-[A-Za-z0-9-]{20,}$/.test(b.config.api_key.trim())) throw badRequest('Clé API Brevo invalide : elle doit commencer par xkeysib-. Laissez le champ vide pour garder la clé actuelle.');
    const merged = { ...(prev?.config_encrypted ? JSON.parse(decrypt(prev.config_encrypted)) : {}), ...Object.fromEntries(Object.entries(b.config).filter(([, v]) => v !== '')) };
    await q(`insert into integrations (workspace_id, provider, category, status, config_encrypted, monthly_cost_estimate) values ($1,$2,$3,$4,$5,$6)
      on conflict (workspace_id, provider) do update set status=excluded.status, config_encrypted=excluded.config_encrypted, monthly_cost_estimate=coalesce(excluded.monthly_cost_estimate, integrations.monthly_cost_estimate)`,
      [ctx.workspaceId, provider, cat.category, b.status, encrypt(JSON.stringify(merged)), b.monthly_cost_estimate ?? null]);
    await invalidate(`intg:${ctx.workspaceId}:${provider}`);
    await audit({ workspaceId: ctx.workspaceId, actorId: ctx.userId, action: 'integration.connect', entity: 'integrations', entityId: provider, ip: req.ip, metadata: { keys: Object.keys(b.config) } }); // jamais les valeurs
    // Brevo : le webhook de statistiques est déclaré automatiquement avec la clé fournie.
    if (provider === 'brevo' && b.status === 'connected') await ensureBrevoWebhook(ctx.workspaceId).catch((e) => q(`update integrations set last_error=$3 where workspace_id=$1 and provider=$2`, [ctx.workspaceId, provider, String(e.message).slice(0, 300)]));
    return { ok: true };
  });
  app.post('/api/v1/integrations/:provider/test', { preHandler: requirePerm('integrations', 'update') }, async (req) => {
    const ctx = ctxOf(req); const provider = (req.params as any).provider;
    let ok = true, error: string | null = null, warning: string | null = null;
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
      if (provider === 'anthropic') {
        let out = ''; for await (const t of streamAssistant(ctx.workspaceId, ctx.userId as string, 'test', 'Réponds seulement : « Connexion IA opérationnelle. »')) out += t;
        if (out.startsWith('Mode démonstration')) throw new Error('Aucune clé IA enregistrée.');
        if (out.includes('[Erreur IA')) throw new Error(out.replace(/[\s\S]*\[Erreur IA : /, '').replace(/\]$/, '').slice(0, 200));
      }
      if (provider === 'stripe') {
        const key = (await providerConfig(ctx.workspaceId, 'stripe'))?.secret_key; if (!key) throw new Error('Clé Stripe absente.');
        const r = await fetchWithTimeout('https://api.stripe.com/v1/balance', { headers: { authorization: `Bearer ${key}` } });
        if (!r.ok) throw new Error(r.status === 401 ? 'Clé Stripe refusée.' : `Stripe ${r.status}`);
      }
      if (provider === 'paypal') await paypalCheck(ctx.workspaceId);
      if (provider === 'google_places') await googleMapsSearch(ctx.workspaceId, "agence de communication Abidjan, Côte d'Ivoire", 1);
      if (provider === 'apify') { const t = (await providerConfig(ctx.workspaceId, 'apify'))?.api_token; const r = await fetchWithTimeout('https://api.apify.com/v2/users/me', { headers: { authorization: `Bearer ${t}` } }); if (!r.ok) throw new Error(r.status === 401 ? 'Jeton Apify refusé.' : `Apify ${r.status}`); }
      if (provider === 'meta_ads') { const accts = await listAdAccounts(ctx.workspaceId); if (!accts) throw new Error('Jeton Meta Ads absent.'); }
      if (provider === 'buffer' || provider === 'facebook_page') { const a = await listAccounts(ctx.workspaceId, provider); if (!a.length) throw new Error('Connexion réussie, mais aucun compte relié trouvé.'); }
      // Le webhook de statistiques est un plus : son échec ne doit pas empêcher l'envoi du test.
      if (provider === 'brevo') await ensureBrevoWebhook(ctx.workspaceId).catch((e) => { warning = /401|unauthori[sz]ed|key not found/i.test(String(e.message))
        ? 'E-mail envoyé. Les statistiques de délivrance (webhook) n\'ont pas pu être activées : la clé API Brevo n\'a pas le droit de gérer les webhooks.'
        : `E-mail envoyé. Statistiques de délivrance non activées : ${String(e.message).slice(0, 160)}`; });
      if (['brevo', 'smtp'].includes(provider)) {
        const r = await sendEmail(ctx.workspaceId, { to, subject: 'Test de connexion KOLO CRM', html: '<p>Bonjour,</p><p>Le connecteur e-mail de KOLO CRM fonctionne : vos campagnes et notifications partiront réellement.</p><p>— KOLO CRM</p>' });
        if (r.provider === 'sandbox') throw new Error('Aucun fournisseur e-mail actif : l\'envoi est resté en mode test.');
      }
      else if (provider === 'anthropic') { /* testé via l'assistant */ }
    } catch (e: any) { ok = false; error = String(e.message).slice(0, 300); }
    await q(`insert into integrations (workspace_id, provider, category, status, last_check_at, last_error) values ($1,$2,'—',$3,now(),$4)
      on conflict (workspace_id, provider) do update set last_check_at=now(), last_error=$4, status = case when $4 is null then integrations.status else 'error' end`, [ctx.workspaceId, provider, ok ? 'connected' : 'error', error]);
    return { ok, error, warning };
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
