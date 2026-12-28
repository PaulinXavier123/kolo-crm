import crypto from 'node:crypto';
import { config, ENV } from '../lib/config.js';
import { fetchWithTimeout } from '../lib/http.js';
import { providerConfig } from './settings.js';
import { metaError } from './whatsapp.js';

// Publication sur les réseaux sociaux. Deux connecteurs, au choix pour chaque réseau :
//  - Buffer (une seule clé API) : Facebook, Instagram, LinkedIn, TikTok ;
//  - Page Facebook en direct (API Graph de Meta).
// Le CRM envoie au moment prévu : aucune publication ne dort dans un outil extérieur, et l'annulation reste possible jusqu'au bout.
const dev = config.NODE_ENV !== 'production';
const BUFFER = (dev && ENV.BUFFER_API_BASE) || 'https://api.buffer.com';
const BUFFER_UPLOADS = (dev && ENV.BUFFER_UPLOADS_BASE) || 'https://uploads.buffer.com';
export const isVideo = (i: { mime: string }) => i.mime.startsWith('video/');
const GRAPH = (dev && ENV.META_GRAPH_BASE) || 'https://graph.facebook.com/v24.0';

export const NETWORKS = ['facebook', 'instagram', 'linkedin', 'tiktok'] as const;
export type Network = (typeof NETWORKS)[number];
export type Route = 'buffer' | 'facebook_page';
export type SocialAccount = { route: Route; network: Network; externalId: string; orgId: string | null; name: string; handle: string | null; url: string | null; avatar: string | null; blocked: string | null };
export type SocialImage = { name: string; mime: string; data: Buffer };
export type MediaCache = { orgId: string; ids: string[] } | null;
export type SendResult = { status: 'processing' | 'published'; externalId: string; url: string | null };

/** retry : rien n'est parti, on peut réessayer. final : refus net, inutile d'insister. uncertain : la réponse s'est perdue, la publication est peut-être en ligne. */
export class SocialError extends Error { constructor(message: string, public kind: 'retry' | 'final' | 'uncertain') { super(message); } }

// ——— Buffer ———
async function bufferKey(ws: string) {
  const c = await providerConfig(ws, 'buffer');
  if (!c?.api_key) throw new SocialError('Connecteur Buffer non configuré (Intégrations).', 'final');
  return c.api_key.trim();
}
/** sending : vrai quand la requête publie. Une panne de réseau à ce moment-là ne dit pas si la publication est partie. */
async function buffer<T = any>(key: string, query: string, variables: Record<string, unknown>, sending = false): Promise<T> {
  const lost = sending ? 'uncertain' : 'retry';
  let res: Response, text: string;
  try {
    res = await fetchWithTimeout(BUFFER, { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` }, body: JSON.stringify({ query, variables }) }, 40_000);
    text = await res.text();
  } catch { throw new SocialError('Buffer n’a pas répondu.', lost); }
  if (res.status === 429) throw new SocialError('Limite d’appels Buffer atteinte : nouvel essai automatique.', 'retry');
  if (res.status === 401 || res.status === 403) throw new SocialError('Clé Buffer refusée ou expirée : créez une nouvelle clé dans Buffer puis collez-la dans Intégrations.', 'final');
  let j: any; try { j = JSON.parse(text); } catch { throw new SocialError(`Réponse illisible de Buffer (${res.status}).`, lost); }
  const err = j.errors?.[0];
  if (err) {
    const code = err.extensions?.code;
    if (code === 'UNAUTHORIZED' || code === 'FORBIDDEN') throw new SocialError('Clé Buffer refusée, expirée ou sans le droit nécessaire : créez une nouvelle clé avec tous les droits « posts », « assets » et « account ».', 'final');
    if (code === 'RATE_LIMIT_EXCEEDED') throw new SocialError('Limite d’appels Buffer atteinte : nouvel essai automatique.', 'retry');
    if (!code || code === 'UNEXPECTED' || code === 'INTERNAL_SERVER_ERROR') throw new SocialError(`Buffer : ${String(err.message).slice(0, 200)}`, lost);
    throw new SocialError(`Buffer : ${String(err.message).slice(0, 200)}`, 'final');
  }
  if (!res.ok || !j.data) throw new SocialError(`Buffer a répondu ${res.status}.`, lost);
  return j.data as T;
}

/** Un compte personnel n'est jamais proposé à la publication : seules les pages et comptes professionnels sont acceptés. */
export function blockedReason(network: string, type: string, c: { isDisconnected?: boolean; isLocked?: boolean } = {}): string | null {
  if (network === 'linkedin' && type !== 'page') return 'Profil LinkedIn personnel : reliez la page LinkedIn de l’entreprise.';
  if (network === 'facebook' && type !== 'page') return 'Ce n’est pas une Page Facebook : reliez la Page de l’entreprise.';
  if (network === 'instagram' && type === 'profile') return 'Compte Instagram personnel : passez-le en compte professionnel dans Instagram, puis reconnectez-le dans Buffer.';
  if (c.isDisconnected) return 'Compte déconnecté dans Buffer : ouvrez Buffer et reconnectez-le.';
  if (c.isLocked) return 'Compte verrouillé par votre formule Buffer (3 comptes au maximum en gratuit).';
  return null;
}

async function bufferAccounts(ws: string): Promise<SocialAccount[]> {
  const key = await bufferKey(ws);
  const { account } = await buffer(key, 'query { account { organizations { id name } } }', {});
  const out: SocialAccount[] = [];
  for (const o of account?.organizations ?? []) {
    const { channels } = await buffer(key, `query C($org: OrganizationId!) { channels(input: { organizationId: $org }) { id name displayName service type externalLink avatar isDisconnected isLocked } }`, { org: o.id });
    for (const c of channels ?? []) if ((NETWORKS as readonly string[]).includes(c.service))
      out.push({ route: 'buffer', network: c.service, externalId: c.id, orgId: o.id, name: c.displayName || c.name, handle: c.name ?? null, url: c.externalLink ?? null, avatar: c.avatar ?? null, blocked: blockedReason(c.service, c.type, c) });
  }
  return out;
}

async function bufferUpload(key: string, orgId: string, img: SocialImage): Promise<string> {
  const b64 = (s: string) => Buffer.from(s).toString('base64');
  let res: Response, text: string;
  try {
    res = await fetchWithTimeout(`${BUFFER_UPLOADS}/uploads`, { method: 'POST', body: new Uint8Array(img.data), headers: { authorization: `Bearer ${key}`, 'tus-resumable': '1.0.0', 'content-type': 'application/offset+octet-stream',
      'upload-length': String(img.data.length), 'upload-metadata': `filename ${b64(img.name)},organizationId ${b64(orgId)}` } }, isVideo(img) ? 90_000 : 45_000);
    text = await res.text();
  } catch { throw new SocialError('L’envoi du fichier à Buffer a échoué.', 'retry'); }
  if (res.status === 403) throw new SocialError('La clé Buffer n’a pas le droit d’envoyer des images : créez une nouvelle clé en cochant « assets ».', 'final');
  if (res.status === 401) throw new SocialError('Clé Buffer refusée ou expirée : créez une nouvelle clé dans Buffer puis collez-la dans Intégrations.', 'final');
  if (!res.ok) throw new SocialError(`Buffer a refusé le fichier ${img.name} (${res.status}).`, res.status === 429 || res.status >= 500 ? 'retry' : 'final');
  let j: any; try { j = JSON.parse(text); } catch { j = null; }
  if (!j?.id || (j.status && j.status !== 'ready')) throw new SocialError('Buffer n’a pas confirmé la réception du fichier.', 'retry');
  return j.id;
}

/** Réglages propres à chaque réseau. Une vidéo seule est toujours un Reel sur Instagram, et sur Facebook quand elle est verticale. TikTok exige de signaler qu'un contenu fait la promotion de sa propre entreprise. */
export function bufferMetadata(network: Network, title: string, video = false): Record<string, unknown> | undefined {
  if (network === 'instagram') return { instagram: { type: video ? 'reel' : 'post', shouldShareToFeed: true } };
  if (network === 'facebook') return { facebook: { type: video ? 'reel' : 'post' } };
  if (network === 'tiktok') return { tiktok: { title: cut(title, 90), isBrandOrganic: true } };
  return undefined;
}
export const cut = (s: string, n: number) => (s.length <= n ? s : `${s.slice(0, n - 1).trimEnd()}…`);

const CREATE = `mutation P($input: CreatePostInput!) { createPost(input: $input) { ... on PostActionSuccess { post { id status externalLink } } ... on LimitReachedError { message } ... on MutationError { message } } }`;

async function sendBuffer(ws: string, a: SocialAccount, title: string, text: string, images: SocialImage[], cache: MediaCache, saveCache: (c: MediaCache) => Promise<void>): Promise<SendResult> {
  const key = await bufferKey(ws); const org = a.orgId ?? '';
  // Le compte est relu juste avant l'envoi : s'il a été déconnecté ou remplacé, rien ne part.
  const { channel } = await buffer(key, `query C($id: ChannelId!) { channel(input: { id: $id }) { id service type isDisconnected isLocked } }`, { id: a.externalId });
  if (!channel || channel.id !== a.externalId || channel.service !== a.network) throw new SocialError('Ce compte n’existe plus dans Buffer : confirmez de nouveau le compte à utiliser.', 'final');
  const why = blockedReason(channel.service, channel.type, channel); if (why) throw new SocialError(why, 'final');
  let ids = cache?.orgId === org && cache.ids.length === images.length ? cache.ids : null;
  if (!ids) { ids = []; for (const i of images) ids.push(await bufferUpload(key, org, i)); await saveCache({ orgId: org, ids }); }
  const { createPost: r } = await buffer(key, CREATE, { input: { channelId: a.externalId, text, schedulingType: 'automatic', mode: 'shareNow', metadata: bufferMetadata(a.network, title, images.some(isVideo)),
    assets: ids.map((id, n) => (isVideo(images[n]) ? { video: { id } } : { image: { id, metadata: { altText: cut(title, 200) } } })) } }, true);
  if (!r?.post?.id) {
    // Une image expirée chez Buffer (7 jours sans utilisation) est renvoyée au prochain essai.
    if (/\bAsset\b.*(not found|failed|processing)/i.test(r?.message ?? '')) { await saveCache(null); throw new SocialError(`Buffer : ${r.message}`, 'retry'); }
    throw new SocialError(r?.message ? `Buffer : ${String(r.message).slice(0, 300)}` : 'Buffer n’a pas confirmé la publication.', r?.message ? 'final' : 'uncertain');
  }
  return { status: 'processing', externalId: r.post.id, url: r.post.externalLink ?? null };
}

/** Suivi d'une publication acceptée par Buffer : en ligne, refusée par le réseau, ou encore en cours. */
export async function checkBuffer(ws: string, postId: string): Promise<{ status: 'processing' | 'published' | 'failed'; url: string | null; error: string | null }> {
  const { post } = await buffer(await bufferKey(ws), `query S($id: PostId!) { post(input: { id: $id }) { id status externalLink error { message } } }`, { id: postId });
  if (post?.status === 'sent') return { status: 'published', url: post.externalLink ?? null, error: null };
  if (post?.status === 'error') return { status: 'failed', url: null, error: post.error?.message ?? 'Le réseau a refusé la publication.' };
  return { status: 'processing', url: post?.externalLink ?? null, error: null };
}

// ——— Page Facebook en direct ———
async function fbConfig(ws: string) {
  const c = await providerConfig(ws, 'facebook_page');
  if (!c?.token) throw new SocialError('Connecteur « Page Facebook » non configuré (Intégrations).', 'final');
  return { token: c.token.trim(), secret: c.app_secret?.trim() };
}
async function graph<T = any>(token: string, secret: string | undefined, path: string, init: { form?: FormData; params?: Record<string, string> } = {}, sending = false): Promise<T> {
  const u = new URL(`${GRAPH}/${path}`);
  for (const [k, v] of Object.entries(init.params ?? {})) u.searchParams.set(k, v);
  if (secret) u.searchParams.set('appsecret_proof', crypto.createHmac('sha256', secret).update(token).digest('hex'));
  let res: Response, text: string;
  try { res = await fetchWithTimeout(u.toString(), { method: init.form ? 'POST' : 'GET', body: init.form, headers: { authorization: `Bearer ${token}` } }, 45_000); text = await res.text(); }
  catch { throw new SocialError('Facebook n’a pas répondu.', sending ? 'uncertain' : 'retry'); }
  let j: any = null; try { j = JSON.parse(text); } catch { /* texte brut */ }
  if (!res.ok || !j) {
    const code = Number(j?.error?.code ?? 0);
    if (code === 10 || code === 200) throw new SocialError('Le jeton n’a pas le droit de publier sur la Page (pages_manage_posts).', 'final');
    if (code === 4 || code === 17 || code === 32) throw new SocialError('Limite d’appels Facebook atteinte : nouvel essai automatique.', 'retry');
    throw new SocialError(metaError(res.status, text.slice(0, 400)), res.status >= 500 ? (sending ? 'uncertain' : 'retry') : 'final');
  }
  return j as T;
}
/** Accepte un jeton d'utilisateur système (liste de ses Pages) ou directement un jeton de Page. */
async function fbPages(ws: string): Promise<{ id: string; name: string; link: string | null; token: string; secret?: string }[]> {
  const { token, secret } = await fbConfig(ws);
  const list = await graph(token, secret, 'me/accounts', { params: { fields: 'id,name,link,access_token', limit: '100' } }).catch((e) => { if (e.kind === 'retry') throw e; return null; });
  if (list?.data?.length) return list.data.filter((p: any) => p.access_token).map((p: any) => ({ id: p.id, name: p.name, link: p.link ?? null, token: p.access_token, secret }));
  const me = await graph(token, secret, 'me', { params: { fields: 'id,name,link,category' } }); // « category » n'existe que pour une Page
  return [{ id: me.id, name: me.name, link: me.link ?? null, token, secret }];
}
async function sendFacebook(ws: string, a: SocialAccount, text: string, images: SocialImage[]): Promise<SendResult> {
  const page = (await fbPages(ws)).find((p) => p.id === a.externalId);
  if (!page) throw new SocialError('Le jeton ne donne plus accès à cette Page Facebook.', 'final');
  const form = (o: Record<string, string>, img?: SocialImage) => { const f = new FormData(); for (const [k, v] of Object.entries(o)) f.append(k, v); if (img) f.append('source', new Blob([new Uint8Array(img.data)], { type: img.mime }), img.name); return f; };
  let id: string;
  if (images.length === 1) { const r = await graph(page.token, page.secret, `${page.id}/photos`, { form: form({ message: text, published: 'true' }, images[0]) }, true); id = r.post_id ?? r.id; }
  else {
    const ids: string[] = []; // images déposées sans être publiées, puis réunies dans une seule publication
    for (const i of images) ids.push((await graph(page.token, page.secret, `${page.id}/photos`, { form: form({ published: 'false' }, i) })).id);
    id = (await graph(page.token, page.secret, `${page.id}/feed`, { form: form({ message: text, ...Object.fromEntries(ids.map((x, n) => [`attached_media[${n}]`, JSON.stringify({ media_fbid: x })])) }) }, true)).id;
  }
  return { status: 'published', externalId: id, url: `https://www.facebook.com/${id}` };
}

// ——— Entrées communes ———
export async function listAccounts(ws: string, route: Route): Promise<SocialAccount[]> {
  if (route === 'buffer') return bufferAccounts(ws);
  return (await fbPages(ws)).map((p) => ({ route, network: 'facebook' as const, externalId: p.id, orgId: null, name: p.name, handle: null, url: p.link, avatar: null, blocked: null }));
}
export async function sendSocial(ws: string, a: SocialAccount, title: string, text: string, images: SocialImage[], cache: MediaCache, saveCache: (c: MediaCache) => Promise<void>) {
  if (!images.length) throw new SocialError('Aucune image à publier.', 'final');
  if (images.some(isVideo) && images.length > 1) throw new SocialError('Une vidéo se publie seule.', 'final');
  if (images.some(isVideo) && a.route !== 'buffer') throw new SocialError('Les vidéos passent par Buffer : choisissez le compte Buffer pour ce réseau.', 'final');
  return a.route === 'buffer' ? sendBuffer(ws, a, title, text, images, cache, saveCache) : sendFacebook(ws, a, text, images);
}
