import { assertPublicUrl, fetchWithTimeout } from '../lib/http.js';
import { providerConfig } from './settings.js';

// Sources de l'agent de prospection. Uniquement des informations publiques d'entreprises :
// fiches Google Maps, sites web, pages LinkedIn / Facebook d'entreprise trouvées par recherche Google.
// Les profils de particuliers (linkedin.com/in/, profile.php…) sont écartés dès la collecte.

export type Found = {
  name: string; sector?: string | null; city?: string | null; country?: string | null; address?: string | null;
  phone?: string | null; email?: string | null; website?: string | null; linkedin_url?: string | null; facebook_url?: string | null;
  instagram_url?: string | null; tiktok_url?: string | null; rating?: number | null; reviews?: number | null; description?: string | null;
  source: string; source_url?: string | null; source_ref?: string | null;
};

const ENT: Record<string, string> = { '&amp;': '&', '&#39;': "'", '&apos;': "'", '&quot;': '"', '&lt;': '<', '&gt;': '>', '&nbsp;': ' ', '&rsquo;': '’', '&eacute;': 'é', '&egrave;': 'è', '&agrave;': 'à', '&ccedil;': 'ç' };
const clean = (s: unknown, n = 300) => String(s ?? '').replace(/&(#39|amp|apos|quot|lt|gt|nbsp|rsquo|eacute|egrave|agrave|ccedil);/g, (m) => ENT[m] ?? m).replace(/[\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n) || null;

/** Google Places API (New), recherche texte. Jusqu'à 60 entreprises par recherche (3 pages). */
export async function googleMapsSearch(workspaceId: string, query: string, max = 40): Promise<Found[]> {
  const key = (await providerConfig(workspaceId, 'google_places'))?.api_key;
  if (!key) throw new Error('Clé Google Maps absente : Intégrations → Google Maps (Places API).');
  const out: Found[] = []; let pageToken: string | undefined;
  for (let page = 0; page < 3 && out.length < max; page++) {
    const r = await fetchWithTimeout('https://places.googleapis.com/v1/places:searchText', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'X-Goog-Api-Key': key,
        'X-Goog-FieldMask': 'places.id,places.displayName,places.formattedAddress,places.nationalPhoneNumber,places.internationalPhoneNumber,places.websiteUri,places.rating,places.userRatingCount,places.googleMapsUri,places.businessStatus,places.primaryTypeDisplayName,places.addressComponents,nextPageToken' },
      body: JSON.stringify({ textQuery: query, languageCode: 'fr', pageSize: 20, ...(pageToken ? { pageToken } : {}) }),
    }, 15_000);
    if (!r.ok) {
      const t = (await r.text()).slice(0, 300);
      throw new Error(r.status === 403 || r.status === 400 ? `Google a refusé la clé (${r.status}). Vérifiez que « Places API (New) » est activée et la facturation ouverte. ${t}` : `Google Maps ${r.status} : ${t}`);
    }
    const j: any = await r.json();
    for (const p of j.places ?? []) {
      if (p.businessStatus && p.businessStatus !== 'OPERATIONAL') continue;
      const comp = (t: string) => p.addressComponents?.find((c: any) => c.types?.includes(t))?.longText;
      out.push({
        name: clean(p.displayName?.text, 200)!, sector: clean(p.primaryTypeDisplayName?.text, 120), address: clean(p.formattedAddress),
        city: clean(comp('locality') ?? comp('administrative_area_level_2'), 80), country: clean(comp('country'), 80),
        phone: clean(p.internationalPhoneNumber ?? p.nationalPhoneNumber, 40), website: clean(p.websiteUri, 300),
        rating: p.rating ?? null, reviews: p.userRatingCount ?? null,
        source: 'google_maps', source_url: p.googleMapsUri ?? null, source_ref: `gmaps:${p.id}`,
      });
    }
    pageToken = j.nextPageToken; if (!pageToken) break;
  }
  return out.filter((f) => f.name).slice(0, max);
}

// ——— Apify (recherche plus large, payante à l'usage) : lancement puis lecture du résultat au tick suivant ———
const ACTORS = { apify_maps: 'compass~crawler-google-places', apify_google: 'apify~google-search-scraper' } as const;
async function apifyToken(workspaceId: string) {
  const t = (await providerConfig(workspaceId, 'apify'))?.api_token;
  if (!t) throw new Error('Jeton Apify absent : Intégrations → Apify.');
  return t;
}
export async function apifyStart(workspaceId: string, source: 'apify_maps' | 'apify_google', query: string, location: string): Promise<string> {
  const token = await apifyToken(workspaceId);
  const input = source === 'apify_maps'
    ? { searchStringsArray: [query], locationQuery: location, maxCrawledPlacesPerSearch: 40, language: 'fr' }
    : { queries: query, resultsPerPage: 20, maxPagesPerQuery: 2, languageCode: 'fr', mobileResults: false };
  const r = await fetchWithTimeout(`https://api.apify.com/v2/acts/${ACTORS[source]}/runs?memory=2048`, {
    method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` }, body: JSON.stringify(input) }, 20_000);
  if (!r.ok) throw new Error(`Apify ${r.status} : ${(await r.text()).slice(0, 200)}`);
  const j: any = await r.json();
  return j.data.id as string;
}
/** null tant que la recherche tourne. */
export async function apifyCollect(workspaceId: string, source: string, runId: string): Promise<Found[] | null> {
  const token = await apifyToken(workspaceId);
  const h = { authorization: `Bearer ${token}` };
  const r = await fetchWithTimeout(`https://api.apify.com/v2/actor-runs/${encodeURIComponent(runId)}`, { headers: h }, 15_000);
  if (!r.ok) throw new Error(`Apify ${r.status}`);
  const run: any = (await r.json()).data;
  if (['READY', 'RUNNING'].includes(run.status)) return null;
  if (run.status !== 'SUCCEEDED') throw new Error(`Recherche Apify terminée en ${run.status}`);
  const d = await fetchWithTimeout(`https://api.apify.com/v2/datasets/${run.defaultDatasetId}/items?clean=true&limit=200`, { headers: h }, 20_000);
  const items: any[] = await d.json();
  if (source === 'apify_maps') return items.filter((p) => p.title && !p.permanentlyClosed && !p.temporarilyClosed).map((p) => ({
    name: clean(p.title, 200)!, sector: clean(p.categoryName, 120), address: clean(p.address), city: clean(p.city, 80), country: clean(p.countryCode === 'CI' ? "Côte d'Ivoire" : p.countryCode, 80),
    phone: clean(p.phone, 40), website: clean(p.website, 300), rating: p.totalScore ?? null, reviews: p.reviewsCount ?? null,
    email: Array.isArray(p.emails) ? clean(p.emails[0], 200) : null,
    facebook_url: clean(p.facebooks?.[0], 300), instagram_url: clean(p.instagrams?.[0], 300), linkedin_url: clean(p.linkedIns?.find((u: string) => /\/company\//.test(u)), 300),
    source: 'apify_maps', source_url: clean(p.url, 500), source_ref: p.placeId ? `gmaps:${p.placeId}` : null,
  }));
  const out: Found[] = [];
  for (const page of items) for (const o of page.organicResults ?? []) {
    const f = fromSocialUrl(o.url, o.title, o.description);
    if (f) out.push(f);
  }
  return out;
}

/** Résultat de recherche Google → entreprise. Les profils personnels sont écartés. */
export function fromSocialUrl(url: string, title?: string, description?: string): Found | null {
  let u: URL; try { u = new URL(url); } catch { return null; }
  const host = u.hostname.replace(/^www\.|^[a-z]{2}\./, '');
  const name = clean(String(title ?? '').replace(/\s*[|·-]\s*(LinkedIn|Facebook|Instagram|TikTok).*$/i, '').replace(/\s*\(@[^)]*\).*$/, ''), 200);
  if (!name) return null;
  const base = { name, description: clean(description, 500), source: 'apify_google', source_url: url };
  if (host === 'linkedin.com') {
    const m = u.pathname.match(/^\/(company|school|showcase)\/([^/?#]+)/); if (!m) return null; // /in/ = particulier : écarté
    return { ...base, linkedin_url: `https://www.linkedin.com/${m[1]}/${m[2]}`, source_ref: `li:${m[2].toLowerCase()}` };
  }
  if (host === 'facebook.com') {
    const seg = u.pathname.split('/').filter(Boolean)[0];
    if (!seg || ['profile.php', 'people', 'groups', 'events', 'watch', 'marketplace', 'share', 'story.php', 'photo.php', 'reel'].includes(seg)) return null;
    return { ...base, facebook_url: `https://www.facebook.com/${seg}`, source_ref: `fb:${seg.toLowerCase()}` };
  }
  if (host === 'instagram.com') {
    const seg = u.pathname.split('/').filter(Boolean)[0]; if (!seg || ['p', 'reel', 'explore', 'stories'].includes(seg)) return null;
    return { ...base, instagram_url: `https://www.instagram.com/${seg}`, source_ref: `ig:${seg.toLowerCase()}` };
  }
  return { ...base, website: `${u.protocol}//${u.host}`, source_ref: `web:${host}` };
}

// ——— Lecture du site de l'entreprise (gratuit) : e-mail de contact, réseaux, état du site ———
const GENERIC = /^(contact|info|infos|hello|bonjour|commercial|sales|vente|ventes|direction|admin|accueil|service|marketing|communication|rh|reservation|reservations|booking)@/i;
const JUNK = /\.(png|jpe?g|gif|webp|svg)$|example\.|sentry|wixpress|@2x|domain\.com|email\.com|votre|your/i;

async function getPage(url: string): Promise<{ html: string; finalUrl: string } | null> {
  try {
    await assertPublicUrl(url);
    const r = await fetchWithTimeout(url, { headers: { 'user-agent': 'Mozilla/5.0 (compatible; KoloCRM/1.0; +https://kolobrandstudio.com)', accept: 'text/html' }, redirect: 'follow' }, 8_000);
    if (!r.ok || !/html/i.test(r.headers.get('content-type') ?? '')) return null;
    const reader = r.body?.getReader(); if (!reader) return null;
    let html = '', size = 0; const dec = new TextDecoder();
    while (size < 600_000) { const { done, value } = await reader.read(); if (done) break; size += value.length; html += dec.decode(value, { stream: true }); }
    reader.cancel().catch(() => {});
    return { html, finalUrl: r.url || url };
  } catch { return null; }
}

export type SiteAnalysis = {
  reachable: boolean; https?: boolean; mobile?: boolean; title?: string | null; description?: string | null; year?: number | null;
  whatsapp?: boolean; form?: boolean; pixel?: boolean; cms?: string | null; emails: string[];
  social: { linkedin?: string; facebook?: string; instagram?: string; tiktok?: string; youtube?: string };
};

export async function readWebsite(site: string): Promise<SiteAnalysis> {
  const url = /^https?:\/\//i.test(site) ? site : `https://${site}`;
  const home = await getPage(url);
  if (!home) return { reachable: false, emails: [], social: {} };
  const pages = [home.html];
  const contactHref = home.html.match(/href=["']([^"']*(contact|nous-joindre|contactez)[^"']*)["']/i)?.[1];
  if (contactHref) { try { const c = await getPage(new URL(contactHref, home.finalUrl).toString()); if (c) pages.push(c.html); } catch { /* lien illisible */ } }
  const all = pages.join('\n');
  const domain = new URL(home.finalUrl).hostname.replace(/^www\./, '');
  const emails = [...new Set((all.match(/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/gi) ?? []).map((e) => e.toLowerCase().replace(/^mailto:/, '')))]
    .filter((e) => !JUNK.test(e) && e.length < 80)
    .sort((a, b) => Number(b.endsWith(domain)) - Number(a.endsWith(domain)) || Number(GENERIC.test(b)) - Number(GENERIC.test(a)));
  const link = (re: RegExp) => all.match(re)?.[0]?.replace(/["'].*$/, '');
  const years = (all.match(/(?:©|&copy;|copyright)\s*(?:\d{4}\s*[-–]\s*)?(20\d{2})/gi) ?? []).map((m) => Number(m.slice(-4)));
  const meta = (n: string) => all.match(new RegExp(`<meta[^>]+(?:name|property)=["']${n}["'][^>]+content=["']([^"']{0,300})`, 'i'))?.[1] ?? null;
  return {
    reachable: true, https: home.finalUrl.startsWith('https:'), mobile: /name=["']viewport["']/i.test(home.html),
    title: clean(home.html.match(/<title[^>]*>([^<]{0,200})/i)?.[1], 200), description: clean(meta('description') ?? meta('og:description'), 300),
    year: years.length ? Math.max(...years) : null,
    whatsapp: /wa\.me\/|api\.whatsapp\.com|whatsapp:\/\//i.test(all), form: /<form[\s>]/i.test(all), pixel: /fbq\(|connect\.facebook\.net|gtag\(|googletagmanager/i.test(all),
    cms: /wp-content|wordpress/i.test(all) ? 'WordPress' : /wix\.com|wixstatic/i.test(all) ? 'Wix' : /shopify/i.test(all) ? 'Shopify' : null,
    emails: emails.slice(0, 5),
    social: {
      linkedin: link(/https?:\/\/(?:[a-z]{2,3}\.)?linkedin\.com\/company\/[^"'\s<>?#]+/i),
      facebook: link(/https?:\/\/(?:www\.|m\.)?facebook\.com\/(?!sharer|share|dialog|plugins|tr\b)[A-Za-z0-9.\-_]+/i),
      instagram: link(/https?:\/\/(?:www\.)?instagram\.com\/(?!p\/|reel\/)[A-Za-z0-9._]+/i),
      tiktok: link(/https?:\/\/(?:www\.)?tiktok\.com\/@[A-Za-z0-9._]+/i),
      youtube: link(/https?:\/\/(?:www\.)?youtube\.com\/(?:@|channel\/|c\/)[^"'\s<>?#]+/i),
    },
  };
}
