import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import crypto from 'node:crypto';
import { q, one, tx } from '../lib/db.js';
import { config } from '../lib/config.js';
import { requirePerm, ctxOf } from '../lib/context.js';
import { badRequest, notFound, forbidden } from '../lib/errors.js';
import { audit } from '../lib/audit.js';
import { emit } from '../lib/events.js';
import { createPaymentLink } from '../providers/payments.js';
import { providerConfig } from '../providers/settings.js';
import { safeEqual, hmac } from '../lib/crypto.js';
import { computeQuote } from './quote-math.js';
import { fetchWithTimeout } from '../lib/http.js';

const firstTime = async (provider: string, eventId: string) => !!(await one(`insert into inbound_webhook_events (provider, event_id) values ($1,$2) on conflict do nothing returning 1`, [provider, eventId]));

export async function markPaymentSucceeded(paymentId: string) {
  const p = await one<any>(`update payments set status='succeeded' where id=$1 and status <> 'succeeded' returning id, workspace_id, order_id, quote_id, contact_id, amount, currency`, [paymentId]);
  if (!p) return;
  if (p.order_id) await q(`update orders set status='paid' where id=$1`, [p.order_id]);
  if (p.quote_id) await q(`update quotes set status='accepted' where id=$1`, [p.quote_id]);
  await audit({ workspaceId: p.workspace_id, actorType: 'system', action: 'payment.succeeded', entity: 'payments', entityId: p.id, metadata: { amount: p.amount } });
  await emit(p.workspace_id, 'payment.succeeded', { paymentId: p.id, amount: p.amount, currency: p.currency, orderId: p.order_id }, { contactId: p.contact_id, idempotencyKey: `pay-${p.id}` });
}

export async function commerceRoutes(app: FastifyInstance) {
  const OrderZ = z.object({ contact_id: z.string().uuid().nullable().optional(), currency: z.string().length(3).default('XOF'), source: z.string().max(40).default('manual'),
    status: z.enum(['cart', 'pending', 'paid', 'shipped', 'completed', 'cancelled', 'refunded', 'abandoned']).default('pending'),
    items: z.array(z.object({ product_id: z.string().uuid().nullable().optional(), name: z.string().min(1), quantity: z.number().int().positive(), unit_price: z.number().min(0) })).min(1).max(200) });
  app.post('/api/v1/orders/with-items', { preHandler: requirePerm('ecommerce', 'create') }, async (req, rep) => {
    const ctx = ctxOf(req); const b = OrderZ.parse(req.body);
    if (b.contact_id && !(await one('select 1 from contacts where id=$1 and workspace_id=$2', [b.contact_id, ctx.workspaceId]))) throw badRequest('Contact inconnu');
    const order = await tx(async (c) => {
      const n = await one<any>(`select count(*)::int + 1 as n from orders where workspace_id=$1`, [ctx.workspaceId], c);
      const total = b.items.reduce((s, i) => s + i.quantity * i.unit_price, 0);
      const o = await one<any>(`insert into orders (workspace_id, number, contact_id, status, currency, total, source) values ($1,$2,$3,$4,$5,$6,$7) returning id, number, total`,
        [ctx.workspaceId, `CMD-${String(n.n).padStart(5, '0')}`, b.contact_id ?? null, b.status, b.currency, total, b.source], c);
      for (const i of b.items) await q(`insert into order_items (order_id, product_id, name, quantity, unit_price) values ($1,$2,$3,$4,$5)`, [o.id, i.product_id ?? null, i.name, i.quantity, i.unit_price], c);
      await audit({ workspaceId: ctx.workspaceId, actorId: ctx.userId, action: 'create', entity: 'orders', entityId: o.id, ip: req.ip }, c);
      return o;
    });
    await emit(ctx.workspaceId, 'order.created', { orderId: order.id, total: order.total }, { contactId: b.contact_id ?? null });
    rep.code(201); return order;
  });
  app.get('/api/v1/orders/:id/items', { preHandler: requirePerm('ecommerce', 'read') }, async (req) =>
    q(`select i.id, i.name, i.quantity, i.unit_price, i.product_id from order_items i join orders o on o.id=i.order_id where o.id=$1 and o.workspace_id=$2`, [(req.params as any).id, ctxOf(req).workspaceId]));

  // Événements e-commerce (site web, WooCommerce, Shopify via API key) : consultation, panier, commande, remboursement.
  app.post('/api/v1/track', { preHandler: requirePerm('data', 'create'), config: { rateLimit: { max: 600, timeWindow: '1 minute' } } }, async (req) => {
    const ctx = ctxOf(req);
    const b = z.object({ type: z.enum(['product.viewed', 'cart.added', 'cart.removed', 'checkout.started', 'order.completed', 'order.refunded', 'page.viewed', 'cart.abandoned', 'api.event']),
      email: z.string().email().optional(), contactId: z.string().uuid().optional(), properties: z.record(z.string(), z.any()).default({}), idempotencyKey: z.string().max(120).optional() }).parse(req.body);
    let contactId = b.contactId ?? null;
    if (!contactId && b.email) contactId = (await one<any>(`select id from contacts where workspace_id=$1 and email=$2 and archived_at is null limit 1`, [ctx.workspaceId, b.email.toLowerCase()]))?.id ?? null;
    const id = await emit(ctx.workspaceId, b.type, b.properties, { contactId, source: 'api', idempotencyKey: b.idempotencyKey });
    return { ok: true, eventId: id, duplicate: id === null };
  });

  // Paiements : liens de paiement chez un prestataire agréé (aucune donnée de carte stockée).
  app.post('/api/v1/payments/link', { preHandler: requirePerm('payments', 'create') }, async (req) => {
    const ctx = ctxOf(req);
    const b = z.object({ provider: z.enum(['stripe', 'cinetpay', 'paypal', 'sandbox']), amount: z.number().positive(), currency: z.string().length(3).default('XOF'), description: z.string().min(1).max(200),
      contactId: z.string().uuid().optional(), orderId: z.string().uuid().optional(), quoteId: z.string().uuid().optional() }).parse(req.body);
    const ct = b.contactId ? await one<any>('select email from contacts where id=$1 and workspace_id=$2', [b.contactId, ctx.workspaceId]) : null;
    if (b.contactId && !ct) throw badRequest('Contact inconnu');
    const p = await one<any>(`insert into payments (workspace_id, provider, amount, currency, contact_id, order_id, quote_id, metadata) values ($1,$2,$3,$4,$5,$6,$7,$8) returning id`,
      [ctx.workspaceId, b.provider, b.amount, b.currency, b.contactId ?? null, b.orderId ?? null, b.quoteId ?? null, { description: b.description }]);
    try {
      const link = await createPaymentLink(ctx.workspaceId, { ...b, reference: p.id, customerEmail: ct?.email });
      await q(`update payments set provider_ref=$2, payment_url=$3, provider = case when $4 then 'sandbox' else provider end where id=$1`, [p.id, link.providerRef, link.url, link.sandbox]);
      await audit({ workspaceId: ctx.workspaceId, actorId: ctx.userId, action: 'payment.link', entity: 'payments', entityId: p.id, ip: req.ip, metadata: { amount: b.amount, provider: b.provider } });
      return { id: p.id, url: link.url, sandbox: link.sandbox };
    } catch (e: any) {
      await q(`update payments set status='failed', metadata = metadata || $2 where id=$1`, [p.id, { error: String(e.message).slice(0, 300) }]);
      throw badRequest(`Prestataire indisponible : ${e.message}`);
    }
  });
  // Paiement déjà reçu hors ligne (Wave, Orange Money, MTN Money, virement, espèces) : enregistré à la main, puis traité
  // comme un paiement confirmé (devis accepté, commande payée, remerciement et points de fidélité par les scénarios).
  app.post('/api/v1/payments/manual', { preHandler: requirePerm('payments', 'create') }, async (req) => {
    const ctx = ctxOf(req);
    const b = z.object({ method: z.enum(['wave', 'orange_money', 'mtn_money', 'moov_money', 'virement', 'especes', 'cheque']), amount: z.number().positive(), currency: z.string().length(3).default('XOF'),
      reference: z.string().max(80).optional(), description: z.string().max(200).optional(), contactId: z.string().uuid().optional(), orderId: z.string().uuid().optional(), quoteId: z.string().uuid().optional() }).parse(req.body);
    if (b.contactId && !(await one('select 1 from contacts where id=$1 and workspace_id=$2', [b.contactId, ctx.workspaceId]))) throw badRequest('Contact inconnu');
    let contactId = b.contactId ?? null;
    if (!contactId && b.quoteId) contactId = (await one<any>('select contact_id from quotes where id=$1 and workspace_id=$2', [b.quoteId, ctx.workspaceId]))?.contact_id ?? null;
    if (!contactId && b.orderId) contactId = (await one<any>('select contact_id from orders where id=$1 and workspace_id=$2', [b.orderId, ctx.workspaceId]))?.contact_id ?? null;
    const p = await one<any>(`insert into payments (workspace_id, provider, provider_ref, amount, currency, contact_id, order_id, quote_id, metadata) values ($1,$2,$3,$4,$5,$6,$7,$8,$9) returning id`,
      [ctx.workspaceId, b.method, b.reference ?? null, b.amount, b.currency, contactId, b.orderId ?? null, b.quoteId ?? null, { description: b.description ?? '', manual: true, recorded_by: ctx.userId }]);
    await audit({ workspaceId: ctx.workspaceId, actorId: ctx.userId, action: 'payment.manual', entity: 'payments', entityId: p.id, ip: req.ip, metadata: { amount: b.amount, method: b.method } });
    await markPaymentSucceeded(p.id);
    return { id: p.id, ok: true };
  });
  // Bac à sable : simuler un paiement réussi (désactivé en production).
  app.post('/api/v1/payments/:id/simulate', { preHandler: requirePerm('payments', 'update') }, async (req) => {
    if (config.NODE_ENV === 'production') throw forbidden('Indisponible en production');
    const p = await one<any>(`select id from payments where id=$1 and workspace_id=$2 and provider='sandbox'`, [(req.params as any).id, ctxOf(req).workspaceId]);
    if (!p) throw notFound('Paiement de test'); await markPaymentSucceeded(p.id); return { ok: true };
  });
  app.post('/api/v1/payments/:id/refund', { preHandler: requirePerm('payments', 'update') }, async (req) => {
    const ctx = ctxOf(req);
    const p = await one<any>(`update payments set status='refunded' where id=$1 and workspace_id=$2 and status='succeeded' returning id, order_id`, [(req.params as any).id, ctx.workspaceId]);
    if (!p) throw badRequest('Seul un paiement réussi peut être remboursé');
    if (p.order_id) await q(`update orders set status='refunded' where id=$1`, [p.order_id]);
    await audit({ workspaceId: ctx.workspaceId, actorId: ctx.userId, action: 'payment.refund', entity: 'payments', entityId: p.id, ip: req.ip });
    return { ok: true, note: 'Le remboursement doit aussi être exécuté chez le prestataire si ce n\'est pas automatique.' };
  });

  // ——— Webhooks entrants des fournisseurs (signés, anti-doublon) ———
  app.post('/api/v1/hooks/stripe', { config: { rawBody: true } }, async (req, rep) => {
    const secret = config.STRIPE_WEBHOOK_SECRET ?? (await providerConfig((await one<any>('select id from workspaces order by created_at limit 1'))!.id, 'stripe'))?.webhook_secret; if (!secret) return rep.code(503).send({ error: 'non configuré' });
    const sig = String(req.headers['stripe-signature'] ?? ''); const raw = (req as any).rawBody as string;
    const parts = Object.fromEntries(sig.split(',').map((kv) => kv.split('=') as [string, string]));
    const expected = hmac(secret, `${parts.t}.${raw}`);
    if (!parts.v1 || !safeEqual(expected, parts.v1) || Math.abs(Date.now() / 1000 - Number(parts.t)) > 300) return rep.code(400).send({ error: 'signature invalide' });
    const ev = JSON.parse(raw);
    if (!(await firstTime('stripe', ev.id))) return { duplicate: true };
    if (ev.type === 'checkout.session.completed') {
      const p = await one<any>(`select id from payments where provider='stripe' and provider_ref=$1`, [ev.data.object.id]);
      if (p) await markPaymentSucceeded(p.id);
    }
    return { ok: true };
  });
  // CinetPay : la notification n'est pas signée de façon fiable → on revérifie le statut auprès de l'API (source de vérité).
  app.post('/api/v1/hooks/cinetpay', async (req) => {
    const b = req.body as any; const ref = String(b?.cpm_trans_id ?? '');
    const p = await one<any>(`select id, workspace_id from payments where provider='cinetpay' and provider_ref=$1`, [ref]); if (!p) return { ok: true };
    const c = await providerConfig(p.workspace_id, 'cinetpay') ?? { api_key: config.CINETPAY_API_KEY, site_id: config.CINETPAY_SITE_ID };
    const res = await fetchWithTimeout('https://api-checkout.cinetpay.com/v2/payment/check', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ apikey: c.api_key, site_id: c.site_id, transaction_id: ref }) });
    const j = (await res.json()) as any;
    if (j?.data?.status === 'ACCEPTED') await markPaymentSucceeded(p.id);
    else if (j?.data?.status === 'REFUSED') await q(`update payments set status='failed' where id=$1`, [p.id]);
    return { ok: true };
  });
  // WhatsApp Business : vérification Meta + messages entrants + statuts de délivrance.
  app.get('/api/v1/hooks/whatsapp', async (req, rep) => {
    const qy = req.query as any;
    const expected = config.WHATSAPP_VERIFY_TOKEN ?? (await one<any>(`select settings->>'wa_verify_token' as t from workspaces order by created_at limit 1`))?.t;
    if (qy['hub.mode'] === 'subscribe' && expected && typeof qy['hub.verify_token'] === 'string' && safeEqual(qy['hub.verify_token'], expected)) return rep.type('text/plain').send(String(qy['hub.challenge'] ?? ''));
    return rep.code(403).send('forbidden');
  });
  app.post('/api/v1/hooks/whatsapp', { config: { rawBody: true } }, async (req, rep) => {
    const ws = (await one<any>('select id from workspaces order by created_at limit 1'))!.id; // déploiement mono-organisation
    // Signature Meta obligatoire : sans clé secrète configurée, aucun message entrant n'est accepté.
    const secret = config.META_APP_SECRET ?? (await providerConfig(ws, 'whatsapp'))?.app_secret;
    const sig = String(req.headers['x-hub-signature-256'] ?? '').replace('sha256=', '');
    if (!secret || !sig || !safeEqual(hmac(secret, (req as any).rawBody), sig)) return rep.code(401).send('signature invalide');
    for (const entry of (req.body as any)?.entry ?? []) for (const ch of entry.changes ?? []) {
      for (const st of ch.value?.statuses ?? []) {
        if (!(await firstTime('whatsapp', `${st.id}:${st.status}`))) continue;
        const m = await one<any>(`update messages set status=$2 where provider_message_id=$1 returning id, workspace_id`, [st.id, st.status]);
        if (m) await q(`insert into message_events (workspace_id, message_id, type) values ($1,$2,$3)`, [m.workspace_id, m.id, st.status === 'read' ? 'opened' : st.status]);
      }
      for (const msg of ch.value?.messages ?? []) {
        if (!(await firstTime('whatsapp', msg.id))) continue;
        const phone = '+' + msg.from; const local = msg.from.startsWith('225') ? '0' + msg.from.slice(3) : null; const text = msg.text?.body ?? `[${msg.type}]`;
        const contactId = await tx(async (c) => {
          const ct = await one<any>(`select id from contacts where workspace_id=$1 and regexp_replace(phone,'[^0-9+]','','g') in ($2, $3, $4) limit 1`, [ws, phone, msg.from, local ?? phone], c)
            ?? await one<any>(`insert into contacts (workspace_id, phone, first_name, source, whatsapp_consent) values ($1,$2,$3,'whatsapp',true) returning id`, [ws, phone, ch.value?.contacts?.[0]?.profile?.name ?? null], c);
          const conv = await one<any>(`select id from conversations where workspace_id=$1 and channel='whatsapp' and contact_id=$2 and status<>'closed' order by last_message_at desc limit 1`, [ws, ct.id], c)
            ?? await one<any>(`insert into conversations (workspace_id, channel, contact_id, subject) values ($1,'whatsapp',$2,$3) returning id`, [ws, ct.id, text.slice(0, 80)], c);
          await q(`insert into conversation_messages (workspace_id, conversation_id, direction, body, external_id) values ($1,$2,'in',$3,$4)`, [ws, conv.id, text, msg.id], c);
          await q(`update conversations set last_message_at=now(), unread=true, status='open' where id=$1`, [conv.id], c);
          // Réponse « STOP » : retrait du consentement WhatsApp, tracé comme preuve.
          if (/^\s*(stop|arr[eê]t|arreter|arrêter|d[ée]sinscri(re|ption)|unsubscribe)\s*[.!]?\s*$/i.test(text)) {
            await q(`update contacts set whatsapp_consent=false where id=$1`, [ct.id], c);
            await q(`insert into consent_records (workspace_id, contact_id, channel, granted, source, proof) values ($1,$2,'whatsapp',false,'réponse STOP sur WhatsApp',$3)`, [ws, ct.id, msg.id], c);
            return null;
          }
          return ct.id as string;
        });
        // Mot-clé (premier mot du message, sans accents, en majuscules) : déclenche les automatisations « Message WhatsApp reçu ».
        if (contactId && msg.text?.body) {
          const keyword = text.trim().split(/\s+/)[0].normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 30);
          await emit(ws, 'whatsapp.received', { text: text.slice(0, 500), keyword }, { contactId, source: 'whatsapp', idempotencyKey: `wa-in-${msg.id}` });
        }
      }
    }
    return { ok: true };
  });
  // Événements e-mail Brevo (délivré, rebond, plainte, désinscription).
  app.post('/api/v1/hooks/brevo/:token', async (req, rep) => {
    const ws = await one<any>(`select id from workspaces where settings->>'brevo_hook_token' = $1`, [(req.params as any).token]); if (!ws) return rep.code(404).send();
    const e = req.body as any; const map: Record<string, string> = { delivered: 'delivered', hard_bounce: 'bounced', soft_bounce: 'bounced', spam: 'complained', unsubscribed: 'unsubscribed', opened: 'opened', click: 'clicked', blocked: 'failed' };
    const type = map[e.event]; if (!type || !(await firstTime('brevo', `${e['message-id']}:${e.event}:${e.ts_event ?? ''}`))) return { ok: true };
    const m = await one<any>(`update messages set status = case when $2 in ('delivered','bounced','failed') then $2 else status end where provider_message_id=$1 and workspace_id=$3 returning id, to_address, contact_id`, [e['message-id'], type, ws.id]);
    if (!m) return { ok: true };
    await q(`insert into message_events (workspace_id, message_id, type, metadata) values ($1,$2,$3,$4)`, [ws.id, m.id, type, { raw: e.event }]);
    if (['bounced', 'complained', 'unsubscribed'].includes(type) && e.event !== 'soft_bounce') await q(`insert into suppression_lists (workspace_id, channel, value, reason) values ($1,'email',$2,$3) on conflict do nothing`, [ws.id, m.to_address, type]);
    if (type === 'delivered') await emit(ws.id, 'email.delivered', { messageId: m.id }, { contactId: m.contact_id });
    return { ok: true };
  });

  // ——— Fidélité ———
  app.get('/api/v1/loyalty/balance/:contactId', { preHandler: requirePerm('loyalty', 'read') }, async (req) => {
    const ws = ctxOf(req).workspaceId;
    return q(`select p.id as program_id, p.name, coalesce(sum(t.points) filter (where t.expires_at is null or t.expires_at > now()),0)::int as points, p.tiers, p.rewards, p.terms
      from loyalty_programs p left join loyalty_transactions t on t.program_id=p.id and t.contact_id=$2 where p.workspace_id=$1 and p.active group by p.id order by p.created_at`, [ws, (req.params as any).contactId]);
  });
  app.post('/api/v1/loyalty/redeem', { preHandler: requirePerm('loyalty', 'update') }, async (req) => {
    const ctx = ctxOf(req);
    const b = z.object({ programId: z.string().uuid(), contactId: z.string().uuid(), points: z.number().int().positive(), reward: z.string().min(1).max(120) }).parse(req.body);
    return tx(async (c) => {
      await q('select pg_advisory_xact_lock(hashtext($1))', [`${b.programId}:${b.contactId}`], c);
      const bal = await one<any>(`select coalesce(sum(points) filter (where expires_at is null or expires_at > now()),0)::int as n from loyalty_transactions where program_id=$1 and contact_id=$2 and workspace_id=$3`, [b.programId, b.contactId, ctx.workspaceId], c);
      if (bal.n < b.points) throw badRequest(`Solde insuffisant (${bal.n} points)`);
      await q(`insert into loyalty_transactions (workspace_id, program_id, contact_id, points, reason) values ($1,$2,$3,$4,$5)`, [ctx.workspaceId, b.programId, b.contactId, -b.points, `Récompense : ${b.reward}`], c);
      const code = 'KOLO-' + crypto.randomBytes(4).toString('hex').toUpperCase();
      await q(`insert into coupons (workspace_id, code, program_id, contact_id, kind, value, wallet_pass, expires_at) values ($1,$2,$3,$4,'amount',0,true, now() + interval '90 days')`, [ctx.workspaceId, code, b.programId, b.contactId], c);
      await audit({ workspaceId: ctx.workspaceId, actorId: ctx.userId, action: 'loyalty.redeem', entity: 'contacts', entityId: b.contactId, ip: req.ip, metadata: b }, c);
      const prog = await one<any>('select name from loyalty_programs where id=$1', [b.programId], c);
      await emit(ctx.workspaceId, 'loyalty.reward_redeemed', { program: prog?.name ?? '', programId: b.programId, reward: b.reward, points: b.points, coupon: code, balance: bal.n - b.points }, { contactId: b.contactId, source: 'loyalty', idempotencyKey: `redeem-${code}` }, c);
      return { ok: true, coupon: code, balance: bal.n - b.points };
    });
  });
  // Carte / coupon numérique : charge utile du QR code, signée (vérifiable en caisse).
  app.get('/api/v1/coupons/:id/wallet', { preHandler: requirePerm('loyalty', 'read') }, async (req) => {
    const ws = ctxOf(req).workspaceId;
    const c = await one<any>(`select c.code, c.kind, c.value, c.expires_at, c.used_at, ct.first_name, ct.last_name from coupons c left join contacts ct on ct.id=c.contact_id where c.id=$1 and c.workspace_id=$2`, [(req.params as any).id, ws]);
    if (!c) throw notFound('Coupon');
    const payload = `${c.code}|${c.expires_at ? new Date(c.expires_at).toISOString().slice(0, 10) : ''}`;
    return { ...c, qr: `${payload}|${hmac(config.ENCRYPTION_KEY + ':wallet', payload).slice(0, 16)}`, note: 'Les passes Apple Wallet / Google Wallet nécessitent les certificats émetteur respectifs (voir docs/INTEGRATIONS.md).' };
  });
  // Appliquer un code de réduction à un devis : vérification, remise et usage unique dans la même transaction.
  app.post('/api/v1/quotes/:id/apply-coupon', { preHandler: requirePerm('sales', 'update') }, async (req) => {
    const ctx = ctxOf(req), id = (req.params as any).id; const { code } = z.object({ code: z.string().trim().min(3).max(40) }).parse(req.body);
    return tx(async (cx) => {
      const qu = await one<any>(`select id, number, contact_id, status, items, global_discount, terms from quotes where id=$1 and workspace_id=$2 for update`, [id, ctx.workspaceId], cx);
      if (!qu) throw notFound('Devis');
      if (['accepted', 'refused', 'expired'].includes(qu.status)) throw badRequest('Ce devis est clos : dupliquez-le pour appliquer un code.');
      const cp = await one<any>(`select id, code, kind, value, contact_id from coupons where workspace_id=$1 and code=$2 and used_at is null and (expires_at is null or expires_at > now()) for update`, [ctx.workspaceId, code.toUpperCase()], cx);
      if (!cp) throw badRequest('Code invalide, expiré ou déjà utilisé');
      if (cp.contact_id && qu.contact_id && cp.contact_id !== qu.contact_id) throw badRequest('Ce code est personnel : il appartient à un autre contact que celui du devis.');
      const base = computeQuote(qu.items ?? [], 0); const net = base.items.reduce((s2, l) => s2 + l.net, 0) - Number(qu.global_discount ?? 0);
      if (net <= 0) throw badRequest('Ajoutez d’abord les lignes du devis.');
      const amount = Math.round(cp.kind === 'percent' ? net * Number(cp.value) / 100 : Math.min(Number(cp.value), net));
      const g = Number(qu.global_discount ?? 0) + amount; const t = computeQuote(qu.items ?? [], g);
      const label = cp.kind === 'percent' ? `${Number(cp.value)} %` : `${Number(cp.value).toLocaleString('fr-FR')} FCFA`;
      const terms = `${qu.terms ? `${qu.terms}\n` : ''}Code de réduction ${cp.code} appliqué : ${label}.`;
      await q(`update quotes set global_discount=$3, items=$4, subtotal=$5, discount_total=$6, tax_total=$7, total=$8, terms=$9, contact_id=coalesce(contact_id, $10), updated_at=now() where id=$1 and workspace_id=$2`,
        [id, ctx.workspaceId, g, JSON.stringify(t.items), t.subtotal, t.discountTotal, t.taxTotal, t.total, terms, cp.contact_id], cx);
      await q(`update coupons set used_at=now() where id=$1`, [cp.id], cx);
      await audit({ workspaceId: ctx.workspaceId, actorId: ctx.userId, action: 'coupon.redeem', entity: 'quotes', entityId: id, ip: req.ip }, cx);
      return { code: cp.code, label, amount, total: t.total, global_discount: g };
    });
  });
  app.post('/api/v1/coupons/redeem', { preHandler: requirePerm('loyalty', 'update') }, async (req) => {
    const ctx = ctxOf(req); const { code } = z.object({ code: z.string().min(3).max(40) }).parse(req.body);
    const c = await one<any>(`update coupons set used_at=now() where workspace_id=$1 and code=$2 and used_at is null and (expires_at is null or expires_at > now()) returning id, kind, value`, [ctx.workspaceId, code.toUpperCase()]);
    if (!c) throw badRequest('Coupon invalide, expiré ou déjà utilisé');
    await audit({ workspaceId: ctx.workspaceId, actorId: ctx.userId, action: 'coupon.redeem', entity: 'coupons', entityId: c.id, ip: req.ip });
    return c;
  });
}
