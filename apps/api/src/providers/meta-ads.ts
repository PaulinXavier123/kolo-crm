import crypto from 'node:crypto';
import { fetchWithTimeout } from '../lib/http.js';
import { providerConfig } from './settings.js';
import { metaError } from './whatsapp.js';

// Lecture des campagnes publicitaires des clients via l'API Marketing de Meta (droit ads_read uniquement : le CRM ne crée,
// ne modifie et ne paie aucune publicité). Le client donne un accès partenaire à son compte publicitaire au Business Manager de Kolo.
const GRAPH = 'https://graph.facebook.com/v21.0';
const XOF_PER_EUR = 655.957; // parité fixe franc CFA / euro
const NO_DECIMALS = new Set(['XOF', 'XAF', 'JPY', 'KRW', 'CLP', 'COP', 'CRC', 'HUF', 'ISK', 'IDR', 'PYG', 'TWD', 'VND']);

export async function metaAdsConfig(ws: string) {
  const c = await providerConfig(ws, 'meta_ads');
  return c?.token ? c : null;
}

async function graph<T = any>(c: Record<string, string>, path: string, params: Record<string, string> = {}): Promise<T> {
  const u = new URL(`${GRAPH}/${path}`);
  for (const [k, v] of Object.entries(params)) u.searchParams.set(k, v);
  // Preuve de clé secrète : un jeton volé ne peut pas être utilisé sans la clé secrète de l'application.
  if (c.app_secret) u.searchParams.set('appsecret_proof', crypto.createHmac('sha256', c.app_secret).update(c.token).digest('hex'));
  const res = await fetchWithTimeout(u.toString(), { headers: { authorization: `Bearer ${c.token}` } }, 20000);
  if (!res.ok) throw new Error(adsError(res.status, (await res.text()).slice(0, 400)));
  return res.json() as Promise<T>;
}

async function all<T = any>(c: Record<string, string>, path: string, params: Record<string, string>, maxPages = 5): Promise<T[]> {
  const out: T[] = []; let after: string | undefined;
  for (let i = 0; i < maxPages; i++) {
    const j = await graph<{ data: T[]; paging?: { cursors?: { after?: string }; next?: string } }>(c, path, { ...params, ...(after ? { after } : {}) });
    out.push(...j.data); after = j.paging?.next ? j.paging.cursors?.after : undefined; if (!after) break;
  }
  return out;
}

function adsError(status: number, body: string) {
  let code = 0; try { code = Number(JSON.parse(body).error?.code ?? 0); } catch { /* texte brut */ }
  if (code === 10 || code === 200 || code === 294) return 'Le jeton n’a pas le droit ads_read, ou ce compte publicitaire n’est pas partagé avec l’utilisateur système de Kolo.';
  if (code === 100 && /act_|account/i.test(body)) return 'Compte publicitaire introuvable : vérifiez l’identifiant (act_…) et l’accès partenaire.';
  if (code === 17 || code === 4 || code === 80004) return 'Limite d’appels Meta atteinte : la synchronisation reprendra automatiquement plus tard.';
  return metaError(status, body);
}

/** Identifiant de compte publicitaire normalisé (act_123…) depuis « 123 », « act_123 » ou un lien du gestionnaire de publicités. */
export function normalizeAdAccount(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const m = String(raw).match(/act[_=](\d{5,20})/) ?? String(raw).match(/^\s*(\d{5,20})\s*$/);
  return m ? `act_${m[1]}` : null;
}

export async function listAdAccounts(ws: string) {
  const c = await metaAdsConfig(ws); if (!c) return null;
  const rows = await all<any>(c, 'me/adaccounts', { fields: 'id,name,account_status,currency,business{name}', limit: '200' });
  return rows.map((r) => ({ id: r.id as string, name: r.name as string, currency: r.currency as string, active: r.account_status === 1, business: r.business?.name ?? null }));
}

const STATUS: Record<string, string> = { ACTIVE: 'active', PAUSED: 'paused', CAMPAIGN_PAUSED: 'paused', ADSET_PAUSED: 'paused', ARCHIVED: 'ended', DELETED: 'ended', IN_PROCESS: 'preparation', WITH_ISSUES: 'paused', PENDING_REVIEW: 'preparation' };
const OBJECTIVE: Record<string, string> = { OUTCOME_LEADS: 'Prospects', OUTCOME_ENGAGEMENT: 'Interactions et messages', OUTCOME_AWARENESS: 'Notoriété', OUTCOME_TRAFFIC: 'Trafic', OUTCOME_SALES: 'Ventes', OUTCOME_APP_PROMOTION: 'Application',
  MESSAGES: 'Messages', LEAD_GENERATION: 'Prospects', LINK_CLICKS: 'Trafic', REACH: 'Couverture', BRAND_AWARENESS: 'Notoriété', CONVERSIONS: 'Conversions', POST_ENGAGEMENT: 'Interactions', VIDEO_VIEWS: 'Vues de vidéo' };

const act = (actions: any[] | undefined, types: string[]) => { for (const t of types) { const a = actions?.find((x) => x.action_type === t); if (a) return Math.round(Number(a.value)); } return 0; };
const LEADS = ['lead', 'onsite_conversion.lead_grouped', 'offsite_conversion.fb_pixel_lead'];
const MSGS = ['onsite_conversion.messaging_conversation_started_7d'];

/** Montants convertis en FCFA quand la devise le permet (FCFA ou euro) ; sinon laissés dans la devise du compte. */
function money(v: number, cur: string) { return cur === 'EUR' ? { amount: Math.round(v * XOF_PER_EUR), currency: 'XOF' } : { amount: Math.round(v * 100) / 100, currency: cur }; }
const minor = (v: string | undefined, cur: string) => (v ? Number(v) / (NO_DECIMALS.has(cur) ? 1 : 100) : 0);

export type MetaCampaign = { external_id: string; name: string; objective: string | null; status: string; start_date: string | null; end_date: string | null; budget: number; spend: number;
  currency: string; impressions: number; clicks: number; reach: number; leads: number; messages: number };
export type MetaMonth = { period: string; spend: number; currency: string; reach: number; clicks: number; results: number };

/** Lit un compte publicitaire : campagnes (chiffres depuis le début) et totaux des 3 derniers mois. Trois appels à l'API au plus par page. */
export async function fetchAdAccount(ws: string, accountId: string, monthsBack = 3): Promise<{ name: string; currency: string; campaigns: MetaCampaign[]; months: MetaMonth[] }> {
  const c = await metaAdsConfig(ws); if (!c) throw new Error('Connecteur Meta Ads non configuré (Intégrations).');
  const now = new Date(); const since = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (monthsBack - 1), 1)).toISOString().slice(0, 10);
  const [info, camps, ins, monthly] = await Promise.all([
    graph<any>(c, accountId, { fields: 'name,currency' }),
    all<any>(c, `${accountId}/campaigns`, { fields: 'id,name,objective,effective_status,start_time,stop_time,daily_budget,lifetime_budget', limit: '200' }),
    all<any>(c, `${accountId}/insights`, { level: 'campaign', date_preset: 'maximum', fields: 'campaign_id,spend,impressions,reach,clicks,actions', limit: '500' }),
    all<any>(c, `${accountId}/insights`, { time_range: JSON.stringify({ since, until: now.toISOString().slice(0, 10) }), time_increment: 'monthly', fields: 'spend,reach,clicks,actions', limit: '50' }),
  ]);
  const cur = String(info.currency ?? 'XOF');
  const byId = new Map(ins.map((r) => [r.campaign_id, r]));
  const campaigns = camps.map((k): MetaCampaign => {
    const r = byId.get(k.id) ?? {}; const sp = money(Number(r.spend ?? 0), cur);
    const days = k.start_time && k.stop_time ? Math.max(1, Math.round((Date.parse(k.stop_time) - Date.parse(k.start_time)) / 864e5)) : 0;
    const budgetRaw = k.lifetime_budget ? minor(k.lifetime_budget, cur) : k.daily_budget && days ? minor(k.daily_budget, cur) * days : 0;
    const ended = k.stop_time && Date.parse(k.stop_time) < Date.now();
    return { external_id: k.id, name: String(k.name).slice(0, 200), objective: OBJECTIVE[k.objective] ?? k.objective ?? null, status: ended && k.effective_status === 'ACTIVE' ? 'ended' : STATUS[k.effective_status] ?? 'paused',
      start_date: k.start_time?.slice(0, 10) ?? null, end_date: k.stop_time?.slice(0, 10) ?? null, budget: money(budgetRaw, cur).amount, spend: sp.amount, currency: sp.currency,
      impressions: Number(r.impressions ?? 0), clicks: Number(r.clicks ?? 0), reach: Number(r.reach ?? 0), leads: act(r.actions, LEADS), messages: act(r.actions, MSGS) };
  });
  const months = monthly.map((m): MetaMonth => { const sp = money(Number(m.spend ?? 0), cur);
    return { period: `${String(m.date_start).slice(0, 7)}-01`, spend: sp.amount, currency: sp.currency, reach: Number(m.reach ?? 0), clicks: Number(m.clicks ?? 0), results: act(m.actions, LEADS) + act(m.actions, MSGS) }; });
  return { name: info.name, currency: cur, campaigns, months };
}
