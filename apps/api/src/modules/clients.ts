import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { q, one } from '../lib/db.js';
import { badRequest, notFound } from '../lib/errors.js';
import { requirePerm, ctxOf } from '../lib/context.js';
import { audit } from '../lib/audit.js';
import { enqueue } from '../lib/queue.js';
import { sendEmail } from '../providers/email.js';
import { renderBlocks, emailLayout } from './render.js';
import { fetchAdAccount, listAdAccounts, metaAdsConfig, normalizeAdAccount } from '../providers/meta-ads.js';

// Espace clients : un tableau de bord par client engagé. Le compte client est créé automatiquement quand une opportunité
// est gagnée, quand un paiement est confirmé ou quand un contact passe au statut « client » (et rattrapé chaque jour).
// Toutes les listes sont paginées et les agrégats calculés en une requête par écran : le module reste rapide à 1 000 clients et plus.
// Aucun mot de passe de plateforme n'est stocké : les accès passent par des rôles (Business Manager, administrateur de page…).

const D = (days: number) => `current_date + ${Math.round(days)}`;
type Livrable = [phase: string, kind: string, title: string, days: number];
const COMMUN: Livrable[] = [
  ['diagnostic', 'reunion', 'Réunion de lancement : objectifs, cibles et indicateurs à suivre', 3],
  ['diagnostic', 'acces', 'Accès aux plateformes : rôles administrateur demandés (jamais de mot de passe)', 3],
  ['diagnostic', 'document', 'Logo, couleurs, photos et textes reçus du client', 5],
];
const OFFRES: { key: string; name: string; match: RegExp; monthly: number; livrables: Livrable[]; platforms: string[] }[] = [
  { key: 'croissance', name: 'Offre Croissance', match: /croissance/i, monthly: 400000, platforms: ['facebook', 'instagram', 'whatsapp', 'meta_ads'], livrables: [
    ['strategie', 'strategie', 'Calendrier éditorial et plan de campagne validés', 7], ['production', 'campagne', 'Campagne Meta Ads lancée (budget payé par le client)', 10],
    ['production', 'publication', 'Publications du mois publiées', 30], ['mesure', 'rapport', 'Suivi hebdomadaire des campagnes', 14], ['mesure', 'rapport', 'Rapport mensuel et 2 appels stratégiques', 30]] },
  { key: 'essentiel', name: 'Offre Essentiel', match: /essentiel/i, monthly: 250000, platforms: ['facebook', 'instagram', 'whatsapp'], livrables: [
    ['strategie', 'strategie', 'Ligne éditoriale et calendrier du mois validés', 7], ['production', 'publication', '20 publications du mois sur 2 à 3 réseaux', 30], ['mesure', 'rapport', 'Reporting mensuel et appel stratégique', 30]] },
  { key: 'sur-mesure', name: 'Offre Sur mesure', match: /sur[ -]mesure/i, monthly: 0, platforms: [], livrables: [['strategie', 'strategie', 'Feuille de route validée avec le client', 10]] },
  { key: 'audit-digital', name: 'Audit digital complet', match: /audit digital/i, monthly: 0, platforms: ['facebook', 'instagram', 'site', 'meta_ads'], livrables: [
    ['diagnostic', 'acces', 'Collecte des accès et des objectifs', 1], ['diagnostic', 'document', 'Analyse des pages, des concurrents et des publicités', 7], ['mesure', 'rapport', 'Restitution et plan d’action priorisé', 10]] },
  { key: 'identite', name: 'Identité de marque', match: /identit/i, monthly: 0, platforms: [], livrables: [
    ['diagnostic', 'reunion', 'Atelier de découverte (valeurs, cibles, concurrents)', 5], ['strategie', 'visuel', 'Pistes créatives présentées et direction choisie', 15],
    ['production', 'visuel', 'Logo, couleurs et charte graphique finalisés', 25], ['production', 'document', 'Remise des fichiers et des déclinaisons', 30]] },
  { key: 'strategie', name: 'Stratégie de marque sur 3 mois', match: /strat[ée]gie de marque/i, monthly: 0, platforms: [], livrables: [
    ['diagnostic', 'reunion', 'Diagnostic et entretiens', 30], ['strategie', 'strategie', 'Plateforme de marque et messages clés', 60], ['production', 'document', 'Déploiement, outils et mesure des premiers effets', 90]] },
  { key: 'site', name: 'Site vitrine professionnel', match: /site vitrine|site web/i, monthly: 0, platforms: ['site', 'google_business'], livrables: [
    ['strategie', 'document', 'Structure du site et contenus réunis', 7], ['production', 'site', 'Maquette validée par le client', 15], ['production', 'site', 'Intégration et tests sur téléphone', 25],
    ['production', 'site', 'Mise en ligne du site', 30], ['mesure', 'rapport', 'Suivi des premières demandes reçues par le site', 45]] },
];
export const OFFER_NAMES = OFFRES.map((o) => o.name);
const offersIn = (text: string) => OFFRES.filter((o) => o.match.test(text)).map((o) => o.name);

async function logEvent(ws: string, accountId: string, kind: string, message: string, actorId: string | null = null) {
  await q('insert into client_events (workspace_id, account_id, kind, message, actor_id) values ($1,$2,$3,$4,$5)', [ws, accountId, kind, message.slice(0, 500), actorId]);
}

/** Crée ou complète le compte client d'un contact (idempotent : rejouer la synchronisation ne duplique rien). */
export async function syncClient(ws: string, contactId: string, src: { dealName?: string | null; reason: string; actorId?: string | null; onlyIfMissing?: boolean }) {
  const c = await one<any>(`select c.id, c.first_name, c.last_name, c.company_id, c.owner_id, c.tags, c.attributes, co.name as company_name, co.industry
    from contacts c left join companies co on co.id = c.company_id where c.id=$1 and c.workspace_id=$2 and c.archived_at is null`, [contactId, ws]);
  if (!c) return null;
  let acc = await one<any>(`select id, offers, status from client_accounts where workspace_id=$1 and archived_at is null and (contact_id=$2 or ($3::uuid is not null and company_id=$3))
    order by (contact_id=$2) desc limit 1`, [ws, contactId, c.company_id]);
  if (acc && src.onlyIfMissing) return { id: acc.id as string, created: false };
  const fromTags = (c.tags ?? []).filter((t: string) => t.startsWith('Client : ')).map((t: string) => t.slice(9));
  const detected = [...new Set([...offersIn(src.dealName ?? ''), ...fromTags.flatMap((t: string) => offersIn(t))])];
  let created = false;
  if (!acc) {
    const name = (c.company_name || c.attributes?.company || [c.first_name, c.last_name].filter(Boolean).join(' ') || 'Client sans nom').toString().slice(0, 200);
    acc = await one<any>(`insert into client_accounts (workspace_id, name, contact_id, company_id, owner_id, sector) values ($1,$2,$3,$4,$5,$6)
      on conflict (workspace_id, contact_id) where contact_id is not null do nothing returning id, offers, status`,
      [ws, name, contactId, c.company_id, c.owner_id ?? (await one<any>(`select id from users where workspace_id=$1 and status='active' order by created_at limit 1`, [ws]))?.id ?? null, c.attributes?.sector ?? c.industry ?? null]);
    if (acc) {
      created = true;
      await insertLivrables(ws, acc.id, COMMUN);
      await logEvent(ws, acc.id, 'creation', `Espace client créé automatiquement (${src.reason}).`, src.actorId ?? null);
      await q(`insert into tasks (workspace_id, title, type, description, due_at, priority, assignee_id, contact_id, company_id)
        select $1, $2, 'follow_up', 'Espace clients → onglet Plateformes : demander un rôle d’administrateur (Business Manager, page, site). Ne jamais demander ni enregistrer de mot de passe.', now() + interval '2 days', 'high', a.owner_id, a.contact_id, a.company_id
        from client_accounts a where a.id=$3`, [ws, `Espace client : demander les accès aux plateformes de ${(await one<any>('select name from client_accounts where id=$1', [acc.id]))?.name}`, acc.id]);
    } else acc = await one<any>(`select id, offers, status from client_accounts where workspace_id=$1 and contact_id=$2`, [ws, contactId]);
  }
  if (!acc) return null;
  const nouvelles = OFFRES.filter((o) => detected.includes(o.name) && !(acc.offers ?? []).includes(o.name));
  if (nouvelles.length) {
    const fee = nouvelles.reduce((s, o) => s + o.monthly, 0);
    const mensuelle = nouvelles.some((o) => o.monthly > 0);
    await q(`update client_accounts set offers = (select array_agg(distinct x) from unnest(offers || $2::text[]) x), monthly_fee = monthly_fee + $3,
      engagement_end = case when $4 then greatest(coalesce(engagement_end, current_date), current_date + interval '3 months')::date else engagement_end end,
      status = case when status = 'ended' then 'active' else status end where id=$1`, [acc.id, nouvelles.map((o) => o.name), fee, mensuelle]);
    for (const o of nouvelles) await insertLivrables(ws, acc.id, o.livrables);
    const kinds = [...new Set(nouvelles.flatMap((o) => o.platforms))];
    if (kinds.length) await q(`insert into client_platforms (workspace_id, account_id, kind) select $1, $2, k from unnest($3::text[]) k
      where not exists (select 1 from client_platforms p where p.account_id=$2 and p.kind=k)`, [ws, acc.id, kinds]);
    await logEvent(ws, acc.id, 'offre', `Offre${nouvelles.length > 1 ? 's' : ''} ajoutée${nouvelles.length > 1 ? 's' : ''} : ${nouvelles.map((o) => o.name).join(', ')} (${src.reason}).`, src.actorId ?? null);
  } else if (!created && src.dealName) await logEvent(ws, acc.id, 'vente', `Nouvelle vente : ${src.dealName}.`, src.actorId ?? null);
  return { id: acc.id as string, created };
}

async function insertLivrables(ws: string, accountId: string, items: Livrable[]) {
  if (!items.length) return;
  const vals: string[] = []; const params: unknown[] = [ws, accountId];
  items.forEach(([phase, kind, title, days], i) => { params.push(phase, kind, title); vals.push(`($1, $2, $${params.length - 2}, $${params.length - 1}, $${params.length}, ${D(days)}, ${i})`); });
  await q(`insert into client_deliverables (workspace_id, account_id, phase, kind, title, due_date, position) values ${vals.join(', ')}`, params);
}

/** Appelé par la file d'événements : opportunité gagnée, paiement confirmé, contact devenu client. */
export async function syncFromEvent(ev: { workspace_id: string; type: string; contact_id: string | null; payload: any }) {
  if (!ev.contact_id) return;
  if (ev.type === 'deal.won') await syncClient(ev.workspace_id, ev.contact_id, { dealName: ev.payload?.name ?? null, reason: `opportunité gagnée : ${ev.payload?.name ?? ''}`.trim() });
  else if (ev.type === 'payment.succeeded') await syncClient(ev.workspace_id, ev.contact_id, { reason: 'paiement confirmé', onlyIfMissing: true });
  else if (ev.type === 'contact.updated' && ev.payload?.contacts?.status === 'customer') await syncClient(ev.workspace_id, ev.contact_id, { reason: 'contact passé au statut client', onlyIfMissing: true });
}

/** Rattrapage : tout contact « client » sans espace client en reçoit un (par lots, pour rester rapide). */
export async function backfillClients(ws?: string, limit = 300) {
  const rows = await q<any>(`select c.workspace_id, c.id,
      (select d.name from deals d join deal_contacts dc on dc.deal_id=d.id where dc.contact_id=c.id and d.status='won' order by d.closed_at desc nulls last limit 1) as deal_name
    from contacts c where c.status='customer' and c.archived_at is null ${ws ? 'and c.workspace_id=$2' : ''}
      and not exists (select 1 from client_accounts a where a.workspace_id=c.workspace_id and (a.contact_id=c.id or (c.company_id is not null and a.company_id=c.company_id)))
    order by c.updated_at desc limit $1`, ws ? [limit, ws] : [limit]);
  let n = 0;
  for (const r of rows) if ((await syncClient(r.workspace_id, r.id, { dealName: r.deal_name, reason: r.deal_name ? `client existant : ${r.deal_name}` : 'client existant' }))?.created) n++;
  return n;
}

// ——— Rapports ———
const fmt = (n: unknown) => Math.round(Number(n ?? 0)).toLocaleString('fr-FR').replace(/\u202f|\u00a0/g, ' ');
const frDate = (d: string) => new Date(`${String(d).slice(0, 10)}T12:00:00Z`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
export const METRICS: Record<string, string> = { abonnes: 'Abonnés (toutes plateformes)', portee: 'Personnes atteintes', publications: 'Publications', interactions: 'Interactions',
  messages: 'Messages reçus', leads: 'Demandes de clients (leads)', visites: 'Visites du site', ventes: 'Ventes déclarées par le client', chiffre_affaires: 'Chiffre d’affaires déclaré (FCFA)',
  pub_depenses: 'Publicité Meta : montant dépensé', pub_portee: 'Publicité Meta : personnes atteintes', pub_clics: 'Publicité Meta : clics', pub_resultats: 'Publicité Meta : demandes et messages' };

export async function buildSnapshot(accountId: string, start: string, end: string) {
  const [leads, bySource, done, open, ads, kpis] = await Promise.all([
    one<any>(`select count(*)::int as total, count(*) filter (where status='converti')::int as converted, coalesce(sum(value) filter (where status='converti'),0) as value
      from client_leads where account_id=$1 and received_at >= $2::date and received_at < $3::date + 1`, [accountId, start, end]),
    q<any>(`select source, count(*)::int as n from client_leads where account_id=$1 and received_at >= $2::date and received_at < $3::date + 1 group by source order by n desc`, [accountId, start, end]),
    q<any>(`select title, kind, phase, done_at from client_deliverables where account_id=$1 and done_at >= $2::date and done_at < $3::date + 1 and status in ('valide','publie') order by done_at limit 60`, [accountId, start, end]),
    one<any>(`select count(*) filter (where status not in ('valide','publie','annule'))::int as open, count(*) filter (where status not in ('valide','publie','annule') and due_date < $2::date + 1)::int as late
      from client_deliverables where account_id=$1`, [accountId, end]),
    q<any>(`select name, platform, status, objective, budget, spend, impressions, clicks, leads, messages from client_ad_campaigns where account_id=$1
      and (start_date is null or start_date <= $3::date) and (end_date is null or end_date >= $2::date) and status <> 'preparation' order by spend desc limit 30`, [accountId, start, end]),
    q<any>(`select k.metric, k.value, k.target, k.source, p.value as previous from client_kpis k
      left join client_kpis p on p.account_id=k.account_id and p.metric=k.metric and p.period = (k.period - interval '1 month')::date
      where k.account_id=$1 and k.period between date_trunc('month', $2::date)::date and $3::date order by k.period desc, k.metric`, [accountId, start, end]),
  ]);
  const spend = ads.reduce((s, a) => s + Number(a.spend), 0); const adLeads = ads.reduce((s, a) => s + Number(a.leads) + Number(a.messages), 0);
  const seen = new Set<string>(); const kpiRows = kpis.filter((k) => (seen.has(k.metric) ? false : (seen.add(k.metric), true)));
  return { period: { start, end }, leads: { ...leads, bySource }, deliverables: { done, open: open?.open ?? 0, late: open?.late ?? 0 },
    ads: { campaigns: ads, spend, results: adLeads, costPerResult: adLeads ? Math.round(spend / adLeads) : null }, kpis: kpiRows.map((k) => ({ ...k, label: METRICS[k.metric] ?? k.metric })) };
}

/** Résumé factuel (uniquement des chiffres saisis dans le CRM, aucun résultat inventé) et pistes internes pour l'équipe. */
function draftTexts(s: Awaited<ReturnType<typeof buildSnapshot>>) {
  const lines = [`Du ${frDate(s.period.start)} au ${frDate(s.period.end)} :`];
  lines.push(`• ${s.deliverables.done.length} livrable${s.deliverables.done.length > 1 ? 's' : ''} réalisé${s.deliverables.done.length > 1 ? 's' : ''}.`);
  lines.push(`• ${s.leads.total} demande${s.leads.total > 1 ? 's' : ''} de clients enregistrée${s.leads.total > 1 ? 's' : ''}${s.leads.converted ? `, dont ${s.leads.converted} convertie${s.leads.converted > 1 ? 's' : ''}` : ''}.`);
  if (s.ads.campaigns.length) lines.push(`• Publicité : ${fmt(s.ads.spend)} FCFA dépensés pour ${s.ads.results} résultat${s.ads.results > 1 ? 's' : ''} (demandes et messages)${s.ads.costPerResult ? `, soit ${fmt(s.ads.costPerResult)} FCFA par résultat` : ''}.`);
  for (const k of s.kpis.slice(0, 6)) lines.push(`• ${k.label} : ${fmt(k.value)}${k.previous != null ? ` (mois précédent : ${fmt(k.previous)})` : ''}${k.target != null ? `, objectif ${fmt(k.target)}` : ''}.`);
  const hints: string[] = [];
  if (s.deliverables.late) hints.push(`${s.deliverables.late} livrable(s) en retard : à rattraper ou à replanifier avec le client.`);
  if (!s.kpis.length) hints.push('Aucun indicateur saisi pour la période : compléter l’onglet Indicateurs avant d’envoyer.');
  if (s.ads.campaigns.length && !s.ads.results) hints.push('Publicité sans résultat enregistré : vérifier le suivi des demandes, le ciblage et le message.');
  if (!s.leads.total) hints.push('Aucune demande enregistrée : vérifier que les leads du client sont bien saisis.');
  return { summary: lines.join('\n'), hints };
}

export async function generateReport(ws: string, accountId: string, start: string, end: string, actorId: string | null, auto = false) {
  const acc = await one<any>('select id, name, owner_id, contact_id, company_id from client_accounts where id=$1 and workspace_id=$2', [accountId, ws]);
  if (!acc) throw notFound('Client');
  const snap = await buildSnapshot(accountId, start, end); const t = draftTexts(snap);
  const title = `Rapport ${acc.name} — ${frDate(start)} au ${frDate(end)}`;
  const r = await one<any>(`insert into client_reports (workspace_id, account_id, title, period_start, period_end, summary, snapshot, created_by)
    values ($1,$2,$3,$4,$5,$6,$7,$8) on conflict (account_id, period_start, period_end) do nothing returning id`, [ws, accountId, title, start, end, t.summary, { ...snap, hints: t.hints }, actorId]);
  if (!r) return (await one<any>('select id from client_reports where account_id=$1 and period_start=$2 and period_end=$3', [accountId, start, end]))!;
  await logEvent(ws, accountId, 'rapport', `Rapport préparé (brouillon) : ${frDate(start)} au ${frDate(end)}${auto ? ', automatiquement' : ''}.`, actorId);
  if (auto) await q(`insert into tasks (workspace_id, title, type, description, due_at, priority, assignee_id, contact_id, company_id) values ($1,$2,'follow_up',$3, now() + interval '3 days','normal',$4,$5,$6)`,
    [ws, `Relire et envoyer le rapport mensuel : ${acc.name}`, 'Espace clients → onglet Rapports : compléter les recommandations, valider, puis envoyer au client.', acc.owner_id, acc.contact_id, acc.company_id]);
  return r;
}

/** Tâche quotidienne : du 1er au 5 du mois, un brouillon de rapport du mois précédent par client actif (via la file, pour 1 000 clients et plus). */
export async function monthlyReports() {
  const now = new Date(); if (now.getUTCDate() > 5) return 0;
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1)).toISOString().slice(0, 10);
  const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 0)).toISOString().slice(0, 10);
  const rows = await q<any>(`select a.workspace_id, a.id from client_accounts a where a.archived_at is null and a.status in ('onboarding','active') and a.started_at <= $2::date
    and not exists (select 1 from client_reports r where r.account_id=a.id and r.period_start=$1::date and r.period_end=$2::date) limit 2000`, [start, end]);
  for (const r of rows) await enqueue('maintenance', 'client-report', { workspaceId: r.workspace_id, accountId: r.id, start, end }, { jobId: `crep-${r.id}-${start}` });
  return rows.length;
}

function reportEmail(acc: any, r: any) {
  const s = r.snapshot ?? {};
  const blocks: any[] = [{ type: 'heading', text: `Votre rapport d’accompagnement` }, { type: 'text', text: `Bonjour ${acc.contact_first_name ?? ''},\n\nVoici le point sur l’accompagnement de ${acc.name}, du ${frDate(r.period_start)} au ${frDate(r.period_end)}.`.replace('Bonjour ,', 'Bonjour,') }];
  if (r.summary) blocks.push({ type: 'text', text: r.summary });
  if (r.highlights) blocks.push({ type: 'heading', text: 'Ce que nous avons réalisé' }, { type: 'text', text: r.highlights });
  if (s.deliverables?.done?.length) blocks.push({ type: 'text', text: s.deliverables.done.map((d: any) => `• ${d.title}`).join('\n') });
  if (s.ads?.campaigns?.length) blocks.push({ type: 'heading', text: 'Publicité' }, { type: 'text', text: s.ads.campaigns.map((a: any) => `• ${a.name} : ${fmt(a.spend)} FCFA dépensés, ${fmt(a.clicks)} clics, ${Number(a.leads) + Number(a.messages)} demandes et messages`).join('\n') });
  if (r.recommendations) blocks.push({ type: 'heading', text: 'Nos recommandations' }, { type: 'text', text: r.recommendations });
  if (r.next_steps) blocks.push({ type: 'heading', text: 'Prochaines étapes' }, { type: 'text', text: r.next_steps });
  blocks.push({ type: 'text', text: 'Une question sur ce rapport ? Répondez à cet e-mail ou écrivez-nous sur WhatsApp : https://wa.me/2250749623233' }, { type: 'divider' },
    { type: 'text', text: 'Kolo Brand Studio\nVotre marque, visible et rentable.' });
  return emailLayout(renderBlocks(blocks, {}), { preheader: `Rapport ${frDate(r.period_start)} au ${frDate(r.period_end)}` });
}

// ——— Sous-ressources d'un client : définitions déclaratives (colonnes explicites, validation zod) ———
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const txt = (n = 2000) => z.string().max(n).nullable().optional();
// ——— Import Meta Ads ———
// Les campagnes, dépenses et résultats sont lus chaque jour dans le compte publicitaire du client (droit ads_read uniquement).
const META_PLATFORMS = `select id, external_id, label from client_platforms where account_id=$1 and kind='meta_ads' and external_id is not null and access not in ('retire','sans_objet')`;

export async function syncClientMeta(ws: string, accountId: string, actorId: string | null = null) {
  if (!(await metaAdsConfig(ws))) throw badRequest('Connectez d’abord Meta Ads dans Administration → Intégrations.');
  const plats = await q<any>(META_PLATFORMS, [accountId]);
  if (!plats.length) throw badRequest('Aucun compte publicitaire Meta relié : ajoutez-le dans l’onglet Plateformes (identifiant act_…).');
  let campaigns = 0; const errors: string[] = []; const months = new Map<string, { spend: number; currency: string; reach: number; clicks: number; results: number }>();
  for (const p of plats) {
    try {
      const r = await fetchAdAccount(ws, p.external_id);
      if (r.campaigns.length) await q(`insert into client_ad_campaigns (workspace_id, account_id, platform, external_id, name, objective, status, start_date, end_date, budget, spend, currency, impressions, clicks, reach, leads, messages, synced_at)
          select $1, $2, 'meta', x.external_id, x.name, x.objective, x.status, x.start_date, x.end_date, x.budget, x.spend, x.currency, x.impressions, x.clicks, x.reach, x.leads, x.messages, now()
          from jsonb_to_recordset($3::jsonb) as x(external_id text, name text, objective text, status text, start_date date, end_date date, budget numeric, spend numeric, currency text, impressions bigint, clicks bigint, reach bigint, leads int, messages int)
        on conflict (account_id, platform, external_id) where external_id is not null do update set name=excluded.name, objective=excluded.objective, status=excluded.status, start_date=excluded.start_date,
          end_date=excluded.end_date, budget=case when excluded.budget > 0 then excluded.budget else client_ad_campaigns.budget end, spend=excluded.spend, currency=excluded.currency,
          impressions=excluded.impressions, clicks=excluded.clicks, reach=excluded.reach, leads=excluded.leads, messages=excluded.messages, synced_at=now()`, [ws, accountId, JSON.stringify(r.campaigns)]);
      campaigns += r.campaigns.length;
      for (const m of r.months) { const t = months.get(m.period) ?? { spend: 0, currency: m.currency, reach: 0, clicks: 0, results: 0 };
        t.spend += m.spend; t.reach += m.reach; t.clicks += m.clicks; t.results += m.results; months.set(m.period, t); }
      await q(`update client_platforms set last_sync_at=now(), sync_error=null, label=coalesce(label, $2) where id=$1`, [p.id, r.name]);
    } catch (e: any) {
      const msg = String(e.message).slice(0, 300); errors.push(`${p.label ?? p.external_id} : ${msg}`);
      await q(`update client_platforms set sync_error=$2 where id=$1`, [p.id, msg]);
    }
  }
  for (const [period, t] of months) {
    const src = `Meta Ads, import automatique${t.currency !== 'XOF' ? ` (montant en ${t.currency})` : ''}`;
    for (const [metric, value] of [['pub_depenses', t.spend], ['pub_portee', t.reach], ['pub_clics', t.clicks], ['pub_resultats', t.results]] as const)
      await q(`insert into client_kpis (workspace_id, account_id, period, metric, value, source) values ($1,$2,$3,$4,$5,$6)
        on conflict (account_id, period, metric) do update set value=excluded.value, source=excluded.source`, [ws, accountId, period, metric, value, src]);
  }
  await logEvent(ws, accountId, 'publicite', errors.length && !campaigns ? `Import Meta Ads en échec : ${errors.join(' ; ')}`
    : `Import Meta Ads : ${campaigns} campagne${campaigns > 1 ? 's' : ''} mise${campaigns > 1 ? 's' : ''} à jour${errors.length ? ` (${errors.length} compte${errors.length > 1 ? 's' : ''} en erreur)` : ''}.`, actorId);
  return { accounts: plats.length, campaigns, months: months.size, errors };
}

/** Tâche quotidienne : une tâche de file par client ayant un compte Meta relié (rapide même avec 1 000 clients et plus). */
export async function metaAdsDaily() {
  const day = new Date().toISOString().slice(0, 10);
  const rows = await q<any>(`select distinct p.workspace_id, p.account_id from client_platforms p join client_accounts a on a.id=p.account_id join integrations i on i.workspace_id=p.workspace_id and i.provider='meta_ads' and i.status<>'disabled'
    where p.kind='meta_ads' and p.external_id is not null and p.access not in ('retire','sans_objet') and a.archived_at is null and a.status <> 'ended' limit 5000`);
  for (const r of rows) await enqueue('maintenance', 'meta-ads-sync', { workspaceId: r.workspace_id, accountId: r.account_id }, { jobId: `meta-${r.account_id}-${day}` });
  return rows.length;
}

const num = z.coerce.number().min(0).max(1e13);
type Sub = { table: string; label: string; fem?: boolean; cols: string[]; order: string; schema: z.ZodObject<any>; title: (r: any) => string };
const SUBS: Record<string, Sub> = {
  deliverables: { table: 'client_deliverables', label: 'Livrable', order: `case when status in ('valide','publie','annule') then 1 else 0 end, due_date nulls last, position, created_at`,
    cols: ['id', 'title', 'phase', 'kind', 'status', 'due_date', 'done_at', 'assignee_id', 'link', 'notes', 'position', 'updated_at'], title: (r) => r.title,
    schema: z.object({ title: z.string().min(1).max(300), phase: z.enum(['diagnostic', 'strategie', 'production', 'mesure', 'fidelisation']).optional(),
      kind: z.enum(['reunion', 'acces', 'strategie', 'publication', 'visuel', 'video', 'campagne', 'site', 'document', 'rapport', 'autre']).optional(),
      status: z.enum(['a_faire', 'en_cours', 'a_valider', 'valide', 'publie', 'annule']).optional(), due_date: date.nullable().optional(), assignee_id: z.string().uuid().nullable().optional(),
      link: z.string().url().max(2048).nullable().optional().or(z.literal('').transform(() => null)), notes: txt(), position: z.coerce.number().int().optional() }) },
  platforms: { table: 'client_platforms', label: 'Plateforme', fem: true, order: 'kind, created_at', title: (r) => r.label || PLATFORM_FR[r.kind] || r.kind,
    cols: ['id', 'kind', 'label', 'url', 'access', 'access_method', 'followers', 'last_check', 'notes', 'external_id', 'last_sync_at', 'sync_error', 'updated_at'],
    schema: z.object({ kind: z.enum(['facebook', 'instagram', 'tiktok', 'linkedin', 'youtube', 'x', 'site', 'google_business', 'whatsapp', 'meta_ads', 'google_ads', 'tiktok_ads', 'autre']),
      label: txt(200), url: z.string().url().max(2048).nullable().optional().or(z.literal('').transform(() => null)), access: z.enum(['a_demander', 'demande', 'accorde', 'retire', 'sans_objet']).optional(),
      access_method: txt(300), followers: z.coerce.number().int().min(0).nullable().optional(), last_check: date.nullable().optional(), notes: txt(),
      external_id: z.string().max(200).nullable().optional().transform((v, c) => { if (!v) return null; const n = normalizeAdAccount(v); if (!n) { c.addIssue({ code: 'custom', message: 'Identifiant de compte publicitaire invalide (ex. act_1234567890)' }); return z.NEVER; } return n; }) }) },
  ads: { table: 'client_ad_campaigns', label: 'Campagne publicitaire', fem: true, order: `case status when 'active' then 0 when 'preparation' then 1 when 'paused' then 2 else 3 end, start_date desc nulls last`, title: (r) => r.name,
    cols: ['id', 'name', 'platform', 'objective', 'status', 'start_date', 'end_date', 'budget', 'spend', 'impressions', 'clicks', 'leads', 'messages', 'notes', 'external_id', 'currency', 'reach', 'synced_at', 'updated_at'],
    schema: z.object({ name: z.string().min(1).max(200), platform: z.enum(['meta', 'google', 'tiktok', 'linkedin', 'autre']).optional(), objective: txt(200),
      status: z.enum(['preparation', 'active', 'paused', 'ended']).optional(), start_date: date.nullable().optional(), end_date: date.nullable().optional(),
      budget: num.optional(), spend: num.optional(), impressions: z.coerce.number().int().min(0).optional(), clicks: z.coerce.number().int().min(0).optional(),
      leads: z.coerce.number().int().min(0).optional(), messages: z.coerce.number().int().min(0).optional(), notes: txt() }) },
  kpis: { table: 'client_kpis', label: 'Indicateur', order: 'period desc, metric', title: (r) => `${METRICS[r.metric] ?? r.metric} (${String(r.period).slice(0, 7)})`,
    cols: ['id', 'period', 'metric', 'value', 'target', 'source', 'notes', 'updated_at'],
    schema: z.object({ period: date, metric: z.string().min(1).max(60).regex(/^[a-z0-9_]+$/), value: z.coerce.number(), target: z.coerce.number().nullable().optional(), source: txt(200), notes: txt() }) },
  leads: { table: 'client_leads', label: 'Lead', order: 'received_at desc', title: (r) => r.name,
    cols: ['id', 'name', 'phone', 'email', 'source', 'ad_campaign_id', 'status', 'value', 'received_at', 'notes', 'updated_at'],
    schema: z.object({ name: z.string().min(1).max(200), phone: txt(40), email: z.string().email().max(254).nullable().optional().or(z.literal('').transform(() => null)),
      source: z.enum(['facebook', 'instagram', 'whatsapp', 'site', 'google', 'tiktok', 'linkedin', 'telephone', 'recommandation', 'salon', 'autre']).optional(),
      ad_campaign_id: z.string().uuid().nullable().optional(), status: z.enum(['nouveau', 'contacte', 'qualifie', 'converti', 'perdu']).optional(), value: num.nullable().optional(),
      received_at: z.string().max(40).optional(), notes: txt() }) },
  reports: { table: 'client_reports', label: 'Rapport', order: 'period_end desc', title: (r) => r.title,
    cols: ['id', 'title', 'period_start', 'period_end', 'status', 'summary', 'highlights', 'recommendations', 'next_steps', 'snapshot', 'sent_at', 'sent_to', 'updated_at'],
    schema: z.object({ title: z.string().min(1).max(300), status: z.enum(['brouillon', 'valide']).optional(), summary: txt(8000), highlights: txt(8000), recommendations: txt(8000), next_steps: txt(8000) }) },
};
const PLATFORM_FR: Record<string, string> = { facebook: 'Facebook', instagram: 'Instagram', tiktok: 'TikTok', linkedin: 'LinkedIn', youtube: 'YouTube', x: 'X', site: 'Site web', google_business: 'Fiche Google', whatsapp: 'WhatsApp Business', meta_ads: 'Compte publicitaire Meta', google_ads: 'Google Ads', tiktok_ads: 'TikTok Ads', autre: 'Autre' };
const PHASE_FR: Record<string, string> = { diagnostic: 'Diagnostic', strategie: 'Stratégie', production: 'Production', mesure: 'Mesure', fidelisation: 'Fidélisation' };
const ACC_STATUS_FR: Record<string, string> = { onboarding: 'démarrage', active: 'accompagnement en cours', paused: 'en pause', ended: 'terminé' };
const STATUS_FR: Record<string, string> = { a_faire: 'à faire', en_cours: 'en cours', a_valider: 'à valider', valide: 'validé', publie: 'publié', annule: 'annulé', accorde: 'accès accordé', demande: 'accès demandé', retire: 'accès retiré',
  active: 'active', paused: 'en pause', ended: 'terminée', converti: 'converti', perdu: 'perdu', qualifie: 'qualifié', contacte: 'contacté' };

const AccountPatch = z.object({ name: z.string().min(1).max(200), status: z.enum(['onboarding', 'active', 'paused', 'ended']), phase: z.enum(['diagnostic', 'strategie', 'production', 'mesure', 'fidelisation']),
  health: z.enum(['good', 'watch', 'risk']), offers: z.array(z.string().max(120)).max(20), started_at: date, engagement_end: date.nullable(), monthly_fee: num, owner_id: z.string().uuid().nullable(),
  objectives: txt(8000), strategy: txt(8000), targets: txt(4000), notes: txt(8000), sector: txt(120) }).partial().strict();

const ACC_COLS = `a.id, a.name, a.status, a.phase, a.health, a.offers, a.started_at, a.engagement_end, a.monthly_fee, a.last_report_at, a.contact_id, a.company_id, a.owner_id, a.sector, a.updated_at`;
const OPEN = `status not in ('valide','publie','annule')`;

async function account(ws: string, id: string) {
  const a = await one<any>(`select ${ACC_COLS}, a.objectives, a.strategy, a.targets, a.notes, a.created_at, u.name as owner_name,
      c.first_name as contact_first_name, c.last_name as contact_last_name, c.email as contact_email, c.phone as contact_phone, co.name as company_name
    from client_accounts a left join users u on u.id=a.owner_id left join contacts c on c.id=a.contact_id left join companies co on co.id=a.company_id
    where a.id=$1 and a.workspace_id=$2`, [id, ws]);
  if (!a) throw notFound('Client');
  return a;
}

export async function clientRoutes(app: FastifyInstance) {
  const read = requirePerm('crm', 'read'), write = requirePerm('crm', 'update'), create = requirePerm('crm', 'create'), del = requirePerm('crm', 'delete');

  // Comptes publicitaires partagés avec Kolo, pour les relier aux clients sans recopier d'identifiant.
  app.get('/api/v1/clients/meta/ad-accounts', { preHandler: read }, async (req) => {
    const ws = ctxOf(req).workspaceId;
    const accounts = await listAdAccounts(ws).catch((e) => { throw badRequest(String(e.message)); });
    if (!accounts) return { connected: false, data: [] };
    const linked = await q<any>(`select p.external_id, a.id as account_id, a.name from client_platforms p join client_accounts a on a.id=p.account_id where p.workspace_id=$1 and p.kind='meta_ads' and p.external_id is not null`, [ws]);
    return { connected: true, data: accounts.map((x) => ({ ...x, clients: linked.filter((l) => l.external_id === x.id).map((l) => ({ id: l.account_id, name: l.name })) })) };
  });
  app.post('/api/v1/clients/:id/meta-sync', { preHandler: write }, async (req) => {
    const ctx = ctxOf(req); const id = (req.params as any).id; z.string().uuid().parse(id);
    if (!(await one('select 1 from client_accounts where id=$1 and workspace_id=$2', [id, ctx.workspaceId]))) throw notFound('Client');
    return syncClientMeta(ctx.workspaceId, id, ctx.userId);
  });

  // Liste paginée : les agrégats (livrables, retards, leads, publicité) ne sont calculés que pour les lignes de la page.
  app.get('/api/v1/clients', { preHandler: read }, async (req) => {
    const ws = ctxOf(req).workspaceId;
    const p = z.object({ page: z.coerce.number().int().min(1).default(1), pageSize: z.coerce.number().int().min(1).max(100).default(25), q: z.string().max(200).optional(),
      status: z.enum(['onboarding', 'active', 'paused', 'ended', 'archived', 'alert']).optional(), sort: z.enum(['recent', 'name', 'started', 'end']).default('recent') }).parse(req.query);
    const where = ['a.workspace_id=$1']; const params: unknown[] = [ws];
    if (p.status === 'archived') where.push('a.archived_at is not null'); else where.push('a.archived_at is null');
    if (p.status && !['archived', 'alert'].includes(p.status)) { params.push(p.status); where.push(`a.status=$${params.length}`); }
    if (p.status === 'alert') where.push(`(a.health <> 'good' or exists (select 1 from client_deliverables d where d.account_id=a.id and d.${OPEN} and d.due_date < current_date))`);
    if (p.q) { params.push(`%${p.q.replace(/[%_\\]/g, (m) => '\\' + m)}%`); where.push(`a.name ilike $${params.length}`); }
    const order = { recent: 'a.updated_at desc', name: 'a.name asc', started: 'a.started_at desc', end: 'a.engagement_end asc nulls last' }[p.sort];
    const cnt = params.length; params.push(p.pageSize, (p.page - 1) * p.pageSize);
    const [rows, total, counts] = await Promise.all([
      q<any>(`with page as (select ${ACC_COLS} from client_accounts a where ${where.join(' and ')} order by ${order}, a.id limit $${cnt + 1} offset $${cnt + 2})
        select page.*, u.name as owner_name, d.open, d.late, d.next_due, d.next_title, l.leads30, ad.spend, ad.active_ads
        from page left join users u on u.id = page.owner_id
        left join lateral (select count(*) filter (where ${OPEN})::int as open, count(*) filter (where ${OPEN} and due_date < current_date)::int as late,
          min(due_date) filter (where ${OPEN}) as next_due, (array_agg(title order by due_date) filter (where ${OPEN} and due_date is not null))[1] as next_title
          from client_deliverables where account_id = page.id) d on true
        left join lateral (select count(*)::int as leads30 from client_leads where account_id = page.id and received_at > now() - interval '30 days') l on true
        left join lateral (select coalesce(sum(spend),0) as spend, count(*) filter (where status='active')::int as active_ads from client_ad_campaigns where account_id = page.id) ad on true
        order by ${order.replace(/a\./g, 'page.')}, page.id`, params),
      one<any>(`select count(*)::int as n from client_accounts a where ${where.join(' and ')}`, params.slice(0, cnt)),
      q<any>(`select status, count(*)::int as n from client_accounts where workspace_id=$1 and archived_at is null group by status`, [ws]),
    ]);
    return { data: rows, page: p.page, pageSize: p.pageSize, total: total?.n ?? 0, counts: Object.fromEntries(counts.map((c) => [c.status, c.n])) };
  });

  // Synchronisation manuelle (en plus de l'automatique) : tous les contacts « client » sans espace client.
  app.post('/api/v1/clients/sync', { preHandler: create }, async (req) => {
    const ctx = ctxOf(req); const n = await backfillClients(ctx.workspaceId, 500);
    await audit({ workspaceId: ctx.workspaceId, actorId: ctx.userId, action: 'sync', entity: 'client_accounts', ip: req.ip, metadata: { created: n } });
    return { created: n };
  });

  // Création manuelle à partir d'un contact (le nom et l'entreprise sont repris du contact).
  app.post('/api/v1/clients', { preHandler: create }, async (req, rep) => {
    const ctx = ctxOf(req);
    const b = z.object({ contactId: z.string().uuid(), offers: z.array(z.string().max(120)).max(10).default([]) }).parse(req.body);
    const r = await syncClient(ctx.workspaceId, b.contactId, { dealName: b.offers.join(' + '), reason: `création manuelle par ${ctx.name ?? 'un utilisateur'}`, actorId: ctx.userId });
    if (!r) throw notFound('Contact');
    await audit({ workspaceId: ctx.workspaceId, actorId: ctx.userId, action: 'create', entity: 'client_accounts', entityId: r.id, ip: req.ip });
    rep.code(r.created ? 201 : 200); return r;
  });

  app.get('/api/v1/clients/offers', { preHandler: read }, async () => ({ offers: OFFER_NAMES, metrics: METRICS }));

  // Tableau de bord complet d'un client : une série de requêtes en parallèle, chacune limitée.
  app.get('/api/v1/clients/:id', { preHandler: read }, async (req) => {
    const ws = ctxOf(req).workspaceId; const id = (req.params as any).id; z.string().uuid().parse(id);
    const a = await account(ws, id);
    const who = `(contact_id = $2 or ($3::uuid is not null and company_id = $3))`;
    const pp = [ws, a.contact_id, a.company_id];
    const [phases, dl, leads, ads, kpis, revenue, paid, tasks, meetings, quotes, payments, events, platforms] = await Promise.all([
      q<any>(`select phase, count(*)::int as total, count(*) filter (where status in ('valide','publie'))::int as done from client_deliverables where account_id=$1 and status <> 'annule' group by phase`, [id]),
      one<any>(`select count(*) filter (where ${OPEN})::int as open, count(*) filter (where ${OPEN} and due_date < current_date)::int as late,
        count(*) filter (where done_at >= date_trunc('month', now()))::int as done_month, count(*) filter (where status='a_valider')::int as to_validate from client_deliverables where account_id=$1`, [id]),
      one<any>(`select count(*)::int as total, count(*) filter (where received_at > now() - interval '30 days')::int as last30, count(*) filter (where status='converti')::int as converted,
        count(*) filter (where status='nouveau')::int as fresh from client_leads where account_id=$1`, [id]),
      one<any>(`select count(*) filter (where status='active')::int as active, coalesce(sum(spend),0) as spend, coalesce(sum(budget) filter (where status in ('active','preparation')),0) as budget,
        coalesce(sum(leads + messages),0)::int as results, coalesce(sum(clicks),0)::bigint as clicks from client_ad_campaigns where account_id=$1`, [id]),
      q<any>(`select distinct on (metric) metric, period, value, target, source from client_kpis where account_id=$1 order by metric, period desc`, [id]),
      a.contact_id || a.company_id ? q<any>(`select d.id, d.name, d.value, d.closed_at from deals d where d.workspace_id=$1 and d.status='won' and (d.company_id = $3 or exists (select 1 from deal_contacts dc where dc.deal_id=d.id and dc.contact_id=$2)) order by d.closed_at desc nulls last limit 20`, pp) : Promise.resolve([]),
      a.contact_id ? one<any>(`select coalesce(sum(amount),0) as total from payments where workspace_id=$1 and contact_id=$2 and status='succeeded'`, [ws, a.contact_id]) : Promise.resolve({ total: 0 }),
      q<any>(`select id, title, type, due_at, priority, status from tasks where workspace_id=$1 and ${who} and status in ('todo','in_progress') order by due_at nulls last limit 10`, pp),
      a.contact_id ? q<any>(`select id, title, starts_at, status from meetings where workspace_id=$1 and contact_id=$2 and starts_at > now() - interval '30 days' order by starts_at limit 8`, [ws, a.contact_id]) : Promise.resolve([]),
      q<any>(`select id, number, title, status, total, created_at from quotes where workspace_id=$1 and ${who} order by created_at desc limit 8`, pp),
      a.contact_id ? q<any>(`select id, provider, amount, status, created_at from payments where workspace_id=$1 and contact_id=$2 order by created_at desc limit 8`, [ws, a.contact_id]) : Promise.resolve([]),
      q<any>(`select e.id, e.kind, e.message, e.created_at, u.name as actor from client_events e left join users u on u.id=e.actor_id where e.account_id=$1 order by e.created_at desc limit 40`, [id]),
      one<any>(`select count(*)::int as total, count(*) filter (where access='accorde')::int as granted from client_platforms where account_id=$1`, [id]),
    ]);
    return { account: a, phases, deliverables: dl, leads, ads, kpis: kpis.map((k) => ({ ...k, label: METRICS[k.metric] ?? k.metric })), platforms,
      revenue: { won: revenue.reduce((s: number, d: any) => s + Number(d.value), 0), paid: Number(paid?.total ?? 0), deals: revenue }, tasks, meetings, quotes, payments, events, metrics: METRICS };
  });

  app.patch('/api/v1/clients/:id', { preHandler: write }, async (req) => {
    const ctx = ctxOf(req); const id = (req.params as any).id; z.string().uuid().parse(id);
    const b = AccountPatch.parse(req.body); const keys = Object.keys(b) as (keyof typeof b)[];
    if (!keys.length) return account(ctx.workspaceId, id);
    if (b.owner_id && !(await one('select 1 from users where id=$1 and workspace_id=$2', [b.owner_id, ctx.workspaceId]))) throw badRequest('Responsable invalide');
    const r = await one(`update client_accounts set ${keys.map((k, i) => `${k} = $${i + 3}`).join(', ')} where id=$1 and workspace_id=$2 returning id`, [id, ctx.workspaceId, ...keys.map((k) => b[k])]);
    if (!r) throw notFound('Client');
    const labels: Record<string, string> = { status: 'statut', phase: 'étape', health: 'santé', offers: 'offres', objectives: 'objectifs', strategy: 'stratégie', targets: 'cibles', notes: 'notes', engagement_end: 'fin d’engagement', monthly_fee: 'montant mensuel', owner_id: 'responsable', name: 'nom', started_at: 'date de début', sector: 'secteur' };
    await logEvent(ctx.workspaceId, id, 'modification', `Fiche modifiée : ${keys.map((k) => labels[k] ?? k).join(', ')}${b.phase ? ` (étape : ${PHASE_FR[b.phase]})` : ''}${b.status ? ` (statut : ${ACC_STATUS_FR[b.status]})` : ''}.`, ctx.userId);
    await audit({ workspaceId: ctx.workspaceId, actorId: ctx.userId, action: 'update', entity: 'client_accounts', entityId: id, ip: req.ip, metadata: { fields: keys } });
    return account(ctx.workspaceId, id);
  });

  for (const verb of ['archive', 'restore'] as const) app.post(`/api/v1/clients/:id/${verb}`, { preHandler: write }, async (req) => {
    const ctx = ctxOf(req); const id = (req.params as any).id; z.string().uuid().parse(id);
    const r = await one(`update client_accounts set archived_at = ${verb === 'archive' ? 'now()' : 'null'} where id=$1 and workspace_id=$2 returning id`, [id, ctx.workspaceId]);
    if (!r) throw notFound('Client');
    await logEvent(ctx.workspaceId, id, verb, verb === 'archive' ? 'Espace client archivé.' : 'Espace client restauré.', ctx.userId);
    await audit({ workspaceId: ctx.workspaceId, actorId: ctx.userId, action: verb, entity: 'client_accounts', entityId: id, ip: req.ip });
    return { ok: true };
  });

  // Sous-ressources : liste paginée, création, modification, suppression ; chaque écriture est tracée dans le journal du client.
  for (const [name, s] of Object.entries(SUBS)) {
    const base = `/api/v1/clients/:id/${name}`;
    const owns = async (ws: string, id: string) => { z.string().uuid().parse(id); if (!(await one('select 1 from client_accounts where id=$1 and workspace_id=$2', [id, ws]))) throw notFound('Client'); };
    app.get(base, { preHandler: read }, async (req) => {
      const ws = ctxOf(req).workspaceId; const id = (req.params as any).id; await owns(ws, id);
      const p = z.object({ page: z.coerce.number().int().min(1).default(1), pageSize: z.coerce.number().int().min(1).max(100).default(50) }).parse(req.query);
      const rows = await q<any>(`select ${s.cols.join(', ')}, count(*) over() as _total from ${s.table} where account_id=$1 order by ${s.order} limit $2 offset $3`, [id, p.pageSize, (p.page - 1) * p.pageSize]);
      const total = rows[0]?._total ?? 0; for (const r of rows) delete r._total;
      return { data: rows, page: p.page, pageSize: p.pageSize, total: Number(total) };
    });
    if (name !== 'reports') app.post(base, { preHandler: write }, async (req, rep) => {
      const ctx = ctxOf(req); const id = (req.params as any).id; await owns(ctx.workspaceId, id);
      const b = s.schema.parse(req.body) as Record<string, unknown>;
      if (b.assignee_id && !(await one('select 1 from users where id=$1 and workspace_id=$2', [b.assignee_id, ctx.workspaceId]))) throw badRequest('Responsable invalide');
      if (b.ad_campaign_id && !(await one('select 1 from client_ad_campaigns where id=$1 and account_id=$2', [b.ad_campaign_id, id]))) throw badRequest('Campagne invalide');
      const keys = Object.keys(b).filter((k) => b[k] !== undefined);
      const extra = name === 'deliverables' && ['valide', 'publie'].includes(String(b.status)) ? ', done_at' : '';
      const sql = `insert into ${s.table} (workspace_id, account_id, ${keys.join(', ')}${extra}) values ($1, $2, ${keys.map((_, i) => `$${i + 3}`).join(', ')}${extra ? ', now()' : ''})
        ${name === 'kpis' ? `on conflict (account_id, period, metric) do update set value=excluded.value, target=coalesce(excluded.target, ${s.table}.target), source=coalesce(excluded.source, ${s.table}.source), notes=coalesce(excluded.notes, ${s.table}.notes)` : ''}
        returning ${s.cols.join(', ')}`;
      const row = await one<any>(sql, [ctx.workspaceId, id, ...keys.map((k) => (name === 'kpis' && k === 'period' ? `${String(b[k]).slice(0, 7)}-01` : b[k]))]);
      await logEvent(ctx.workspaceId, id, name, `${s.label} ajouté${s.fem ? 'e' : ''} : ${s.title(row)}.`, ctx.userId);
      await q('update client_accounts set updated_at=now() where id=$1', [id]);
      rep.code(201); return row;
    });
    app.patch(`${base}/:subId`, { preHandler: write }, async (req) => {
      const ctx = ctxOf(req); const { id, subId } = req.params as any; await owns(ctx.workspaceId, id); z.string().uuid().parse(subId);
      const b = s.schema.partial().parse(req.body) as Record<string, unknown>;
      if (name === 'reports') {
        const cur = await one<any>('select status from client_reports where id=$1 and account_id=$2', [subId, id]);
        if (cur?.status === 'envoye') throw badRequest('Rapport déjà envoyé : il ne peut plus être modifié.');
      }
      if (b.assignee_id && !(await one('select 1 from users where id=$1 and workspace_id=$2', [b.assignee_id, ctx.workspaceId]))) throw badRequest('Responsable invalide');
      const keys = Object.keys(b).filter((k) => b[k] !== undefined); if (!keys.length) throw badRequest('Aucune modification');
      const extra = name === 'deliverables' && b.status ? `, done_at = case when $${keys.length + 3} in ('valide','publie') then coalesce(done_at, now()) else null end` : '';
      const row = await one<any>(`update ${s.table} set ${keys.map((k, i) => `${k} = $${i + 3}`).join(', ')}${extra} where id=$1 and account_id=$2 returning ${s.cols.join(', ')}`,
        [subId, id, ...keys.map((k) => b[k]), ...(extra ? [b.status] : [])]);
      if (!row) throw notFound(s.label);
      const st = b.status ?? b.access; await logEvent(ctx.workspaceId, id, name, `${s.label} modifié${s.fem ? 'e' : ''} : ${s.title(row)}${st ? ` (${STATUS_FR[String(st)] ?? st})` : ''}.`, ctx.userId);
      await q('update client_accounts set updated_at=now() where id=$1', [id]);
      return row;
    });
    app.delete(`${base}/:subId`, { preHandler: del }, async (req, rep) => {
      const ctx = ctxOf(req); const { id, subId } = req.params as any; await owns(ctx.workspaceId, id); z.string().uuid().parse(subId);
      const row = await one<any>(`delete from ${s.table} where id=$1 and account_id=$2 ${name === 'reports' ? "and status <> 'envoye'" : ''} returning ${s.cols.join(', ')}`, [subId, id]);
      if (!row) throw notFound(s.label);
      await logEvent(ctx.workspaceId, id, name, `${s.label} supprimé${s.fem ? 'e' : ''} : ${s.title(row)}.`, ctx.userId);
      await audit({ workspaceId: ctx.workspaceId, actorId: ctx.userId, action: 'delete', entity: s.table, entityId: subId, ip: req.ip });
      rep.code(204);
    });
  }

  // Rapports : préparation d'un brouillon (chiffres réels du CRM), envoi au client seulement après validation par l'équipe.
  app.post('/api/v1/clients/:id/reports/generate', { preHandler: write }, async (req, rep) => {
    const ctx = ctxOf(req); const id = (req.params as any).id; z.string().uuid().parse(id);
    const b = z.object({ start: date, end: date }).refine((x) => x.start <= x.end, 'La date de début doit précéder la date de fin').parse(req.body);
    const r = await generateReport(ctx.workspaceId, id, b.start, b.end, ctx.userId);
    rep.code(201); return r;
  });
  app.post('/api/v1/clients/:id/reports/:rid/refresh', { preHandler: write }, async (req) => {
    const ctx = ctxOf(req); const { id, rid } = req.params as any; z.string().uuid().parse(rid);
    const r = await one<any>(`select r.period_start::text as s, r.period_end::text as e, r.status from client_reports r join client_accounts a on a.id=r.account_id where r.id=$1 and r.account_id=$2 and a.workspace_id=$3`, [rid, id, ctx.workspaceId]);
    if (!r) throw notFound('Rapport'); if (r.status === 'envoye') throw badRequest('Rapport déjà envoyé.');
    const snap = await buildSnapshot(id, r.s, r.e); const t = draftTexts(snap);
    await q(`update client_reports set snapshot=$2, summary=$3 where id=$1`, [rid, { ...snap, hints: t.hints }, t.summary]);
    await logEvent(ctx.workspaceId, id, 'rapport', 'Chiffres du rapport mis à jour.', ctx.userId);
    return { ok: true };
  });
  app.post('/api/v1/clients/:id/reports/:rid/send', { preHandler: write }, async (req) => {
    const ctx = ctxOf(req); const { id, rid } = req.params as any; z.string().uuid().parse(rid);
    const b = z.object({ to: z.string().email().max(254).optional() }).parse(req.body ?? {});
    const acc = await account(ctx.workspaceId, id);
    const r = await one<any>(`select id, title, period_start, period_end, status, summary, highlights, recommendations, next_steps, snapshot from client_reports where id=$1 and account_id=$2`, [rid, id]);
    if (!r) throw notFound('Rapport');
    if (r.status !== 'valide') throw badRequest('Validez d’abord le rapport (bouton « Valider »), puis envoyez-le.');
    const to = b.to ?? acc.contact_email; if (!to) throw badRequest('Aucune adresse e-mail pour ce client : indiquez-en une.');
    const sent = await sendEmail(ctx.workspaceId, { to, subject: `Votre rapport d’accompagnement Kolo : ${frDate(r.period_start)} au ${frDate(r.period_end)}`, html: reportEmail(acc, r) });
    await q(`update client_reports set status='envoye', sent_at=now(), sent_to=$2 where id=$1`, [rid, to]);
    await q(`update client_accounts set last_report_at=$2 where id=$1`, [id, r.period_end]);
    if (acc.contact_id) await q(`insert into activities (workspace_id, type, subject, contact_id, company_id, user_id, metadata) values ($1,'email',$2,$3,$4,$5,$6)`,
      [ctx.workspaceId, `Rapport envoyé : ${r.title}`, acc.contact_id, acc.company_id, ctx.userId, { reportId: rid, provider: sent.provider }]);
    await logEvent(ctx.workspaceId, id, 'rapport', `Rapport envoyé à ${to}.`, ctx.userId);
    await audit({ workspaceId: ctx.workspaceId, actorId: ctx.userId, action: 'send', entity: 'client_reports', entityId: rid, ip: req.ip });
    return { ok: true, to };
  });
}
