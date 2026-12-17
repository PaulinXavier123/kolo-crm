import type { FastifyInstance } from 'fastify';
import crypto from 'node:crypto';
import { q, one, tx } from '../lib/db.js';
import { config } from '../lib/config.js';
import { audit } from '../lib/audit.js';
import { emit } from '../lib/events.js';
import { randomToken, safeEqual } from '../lib/crypto.js';
import { fetchWithTimeout } from '../lib/http.js';
import { providerConfig } from '../providers/settings.js';
import { paypalCapture } from '../providers/payments.js';
import { markPaymentSucceeded } from './commerce.js';

// Connecteurs sans OAuth : abonnement agenda (iCal), boutiques (Shopify, WooCommerce), retour PayPal, webhook Brevo.
// Chaque point d'entrée public est signé ou protégé par un jeton secret, et dédoublonné.

const firstTime = async (provider: string, eventId: string) => !!(await one(`insert into inbound_webhook_events (provider, event_id) values ($1,$2) on conflict do nothing returning 1`, [provider, eventId]));
const firstWorkspace = async () => (await one<any>('select id, settings from workspaces order by created_at limit 1'))!;
const b64hmac = (secret: string, raw: string) => crypto.createHmac('sha256', secret).update(raw, 'utf8').digest('base64');

/** Jeton secret propre à l'espace, créé au premier besoin (agenda, boutiques). */
export async function workspaceToken(workspaceId: string, key: string): Promise<string> {
  const ws = await one<any>(`select settings->>$2 as t from workspaces where id=$1`, [workspaceId, key]);
  if (ws?.t) return ws.t;
  const t = randomToken(18);
  await q(`update workspaces set settings = coalesce(settings,'{}'::jsonb) || jsonb_build_object($2::text, $3::text) where id=$1`, [workspaceId, key, t]);
  return t;
}

/** Enregistre (une seule fois) le webhook de statistiques chez Brevo avec la clé déjà configurée. */
export async function ensureBrevoWebhook(workspaceId: string): Promise<'created' | 'exists' | 'skipped'> {
  const key = (await providerConfig(workspaceId, 'brevo'))?.api_key ?? config.BREVO_API_KEY; if (!key) return 'skipped';
  const token = (await one<any>(`select settings->>'brevo_hook_token' as t from workspaces where id=$1`, [workspaceId]))?.t ?? await workspaceToken(workspaceId, 'brevo_hook_token');
  const url = `${config.API_PUBLIC_URL}/api/v1/hooks/brevo/${token}`;
  const headers = { 'api-key': key, accept: 'application/json', 'content-type': 'application/json' };
  const list = await fetchWithTimeout('https://api.brevo.com/v3/webhooks?type=transactional', { headers });
  if (list.ok) { const j = (await list.json()) as any; if ((j.webhooks ?? []).some((w: any) => w.url === url)) return 'exists'; }
  const res = await fetchWithTimeout('https://api.brevo.com/v3/webhooks', { method: 'POST', headers, body: JSON.stringify({
    url, description: 'KOLO CRM — statistiques de délivrance', type: 'transactional',
    events: ['delivered', 'hardBounce', 'softBounce', 'spam', 'unsubscribed', 'opened', 'click', 'blocked'] }) });
  if (!res.ok) throw new Error(`Brevo webhook ${res.status} : ${(await res.text()).slice(0, 160)}`);
  return 'created';
}

const icsEscape = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
const icsDate = (d: Date) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
const fold = (line: string) => { const out: string[] = []; let s = line; while (s.length > 74) { out.push(s.slice(0, 74)); s = ' ' + s.slice(74); } out.push(s); return out.join('\r\n'); };

/** Contact retrouvé par e-mail ou créé (source boutique), consentement non présumé. */
async function upsertShopContact(c: any, ws: string, source: string, p: { email?: string; first_name?: string; last_name?: string; phone?: string }) {
  if (!p.email) return null;
  const found = await one<any>(`select id from contacts where workspace_id=$1 and email=$2 limit 1`, [ws, p.email.toLowerCase()], c);
  if (found) return found.id as string;
  const n = await one<any>(`insert into contacts (workspace_id, email, first_name, last_name, phone, source, status) values ($1,$2,$3,$4,$5,$6,'customer') returning id`,
    [ws, p.email.toLowerCase(), p.first_name ?? null, p.last_name ?? null, p.phone ?? null, source], c);
  return n.id as string;
}

type ShopOrder = { externalId: string; number: string; status: string; currency: string; total: number; email?: string; first_name?: string; last_name?: string; phone?: string; items: { name: string; quantity: number; unit_price: number }[] };

async function importShopOrder(source: 'shopify' | 'woocommerce', o: ShopOrder) {
  const ws = (await firstWorkspace()).id;
  const res = await tx(async (c) => {
    const contactId = await upsertShopContact(c, ws, source, o);
    const prev = await one<any>(`select id from orders where workspace_id=$1 and source=$2 and external_id=$3`, [ws, source, o.externalId], c);
    if (prev) { await q(`update orders set status=$2, total=$3 where id=$1`, [prev.id, o.status, o.total], c); return { id: prev.id, created: false, contactId }; }
    const ord = await one<any>(`insert into orders (workspace_id, number, contact_id, status, currency, total, source, external_id) values ($1,$2,$3,$4,$5,$6,$7,$8)
      on conflict (workspace_id, number) do update set number = excluded.number || '-' || substr(md5(random()::text),1,4) returning id`,
      [ws, `${source === 'shopify' ? 'SHO' : 'WOO'}-${o.number}`, contactId, o.status, o.currency.toUpperCase(), o.total, source, o.externalId], c);
    for (const i of o.items.slice(0, 200)) await q(`insert into order_items (order_id, name, quantity, unit_price) values ($1,$2,$3,$4)`, [ord.id, i.name.slice(0, 300), i.quantity, i.unit_price], c);
    await audit({ workspaceId: ws, actorType: 'system', action: 'order.import', entity: 'orders', entityId: ord.id, metadata: { source } }, c);
    return { id: ord.id, created: true, contactId };
  });
  if (res.created) await emit(ws, 'order.created', { orderId: res.id, total: o.total, source }, { contactId: res.contactId, idempotencyKey: `${source}-order-${o.externalId}` });
  if (o.status === 'paid') await emit(ws, 'purchase', { orderId: res.id, total: o.total, source }, { contactId: res.contactId, idempotencyKey: `${source}-paid-${o.externalId}` });
  return res;
}

export async function connectorRoutes(app: FastifyInstance) {
  // ——— Agenda : abonnement iCal (Google Agenda, Outlook, Apple) — lecture seule, jeton secret ———
  app.get('/public/calendar/:token', { config: { rateLimit: { max: 60, timeWindow: '1 minute' } } }, async (req, rep) => {
    const token = String((req.params as any).token).replace(/\.ics$/, '');
    const ws = await one<any>(`select id, name from workspaces where settings->>'ical_token' = $1`, [token]);
    if (!ws) return rep.code(404).send('Calendrier introuvable');
    const rows = await q<any>(`select m.id, m.title, m.starts_at, m.ends_at, m.location, m.description, m.status, m.updated_at, trim(coalesce(c.first_name,'')||' '||coalesce(c.last_name,'')) as contact, u.name as owner
      from meetings m left join contacts c on c.id=m.contact_id left join users u on u.id=m.owner_id
      where m.workspace_id=$1 and m.starts_at > now() - interval '90 days' order by m.starts_at limit 2000`, [ws.id]);
    const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Kolo Brand Studio//KOLO CRM//FR', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', `X-WR-CALNAME:${icsEscape(`KOLO CRM — ${ws.name}`)}`, 'X-WR-TIMEZONE:Africa/Abidjan'];
    for (const m of rows) {
      const desc = [m.contact && `Contact : ${m.contact}`, m.owner && `Responsable : ${m.owner}`, m.description].filter(Boolean).join('\n');
      lines.push('BEGIN:VEVENT', `UID:${m.id}@kolo-crm`, `DTSTAMP:${icsDate(new Date(m.updated_at))}`, `DTSTART:${icsDate(new Date(m.starts_at))}`, `DTEND:${icsDate(new Date(m.ends_at))}`,
        `SUMMARY:${icsEscape(m.title + (m.contact ? ` — ${m.contact}` : ''))}`, `STATUS:${m.status === 'cancelled' ? 'CANCELLED' : m.status === 'tentative' ? 'TENTATIVE' : 'CONFIRMED'}`);
      if (m.location) lines.push(`LOCATION:${icsEscape(m.location)}`);
      if (desc) lines.push(`DESCRIPTION:${icsEscape(desc)}`);
      lines.push('END:VEVENT');
    }
    lines.push('END:VCALENDAR');
    rep.header('content-type', 'text/calendar; charset=utf-8').header('cache-control', 'private, max-age=300');
    return lines.map(fold).join('\r\n') + '\r\n';
  });

  // ——— Shopify : webhook « orders/create » et « orders/updated » (signature HMAC base64) ———
  app.post('/api/v1/hooks/shopify', { config: { rawBody: true } }, async (req, rep) => {
    const ws = await firstWorkspace(); const c = await providerConfig(ws.id, 'shopify');
    const raw = (req as any).rawBody as string; const sig = String(req.headers['x-shopify-hmac-sha256'] ?? '');
    if (!c?.webhook_secret || !sig || !safeEqual(b64hmac(c.webhook_secret, raw), sig)) return rep.code(401).send({ error: 'signature invalide' });
    const wid = String(req.headers['x-shopify-webhook-id'] ?? ''); if (wid && !(await firstTime('shopify', wid))) return { duplicate: true };
    const o = req.body as any; if (!o?.id) return { ok: true, ignored: true };
    const fin = String(o.financial_status ?? ''); const status = o.cancelled_at ? 'cancelled' : fin === 'refunded' ? 'refunded' : ['paid', 'partially_refunded'].includes(fin) ? 'paid' : 'pending';
    const r = await importShopOrder('shopify', { externalId: String(o.id), number: String(o.order_number ?? o.name ?? o.id).replace(/^#/, ''), status, currency: o.currency ?? 'XOF', total: Number(o.total_price ?? 0),
      email: o.email ?? o.customer?.email, first_name: o.customer?.first_name, last_name: o.customer?.last_name, phone: o.phone ?? o.customer?.phone,
      items: (o.line_items ?? []).map((i: any) => ({ name: String(i.title ?? i.name ?? 'Article'), quantity: Number(i.quantity ?? 1), unit_price: Number(i.price ?? 0) })) });
    return { ok: true, orderId: r.id };
  });

  // ——— WooCommerce : webhook « Commande créée / mise à jour » (signature HMAC base64) ———
  app.post('/api/v1/hooks/woocommerce', { config: { rawBody: true } }, async (req, rep) => {
    const ws = await firstWorkspace(); const c = await providerConfig(ws.id, 'woocommerce');
    const raw = (req as any).rawBody as string; const sig = String(req.headers['x-wc-webhook-signature'] ?? '');
    // Ping de vérification envoyé par WooCommerce à la création du webhook (corps « webhook_id=… »).
    if (!sig && /^webhook_id=\d+$/.test(raw ?? '')) return { ok: true };
    if (!c?.webhook_secret || !sig || !safeEqual(b64hmac(c.webhook_secret, raw), sig)) return rep.code(401).send({ error: 'signature invalide' });
    const did = String(req.headers['x-wc-webhook-delivery-id'] ?? ''); if (did && !(await firstTime('woocommerce', did))) return { duplicate: true };
    const o = req.body as any; if (!o?.id) return { ok: true, ignored: true };
    const map: Record<string, string> = { processing: 'paid', completed: 'completed', 'on-hold': 'pending', pending: 'pending', cancelled: 'cancelled', refunded: 'refunded', failed: 'cancelled' };
    const r = await importShopOrder('woocommerce', { externalId: String(o.id), number: String(o.number ?? o.id), status: map[o.status] ?? 'pending', currency: o.currency ?? 'XOF', total: Number(o.total ?? 0),
      email: o.billing?.email, first_name: o.billing?.first_name, last_name: o.billing?.last_name, phone: o.billing?.phone,
      items: (o.line_items ?? []).map((i: any) => ({ name: String(i.name ?? 'Article'), quantity: Number(i.quantity ?? 1), unit_price: Number(i.price ?? 0) })) });
    return { ok: true, orderId: r.id };
  });

  // ——— PayPal : retour après approbation → capture côté serveur, puis page de confirmation ———
  app.get('/api/v1/hooks/paypal/return', async (req, rep) => {
    const orderId = String((req.query as any).token ?? '');
    const p = orderId ? await one<any>(`select id, workspace_id from payments where provider='paypal' and provider_ref=$1`, [orderId]) : null;
    if (!p) return rep.redirect(`${config.APP_URL}/paiement/annule/`, 302);
    try {
      const done = await paypalCapture(p.workspace_id, orderId);
      if (done) { await markPaymentSucceeded(p.id); return rep.redirect(`${config.APP_URL}/paiement/merci/`, 302); }
    } catch (e: any) { await q(`update payments set metadata = metadata || $2 where id=$1`, [p.id, { error: String(e.message).slice(0, 300) }]); }
    return rep.redirect(`${config.APP_URL}/paiement/annule/`, 302);
  });
}
