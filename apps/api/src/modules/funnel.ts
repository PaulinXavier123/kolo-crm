import type { FastifyInstance } from 'fastify';
import { q, one } from '../lib/db.js';
import { config } from '../lib/config.js';
import { requirePerm, ctxOf } from '../lib/context.js';

// Onglet « Funnel marketing » : le parcours complet TOFU → MOFU → BOFU → client → fidélité de Kolo Brand Studio.
// Le plan (objectifs, messages, accroches, canaux) est défini ici ; les chiffres viennent des données réelles du CRM :
// chaque contact est placé à l'étape la plus avancée qu'il a atteinte (statut, tags posés par les scénarios, opportunités, devis, score).
// Les noms de pages, formulaires et scénarios sont ceux du kit (apps/api/scripts/kit-*.mjs).

type Asset = { kind: 'page'; slug: string } | { kind: 'booking'; slug: string } | { kind: 'workflow'; name: string } | { kind: 'workflows'; prefix: string } | { kind: 'link'; label: string; href: string };
type StagePlan = { key: string; code: string; name: string; goal: string; message: string; hooks: string[]; channels: string[]; kpi: string; next: string; assets: Asset[] };

const OFFERS = [
  { key: 'audit-gratuit', name: 'Audit gratuit de votre page', price: 'Offert (10 places / mois)', slug: 'audit-offert', role: 'Porte d’entrée' },
  { key: 'audit-digital', name: 'Audit digital complet', price: 'Dès 50 000 FCFA, selon la complexité', slug: 'audit-digital-complet', role: 'Premier achat' },
  { key: 'identite', name: 'Identité de marque', price: 'Dès 200 000 FCFA, selon la complexité', slug: 'identite-de-marque', role: 'Prestation ponctuelle' },
  { key: 'strategie', name: 'Stratégie de marque sur 3 mois', price: 'Dès 300 000 FCFA, selon la complexité', slug: 'strategie-de-marque', role: 'Prestation ponctuelle' },
  { key: 'site', name: 'Site vitrine professionnel', price: 'Dès 400 000 FCFA, selon la complexité', slug: 'site-vitrine', role: 'Prestation ponctuelle' },
  { key: 'essentiel', name: 'Offre Essentiel', price: '250 000 FCFA / mois', slug: 'offre-essentiel', role: 'Formule mensuelle (la plus choisie)' },
  { key: 'croissance', name: 'Offre Croissance', price: '400 000 FCFA / mois', slug: 'offre-croissance', role: 'Formule mensuelle (pour vendre)' },
  { key: 'packs', name: 'Packs Kolo (deux offres combinées)', price: 'Somme des offres incluses', slug: 'packs-kolo', role: 'Combinaison' },
  { key: 'sur-mesure', name: 'Offre Sur mesure', price: 'Sur devis', slug: 'offre-sur-mesure', role: 'Accompagnement complet' },
];
// Montée en gamme après la vente : offre signée → offres proposées (délai en jours après la signature). Identique à kit-funnel.mjs.
const UPSELL: [string, [number, string][]][] = [
  ['Audit digital complet', [[10, 'Stratégie de marque sur 3 mois'], [30, 'Offre Essentiel']]],
  ['Identité de marque', [[14, 'Offre Essentiel'], [45, 'Site vitrine professionnel']]],
  ['Stratégie de marque sur 3 mois', [[21, 'Identité de marque'], [60, 'Offre Croissance']]],
  ['Site vitrine professionnel', [[14, 'Offre Croissance']]],
  ['Offre Essentiel', [[60, 'Offre Croissance'], [100, 'Site vitrine professionnel']]],
  ['Offre Croissance', [[60, 'Site vitrine professionnel'], [120, 'Offre Sur mesure']]],
];
const OFFER_FLOWS = ['Offre Essentiel', 'Offre Croissance', 'Offre Sur mesure', 'Audit digital complet', 'Identité de marque', 'Stratégie de marque sur 3 mois', 'Site vitrine professionnel']
  .map((n) => ({ kind: 'workflow' as const, name: `${n} — accueil et relances J0, J+1, J+2, J+4, J+7` }));

export const FUNNEL: StagePlan[] = [
  { key: 'tofu', code: 'TOFU', name: 'Découverte', goal: 'Se faire connaître des dirigeants, entrepreneurs et responsables marketing, et obtenir un premier contact : e-mail, WhatsApp ou abonnement à la lettre.',
    message: 'Une marque claire attire. Vos prospects vous jugent avant de vous parler.',
    hooks: ['Test de marque en 2 minutes : un résultat personnalisé par e-mail', 'Lettre « Le Regard Stratégique » et le guide des 7 erreurs de marque', 'Diagnostic adapté à votre secteur', 'Publications du calendrier éditorial avec le mot-clé AUDIT sur WhatsApp'],
    channels: ['LinkedIn', 'Facebook', 'Instagram', 'TikTok', 'YouTube', 'Lien en bio (kolo-liens)'],
    kpi: 'Nouveaux contacts par semaine, visites des pages, part des visiteurs qui laissent leurs coordonnées.',
    next: 'Passe en MOFU dès qu’il fait le test, demande l’audit ou le diagnostic, ou atteint 30 points de score.',
    assets: [{ kind: 'page', slug: 'kolo-liens' }, { kind: 'page', slug: 'test-de-marque' }, { kind: 'page', slug: 'le-regard-strategique' }, { kind: 'page', slug: 'votre-secteur' },
      { kind: 'workflow', name: 'Funnel TOFU — test de marque : résultat personnalisé et suite' }, { kind: 'workflow', name: 'Lettre — série de bienvenue (3 e-mails)' },
      { kind: 'workflow', name: 'Diagnostic par secteur — e-mail adapté et relances audit' }, { kind: 'link', label: 'Calendrier éditorial', href: '/calendrier' }, { kind: 'link', label: 'Liens par réseau', href: '/liens' }] },
  { key: 'mofu', code: 'MOFU', name: 'Considération', goal: 'Créer la confiance et qualifier le besoin : un échange de 30 minutes (audit gratuit) et des contenus qui aident à choisir.',
    message: 'Nous regardons votre marque avec vous, et vous repartez avec 3 actions précises.',
    hooks: ['Audit gratuit, réservé aux 10 premières entreprises du mois', 'Réponse WhatsApp immédiate au mot-clé AUDIT', 'Suite de la lettre : quelle offre pour votre situation, notre méthode, les packs', 'Références : Hôtel Yatchenin, HCS Consulting, Mairie de Korhogo, FIHB, AMS'],
    channels: ['E-mail', 'WhatsApp', 'Rendez-vous de 30 minutes'],
    kpi: 'Demandes d’audit (objectif 10 par mois), rendez-vous réservés, taux de présence.',
    next: 'Passe en BOFU dès qu’il demande une offre, un pack ou un devis, ou qu’une proposition lui est envoyée.',
    assets: [{ kind: 'page', slug: 'audit-offert' }, { kind: 'booking', slug: 'audit-kolo' }, { kind: 'workflow', name: 'Audit offert — accueil, qualification et relances' },
      { kind: 'workflow', name: 'WhatsApp : mot-clé AUDIT, réponse immédiate et suivi' }, { kind: 'workflow', name: 'Funnel MOFU — lettre : aider à choisir (J+10, J+17, J+24)' },
      { kind: 'workflow', name: 'Rendez-vous réservé — confirmation et préparation' }] },
  { key: 'bofu', code: 'BOFU', name: 'Décision', goal: 'Transformer l’intérêt en signature : une offre claire, un prix affiché, une proposition commerciale et des relances humaines.',
    message: 'Une marque suivie vend. Prix affichés, méthode claire, résultats mesurés chaque mois.',
    hooks: ['7 offres avec prix affichés et pages dédiées', 'Packs : deux offres qui se complètent', 'Relances J+1, J+2, J+4, J+7 avec cas clients et réponses aux objections', 'Alternative proposée si l’offre ne convient pas (offre plus légère ou audit)', 'Code personnel et conditions claires dans le devis'],
    channels: ['Pages d’offres', 'E-mail', 'WhatsApp', 'Appel', 'Devis'],
    kpi: 'Propositions envoyées, taux de signature, délai entre la demande et la signature.',
    next: 'Devient client quand l’opportunité passe à « Gagné ».',
    assets: [{ kind: 'page', slug: 'nos-offres' }, { kind: 'page', slug: 'packs-kolo' }, ...OFFERS.filter((o) => !['audit-gratuit', 'packs'].includes(o.key)).map((o) => ({ kind: 'page' as const, slug: o.slug })),
      ...OFFER_FLOWS, { kind: 'workflow', name: 'Funnel BOFU — demande de pack : opportunité et relances' }, { kind: 'workflow', name: 'Demande de devis — prise en charge sous 24 h' },
      { kind: 'link', label: 'Pipeline', href: '/ventes/pipeline' }, { kind: 'link', label: 'Devis', href: '/r/quotes' }] },
  { key: 'client', code: 'CLIENT', name: 'Client', goal: 'Réussir le démarrage, prouver les résultats, puis proposer l’offre suivante au bon moment pour que le client ne reste pas bloqué sur une seule offre.',
    message: 'Chaque offre prépare la suivante : identité, réseaux, site, publicité.',
    hooks: ['Bienvenue et réunion de lancement sous 48 h', 'Reporting mensuel des résultats', 'Offre suivante proposée selon l’offre signée (e-mail + tâche pour l’équipe)', 'Points fidélité sur chaque paiement'],
    channels: ['Réunion', 'E-mail', 'WhatsApp', 'Reporting mensuel'],
    kpi: 'Clients actifs, part des clients avec deux offres ou plus, revenu par client.',
    next: 'Devient fidèle avec un avis, une recommandation ou une deuxième vente signée.',
    assets: [{ kind: 'workflow', name: 'Client gagné — bienvenue, avis, recommandation, suite' }, { kind: 'workflow', name: 'Paiement reçu — remerciement' },
      { kind: 'workflows', prefix: 'Funnel CLIENT — montée en gamme' }, { kind: 'workflow', name: 'Opportunité perdue — reprise de contact à 60 jours' }] },
  { key: 'fidele', code: 'FIDÈLE', name: 'Fidélité', goal: 'Faire des clients satisfaits des ambassadeurs : avis, recommandations, renouvellements.',
    message: 'Un client qui revient et qui vous recommande a constaté que vous tenez votre promesse.',
    hooks: ['Club Partenaires : points sur chaque paiement et paliers', 'Programme Ambassadeurs : récompense pour chaque recommandation', 'Avis client récompensé', 'Code anniversaire personnel -10 %'],
    channels: ['E-mail', 'WhatsApp', 'Pages Club, Recommander, Votre avis'],
    kpi: 'Avis reçus, recommandations reçues, clients avec deux offres ou plus.',
    next: 'Les recommandations reçues entrent à leur tour dans le funnel.',
    assets: [{ kind: 'page', slug: 'club-kolo' }, { kind: 'page', slug: 'recommander' }, { kind: 'page', slug: 'votre-avis' }, { kind: 'workflows', prefix: 'Fidélité' },
      { kind: 'workflow', name: 'Ambassadeurs : recommandation reçue' }, { kind: 'workflow', name: 'Contributeurs : avis client reçu' }, { kind: 'workflow', name: 'Anniversaire — vœux et code -10 %' }] },
];

// Étape de chaque contact (la plus avancée atteinte). « reactiver » : contacts perdus ou inactifs, hors du flux principal.
const STAGE_SQL = `
  with c as (
    select ct.id, ct.first_name, ct.last_name, ct.email, ct.phone, ct.score, ct.tags, ct.status, ct.created_at, ct.last_interaction_at,
      ct.attributes->>'company' as company, ct.attributes->>'recommandation' as reco,
      exists (select 1 from deal_contacts dc join deals d on d.id=dc.deal_id join pipeline_stages s on s.id=d.stage_id where dc.contact_id=ct.id and d.status='open' and s.position >= 3) as deal_late,
      exists (select 1 from deal_contacts dc join deals d on d.id=dc.deal_id where dc.contact_id=ct.id and d.status='open') as deal_open,
      exists (select 1 from quotes qu where qu.contact_id=ct.id and qu.status='sent') as quote_sent,
      (select count(*) from deal_contacts dc join deals d on d.id=dc.deal_id where dc.contact_id=ct.id and d.status='won') as wins
    from contacts ct where ct.workspace_id=$1 and ct.archived_at is null and ct.merged_into is null)
  select c.*, case
    when c.tags && array['Ambassadeur','Avis donné'] or c.wins >= 2 then 'fidele'
    when c.status='customer' or 'Client' = any(c.tags) then 'client'
    when c.status in ('lost','inactive') then 'reactiver'
    when c.deal_late or c.quote_sent or c.tags && array['Devis demandé','Pack demandé'] or exists (select 1 from unnest(c.tags) t where t like 'Intérêt : %') then 'bofu'
    when c.deal_open or c.tags && array['Audit demandé','Test de marque','Diagnostic sectoriel','RDV pris','Audit réalisé'] or c.score >= 30 then 'mofu'
    else 'tofu' end as stage
  from c`;

const publicPageUrl = (slug: string) => config.CROSS_SITE ? `${config.APP_URL}/p/${encodeURIComponent(slug)}/` : `${config.API_PUBLIC_URL}/p/${slug}`;

export async function funnelRoutes(app: FastifyInstance) {
  app.get('/api/v1/funnel', { preHandler: requirePerm('marketing', 'read') }, async (req) => {
    const ws = ctxOf(req).workspaceId;
    const [counts, samples, pages, forms, flows, booking, promos, upsellTags, idle, untasked, audits, revenue] = await Promise.all([
      q<any>(`select stage, count(*)::int as n, count(*) filter (where created_at >= now() - interval '30 days')::int as new30 from (${STAGE_SQL}) s group by stage`, [ws]),
      q<any>(`select * from (select s.id, s.first_name, s.last_name, s.company, s.score, s.stage, s.reco, s.last_interaction_at, s.tags,
          row_number() over (partition by s.stage order by s.score desc, s.last_interaction_at desc nulls last, s.created_at desc) as rn from (${STAGE_SQL}) s) x where rn <= 8`, [ws]),
      q<any>(`select id, title, slug, status, views, conversions from landing_pages where workspace_id=$1`, [ws]),
      q<any>(`select slug, submissions_count from forms where workspace_id=$1`, [ws]),
      q<any>(`select w.id, w.name, w.status, w.trigger->'filter'->>'slug' as form_slug,
          (select count(*)::int from workflow_executions e where e.workflow_id=w.id) as runs,
          (select count(*)::int from workflow_executions e where e.workflow_id=w.id and e.status in ('running','waiting')) as active from workflows w where w.workspace_id=$1`, [ws]),
      q<any>(`select bp.slug, bp.title, bp.active, (select count(*)::int from meetings m where m.booking_page_id=bp.id) as meetings from booking_pages bp where bp.workspace_id=$1`, [ws]),
      q<any>(`select id, name, status, subject, scheduled_at, sent_at from campaigns where workspace_id=$1 and name like 'Promo%' order by coalesce(scheduled_at, created_at)`, [ws]),
      q<any>(`select t as tag, count(*)::int as n from contacts, unnest(tags) t where workspace_id=$1 and archived_at is null and (t like 'Client : %' or t like 'Montée en gamme proposée : %') group by t`, [ws]),
      q<any>(`select d.id, d.name, d.value, s.name as stage, d.updated_at from deals d join pipeline_stages s on s.id=d.stage_id where d.workspace_id=$1 and d.status='open' and d.updated_at < now() - interval '3 days' order by d.value desc, d.updated_at limit 6`, [ws]),
      q<any>(`select s.id, s.first_name, s.last_name, s.company, s.stage from (${STAGE_SQL}) s where s.stage in ('mofu','bofu')
          and not exists (select 1 from tasks t where t.contact_id=s.id and t.status in ('todo','in_progress')) order by (s.stage='bofu') desc, s.score desc limit 6`, [ws]),
      one<any>(`select count(distinct e.contact_id)::int as n from events e where e.workspace_id=$1 and e.created_at >= date_trunc('month', now())
          and ((e.type='form.submitted' and e.payload->>'slug'='demande-audit') or (e.type='whatsapp.received' and e.payload->>'keyword'='AUDIT'))`, [ws]),
      one<any>(`select coalesce(sum(value) filter (where status='won' and closed_at >= now() - interval '30 days'),0)::float as won30, count(*) filter (where status='won' and closed_at >= now() - interval '30 days')::int as wins30,
          coalesce(sum(value) filter (where status='open'),0)::float as open_value, count(*) filter (where status='open')::int as open_deals from deals where workspace_id=$1`, [ws]),
    ]);
    const byStage = Object.fromEntries(counts.map((c) => [c.stage, c]));
    const order = FUNNEL.map((s) => s.key);
    const reached = order.map((_, i) => order.slice(i).reduce((a, k) => a + (byStage[k]?.n ?? 0), 0));
    const resolve = (a: Asset) => {
      if (a.kind === 'page') { const p = pages.find((x) => x.slug === a.slug); return p ? { kind: 'page', label: p.title, id: p.id, status: p.status, url: publicPageUrl(p.slug), views: p.views, conversions: p.conversions } : { kind: 'page', label: a.slug, missing: true }; }
      if (a.kind === 'booking') { const b = booking.find((x) => x.slug === a.slug); return b ? { kind: 'booking', label: b.title, status: b.active ? 'active' : 'paused', url: `${config.APP_URL}/reserver/${encodeURIComponent(b.slug)}/`, meetings: b.meetings } : { kind: 'booking', label: a.slug, missing: true }; }
      if (a.kind === 'workflow') { const w = flows.find((x) => x.name === a.name); return w ? { kind: 'workflow', label: w.name, id: w.id, status: w.status, runs: w.runs, active: w.active, submissions: w.form_slug ? forms.find((f) => f.slug === w.form_slug)?.submissions_count ?? 0 : undefined } : { kind: 'workflow', label: a.name, missing: true }; }
      if (a.kind === 'workflows') return flows.filter((w) => w.name.startsWith(a.prefix)).map((w) => ({ kind: 'workflow', label: w.name, id: w.id, status: w.status, runs: w.runs, active: w.active }));
      return { kind: 'link', label: a.label, href: a.href };
    };
    const tagN = (t: string) => upsellTags.find((x) => x.tag === t)?.n ?? 0;
    return {
      stages: FUNNEL.map((s, i) => ({ ...s, assets: s.assets.flatMap((a) => [resolve(a)].flat()),
        count: byStage[s.key]?.n ?? 0, new30: byStage[s.key]?.new30 ?? 0, reached: reached[i], rate: i ? (reached[i - 1] ? reached[i] / reached[i - 1] : null) : null,
        contacts: samples.filter((c) => c.stage === s.key).map(({ rn, tags, ...c }) => ({ ...c, tags: (tags ?? []).slice(0, 6) })) })),
      reactivate: { count: byStage.reactiver?.n ?? 0, contacts: samples.filter((c) => c.stage === 'reactiver').map(({ rn, tags, ...c }) => c) },
      offers: OFFERS.map((o) => { const p = pages.find((x) => x.slug === o.slug); return { ...o, url: publicPageUrl(o.slug), pageId: p?.id ?? null, views: p?.views ?? 0, conversions: p?.conversions ?? 0, clients: tagN(`Client : ${o.name}`) }; }),
      upsell: UPSELL.map(([from, to]) => ({ from, clients: tagN(`Client : ${from}`), next: to.map(([days, offer]) => ({ days, offer, proposed: tagN(`Montée en gamme proposée : ${offer}`), converted: tagN(`Client : ${offer}`) })) })),
      promos: promos.map((c) => ({ id: c.id, name: c.name, status: c.status, subject: c.subject, at: c.scheduled_at ?? c.sent_at })),
      actions: { idleDeals: idle, untasked, auditPlaces: 10, auditThisMonth: audits?.n ?? 0 },
      revenue,
    };
  });
}
