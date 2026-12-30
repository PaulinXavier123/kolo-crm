import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { one, q, tx } from '../lib/db.js';
import { config } from '../lib/config.js';
import { requirePerm, ctxOf } from '../lib/context.js';
import { badRequest, notFound } from '../lib/errors.js';
import { audit } from '../lib/audit.js';
import { notify } from './notify.js';
import { esc } from './render.js';
import { unsubToken } from './marketing.js';
import { sendEmail } from '../providers/email.js';
import { completeJSON } from '../providers/ai.js';
import { providerConfig } from '../providers/settings.js';
import { apifyCollect, apifyStart, googleMapsSearch, readWebsite, type Found } from '../providers/prospect-sources.js';

// ————————————————————————————————————————————————————————————————————————————————
// Agent de prospection de Kolo Brand Studio
// 1. Il cherche des entreprises (Google Maps, sites web, Apify, listes importées) : 80 % Côte d'Ivoire, 20 % reste de l'Afrique francophone.
// 2. Il lit leur site, note ce qui manque à leur présence en ligne et choisit l'offre Kolo qui répond à ce manque.
// 3. Il rédige le premier e-mail, les relances (J+4, J+10), les messages LinkedIn et WhatsApp, puis les réponses jusqu'au rendez-vous.
// 4. Rien ne part sans votre validation. Chaque prospect contacté entre dans les Contacts du CRM.
// Conformité : entreprises seulement, base légale « intérêt légitime B2B », provenance enregistrée, lien de désinscription
// dans chaque e-mail, opposition définitive (liste de suppression), plafond d'envois par jour, purge automatique.
// ————————————————————————————————————————————————————————————————————————————————

export const DAILY_CAP = 40;          // e-mails de prospection par jour : protège la réputation du domaine
const AUTO_DRAFTS_PER_DAY = 25;       // premiers e-mails préparés d'office chaque jour
const FOLLOW_UP_DAYS = [4, 6];        // relance 1 à J+4, relance 2 six jours plus tard
const SIGNATURE = 'Xavier Kadjo\nKolo Brand Studio · Votre marque, visible et rentable.\nWhatsApp : +225 07 49 62 32 33 · kolobrandstudio.com';
const BOOKING = () => `${config.APP_URL}/reserver/audit-kolo/`;
const CI_SHARE = 0.8;

export const SECTORS = [
  { key: 'restauration', label: 'Restaurants et hôtellerie', q: ['restaurant', 'hôtel', 'restaurant lounge'], why: 'Avant de réserver, la plupart des clients regardent la fiche Google, les photos et les avis.' },
  { key: 'immobilier', label: 'Immobilier', q: ['agence immobilière', 'promoteur immobilier'], why: 'Un acheteur compare plusieurs agences en ligne avant de décrocher son téléphone.' },
  { key: 'commerce', label: 'Commerce et distribution', q: ['magasin', 'distributeur', 'supermarché'], why: 'Vos clients vérifient vos produits, vos prix et vos horaires en ligne avant de se déplacer.' },
  { key: 'sante', label: 'Santé et bien-être', q: ['clinique', 'centre médical', 'spa institut de beauté'], why: 'Un patient choisit d\'abord un établissement qui lui inspire confiance, et cette confiance se construit aussi en ligne.' },
  { key: 'evenementiel', label: 'Événementiel', q: ['agence événementielle', 'salle de réception', 'traiteur'], why: 'Vos futurs clients jugent la qualité de vos événements sur vos photos et vos vidéos.' },
  { key: 'industrie', label: 'Industrie', q: ['industrie agroalimentaire', 'usine', 'entreprise industrielle'], why: 'Vos acheteurs et partenaires vérifient votre sérieux en ligne avant de vous recevoir.' },
  { key: 'pme', label: 'PME et entreprises', q: ['cabinet de conseil', 'cabinet comptable', 'entreprise BTP'], why: 'Un décideur qui hésite entre deux prestataires retient celui dont l\'image est la plus claire.' },
  { key: 'formation', label: 'Écoles et formation', q: ['école privée', 'centre de formation', 'université privée'], why: 'Les parents et les étudiants comparent les établissements en ligne avant de s\'inscrire.' },
  { key: 'mode', label: 'Mode et beauté', q: ['boutique de mode', 'salon de coiffure', 'cosmétiques'], why: 'Dans votre métier, on achète d\'abord avec les yeux, souvent sur Instagram.' },
  { key: 'services', label: 'Services aux entreprises', q: ['agence de voyage', 'transport logistique', 'assurance'], why: 'Vos clients comparent les offres en ligne et choisissent celle qu\'ils comprennent le plus vite.' },
  { key: 'startup', label: 'Start-up', q: ['startup', 'fintech', 'entreprise numérique'], why: 'Pour une jeune entreprise, l\'image de marque fait gagner la confiance des clients et des investisseurs.' },
  { key: 'institutions', label: 'Institutions et organisations', q: ['fédération sportive', 'ONG', 'association professionnelle'], why: 'Vos membres, partenaires et sponsors attendent une communication régulière et professionnelle.' },
] as const;

export const CITIES_CI = [['Abidjan Cocody', 4], ['Abidjan Plateau', 4], ['Abidjan Marcory', 3], ['Abidjan Yopougon', 2], ['Abidjan Treichville', 2], ['Abidjan Koumassi', 1], ['Abidjan Riviera', 3],
  ['Bouaké', 2], ['Yamoussoukro', 2], ['San-Pédro', 2], ['Grand-Bassam', 1], ['Daloa', 1], ['Korhogo', 1], ['Man', 1], ['Gagnoa', 1]] as const;
export const CITIES_AF = [['Dakar', 'Sénégal'], ['Lomé', 'Togo'], ['Cotonou', 'Bénin'], ['Ouagadougou', 'Burkina Faso'], ['Bamako', 'Mali'], ['Douala', 'Cameroun'], ['Yaoundé', 'Cameroun'],
  ['Libreville', 'Gabon'], ['Conakry', 'Guinée'], ['Niamey', 'Niger'], ['Kinshasa', 'RD Congo'], ['Brazzaville', 'Congo']] as const;

const isCI = (country?: string | null, city?: string | null) => country ? /ivoire|^ci$|ivory/i.test(country) : !CITIES_AF.some(([c]) => (city ?? '').toLowerCase().includes(c.toLowerCase()));
const pick = <T,>(a: readonly T[]) => a[Math.floor(Math.random() * a.length)];
const weighted = <T extends readonly [string, number]>(a: readonly T[]) => { const t = a.reduce((s, x) => s + x[1], 0); let r = Math.random() * t; for (const x of a) { r -= x[1]; if (r <= 0) return x; } return a[0]; };
const firstName = (s?: string | null) => (s ?? '').trim().split(/\s+/)[0] || null;
const normName = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

// ——— Offres (lues dans le catalogue du CRM, pour que prix et contenu restent à jour) ———
type Offer = { name: string; price: number; category: string | null; description: string | null };
async function offers(ws: string): Promise<Offer[]> {
  return q<Offer>(`select name, price::float as price, category, left(description, 600) as description from products where workspace_id=$1 and active order by price`, [ws]);
}
const priceText = (o?: Offer) => !o ? '' : o.price ? `${o.category === 'Formule mensuelle' ? '' : 'à partir de '}${new Intl.NumberFormat('fr-FR').format(o.price).replace(/\u202f/g, ' ')} FCFA${o.category === 'Formule mensuelle' ? ' par mois' : ''}` : 'sur devis';

// ——— Diagnostic : ce qui manque à la présence en ligne, et l'offre qui y répond ———
export type Diagnosis = { score: number; offer: string; angle: string; observation: string; points: string[]; hook: string; topic: string };
export function diagnose(p: any): Diagnosis {
  const a = p.analysis?.site ?? null; const social = p.analysis?.social ?? {};
  const hasSocial = !!(p.facebook_url || p.instagram_url || p.linkedin_url || p.tiktok_url || social.facebook || social.instagram || social.linkedin || social.tiktok);
  const year = a?.year; const now = new Date().getFullYear();
  let score = 20; const points: string[] = [];
  if (isCI(p.country, p.city)) score += 10;
  if (p.email) score += 20; if (p.phone) score += 10;
  if ((p.reviews ?? 0) >= 200) score += 15; else if ((p.reviews ?? 0) >= 50) score += 10; else if ((p.reviews ?? 0) >= 10) score += 5;
  let offer = 'Offre Essentiel', angle = 'visibilite', observation: string, hook: string;
  const sector = /f[ée]d[ée]ration|ong|association|minist|institut|office|chambre/i.test(`${p.name} ${p.sector}`) ? 'institution' : null;
  if (!p.website) {
    score += 15; offer = 'Site vitrine professionnel'; angle = 'sans_site';
    observation = `je n'ai pas trouvé de site internet pour ${p.name}${p.reviews ? `, alors que votre fiche Google compte déjà ${p.reviews} avis` : ''}`;
    hook = 'vos clients vous cherchent en ligne';
    points.push('Pas de site internet trouvé');
  } else if (a?.reachable && (a.mobile === false || a.https === false || (year && year < now - 2))) {
    score += 12; offer = 'Site vitrine professionnel'; angle = 'site_a_moderniser';
    const why = a.mobile === false ? 'votre site n\'est pas adapté au téléphone' : a.https === false ? 'votre site n\'est pas sécurisé (pas de cadenas https)' : `votre site semble ne plus avoir été mis à jour depuis ${year}`;
    observation = `en visitant ${p.website.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '')}, j'ai remarqué que ${why}`;
    hook = 'votre site';
    points.push(why.charAt(0).toUpperCase() + why.slice(1));
  } else if (!hasSocial) {
    score += 10; offer = 'Offre Essentiel'; angle = 'sans_reseaux';
    observation = `je n'ai trouvé aucun réseau social relié à ${p.name}`;
    hook = 'votre présence sur les réseaux';
    points.push('Aucun réseau social trouvé');
  } else if ((p.rating ?? 0) >= 4.3 && (p.reviews ?? 0) >= 50) {
    score += 12; offer = 'Offre Croissance'; angle = 'reputation_forte';
    observation = `${p.name} a une très bonne réputation (${p.rating}/5 sur ${p.reviews} avis Google)`;
    hook = 'transformer votre réputation en demandes';
    points.push('Bonne réputation, peu exploitée en publicité');
  } else if ((p.rating ?? 5) < 3.8 && (p.reviews ?? 0) >= 10) {
    score += 8; offer = 'Stratégie de marque sur 3 mois'; angle = 'image_a_reprendre';
    observation = `les avis publiés sur ${p.name} donnent une image en dessous de la qualité que vous visez`;
    hook = 'votre image en ligne';
    points.push(`Note Google moyenne (${p.rating}/5)`);
  } else {
    offer = 'Offre Essentiel'; angle = 'regularite';
    observation = `${p.name} est présent en ligne, mais sans rythme régulier ni ligne claire d'une plateforme à l'autre`;
    hook = 'votre communication';
    points.push('Présence en ligne à structurer');
  }
  if (a && !a.reachable) points.push('Site inaccessible lors de notre visite (à vérifier avant d\'en parler)');
  if (a?.reachable && !a.whatsapp) points.push('Pas de bouton WhatsApp sur le site');
  if (a?.reachable && !a.pixel) points.push('Pas de mesure des visites (pixel ou Google Analytics)');
  if (sector === 'institution') { offer = 'Offre Sur mesure'; angle = 'institution'; }
  const topic = ({ sans_site: 'votre présence en ligne', site_a_moderniser: 'votre site internet', sans_reseaux: 'votre présence sur les réseaux sociaux', reputation_forte: 'votre réputation en ligne', image_a_reprendre: 'votre image en ligne', institution: 'votre communication' } as Record<string, string>)[angle] ?? 'votre communication';
  return { score: Math.min(100, score), offer, angle, observation, points, hook, topic };
}

// ——— Rédaction ———
export type Draft = { subject: string; body: string };
type Step = 'premier_contact' | 'relance_1' | 'relance_2' | 'reponse' | 'linkedin' | 'whatsapp';
const sectorOf = (p: any) => SECTORS.find((s) => s.label === p.sector || s.key === p.sector || s.q.some((k) => (p.sector ?? '').toLowerCase().includes(k.split(' ')[0]))) ?? null;
const hello = (p: any) => `Bonjour${p.contact_name ? ` ${p.contact_name}` : ''},`;
const month = () => new Date().toLocaleDateString('fr-FR', { month: 'long', timeZone: 'Africa/Abidjan' });

/** Modèles de secours, sans IA : personnalisés à partir du diagnostic. */
export function templateDraft(p: any, step: Step, offerList: Offer[], extra?: { intent?: string; firstSubject?: string; firstDate?: string }): Draft {
  const d = diagnose(p); const o = offerList.find((x) => x.name === d.offer);
  const why = sectorOf(p)?.why ?? 'Vos clients se font une idée de votre entreprise en ligne avant même de vous contacter.';
  const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
  const offerLine: Record<string, string> = {
    'Site vitrine professionnel': `Kolo Brand Studio conçoit des sites vitrines adaptés au téléphone, avec vos offres, vos réalisations, un bouton WhatsApp et un formulaire de demande (${priceText(o)}).`,
    'Offre Essentiel': `Avec l'Offre Essentiel, nous prenons en charge 20 publications par mois sur 2 à 3 réseaux, avec un calendrier validé avec vous et un bilan chaque mois (${priceText(o)}).`,
    'Offre Croissance': `Avec l'Offre Croissance, nous ajoutons à vos publications des campagnes Meta Ads (Facebook et Instagram) pensées pour générer des demandes, suivies chaque mois (${priceText(o)}).`,
    'Stratégie de marque sur 3 mois': `Nous accompagnons les entreprises sur 3 mois pour clarifier leur positionnement, leurs messages et leur image (${priceText(o)}).`,
    'Offre Sur mesure': 'Nous construisons avec les organisations un accompagnement sur mesure : stratégie, contenus, événements et campagnes, selon vos objectifs et votre calendrier.',
  };
  const audit = `Ce mois-ci, nous offrons un audit de marque de 30 minutes aux 10 premières entreprises qui le demandent. Vous repartez avec 3 actions concrètes, sans engagement.`;
  if (step === 'premier_contact') return {
    subject: `${p.name} : ${d.hook}`,
    body: `${hello(p)}\n\nJe suis Xavier Kadjo, de Kolo Brand Studio, une agence de marque et de communication basée à Abidjan. ${cap(d.observation)}.\n\n${why} ${d.angle === 'sans_site' ? 'Sans site, une partie de ces clients part chez un concurrent mieux présenté.' : d.angle === 'reputation_forte' ? 'Vous avez déjà la confiance de vos clients : il reste à la faire connaître à ceux qui ne vous connaissent pas encore.' : 'Une présence claire et régulière fait souvent la différence au moment du choix.'}\n\n${offerLine[d.offer] ?? offerLine['Offre Essentiel']}\n\n${audit} Voulez-vous que je vous en réserve un ? Il suffit de répondre à ce message, ou de choisir un créneau ici : ${BOOKING()}\n\nBien cordialement,\n${SIGNATURE}`,
  };
  if (step === 'relance_1') return {
    subject: `Re: ${extra?.firstSubject ?? `${p.name} : ${d.hook}`}`,
    body: `${hello(p)}\n\nJe reviens vers vous au sujet de mon message${extra?.firstDate ? ` du ${extra.firstDate}` : ''} sur ${d.topic}.\n\nUne seule question : est-ce un sujet que vous souhaitez améliorer cette année ? Si oui, 30 minutes suffisent pour faire le point ensemble, gratuitement : ${BOOKING()}\n\nSi ce n'est pas le bon moment, dites-le-moi simplement, je n'insisterai pas.\n\nBien cordialement,\n${SIGNATURE}`,
  };
  if (step === 'relance_2') return {
    subject: `Re: ${extra?.firstSubject ?? `${p.name} : ${d.hook}`}`,
    body: `${hello(p)}\n\nCe sera mon dernier message sur ce sujet. ${d.points.length ? `En résumé, voici ce que j'ai relevé : ${d.points.slice(0, 3).join(', ').toLowerCase()}.` : ''}\n\nSi vous voulez en parler plus tard, l'audit de marque offert reste disponible ici : ${BOOKING()}, ou sur WhatsApp au +225 07 49 62 32 33.\n\nJe vous souhaite une très belle continuation.\n\nBien cordialement,\n${SIGNATURE}`,
  };
  if (step === 'linkedin') return { subject: 'LinkedIn', body: `Bonjour, je suis Xavier Kadjo, de Kolo Brand Studio à Abidjan. ${cap(d.observation).slice(0, 150)}. J'aimerais échanger avec vous sur ce point, en toute simplicité. Au plaisir, Xavier`.slice(0, 300) };
  if (step === 'whatsapp') return { subject: 'WhatsApp', body: `Bonjour, je suis Xavier Kadjo, de Kolo Brand Studio (Abidjan). ${cap(d.observation)}. Nous offrons ce mois-ci un audit de marque de 30 minutes aux 10 premières entreprises qui le demandent. Cela vous intéresse ?` };
  // Réponse à un prospect, selon son intention
  const i = extra?.intent ?? 'interesse';
  const body = i === 'prix'
    ? `${hello(p)}\n\nMerci pour votre retour. Pour ${d.offer.toLowerCase().startsWith('offre') ? `l'${d.offer}` : `un ${d.offer.toLowerCase()}`}, comptez ${priceText(o) || 'un budget établi sur devis'}.${o?.description ? `\n\nCe que cela comprend :\n${o.description.split('\n').filter((l) => l.startsWith('•')).slice(0, 4).join('\n')}` : ''}\n\nLe montant final dépend de vos objectifs : je vous propose un échange de 30 minutes pour les préciser, puis un devis sous 24 heures ouvrées. Choisissez un créneau ici : ${BOOKING()}\n\nBien cordialement,\n${SIGNATURE}`
    : i === 'rdv'
      ? `${hello(p)}\n\nAvec plaisir. Vous pouvez choisir le créneau qui vous convient ici : ${BOOKING()}\nSi vous préférez, indiquez-moi deux moments qui vous arrangent et je m'adapte.\n\nÀ très bientôt,\n${SIGNATURE}`
      : i === 'pas_interesse'
        ? `${hello(p)}\n\nMerci d'avoir pris le temps de me répondre. Je note que ce n'est pas une priorité pour vous, je ne vous relancerai pas.\n\nSi vos besoins évoluent, vous savez où me trouver.\n\nBien cordialement,\n${SIGNATURE}`
        : `${hello(p)}\n\nMerci pour votre réponse, ravi que le sujet vous intéresse.\n\nPour préparer un échange utile, deux questions :\n1. Quel est aujourd'hui votre objectif principal (plus de demandes, une meilleure image, un lancement) ?\n2. Dans quel délai souhaitez-vous avancer ?\n\nLe plus simple est d'en parler 30 minutes, gratuitement : ${BOOKING()}\n\nBien cordialement,\n${SIGNATURE}`;
  return { subject: `Re: ${extra?.firstSubject ?? p.name}`, body };
}

const SYSTEM = `Tu es l'agent de prospection de Kolo Brand Studio, agence de marque, de communication et de marketing digital basée à Abidjan (Côte d'Ivoire).
Signature des messages : « Votre marque, visible et rentable. » L'expéditeur est Xavier Kadjo.
Tu écris des messages de prospection B2B en français, au vouvoiement, sur un ton professionnel, direct, chaleureux et sans flatterie.
Règles impératives :
- Une seule observation précise et vérifiable sur l'entreprise, tirée des données fournies. N'invente jamais un fait, un chiffre, un client ou un témoignage.
- Une seule offre Kolo, celle indiquée, avec son prix exact tel que fourni. Jamais de prix inventé.
- Appel à l'action : l'audit de marque offert (30 minutes, réservé aux 10 premières entreprises du mois) avec le lien de réservation fourni, ou une simple réponse.
- 90 à 150 mots pour un premier e-mail, 50 à 90 pour une relance. Phrases courtes. Pas de liste à puces dans un premier e-mail.
- Interdits : le tiret long « — », les points d'exclamation répétés, et les mots « solution innovante », « excellence », « leader », « révolutionnaire », « clé en main ».
- Termine par « Bien cordialement, » puis exactement la signature fournie.
- Pour une réponse : réponds d'abord à ce que la personne a écrit, puis propose l'étape suivante vers la signature (rendez-vous, devis sous 24 heures ouvrées).
Réponds uniquement en JSON : {"subject": "...", "body": "..."} (body en texte brut avec des sauts de ligne).`;

/** Rédige un message : IA si une clé est configurée, sinon modèle. */
export async function writeDraft(ws: string, userId: string | null, p: any, step: Step, extra?: { intent?: string; firstSubject?: string; firstDate?: string; thread?: string }): Promise<Draft & { ai: boolean }> {
  const list = await offers(ws);
  const base = templateDraft(p, step, list, extra);
  if (step === 'linkedin' || step === 'whatsapp') return { ...base, ai: false };
  const d = diagnose(p); const o = list.find((x) => x.name === d.offer);
  const facts = {
    entreprise: p.name, secteur: p.sector, ville: p.city, pays: p.country, interlocuteur: p.contact_name, fonction: p.contact_role,
    site: p.website, note_google: p.rating, avis_google: p.reviews, description: p.description ?? p.analysis?.site?.description ?? null,
    titre_du_site: p.analysis?.site?.title ?? null, constats: d.points, observation: d.observation,
    offre: { nom: d.offer, prix: priceText(o), contenu: o?.description ?? null },
    lien_reservation: BOOKING(), signature: SIGNATURE, etape: step, intention_du_prospect: extra?.intent ?? null,
    objet_du_premier_email: extra?.firstSubject ?? null, echanges_precedents: extra?.thread?.slice(-4000) ?? null,
  };
  const ai = await completeJSON<Draft>(ws, userId, 'prospection', SYSTEM, `Écris le message pour l'étape « ${step} ».\nDonnées :\n${JSON.stringify(facts, null, 1)}`);
  if (ai?.subject && ai?.body && ai.body.length > 60) return { subject: ai.subject.slice(0, 200), body: ai.body.replace(/\s—\s/g, ', ').slice(0, 5000), ai: true };
  return { ...base, ai: false };
}

export function detectIntent(text: string): 'desinscription' | 'pas_interesse' | 'prix' | 'rdv' | 'interesse' {
  const t = text.toLowerCase();
  if (/d[ée]sinscri|ne plus (me |nous )?(contacter|recevoir|écrire)|retirez|supprimez|\bstop\b|unsubscribe/.test(t)) return 'desinscription';
  if (/pas int[ée]ress|aucun int[ée]r[eê]t|non merci|pas (pour le moment|maintenant|besoin)|déjà (une|un) (agence|prestataire)/.test(t)) return 'pas_interesse';
  if (/prix|tarif|co[uû]t|combien|devis|budget|proposition commerciale/.test(t)) return 'prix';
  if (/rendez-vous|rdv|rencontr|appel|appelez|disponible|dispo|cr[ée]neau|r[ée]union|visio|passer (vous )?voir/.test(t)) return 'rdv';
  return 'interesse';
}

// ——— Enregistrement des prospects trouvés (dédoublonnés, opposition respectée) ———
async function saveFound(ws: string, searchId: string | null, items: Found[], fallback: { sector?: string | null; city?: string | null; country?: string | null }) {
  let added = 0;
  for (const f of items) {
    if (!f.name) continue;
    const country = f.country ?? fallback.country ?? null; const city = f.city ?? fallback.city ?? null;
    const host = f.website ? (() => { try { return new URL(f.website!).hostname.replace(/^www\./, ''); } catch { return null; } })() : null;
    const dup = await one(`select 1 from prospects where workspace_id=$1 and ((source_ref is not null and source_ref=$2) or (lower(name)=lower($3) and coalesce(lower(city),'')=coalesce(lower($4),''))
      or ($5::text is not null and website ilike '%'||$5||'%') or ($6::citext is not null and email=$6)) limit 1`, [ws, f.source_ref ?? null, f.name, city, host, f.email ?? null]);
    if (dup) continue;
    const blocked = f.email ? await one(`select 1 from suppression_lists where workspace_id=$1 and channel='email' and value=$2`, [ws, f.email]) : null;
    await q(`insert into prospects (workspace_id, search_id, name, sector, city, country, zone, address, phone, email, website, linkedin_url, facebook_url, instagram_url, tiktok_url,
        rating, reviews, description, source, source_url, source_ref, status, analysis)
      values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23) on conflict do nothing`,
      [ws, searchId, f.name, fallback.sector ?? f.sector ?? null, city, country ?? "Côte d'Ivoire", isCI(country, city) ? 'ci' : 'afrique', f.address ?? null, f.phone ?? null, f.email ?? null,
        f.website ?? null, f.linkedin_url ?? null, f.facebook_url ?? null, f.instagram_url ?? null, f.tiktok_url ?? null, f.rating ?? null, f.reviews ?? null, f.description ?? null,
        f.source, f.source_url ?? null, f.source_ref ?? null, blocked ? 'opted_out' : 'new', { state: f.website ? 'pending' : 'done', gmaps_sector: f.sector ?? null }]);
    added++;
  }
  return added;
}

async function runSearch(s: any) {
  await q(`update prospect_searches set status='running', updated_at=now() where id=$1`, [s.id]);
  try {
    const where = s.country && !/ivoire/i.test(s.country) ? `${s.city}, ${s.country}` : `${s.city ?? 'Abidjan'}, Côte d'Ivoire`;
    if (s.source === 'google_maps') {
      const items = await googleMapsSearch(s.workspace_id, `${s.query} ${where}`);
      const added = await saveFound(s.workspace_id, s.id, items, s);
      await q(`update prospect_searches set status='done', found=$2, added=$3, error=null, updated_at=now() where id=$1`, [s.id, items.length, added]);
    } else if (s.source === 'apify_maps' || s.source === 'apify_google') {
      const query = s.source === 'apify_google'
        ? ['site:linkedin.com/company', 'site:facebook.com'].map((site) => `${site} ${s.query} ${s.city ?? ''} ${s.country ?? ''}`.trim()).join('\n')
        : s.query;
      const run = await apifyStart(s.workspace_id, s.source, query, where);
      await q(`update prospect_searches set external_run=$2, updated_at=now() where id=$1`, [s.id, run]);
    }
  } catch (e: any) {
    await q(`update prospect_searches set status='failed', error=$2, updated_at=now() where id=$1`, [s.id, String(e.message).slice(0, 500)]);
  }
}

/** Lit le site, met à jour le diagnostic, le score et l'offre recommandée. */
export async function enrich(p: any) {
  const site = p.website ? await readWebsite(p.website) : null;
  const social = site?.social ?? {};
  const email = p.email ?? site?.emails?.[0] ?? null;
  const merged = { ...p, email, analysis: { ...p.analysis, site, social, emails: site?.emails ?? [], state: 'done', read_at: new Date().toISOString() },
    linkedin_url: p.linkedin_url ?? social.linkedin ?? null, facebook_url: p.facebook_url ?? social.facebook ?? null, instagram_url: p.instagram_url ?? social.instagram ?? null, tiktok_url: p.tiktok_url ?? social.tiktok ?? null };
  const d = diagnose(merged);
  const blocked = email ? await one(`select 1 from suppression_lists where workspace_id=$1 and channel='email' and value=$2`, [p.workspace_id, email]) : null;
  await q(`update prospects set email=$2::citext, analysis=$3, linkedin_url=$4, facebook_url=$5, instagram_url=$6, tiktok_url=$7, score=$8, offer=$9, angle=$10,
      description=coalesce(description,$11),
      status=case when $12 then 'opted_out' when status='new' and $2::citext is not null and $8 >= 50 then 'qualified' else status end, updated_at=now() where id=$1`,
    [p.id, email, merged.analysis, merged.linkedin_url, merged.facebook_url, merged.instagram_url, merged.tiktok_url, d.score, d.offer, d.angle, site?.description ?? null, !!blocked]);
}

// ——— Entrée dans le CRM : entreprise + contact, provenance et base légale conservées ———
async function syncToCrm(c: any, p: any, userId: string | null): Promise<{ contactId: string; companyId: string }> {
  let company = p.company_id ? await one<any>(`select id from companies where id=$1`, [p.company_id], c) : null;
  company ??= await one<any>(`select id from companies where workspace_id=$1 and lower(name)=lower($2) and archived_at is null limit 1`, [p.workspace_id, p.name], c);
  company ??= await one<any>(`insert into companies (workspace_id, name, industry, address, city, country, website, phone, email, source, status, owner_id, attributes)
      values ($1,$2,$3,$4,$5,$6,$7,$8,$9,'Agent de prospection','prospect',$10,$11) returning id`,
    [p.workspace_id, p.name, p.sector, p.address, p.city, p.country, p.website, p.phone, p.email, userId, { linkedin: p.linkedin_url, facebook: p.facebook_url, instagram: p.instagram_url }], c);
  const prov = { base_legale: p.legal_basis, source: p.source, source_url: p.source_url, collecte_le: p.collected_at, zone: p.zone, offre_recommandee: p.offer, prospect_id: p.id };
  let contact = p.contact_id ? await one<any>(`select id from contacts where id=$1`, [p.contact_id], c) : null;
  contact ??= p.email ? await one<any>(`select id from contacts where workspace_id=$1 and email=$2 and archived_at is null limit 1`, [p.workspace_id, p.email], c) : null;
  const [fn, ...ln] = (p.contact_name ?? '').trim().split(/\s+/).filter(Boolean);
  if (contact) await q(`update contacts set company_id=coalesce(company_id,$2), tags=(select array(select distinct unnest(tags || '{prospection}'))), attributes=attributes || jsonb_build_object('prospection', $3::jsonb), updated_at=now() where id=$1`, [contact.id, company!.id, prov], c);
  else contact = await one<any>(`insert into contacts (workspace_id, first_name, last_name, email, phone, company_id, job_title, city, country, website, source, status, owner_id, tags, attributes, email_consent, last_interaction_at)
      values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,'lead',$12,'{prospection}',$13,$14,now()) returning id`,
    [p.workspace_id, fn ?? null, ln.join(' ') || null, p.email, p.phone, company!.id, p.contact_role, p.city, p.country, p.website, `Agent de prospection · ${p.source}`, userId,
      { prospection: prov, company: p.name, need: p.offer, sector: p.sector, source_reseau: 'prospection' }, !!p.email], c);
  if (p.email) await q(`insert into consent_records (workspace_id, contact_id, channel, granted, source, proof) select $1,$2,'email',true,'Intérêt légitime B2B (agent de prospection), opposition possible à tout moment',$3
      where not exists (select 1 from consent_records where contact_id=$2 and channel='email')`, [p.workspace_id, contact!.id, p.source_url ?? p.website ?? p.source], c);
  const list = await one<any>(`select id from lists where workspace_id=$1 and name ilike 'Prospects%offres Kolo' limit 1`, [p.workspace_id], c);
  if (list) await q(`insert into list_memberships (list_id, contact_id, status) values ($1,$2,'subscribed') on conflict do nothing`, [list.id, contact!.id], c);
  await q(`update prospects set contact_id=$2, company_id=$3, updated_at=now() where id=$1`, [p.id, contact!.id, company!.id], c);
  return { contactId: contact!.id, companyId: company!.id };
}

const htmlOf = (body: string, footer: string) => `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"></head><body style="margin:0;padding:16px;background:#ffffff">
<div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.6;color:#17181c;max-width:620px">${body.split(/\n{2,}/).map((para) => `<p style="margin:0 0 14px">${esc(para).replace(/\n/g, '<br>').replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" style="color:#0D6B4E">$1</a>')}</p>`).join('')}</div>
<p style="font-family:Arial,Helvetica,sans-serif;font-size:11px;line-height:1.5;color:#8a8b91;max-width:620px;margin-top:24px">${footer}</p></body></html>`;

/** Envoi d'un e-mail validé. Contrôles : opposition, plafond du jour, adresse présente. */
async function sendValidated(ws: string, userId: string, msgId: string) {
  const m = await one<any>(`select pm.*, p.email, p.status as p_status, p.source, p.source_url, p.name from prospect_messages pm join prospects p on p.id=pm.prospect_id where pm.id=$1 and pm.workspace_id=$2`, [msgId, ws]);
  if (!m) throw notFound();
  if (m.channel !== 'email') throw badRequest('Ce message se copie et s\'envoie à la main sur son réseau.');
  if (m.status !== 'draft' && m.status !== 'failed') throw badRequest('Ce message est déjà parti ou annulé.');
  if (!m.email) throw badRequest('Ce prospect n\'a pas d\'adresse e-mail.');
  if (['opted_out', 'excluded'].includes(m.p_status)) throw badRequest('Ce prospect a refusé d\'être contacté.');
  if (await one(`select 1 from suppression_lists where workspace_id=$1 and channel='email' and value=$2`, [ws, m.email])) {
    await q(`update prospects set status='opted_out', next_action_at=null where id=$1`, [m.prospect_id]);
    throw badRequest('Cette adresse est dans la liste de suppression : envoi bloqué.');
  }
  const today = await one<{ n: number }>(`select count(*)::int as n from prospect_messages where workspace_id=$1 and channel='email' and direction='out' and status='sent' and sent_at > date_trunc('day', now())`, [ws]);
  if ((today?.n ?? 0) >= DAILY_CAP) throw badRequest(`Plafond de ${DAILY_CAP} e-mails de prospection par jour atteint : il protège la réputation de votre domaine. Reprenez demain.`);
  const claimed = await one(`update prospect_messages set status='sending', approved_by=$2, approved_at=now(), updated_at=now() where id=$1 and status in ('draft','failed') returning id`, [msgId, userId]);
  if (!claimed) throw badRequest('Envoi déjà en cours.');
  const p = await one<any>(`select * from prospects where id=$1`, [m.prospect_id]);
  const { contactId } = await tx((c) => syncToCrm(c, p, userId));
  const mid = (await one<any>(`insert into messages (workspace_id, contact_id, channel, to_address, subject, status, template_key) values ($1,$2,'email',$3,$4,'queued','prospection') returning id`, [ws, contactId, m.email, m.subject]))!.id;
  const unsub = `${config.API_PUBLIC_URL}/u/${unsubToken(mid)}`;
  const where = m.source === 'google_maps' || m.source === 'apify_maps' ? 'votre fiche Google Maps' : m.source === 'apify_google' ? 'votre page publique d\'entreprise' : m.source === 'website' ? 'votre site internet' : 'une source publique';
  const footer = `Vous recevez ce message à titre professionnel : les coordonnées de ${esc(m.name)} sont publiées sur ${where}. Kolo Brand Studio, Abidjan, Côte d'Ivoire. Pour ne plus recevoir de message de notre part : <a href="${esc(unsub)}" style="color:#8a8b91">se désinscrire</a>.`;
  try {
    const r = await sendEmail(ws, { to: m.email, subject: m.subject, html: htmlOf(m.body, footer), text: `${m.body}\n\n---\nPour ne plus recevoir de message de notre part : ${unsub}`,
      fromName: 'Xavier Kadjo · Kolo Brand Studio', fromEmail: config.CONTACT_EMAIL, headers: { 'List-Unsubscribe': `<${unsub}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' } });
    if (r.provider === 'sandbox') throw new Error('Aucun fournisseur e-mail actif (Brevo) : rien n\'est parti.');
    await tx(async (c) => {
      await q(`update messages set status='sent', provider=$2, provider_message_id=$3, sent_at=now() where id=$1`, [mid, r.provider, r.messageId], c);
      await q(`update prospect_messages set status='sent', sent_at=now(), message_id=$2, error=null, updated_at=now() where id=$1`, [msgId, mid], c);
      const step = m.step === 'relance_2' ? 3 : m.step === 'relance_1' ? 2 : m.step === 'premier_contact' ? 1 : null;
      if (step) await q(`update prospects set status=case when status in ('new','qualified') then 'contacted' else status end, sequence_step=greatest(sequence_step,$2), last_contacted_at=now(),
          next_action_at=case when status in ('replied','meeting','won','lost') then null else now() + ($3 || ' days')::interval end, updated_at=now() where id=$1`, [m.prospect_id, step, step < 3 ? FOLLOW_UP_DAYS[step - 1] : 14], c);
      else await q(`update prospects set last_contacted_at=now(), updated_at=now() where id=$1`, [m.prospect_id], c);
      await q(`insert into activities (workspace_id, type, subject, body, contact_id, user_id, metadata) values ($1,'email',$2,$3,$4,$5,$6)`,
        [ws, `Prospection : ${m.subject}`, m.body.slice(0, 2000), contactId, userId, { prospect_id: m.prospect_id, step: m.step }], c);
    });
    await audit({ workspaceId: ws, actorId: userId, action: 'prospection.email_sent', entity: 'prospect', entityId: m.prospect_id, metadata: { step: m.step } });
    return { ok: true };
  } catch (e: any) {
    await q(`update messages set status='failed', error=$2 where id=$1`, [mid, String(e.message).slice(0, 300)]);
    await q(`update prospect_messages set status='failed', error=$2, updated_at=now() where id=$1`, [msgId, String(e.message).slice(0, 300)]);
    throw badRequest(`Envoi impossible : ${String(e.message).slice(0, 200)}`);
  }
}

async function draftFor(ws: string, userId: string | null, p: any, step: Step, channel: string, extra: Parameters<typeof writeDraft>[4] = {}) {
  const first = await one<any>(`select subject, sent_at from prospect_messages where prospect_id=$1 and step='premier_contact' and status='sent' order by sent_at limit 1`, [p.id]);
  const thread = (await q<any>(`select direction, body from prospect_messages where prospect_id=$1 and status in ('sent','received','done') order by created_at`, [p.id]))
    .map((x) => `${x.direction === 'in' ? 'PROSPECT' : 'KOLO'} : ${x.body}`).join('\n\n');
  const d = await writeDraft(ws, userId, p, step, { firstSubject: first?.subject, firstDate: first?.sent_at ? new Date(first.sent_at).toLocaleDateString('fr-FR') : undefined, thread, ...extra });
  await q(`update prospect_messages set status='cancelled', updated_at=now() where prospect_id=$1 and status='draft' and channel=$2`, [p.id, channel]);
  return one<any>(`insert into prospect_messages (workspace_id, prospect_id, channel, step, subject, body, ai) values ($1,$2,$3,$4,$5,$6,$7) returning *`,
    [ws, p.id, channel, step, channel === 'email' ? d.subject : null, d.body, d.ai]);
}

// ——— Plan de recherche 80 / 20 ———
async function planSearches(ws: string, userId: string | null, count: number, source: string, sectorKey?: string) {
  const z = await one<any>(`select count(*) filter (where zone='ci')::int as ci, count(*)::int as tous from prospects where workspace_id=$1 and status <> 'excluded'`, [ws]);
  let ci = z?.ci ?? 0, all = z?.tous ?? 0; const made: any[] = [];
  const recent = new Set((await q<any>(`select lower(query||'|'||coalesce(city,'')) k from prospect_searches where workspace_id=$1 and created_at > now() - interval '30 days'`, [ws])).map((r) => r.k));
  for (let i = 0; i < count; i++) {
    const wantCI = all === 0 ? true : ci / all < CI_SHARE;
    let s: any = null;
    for (let tries = 0; tries < 12 && !s; tries++) {
      const sec = sectorKey ? SECTORS.find((x) => x.key === sectorKey)! : pick(SECTORS);
      const [city, country] = wantCI ? [weighted(CITIES_CI)[0], "Côte d'Ivoire"] : pick(CITIES_AF);
      const query = pick(sec.q);
      if (!recent.has(`${query}|${city}`.toLowerCase()) || tries === 11) s = { sector: sec.label, query, city, country };
    }
    recent.add(`${s.query}|${s.city}`.toLowerCase());
    made.push(await one(`insert into prospect_searches (workspace_id, source, query, sector, city, country, created_by) values ($1,$2,$3,$4,$5,$6,$7) returning *`, [ws, source, s.query, s.sector, s.city, s.country, userId]));
    all += 20; if (wantCI) ci += 20; // estimation, pour répartir le plan
  }
  return made;
}

// ——— Tâches de fond (appelées à chaque tick) ———
export async function prospectionTick() {
  const t0 = Date.now(); const left = () => 40_000 - (Date.now() - t0);
  // Opposition (lien de désinscription, plainte, rebond) : le prospect sort de toute séquence.
  await q(`with o as (update prospects p set status='opted_out', next_action_at=null, updated_at=now() from suppression_lists s
      where s.workspace_id=p.workspace_id and s.channel='email' and s.value=p.email and p.status not in ('opted_out','won') returning p.id)
    update prospect_messages set status='cancelled', updated_at=now() where prospect_id in (select id from o) and status='draft'`);
  // Apify gratuit : 8 Go de mémoire au total, donc au plus 2 recherches Apify en même temps.
  const apifyBusy = Number((await one<any>(`select count(*) n from prospect_searches where status='running' and source like 'apify%'`))?.n ?? 0);
  for (const s of await q<any>(`select * from prospect_searches where status='queued' and (source not like 'apify%' or $1::int < 2) order by created_at limit 2`, [apifyBusy])) { if (left() < 15_000) break; await runSearch(s); if (s.source.startsWith('apify')) break; }
  for (const s of await q<any>(`select * from prospect_searches where status='running' and external_run is not null and updated_at < now() - interval '45 seconds' order by updated_at limit 2`)) {
    try {
      const items = await apifyCollect(s.workspace_id, s.source, s.external_run);
      if (!items) { await q(`update prospect_searches set updated_at=now() where id=$1`, [s.id]); continue; }
      const added = await saveFound(s.workspace_id, s.id, items, s);
      await q(`update prospect_searches set status='done', found=$2, added=$3, updated_at=now() where id=$1`, [s.id, items.length, added]);
    } catch (e: any) { await q(`update prospect_searches set status='failed', error=$2, updated_at=now() where id=$1`, [s.id, String(e.message).slice(0, 500)]); }
  }
  // Recherches bloquées (fonction interrompue) : reprises une fois.
  await q(`update prospect_searches set status='queued' where status='running' and external_run is null and updated_at < now() - interval '5 minutes'`);
  if (left() > 12_000) {
    const pend = await q<any>(`select * from prospects where analysis->>'state'='pending' order by created_at limit 6`);
    await q(`update prospects set analysis=analysis || '{"state":"reading"}' where id = any($1)`, [pend.map((p) => p.id)]);
    await Promise.all(pend.map((p) => enrich(p).catch(() => q(`update prospects set analysis=analysis || '{"state":"done"}' where id=$1`, [p.id]))));
    await q(`update prospects set analysis=analysis || '{"state":"pending"}' where analysis->>'state'='reading' and updated_at < now() - interval '5 minutes'`);
    // Fiches sans site : diagnostic immédiat
    for (const p of await q<any>(`select * from prospects where analysis->>'state'='done' and score=0 and offer is null limit 50`)) {
      const d = diagnose(p);
      await q(`update prospects set score=$2, offer=$3, angle=$4, status=case when status='new' and email is not null and $2>=50 then 'qualified' else status end where id=$1`, [p.id, d.score, d.offer, d.angle]);
    }
  }
  // Relances dues : un brouillon à valider, jamais d'envoi automatique.
  let ai = 0;
  for (const p of await q<any>(`select * from prospects where status='contacted' and next_action_at <= now() order by next_action_at limit 6`)) {
    if (left() < 10_000 || ai >= 2) break;
    await q(`update prospects set next_action_at=null where id=$1`, [p.id]);
    if (p.sequence_step >= 3) { await q(`update prospects set status='lost', notes=coalesce(notes||E'\n','')||'Sans réponse après 3 messages.' where id=$1`, [p.id]); continue; }
    const step: Step = p.sequence_step === 1 ? 'relance_1' : 'relance_2';
    const m = await draftFor(p.workspace_id, null, p, step, 'email'); if (m.ai) ai++;
  }
  // Premiers e-mails préparés d'office pour les prospects qualifiés (dans la limite du jour)
  const quota = await q<any>(`select p.* from prospects p where p.status='qualified' and p.email is not null and not exists (select 1 from prospect_messages m where m.prospect_id=p.id)
      and (select count(*) from prospect_messages m2 where m2.workspace_id=p.workspace_id and m2.step='premier_contact' and m2.created_at > date_trunc('day', now())) < $1
    order by (p.zone='ci') desc, p.score desc limit 3`, [AUTO_DRAFTS_PER_DAY]);
  for (const p of quota) { if (left() < 10_000 || ai >= 2) break; const m = await draftFor(p.workspace_id, null, p, 'premier_contact', 'email'); if (m.ai) ai++; }
}

/** Conservation limitée (protection des données) : prospects jamais contactés après 12 mois, contactés sans suite après 3 ans. */
export async function prospectionDaily() {
  await q(`delete from prospects where status in ('new','qualified','excluded') and last_contacted_at is null and created_at < now() - interval '12 months'`);
  await q(`delete from prospects where status in ('contacted','lost') and coalesce(last_contacted_at, created_at) < now() - interval '3 years'`);
  await q(`delete from prospect_searches where created_at < now() - interval '12 months'`);
  // Rappel quotidien : brouillons à valider
  for (const r of await q<any>(`select m.workspace_id, count(*)::int as n from prospect_messages m where m.status='draft' and m.channel='email' group by 1`))
    for (const u of await q<any>(`select u.id from users u join roles ro on ro.id=u.role_id where u.workspace_id=$1 and u.status='active' and u.deleted_at is null and (ro.permissions @> '{"sales:update"}' or ro.permissions @> '{"*"}')`, [r.workspace_id]))
      await notify(r.workspace_id, u.id, `Agent de prospection : ${r.n} message${r.n > 1 ? 's' : ''} à valider`, 'Relisez et envoyez-les depuis l\'onglet Agent de prospection.', '/prospection/');
}

// ——— Routes ———
const Status = z.enum(['new', 'qualified', 'contacted', 'replied', 'meeting', 'won', 'lost', 'opted_out', 'excluded']);
const ProspectIn = z.object({
  name: z.string().trim().min(2).max(200), sector: z.string().max(120).nullish(), city: z.string().max(120).nullish(), country: z.string().max(80).nullish(),
  address: z.string().max(300).nullish(), phone: z.string().max(40).nullish(), email: z.string().trim().toLowerCase().email().max(200).nullish().or(z.literal('').transform(() => null)),
  contact_name: z.string().max(120).nullish(), contact_role: z.string().max(120).nullish(), website: z.string().max(300).nullish(),
  linkedin_url: z.string().max(300).nullish(), facebook_url: z.string().max(300).nullish(), instagram_url: z.string().max(300).nullish(), tiktok_url: z.string().max(300).nullish(),
  description: z.string().max(1000).nullish(), source_url: z.string().max(500).nullish(),
});
function linksOf(p: any) {
  const kw = encodeURIComponent(p.name);
  return {
    linkedin_company: p.linkedin_url ?? `https://www.linkedin.com/search/results/companies/?keywords=${kw}`,
    linkedin_people: `https://www.linkedin.com/search/results/people/?keywords=${encodeURIComponent(`${p.name} directeur`)}`,
    facebook: p.facebook_url ?? `https://www.facebook.com/search/pages/?q=${kw}`,
    instagram: p.instagram_url ?? `https://www.google.com/search?q=${encodeURIComponent(`site:instagram.com ${p.name}`)}`,
    google: `https://www.google.com/search?q=${encodeURIComponent(`${p.name} ${p.city ?? ''}`)}`,
    whatsapp: p.phone ? `https://wa.me/${p.phone.replace(/\D/g, '').replace(/^0/, '225')}` : null,
  };
}
const url = (s?: string | null) => !s ? null : /^https?:\/\//i.test(s) ? s : `https://${s}`;

export async function prospectionRoutes(app: FastifyInstance) {
  const R = requirePerm('sales', 'read'), C = requirePerm('sales', 'create'), U = requirePerm('sales', 'update'), D = requirePerm('sales', 'delete');

  app.get('/api/v1/prospection/overview', { preHandler: R }, async (req) => {
    const ws = ctxOf(req).workspaceId;
    const [counts, zones, today, drafts, searches, srcG, srcA, srcI, srcB] = await Promise.all([
      q<any>(`select status, count(*)::int as n from prospects where workspace_id=$1 group by 1`, [ws]),
      one<any>(`select count(*) filter (where zone='ci')::int as ci, count(*) filter (where zone='afrique')::int as afrique from prospects where workspace_id=$1 and status <> 'excluded'`, [ws]),
      one<any>(`select count(*)::int as n from prospect_messages where workspace_id=$1 and channel='email' and status='sent' and sent_at > date_trunc('day', now())`, [ws]),
      one<any>(`select count(*)::int as n from prospect_messages where workspace_id=$1 and status='draft'`, [ws]),
      q<any>(`select id, source, query, sector, city, country, status, found, added, error, created_at from prospect_searches where workspace_id=$1 order by created_at desc limit 12`, [ws]),
      providerConfig(ws, 'google_places'), providerConfig(ws, 'apify'), providerConfig(ws, 'anthropic'), providerConfig(ws, 'brevo'),
    ]);
    const ai = await one<any>(`select status, last_error from integrations where workspace_id=$1 and provider='anthropic'`, [ws]);
    return {
      counts: Object.fromEntries(counts.map((c) => [c.status, c.n])), zones, sentToday: today?.n ?? 0, cap: DAILY_CAP, drafts: drafts?.n ?? 0, searches,
      sources: { google_places: !!srcG?.api_key, apify: !!srcA?.api_token, ai: !!(srcI?.api_key ?? config.ANTHROPIC_API_KEY) && ai?.status !== 'error', ai_error: ai?.status === 'error' ? ai.last_error : null, brevo: !!(srcB?.api_key ?? config.BREVO_API_KEY) },
      sectors: SECTORS.map((s) => ({ key: s.key, label: s.label })), citiesCI: CITIES_CI.map((c) => c[0]), citiesAF: CITIES_AF.map(([c, p]) => `${c}, ${p}`),
      sender: config.CONTACT_EMAIL,
    };
  });

  app.get('/api/v1/prospection/prospects', { preHandler: R }, async (req) => {
    const ws = ctxOf(req).workspaceId;
    const f = z.object({ status: z.string().optional(), zone: z.enum(['ci', 'afrique']).optional(), q: z.string().max(100).optional(), page: z.coerce.number().int().min(1).max(500).default(1) }).parse(req.query);
    const params: unknown[] = [ws]; const where = ['workspace_id=$1'];
    if (f.status === 'todo') where.push(`status in ('new','qualified')`); else if (f.status) { params.push(f.status.split(',')); where.push(`status = any($${params.length})`); }
    if (f.zone) { params.push(f.zone); where.push(`zone=$${params.length}`); }
    if (f.q) { params.push(`%${f.q}%`); where.push(`(name ilike $${params.length} or city ilike $${params.length} or sector ilike $${params.length})`); }
    params.push((f.page - 1) * 50);
    const rows = await q<any>(`select id, name, sector, city, country, zone, email, phone, website, rating, reviews, score, offer, status, sequence_step, last_contacted_at, next_action_at,
        analysis->>'state' as reading, (select count(*)::int from prospect_messages m where m.prospect_id=p.id and m.status='draft') as drafts, created_at, count(*) over()::int as total
      from prospects p where ${where.join(' and ')} order by (status in ('replied','meeting')) desc, score desc, created_at desc limit 50 offset $${params.length}`, params);
    return { rows: rows.map(({ total, ...r }) => r), total: rows[0]?.total ?? 0 };
  });

  app.get('/api/v1/prospection/prospects/:id', { preHandler: R }, async (req) => {
    const ws = ctxOf(req).workspaceId; const id = z.string().uuid().parse((req.params as any).id);
    const p = await one<any>(`select * from prospects where id=$1 and workspace_id=$2`, [id, ws]); if (!p) throw notFound();
    const messages = await q<any>(`select id, channel, direction, step, subject, body, status, ai, intent, error, sent_at, created_at from prospect_messages where prospect_id=$1 order by created_at`, [id]);
    return { ...p, diagnosis: diagnose(p), messages, links: linksOf(p) };
  });

  // Messages à valider, avec leur prospect
  app.get('/api/v1/prospection/queue', { preHandler: R }, async (req) => {
    const ws = ctxOf(req).workspaceId;
    const rows = await q<any>(`select row_to_json(m) as m, row_to_json(p) as p from prospect_messages m join prospects p on p.id=m.prospect_id
      where m.workspace_id=$1 and m.status in ('draft','failed') order by (m.step='reponse') desc, (p.zone='ci') desc, p.score desc, m.created_at limit 100`, [ws]);
    return rows.map(({ m, p }) => ({ m: { id: m.id, channel: m.channel, step: m.step, subject: m.subject, body: m.body, status: m.status, ai: m.ai, intent: m.intent, error: m.error },
      p: { id: p.id, name: p.name, city: p.city, offer: p.offer, email: p.email, links: linksOf(p), diagnosis: { points: diagnose(p).points } } }));
  });
  app.post('/api/v1/prospection/prospects', { preHandler: C }, async (req) => {
    const ws = ctxOf(req).workspaceId; const b = ProspectIn.parse(req.body);
    const added = await saveFound(ws, null, [{ ...b, website: url(b.website), source: 'manual', source_url: b.source_url ?? null }], {});
    if (!added) throw badRequest('Cette entreprise est déjà dans vos prospects.');
    const p = await one<any>(`select * from prospects where workspace_id=$1 order by created_at desc limit 1`, [ws]);
    if (p.contact_name || p.contact_role) await q(`update prospects set contact_name=$2, contact_role=$3 where id=$1`, [p.id, b.contact_name ?? null, b.contact_role ?? null]);
    if (p.website) await enrich(p).catch(() => {}); else { const d = diagnose(p); await q(`update prospects set score=$2, offer=$3, angle=$4, status=case when email is not null and $2>=50 then 'qualified' else status end where id=$1`, [p.id, d.score, d.offer, d.angle]); }
    return { id: p.id };
  });

  app.post('/api/v1/prospection/import', { preHandler: C, bodyLimit: 2_000_000 }, async (req) => {
    const ws = ctxOf(req).workspaceId;
    const b = z.object({ rows: z.array(z.record(z.string(), z.any())).min(1).max(2000), source_note: z.string().max(200).optional() }).parse(req.body);
    const pickKey = (r: Record<string, any>, ...k: string[]) => { for (const key of Object.keys(r)) if (k.some((x) => key.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').includes(x))) return String(r[key] ?? '').trim() || null; return null; };
    const items: Found[] = []; let invalid = 0;
    for (const r of b.rows) {
      const name = pickKey(r, 'entreprise', 'societe', 'company', 'nom', 'raison'); if (!name) { invalid++; continue; }
      const email = pickKey(r, 'mail'); const okEmail = email && z.string().email().safeParse(email).success ? email.toLowerCase() : null;
      items.push({ name: name.slice(0, 200), sector: pickKey(r, 'secteur', 'activite', 'industry'), city: pickKey(r, 'ville', 'city', 'commune'), country: pickKey(r, 'pays', 'country'),
        phone: pickKey(r, 'tel', 'phone', 'mobile', 'whatsapp'), email: okEmail, website: url(pickKey(r, 'site', 'web', 'url')), linkedin_url: pickKey(r, 'linkedin'),
        facebook_url: pickKey(r, 'facebook'), address: pickKey(r, 'adresse', 'address'), source: 'import', source_url: b.source_note ?? 'Liste importée' });
    }
    const added = await saveFound(ws, null, items, {});
    await q(`update prospects set legal_basis='Intérêt légitime B2B (liste importée : '||$2||')' where workspace_id=$1 and source='import' and created_at > now() - interval '1 minute'`, [ws, b.source_note ?? 'source non précisée']);
    await audit({ workspaceId: ws, actorId: ctxOf(req).userId, action: 'prospection.import', metadata: { rows: b.rows.length, added } });
    return { received: b.rows.length, added, duplicates: items.length - added, invalid };
  });

  app.patch('/api/v1/prospection/prospects/:id', { preHandler: U }, async (req) => {
    const ws = ctxOf(req).workspaceId; const id = z.string().uuid().parse((req.params as any).id);
    const b = ProspectIn.partial().extend({ status: Status.optional(), notes: z.string().max(4000).nullish(), offer: z.string().max(120).nullish() }).parse(req.body);
    const keys = Object.keys(b).filter((k) => (b as any)[k] !== undefined); if (!keys.length) return { ok: true };
    const vals = keys.map((k) => k === 'website' ? url((b as any)[k]) : (b as any)[k]);
    const r = await one(`update prospects set ${keys.map((k, i) => `${k}=$${i + 3}`).join(', ')}, updated_at=now()${b.status && ['won', 'lost', 'opted_out', 'excluded', 'meeting'].includes(b.status) ? ', next_action_at=null' : ''} where id=$1 and workspace_id=$2 returning id`, [id, ws, ...vals]);
    if (!r) throw notFound();
    if (b.status === 'opted_out' || b.status === 'excluded') await q(`update prospect_messages set status='cancelled' where prospect_id=$1 and status='draft'`, [id]);
    if (b.status === 'opted_out') { const p = await one<any>(`select email from prospects where id=$1`, [id]); if (p?.email) await q(`insert into suppression_lists (workspace_id, channel, value, reason) values ($1,'email',$2,'unsubscribed') on conflict do nothing`, [ws, p.email]); }
    if (b.website !== undefined) { const p = await one<any>(`select * from prospects where id=$1`, [id]); await enrich(p).catch(() => {}); }
    return { ok: true };
  });

  // Droit à l'effacement : suppression définitive ; « bloquer » garde seulement l'adresse en liste de suppression.
  app.delete('/api/v1/prospection/prospects/:id', { preHandler: D }, async (req) => {
    const ws = ctxOf(req).workspaceId; const id = z.string().uuid().parse((req.params as any).id); const block = (req.query as any).block === '1';
    const p = await one<any>(`delete from prospects where id=$1 and workspace_id=$2 returning email, name`, [id, ws]); if (!p) throw notFound();
    if (block && p.email) await q(`insert into suppression_lists (workspace_id, channel, value, reason) values ($1,'email',$2,'unsubscribed') on conflict do nothing`, [ws, p.email]);
    await audit({ workspaceId: ws, actorId: ctxOf(req).userId, action: 'prospection.delete', entity: 'prospect', entityId: id, metadata: { block } });
    return { ok: true };
  });

  app.post('/api/v1/prospection/search', { preHandler: C }, async (req) => {
    const ws = ctxOf(req).workspaceId;
    const b = z.object({ source: z.enum(['google_maps', 'apify_maps', 'apify_google']), query: z.string().trim().min(2).max(120), sector: z.string().max(120).optional(), city: z.string().max(80).optional(), country: z.string().max(80).optional() }).parse(req.body);
    if (b.source === 'google_maps' && !(await providerConfig(ws, 'google_places'))?.api_key) throw badRequest('Ajoutez d\'abord votre clé Google Maps : Intégrations → Google Maps (Places API).');
    if (b.source !== 'google_maps' && !(await providerConfig(ws, 'apify'))?.api_token) throw badRequest('Ajoutez d\'abord votre jeton Apify : Intégrations → Apify.');
    const s = await one<any>(`insert into prospect_searches (workspace_id, source, query, sector, city, country, created_by) values ($1,$2,$3,$4,$5,$6,$7) returning *`,
      [ws, b.source, b.query, b.sector ?? null, b.city ?? 'Abidjan', b.country ?? "Côte d'Ivoire", ctxOf(req).userId]);
    await runSearch(s); // Google : résultats immédiats ; Apify : lancé, résultats lus au tick suivant
    return one(`select * from prospect_searches where id=$1`, [s.id]);
  });

  app.post('/api/v1/prospection/plan', { preHandler: C }, async (req) => {
    const ws = ctxOf(req).workspaceId;
    const b = z.object({ count: z.number().int().min(1).max(10).default(5), source: z.enum(['google_maps', 'apify_maps']).default('google_maps'), sector: z.string().optional() }).parse(req.body ?? {});
    const key = b.source === 'google_maps' ? (await providerConfig(ws, 'google_places'))?.api_key : (await providerConfig(ws, 'apify'))?.api_token;
    if (!key) throw badRequest(b.source === 'google_maps' ? 'Ajoutez d\'abord votre clé Google Maps : Intégrations → Google Maps (Places API).' : 'Ajoutez d\'abord votre jeton Apify : Intégrations → Apify.');
    const made = await planSearches(ws, ctxOf(req).userId, b.count, b.source, b.sector);
    return { searches: made };
  });

  app.post('/api/v1/prospection/prospects/:id/enrich', { preHandler: U }, async (req) => {
    const ws = ctxOf(req).workspaceId; const id = z.string().uuid().parse((req.params as any).id);
    const p = await one<any>(`select * from prospects where id=$1 and workspace_id=$2`, [id, ws]); if (!p) throw notFound();
    await enrich(p); return { ok: true };
  });

  app.post('/api/v1/prospection/prospects/:id/draft', { preHandler: U }, async (req) => {
    const ctx = ctxOf(req); const id = z.string().uuid().parse((req.params as any).id);
    const b = z.object({ step: z.enum(['premier_contact', 'relance_1', 'relance_2', 'reponse', 'linkedin', 'whatsapp']).default('premier_contact'), intent: z.string().max(40).optional() }).parse(req.body ?? {});
    const p = await one<any>(`select * from prospects where id=$1 and workspace_id=$2`, [id, ctx.workspaceId]); if (!p) throw notFound();
    if (['opted_out', 'excluded'].includes(p.status)) throw badRequest('Ce prospect a refusé d\'être contacté.');
    const channel = b.step === 'linkedin' ? 'linkedin' : b.step === 'whatsapp' ? 'whatsapp' : 'email';
    return draftFor(ctx.workspaceId, ctx.userId, p, b.step, channel, { intent: b.intent });
  });

  app.patch('/api/v1/prospection/messages/:id', { preHandler: U }, async (req) => {
    const ws = ctxOf(req).workspaceId; const id = z.string().uuid().parse((req.params as any).id);
    const b = z.object({ subject: z.string().max(200).optional(), body: z.string().min(10).max(8000).optional() }).parse(req.body);
    const r = await one(`update prospect_messages set subject=coalesce($3,subject), body=coalesce($4,body), author='humain', updated_at=now() where id=$1 and workspace_id=$2 and status in ('draft','failed') returning id`, [id, ws, b.subject ?? null, b.body ?? null]);
    if (!r) throw badRequest('Ce message ne peut plus être modifié.');
    return { ok: true };
  });

  app.post('/api/v1/prospection/messages/:id/send', { preHandler: U, config: { rateLimit: { max: 30, timeWindow: '1 minute' } } }, async (req) => {
    const ctx = ctxOf(req); return sendValidated(ctx.workspaceId, ctx.userId!, z.string().uuid().parse((req.params as any).id));
  });

  // LinkedIn, WhatsApp, Facebook… : envoyés à la main par l'utilisateur, puis notés ici (aucune automatisation de ces réseaux).
  app.post('/api/v1/prospection/messages/:id/done', { preHandler: U }, async (req) => {
    const ctx = ctxOf(req); const id = z.string().uuid().parse((req.params as any).id);
    const m = await one<any>(`update prospect_messages set status='done', sent_at=now(), approved_by=$3, approved_at=now() where id=$1 and workspace_id=$2 and status='draft' and channel <> 'email' returning prospect_id, channel, body`, [id, ctx.workspaceId, ctx.userId]);
    if (!m) throw badRequest('Message introuvable ou déjà traité.');
    const p = await one<any>(`select * from prospects where id=$1`, [m.prospect_id]);
    const { contactId } = await tx((c) => syncToCrm(c, p, ctx.userId));
    await q(`update prospects set status=case when status in ('new','qualified') then 'contacted' else status end, last_contacted_at=now() where id=$1`, [m.prospect_id]);
    await q(`insert into activities (workspace_id, type, subject, body, contact_id, user_id) values ($1,'note',$2,$3,$4,$5)`, [ctx.workspaceId, `Prospection ${m.channel} : message envoyé`, m.body, contactId, ctx.userId]);
    return { ok: true };
  });

  app.post('/api/v1/prospection/messages/:id/cancel', { preHandler: U }, async (req) => {
    const ws = ctxOf(req).workspaceId; const id = z.string().uuid().parse((req.params as any).id);
    await q(`update prospect_messages set status='cancelled', updated_at=now() where id=$1 and workspace_id=$2 and status in ('draft','failed')`, [id, ws]); return { ok: true };
  });

  // Réponse d'un prospect (collée depuis la boîte mail, LinkedIn ou WhatsApp) : l'agent comprend l'intention et prépare la suite.
  app.post('/api/v1/prospection/prospects/:id/reply', { preHandler: U }, async (req) => {
    const ctx = ctxOf(req); const id = z.string().uuid().parse((req.params as any).id);
    const b = z.object({ body: z.string().trim().min(2).max(8000), channel: z.enum(['email', 'linkedin', 'whatsapp', 'facebook', 'instagram', 'telephone']).default('email') }).parse(req.body);
    const p = await one<any>(`select * from prospects where id=$1 and workspace_id=$2`, [id, ctx.workspaceId]); if (!p) throw notFound();
    const intent = detectIntent(b.body);
    const { contactId, companyId } = await tx((c) => syncToCrm(c, p, ctx.userId));
    await q(`insert into prospect_messages (workspace_id, prospect_id, channel, direction, step, body, status, intent, author) values ($1,$2,$3,'in','reponse',$4,'received',$5,'prospect')`, [ctx.workspaceId, id, b.channel, b.body, intent]);
    await q(`update prospect_messages set status='cancelled' where prospect_id=$1 and status='draft'`, [id]);
    await q(`insert into activities (workspace_id, type, subject, body, contact_id, company_id, user_id) values ($1,'note',$2,$3,$4,$5,$6)`, [ctx.workspaceId, `Réponse du prospect (${b.channel})`, b.body.slice(0, 4000), contactId, companyId, ctx.userId]);
    if (intent === 'desinscription') {
      await q(`update prospects set status='opted_out', next_action_at=null, replied_at=now() where id=$1`, [id]);
      if (p.email) { await q(`insert into suppression_lists (workspace_id, channel, value, reason) values ($1,'email',$2,'unsubscribed') on conflict do nothing`, [ctx.workspaceId, p.email]); await q(`update contacts set email_consent=false where id=$1`, [contactId]); }
      return { intent, draft: null };
    }
    let dealId = p.deal_id;
    if (intent !== 'pas_interesse' && !dealId) {
      const st = await one<any>(`select s.id as stage_id, s.pipeline_id from pipeline_stages s join pipelines pl on pl.id=s.pipeline_id where pl.workspace_id=$1 and s.name ilike 'D_couverte' order by pl.created_at limit 1`, [ctx.workspaceId])
        ?? await one<any>(`select s.id as stage_id, s.pipeline_id from pipeline_stages s join pipelines pl on pl.id=s.pipeline_id where pl.workspace_id=$1 order by pl.created_at, s.position limit 1`, [ctx.workspaceId]);
      const price = await one<any>(`select price from products where workspace_id=$1 and name=$2`, [ctx.workspaceId, p.offer]);
      if (st) {
        dealId = (await one<any>(`insert into deals (workspace_id, name, pipeline_id, stage_id, company_id, value, owner_id, source, service) values ($1,$2,$3,$4,$5,$6,$7,'Agent de prospection',$8) returning id`,
          [ctx.workspaceId, `${p.name} : ${p.offer ?? 'accompagnement'}`, st.pipeline_id, st.stage_id, companyId, price?.price ?? 0, ctx.userId, p.offer]))!.id;
        await q(`insert into deal_contacts (deal_id, contact_id) values ($1,$2) on conflict do nothing`, [dealId, contactId]);
      }
    }
    await q(`update prospects set status=$2, replied_at=now(), next_action_at=null, deal_id=$3 where id=$1`, [id, intent === 'pas_interesse' ? 'lost' : intent === 'rdv' ? 'meeting' : 'replied', dealId]);
    if (intent !== 'pas_interesse') await q(`insert into tasks (workspace_id, title, type, description, due_at, priority, assignee_id, contact_id) values ($1,$2,'email',$3,now() + interval '4 hours','high',$4,$5)`,
      [ctx.workspaceId, `Répondre à ${p.name} (prospection)`, `Réponse reçue : ${b.body.slice(0, 300)}`, ctx.userId, contactId]);
    const fresh = await one<any>(`select * from prospects where id=$1`, [id]);
    const draft = await draftFor(ctx.workspaceId, ctx.userId, fresh, 'reponse', b.channel === 'email' ? 'email' : b.channel, { intent });
    return { intent, draft, dealId };
  });

  // Portabilité / droit d'accès : tout ce que le CRM sait d'un prospect.
  app.get('/api/v1/prospection/prospects/:id/export', { preHandler: R }, async (req, rep) => {
    const ws = ctxOf(req).workspaceId; const id = z.string().uuid().parse((req.params as any).id);
    const p = await one<any>(`select * from prospects where id=$1 and workspace_id=$2`, [id, ws]); if (!p) throw notFound();
    const messages = await q<any>(`select channel, direction, step, subject, body, status, sent_at, created_at from prospect_messages where prospect_id=$1 order by created_at`, [id]);
    rep.header('content-disposition', `attachment; filename="prospect-${normName(p.name).replace(/ /g, '-').slice(0, 40)}.json"`);
    return { prospect: p, messages };
  });
}

export const _test = { diagnose, templateDraft, detectIntent, isCI, firstName };
