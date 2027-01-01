import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { one, q, tx } from '../lib/db.js';
import { config } from '../lib/config.js';
import { requirePerm, ctxOf } from '../lib/context.js';
import { badRequest, conflict, notFound } from '../lib/errors.js';
import { audit } from '../lib/audit.js';
import { fetchWithTimeout } from '../lib/http.js';
import { notify } from './notify.js';
import { ALLOWED, readBlob, storeFile } from './files.js';
import { sendEmail } from '../providers/email.js';
import { checkBuffer, cut, listAccounts, NETWORKS, sendSocial, SocialError, type Network, type SocialAccount, type SocialImage } from '../providers/social.js';

// Calendrier éditorial → réseaux sociaux de l'entreprise.
// Règles : rien ne part sans validation ; chaque réseau publie uniquement sur le compte confirmé à la main ;
// un envoi dont la réponse s'est perdue n'est jamais relancé tout seul (risque de doublon) : il passe « à vérifier ».
export const NETWORK_LABEL: Record<Network, string> = { facebook: 'Facebook', instagram: 'Instagram', linkedin: 'LinkedIn', tiktok: 'TikTok' };
const LIMITS: Record<Network, { text: number; images: number }> = { facebook: { text: 5000, images: 10 }, instagram: { text: 2200, images: 10 }, linkedin: { text: 3000, images: 9 }, tiktok: { text: 4000, images: 35 } };
const WHATSAPP = '2250749623233';
const LATE_HOURS = 6;         // au-delà, une publication en retard n'est plus envoyée d'office
const MAX_ATTEMPTS = 5;
const MAX_VIDEO = 95 * 1024 * 1024; // au-delà de 100 Mo, Buffer impose un envoi en plusieurs morceaux
const MAX_UPLOAD_VIDEO = 30 * 1024 * 1024; // vidéo déposée dans le CRM : rangée en base, d'où une limite plus basse
const SERIE = 'videos-services';     // une vidéo par service : la liste s'allonge au fil de la production

type Img = { kind: 'url'; path: string } | { kind: 'video'; path: string; poster: string } | { kind: 'file'; id: string; key: string; name: string; mime: string };

/** Date « 02/01/2027 » et heure « 18h30 » d'Abidjan (UTC toute l'année). */
export function abidjan(date: string, heure: string): Date {
  const d = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(date), h = /^(\d{1,2})h(\d{2})?$/.exec(heure);
  if (!d || !h) throw new Error(`Date illisible : ${date} ${heure}`);
  return new Date(Date.UTC(+d[3], +d[2] - 1, +d[1], +h[1], +(h[2] ?? 0)));
}
export const parseNetworks = (s: string): Network[] => NETWORKS.filter((n) => s.toLowerCase().includes(n));

/** Texte publié sur un réseau. Le lien n'est cliquable que sur Facebook et LinkedIn ; ailleurs on renvoie au lien en bio. */
export function socialText(p: { caption: string; page: string | null; audit: boolean }, net: Network): string {
  if (net !== 'facebook' && net !== 'linkedin') return `${p.caption}\n\nLien en bio.`;
  const page = p.page ? `${config.APP_URL}/p/${encodeURIComponent(p.page)}/?utm_source=${net}` : null;
  const wa = p.audit ? `Écrire AUDIT sur WhatsApp : https://wa.me/${WHATSAPP}?text=${encodeURIComponent(`AUDIT (vu sur ${NETWORK_LABEL[net]})`)}` : null;
  const tail = wa && page ? `${wa}\nOu : ${page}` : wa ?? page;
  return tail ? `${p.caption}\n\n${tail}` : p.caption;
}
/** Instagram compte chaque retour à la ligne pour deux caractères. */
export const textLength = (s: string, net: Network) => s.length + (net === 'instagram' ? (s.match(/\n/g)?.length ?? 0) : 0);

const plain = (s: string | null | undefined) => (s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
/** Le nom, l'identifiant ou l'adresse du compte contient-il le nom de l'entreprise ? Sinon, une confirmation supplémentaire est demandée. */
export function matchesBrand(workspace: string, a: Pick<SocialAccount, 'name' | 'handle' | 'url'>): boolean {
  const brand = plain(workspace.split(/\s+/).find((w) => plain(w).length >= 3) ?? workspace);
  return !!brand && [a.name, a.handle, a.url].some((x) => plain(x).includes(brand));
}

/** Ce qui empêche d'envoyer une publication sur un réseau, ou null si tout est prêt. */
export function problem(p: { caption: string; page: string | null; audit: boolean; images: unknown[]; images_expected: number }, net: Network, hasAccount: boolean): string | null {
  if (!hasAccount) return `Compte ${NETWORK_LABEL[net]} pas encore relié.`;
  if (!p.images.length) return 'Aucune image.';
  if (p.images.length < p.images_expected && !p.images.some((i: any) => i.mime?.startsWith?.('video/'))) return `Carrousel incomplet : ${p.images.length} image${p.images.length > 1 ? 's' : ''} sur ${p.images_expected}.`;
  if (p.images.length > LIMITS[net].images) return `${NETWORK_LABEL[net]} accepte ${LIMITS[net].images} images au maximum.`;
  const n = textLength(socialText(p, net), net);
  if (n > LIMITS[net].text) return `Texte trop long pour ${NETWORK_LABEL[net]} : ${n} caractères sur ${LIMITS[net].text}.`;
  return null;
}

const MOIS = z.string().regex(/^(20\d{2}-(0[1-9]|1[0-2])|videos-services|rubriques|manuel)$/);
const MANUEL = 'calendrier:manuel';  // publications ajoutées à la main dans le CRM
const calSchema = z.object({ publications: z.array(z.object({ n: z.number().int(), date: z.string(), heure: z.string(), plateformes: z.string(), hook: z.string().max(500), legende: z.string().max(5000),
  page: z.string().max(200).nullish(), audit: z.boolean().default(false), img: z.string().regex(/^calendrier\/[\w-]+\/[\w.-]+$/), video: z.string().regex(/^calendrier\/[\w-]+\/[\w.-]+\.mp4$/).nullish(), slides: z.number().int().min(1).max(20).nullish() })).max(200) });

/** Reprend un mois du calendrier publié avec l'interface. Sans effet sur les publications déjà reprises. */
async function importMonth(ws: string, mois: string) {
  const source = `calendrier:${mois}`;
  if (source === MANUEL) return;
  const n = await one<{ n: number }>('select count(*)::int as n from social_posts where workspace_id=$1 and source=$2', [ws, source]);
  if (n?.n && mois !== SERIE) return;
  const res = await fetchWithTimeout(`${config.APP_URL}/calendrier/${mois}/publications.json`, {}, 15_000);
  if (!res.ok) throw notFound('Calendrier de ce mois');
  const cal = calSchema.parse(await res.json());
  for (const p of cal.publications)
    await q(`insert into social_posts (workspace_id, source, source_ref, scheduled_at, title, caption, page, audit, networks, images, images_expected)
      values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) on conflict (workspace_id, source, source_ref) do nothing`,
      [ws, source, String(p.n), abidjan(p.date, p.heure), p.hook, p.legende, p.page ?? null, p.audit, parseNetworks(p.plateformes), JSON.stringify([p.video ? { kind: 'video', path: p.video, poster: p.img } : { kind: 'url', path: p.img }]), p.slides ?? 1]);
}

const accountsOf = async (ws: string) => new Map((await q<any>('select * from social_accounts where workspace_id=$1', [ws])).map((a) => [a.network as Network, a]));
const toAccount = (r: any): SocialAccount => ({ route: r.route, network: r.network, externalId: r.external_id, orgId: r.org_id, name: r.name, handle: r.handle, url: r.url, avatar: r.avatar, blocked: null });

async function view(ws: string, posts: any[]) {
  const accounts = await accountsOf(ws);
  const targets = posts.length ? await q<any>(`select id, post_id, network, status, run_at, error, external_url, published_at, account->>'name' as account_name from social_targets where post_id = any($1::uuid[]) order by network`, [posts.map((p) => p.id)]) : [];
  return posts.map((p) => {
    const t = targets.filter((x) => x.post_id === p.id);
    return { id: p.id, ref: p.source_ref, scheduledAt: p.scheduled_at, title: p.title, caption: p.caption, networks: p.networks, imagesExpected: p.images_expected, manualDone: p.manual_done,
      manual: p.source === MANUEL, rubrique: p.rubrique, theme: p.theme, page: p.page, audit: p.audit,
      images: p.images.map((i: Img, n: number) => (i.kind === 'file' ? { kind: 'file', n, mime: i.mime } : i)),
      targets: t.map(({ post_id: _, ...x }) => x),
      texts: Object.fromEntries((p.networks as Network[]).map((n) => [n, socialText(p, n)])),
      problems: Object.fromEntries((p.networks as Network[]).filter((n) => !t.some((x) => x.network === n)).map((n) => [n, problem(p, n, accounts.has(n))])) };
  });
}
async function loadPost(ws: string, id: string) {
  const p = await one<any>('select * from social_posts where id=$1 and workspace_id=$2', [z.string().uuid().parse(id), ws]);
  if (!p) throw notFound('Publication'); return p;
}
async function assertEditable(id: string) {
  if (await one('select 1 from social_targets where post_id=$1 limit 1', [id])) throw conflict('Cette publication est déjà validée : annulez d’abord la programmation pour la modifier.');
}

export async function socialRoutes(app: FastifyInstance) {
  app.get('/api/v1/social/accounts', { preHandler: requirePerm('marketing', 'read') }, async (req) => {
    const acc = await accountsOf(ctxOf(req).workspaceId);
    return NETWORKS.map((n) => { const a = acc.get(n); return { network: n, label: NETWORK_LABEL[n], account: a ? { route: a.route, externalId: a.external_id, name: a.name, handle: a.handle, url: a.url, avatar: a.avatar, confirmedAt: a.confirmed_at } : null }; });
  });
  // Comptes trouvés dans les connecteurs enregistrés. Aucun n'est utilisé tant qu'il n'a pas été confirmé.
  app.get('/api/v1/social/candidates', { preHandler: requirePerm('integrations', 'read') }, async (req) => {
    const ws = ctxOf(req).workspaceId; const w = await one<any>('select name from workspaces where id=$1', [ws]);
    const conf = await q<any>(`select provider from integrations where workspace_id=$1 and provider in ('buffer','facebook_page') and config_encrypted is not null and status <> 'disabled'`, [ws]);
    const errors: string[] = []; const accounts: (SocialAccount & { brand: boolean })[] = [];
    for (const c of conf) try { accounts.push(...(await listAccounts(ws, c.provider)).map((a) => ({ ...a, brand: matchesBrand(w.name, a) }))); } catch (e: any) { errors.push(String(e.message)); }
    return { configured: conf.map((c) => c.provider), accounts, errors, brand: w.name };
  });
  app.put('/api/v1/social/accounts/:network', { preHandler: requirePerm('integrations', 'update') }, async (req) => {
    const ctx = ctxOf(req); const network = z.enum(NETWORKS).parse((req.params as any).network);
    const b = z.object({ route: z.enum(['buffer', 'facebook_page']), externalId: z.string().min(1).max(200), confirmOther: z.boolean().default(false) }).parse(req.body);
    const a = (await listAccounts(ctx.workspaceId, b.route).catch((e) => { throw badRequest(e.message); })).find((x) => x.externalId === b.externalId && x.network === network);
    if (!a) throw notFound('Compte'); if (a.blocked) throw badRequest(a.blocked);
    const w = await one<any>('select name from workspaces where id=$1', [ctx.workspaceId]);
    if (!matchesBrand(w.name, a) && !b.confirmOther) throw badRequest(`Le compte « ${a.name} » ne porte pas le nom de ${w.name}. Vérifiez qu’il ne s’agit pas d’un compte personnel.`);
    await q(`insert into social_accounts (workspace_id, network, route, external_id, org_id, name, handle, url, avatar, confirmed_by) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
      on conflict (workspace_id, network) do update set route=excluded.route, external_id=excluded.external_id, org_id=excluded.org_id, name=excluded.name, handle=excluded.handle, url=excluded.url, avatar=excluded.avatar, confirmed_by=excluded.confirmed_by, confirmed_at=now()`,
      [ctx.workspaceId, network, a.route, a.externalId, a.orgId, a.name, a.handle, a.url, a.avatar, ctx.userId]);
    // Les envois encore en attente suivent le nouveau compte confirmé.
    await q(`update social_targets set account=$3, updated_at=now() where workspace_id=$1 and network=$2 and status='scheduled'`, [ctx.workspaceId, network, JSON.stringify(a)]);
    await audit({ workspaceId: ctx.workspaceId, actorId: ctx.userId, action: 'social.account.confirm', entity: 'social_accounts', entityId: network, ip: req.ip, metadata: { name: a.name, route: a.route, url: a.url } });
    return { ok: true };
  });
  app.delete('/api/v1/social/accounts/:network', { preHandler: requirePerm('integrations', 'update') }, async (req) => {
    const ctx = ctxOf(req); const network = z.enum(NETWORKS).parse((req.params as any).network);
    await q(`delete from social_targets where workspace_id=$1 and network=$2 and status='scheduled'`, [ctx.workspaceId, network]);
    await q('delete from social_accounts where workspace_id=$1 and network=$2', [ctx.workspaceId, network]);
    await audit({ workspaceId: ctx.workspaceId, actorId: ctx.userId, action: 'social.account.remove', entity: 'social_accounts', entityId: network, ip: req.ip });
    return { ok: true };
  });

  app.get('/api/v1/social/posts', { preHandler: requirePerm('marketing', 'read') }, async (req) => {
    const ws = ctxOf(req).workspaceId; const { mois } = z.object({ mois: MOIS }).parse(req.query);
    await importMonth(ws, mois);
    return view(ws, await q('select * from social_posts where workspace_id=$1 and source=$2 order by scheduled_at', [ws, `calendrier:${mois}`]));
  });
  // Publication ajoutée à la main : champs libres, classée par rubrique et thématique. Rien ne part avant validation.
  const manualSchema = z.object({ title: z.string().trim().min(1).max(500), caption: z.string().trim().min(1).max(5000), scheduledAt: z.coerce.date(),
    networks: z.array(z.enum(NETWORKS)).min(1).max(4), page: z.string().trim().max(200).regex(/^[\w-]*$/).nullish(), audit: z.boolean().default(false),
    rubrique: z.string().trim().max(80).nullish(), theme: z.string().trim().max(80).nullish(), imagesExpected: z.number().int().min(1).max(10).default(1) });
  app.get('/api/v1/social/pages', { preHandler: requirePerm('marketing', 'read') }, async (req) =>
    q(`select slug, title from landing_pages where workspace_id=$1 and status='published' order by title limit 200`, [ctxOf(req).workspaceId]));
  app.post('/api/v1/social/posts', { preHandler: requirePerm('marketing', 'create') }, async (req) => {
    const ctx = ctxOf(req); const b = manualSchema.parse(req.body);
    const p = await one<any>(`insert into social_posts (workspace_id, source, source_ref, scheduled_at, title, caption, page, audit, networks, images, images_expected, rubrique, theme)
      values ($1,$2,gen_random_uuid()::text,$3,$4,$5,$6,$7,$8,'[]',$9,$10,$11) returning *`,
      [ctx.workspaceId, MANUEL, b.scheduledAt, b.title, b.caption, b.page || null, b.audit, [...new Set(b.networks)], b.imagesExpected, b.rubrique || null, b.theme || null]);
    await audit({ workspaceId: ctx.workspaceId, actorId: ctx.userId, action: 'social.create', entity: 'social_posts', entityId: p.id, ip: req.ip });
    return (await view(ctx.workspaceId, [p]))[0];
  });
  app.patch('/api/v1/social/posts/:id', { preHandler: requirePerm('marketing', 'update') }, async (req) => {
    const ctx = ctxOf(req); const p = await loadPost(ctx.workspaceId, (req.params as any).id);
    const b = manualSchema.partial().extend({ manualDone: z.boolean().optional() }).parse(req.body);
    const libre = ['title', 'networks', 'page', 'audit', 'rubrique', 'theme', 'imagesExpected'].filter((k) => (b as any)[k] !== undefined);
    if (libre.length && p.source !== MANUEL) throw badRequest('Seules les publications ajoutées à la main se modifient entièrement.');
    if (b.caption !== undefined || b.scheduledAt || libre.length) await assertEditable(p.id);
    const set = (v: unknown) => (v === undefined ? null : v);
    await q(`update social_posts set caption=coalesce($2,caption), scheduled_at=coalesce($3,scheduled_at), manual_done=coalesce($4,manual_done), title=coalesce($5,title),
      networks=coalesce($6,networks), page=case when $7 then $8 else page end, audit=coalesce($9,audit), rubrique=case when $10 then $11 else rubrique end,
      theme=case when $12 then $13 else theme end, images_expected=coalesce($14,images_expected), updated_at=now() where id=$1`,
      [p.id, set(b.caption), set(b.scheduledAt), set(b.manualDone), set(b.title), b.networks ? [...new Set(b.networks)] : null, b.page !== undefined, b.page || null, set(b.audit),
        b.rubrique !== undefined, b.rubrique || null, b.theme !== undefined, b.theme || null, set(b.imagesExpected)]);
    return (await view(ctx.workspaceId, [await loadPost(ctx.workspaceId, p.id)]))[0];
  });
  app.delete('/api/v1/social/posts/:id', { preHandler: requirePerm('marketing', 'delete') }, async (req) => {
    const ctx = ctxOf(req); const p = await loadPost(ctx.workspaceId, (req.params as any).id);
    if (p.source !== MANUEL) throw badRequest('Seules les publications ajoutées à la main se suppriment.');
    await assertEditable(p.id);
    await q('delete from social_posts where id=$1', [p.id]);
    await audit({ workspaceId: ctx.workspaceId, actorId: ctx.userId, action: 'social.delete', entity: 'social_posts', entityId: p.id, ip: req.ip, metadata: { title: p.title } });
    return { ok: true };
  });
  // Images du carrousel, une par requête. reset=1 (première image) remplace les précédentes.
  // Une vidéo MP4 (publications ajoutées à la main) remplace toujours tout : une publication porte soit des images, soit une vidéo.
  app.post('/api/v1/social/posts/:id/images', { preHandler: requirePerm('marketing', 'update') }, async (req) => {
    const ctx = ctxOf(req); const p = await loadPost(ctx.workspaceId, (req.params as any).id); await assertEditable(p.id);
    if (p.images.some((i: Img) => i.kind === 'video')) throw badRequest('Cette publication est une vidéo : ses images ne se remplacent pas ici.');
    const f = await (req as any).file({ limits: { fileSize: MAX_UPLOAD_VIDEO + 1, files: 1 } }); if (!f) throw badRequest('Fichier manquant');
    const buf: Buffer = await f.toBuffer();
    const video = f.mimetype === 'video/mp4';
    if (video) {
      if (p.source !== MANUEL) throw badRequest('Les vidéos se déposent dans l’onglet « Ajouter et gérer moi-même ».');
      if (buf.length > MAX_UPLOAD_VIDEO) throw badRequest('Vidéo trop lourde : 30 Mo au maximum. Réduisez-la (export en 1080p) puis réessayez.');
      if (buf.subarray(4, 8).toString('latin1') !== 'ftyp') throw badRequest('La vidéo doit être au format MP4.');
    } else {
      if (buf.length > 15 * 1024 * 1024) throw badRequest('Image trop lourde : 15 Mo au maximum.');
      if (f.mimetype !== 'image/jpeg' || !ALLOWED['image/jpeg'](buf)) throw badRequest('L’image doit être au format JPEG.');
    }
    const actuelles: Img[] = p.images.filter((i: Img) => i.kind === 'file');
    if (!video && (req.query as any).reset !== '1' && actuelles.some((i: any) => i.mime?.startsWith('video/'))) throw badRequest('Cette publication porte une vidéo : choisissez des images à la place, en une fois.');
    const list: Img[] = video || (req.query as any).reset === '1' ? [] : actuelles;
    if (list.length >= 10) throw badRequest('10 images au maximum.');
    const row = await storeFile(ctx.workspaceId, ctx.userId, f.filename, video ? 'video/mp4' : 'image/jpeg', buf);
    const file = await one<any>('select storage_key from files where id=$1', [row.id]);
    list.push({ kind: 'file', id: row.id, key: file.storage_key, name: row.name, mime: video ? 'video/mp4' : 'image/jpeg' });
    await q(`update social_posts set images=$2, images_expected=case when $3 then 1 else images_expected end, media_cache=null, updated_at=now() where id=$1`, [p.id, JSON.stringify(list), video]);
    return { images: list.length, expected: video ? 1 : p.images_expected };
  });
  app.get('/api/v1/social/posts/:id/images/:n', { preHandler: requirePerm('marketing', 'read') }, async (req, rep) => {
    const p = await loadPost(ctxOf(req).workspaceId, (req.params as any).id); const i: Img | undefined = p.images[Number((req.params as any).n)];
    if (i?.kind !== 'file') throw notFound('Image');
    rep.header('content-type', i.mime).header('x-content-type-options', 'nosniff').header('cache-control', 'private, max-age=300');
    return readBlob(i.key);
  });

  app.post('/api/v1/social/posts/:id/validate', { preHandler: requirePerm('marketing', 'update') }, async (req) => {
    const ctx = ctxOf(req); const p = await loadPost(ctx.workspaceId, (req.params as any).id);
    const b = z.object({ networks: z.array(z.enum(NETWORKS)).min(1), now: z.boolean().default(false) }).parse(req.body);
    const nets = [...new Set(b.networks)].filter((n) => p.networks.includes(n)); if (!nets.length) throw badRequest('Ce réseau n’est pas prévu pour cette publication.');
    const runAt = b.now ? new Date() : new Date(p.scheduled_at);
    if (!b.now && runAt.getTime() < Date.now() - 60_000) throw badRequest('L’heure prévue est passée : choisissez « Publier maintenant » ou changez la date.');
    const accounts = await accountsOf(ctx.workspaceId);
    for (const n of nets) { const why = problem(p, n, accounts.has(n)); if (why) throw badRequest(`${NETWORK_LABEL[n]} : ${why}`); }
    await tx(async (c) => {
      for (const n of nets) {
        const r = await q(`insert into social_targets (workspace_id, post_id, network, body, account, run_at) values ($1,$2,$3,$4,$5,$6) on conflict (post_id, network) do nothing returning id`,
          [ctx.workspaceId, p.id, n, socialText(p, n), JSON.stringify(toAccount(accounts.get(n))), runAt], c);
        if (!r.length) throw conflict(`${NETWORK_LABEL[n]} : déjà programmée ou publiée.`);
      }
      await q('update social_posts set validated_by=$2, validated_at=now(), updated_at=now() where id=$1', [p.id, ctx.userId], c);
    });
    await audit({ workspaceId: ctx.workspaceId, actorId: ctx.userId, action: 'social.validate', entity: 'social_posts', entityId: p.id, ip: req.ip, metadata: { networks: nets, runAt: runAt.toISOString() } });
    return (await view(ctx.workspaceId, [p]))[0];
  });
  app.post('/api/v1/social/posts/:id/cancel', { preHandler: requirePerm('marketing', 'update') }, async (req) => {
    const ctx = ctxOf(req); const p = await loadPost(ctx.workspaceId, (req.params as any).id);
    const r = await q(`delete from social_targets where post_id=$1 and status in ('scheduled','missed','failed') returning network`, [p.id]);
    if (!r.length) throw conflict('Plus rien à annuler : l’envoi a déjà commencé.');
    await audit({ workspaceId: ctx.workspaceId, actorId: ctx.userId, action: 'social.cancel', entity: 'social_posts', entityId: p.id, ip: req.ip, metadata: { networks: r.map((x: any) => x.network) } });
    return (await view(ctx.workspaceId, [p]))[0];
  });
  // retry : relancer un échec. online / retry sur « à vérifier » : l'utilisateur a regardé son compte et tranche.
  app.post('/api/v1/social/targets/:id/:action', { preHandler: requirePerm('marketing', 'update') }, async (req) => {
    const ctx = ctxOf(req); const { id, action } = z.object({ id: z.string().uuid(), action: z.enum(['retry', 'online']) }).parse(req.params);
    const acc = action === 'retry' ? await one<any>(`select a.* from social_accounts a join social_targets t on t.workspace_id=a.workspace_id and t.network=a.network where t.id=$1 and t.workspace_id=$2`, [id, ctx.workspaceId]) : null;
    if (action === 'retry' && !acc) throw badRequest('Reliez d’abord le compte de ce réseau.');
    const r = action === 'retry'
      ? await one<any>(`update social_targets set status='scheduled', run_at=now(), attempts=0, error=null, external_id=null, external_url=null, account=$3, updated_at=now() where id=$1 and workspace_id=$2 and status in ('failed','missed','uncertain') returning post_id, network`, [id, ctx.workspaceId, JSON.stringify(toAccount(acc))])
      : await one<any>(`update social_targets set status='published', published_at=coalesce(started_at, now()), error=null, updated_at=now() where id=$1 and workspace_id=$2 and status='uncertain' returning post_id, network`, [id, ctx.workspaceId]);
    if (!r) throw conflict('Action impossible dans l’état actuel de cette publication.');
    await audit({ workspaceId: ctx.workspaceId, actorId: ctx.userId, action: `social.${action}`, entity: 'social_posts', entityId: r.post_id, ip: req.ip, metadata: { network: r.network } });
    return (await view(ctx.workspaceId, [await loadPost(ctx.workspaceId, r.post_id)]))[0];
  });
}

// ——— Envoi à l'heure prévue (appelé à chaque passage des tâches de fond) ———
async function loadImages(images: Img[]): Promise<SocialImage[]> {
  return Promise.all(images.map(async (i, n) => {
    if (i.kind === 'file') return { name: i.mime === 'video/mp4' ? 'video.mp4' : `image-${n + 1}.jpg`, mime: i.mime, data: await readBlob(i.key) };
    const res = await fetchWithTimeout(`${config.APP_URL}/${i.path}`, {}, i.kind === 'video' ? 60_000 : 20_000).catch(() => null);
    if (!res?.ok) throw new SocialError(i.kind === 'video' ? 'La vidéo n’a pas pu être lue.' : 'Le visuel n’a pas pu être lu.', 'retry');
    if (Number(res.headers.get('content-length') ?? 0) > MAX_VIDEO) throw new SocialError('Fichier trop lourd : 95 Mo au maximum.', 'final');
    const data = Buffer.from(await res.arrayBuffer());
    if (i.kind === 'video') {
      if (data.subarray(4, 8).toString('latin1') !== 'ftyp') throw new SocialError('La vidéo n’est pas un fichier MP4.', 'final');
      return { name: 'video.mp4', mime: 'video/mp4', data };
    }
    if (!ALLOWED['image/jpeg'](data)) throw new SocialError('Le visuel n’est pas un fichier JPEG.', 'final');
    return { name: `image-${n + 1}.jpg`, mime: 'image/jpeg', data };
  }));
}

async function alertOwner(t: any, title: string, text: string) {
  const p = await one<any>('select p.title, p.validated_by, u.email from social_posts p left join users u on u.id=p.validated_by where p.id=$1', [t.post_id]);
  if (!p?.validated_by) return;
  const line = `${cut(p.title, 120)} — ${text}`;
  await notify(t.workspace_id, p.validated_by, title, line, '/calendrier/');
  const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
  if (p.email) await sendEmail(t.workspace_id, { to: p.email, subject: title, html: `<p>Bonjour,</p><p>${esc(line)}</p><p><a href="${config.APP_URL}/calendrier/">Ouvrir le calendrier éditorial</a></p><p>— KOLO CRM</p>` }).catch((e) => console.error('[social] e-mail', e.message));
}
async function settle(t: any, status: string, f: { error?: string | null; externalId?: string | null; url?: string | null } = {}) {
  await q(`update social_targets set status=$2, error=$3, external_id=coalesce($4,external_id), external_url=coalesce($5,external_url), published_at=case when $2='published' then now() else published_at end, next_check_at=null, updated_at=now() where id=$1`, [t.id, status, f.error ?? null, f.externalId ?? null, f.url ?? null]);
  const net = NETWORK_LABEL[t.network as Network];
  if (status === 'failed') await alertOwner(t, `Échec de publication sur ${net}`, f.error ?? 'Raison inconnue.');
  if (status === 'uncertain') await alertOwner(t, `Publication à vérifier sur ${net}`, 'La confirmation s’est perdue. Regardez votre compte, puis indiquez dans le calendrier si la publication est en ligne.');
  if (status === 'missed') await alertOwner(t, `Publication non envoyée sur ${net}`, 'L’heure prévue est dépassée de plusieurs heures : rien n’est parti. Vous pouvez la relancer depuis le calendrier.');
  if (status === 'published') {
    const left = await one<any>(`select count(*)::int as n from social_targets where post_id=$1 and status <> 'published'`, [t.post_id]);
    const p = await one<any>('select title, validated_by from social_posts where id=$1', [t.post_id]);
    if (!left?.n && p?.validated_by) await notify(t.workspace_id, p.validated_by, 'Publication en ligne', p.title, '/calendrier/');
  }
}

async function send(t: any) {
  try {
    const p = await one<any>('select title, images, media_cache from social_posts where id=$1', [t.post_id]);
    const acc = await one<any>('select * from social_accounts where workspace_id=$1 and network=$2', [t.workspace_id, t.network]);
    const a = t.account as SocialAccount;
    // Dernier garde-fou : le compte visé doit être celui confirmé dans le CRM.
    if (!acc || acc.external_id !== a.externalId || acc.route !== a.route) throw new SocialError('Le compte prévu n’est plus celui confirmé pour ce réseau.', 'final');
    const r = await sendSocial(t.workspace_id, a, p.title, t.body, await loadImages(p.images), p.media_cache, async (c) => { await q('update social_posts set media_cache=$2 where id=$1', [t.post_id, c ? JSON.stringify(c) : null]); });
    if (r.status === 'published') return settle(t, 'published', { externalId: r.externalId, url: r.url });
    await q(`update social_targets set status='processing', external_id=$2, external_url=$3, error=null, next_check_at=now() + interval '20 seconds', updated_at=now() where id=$1`, [t.id, r.externalId, r.url]);
  } catch (e: any) {
    const kind = e instanceof SocialError ? e.kind : 'retry'; const msg = String(e.message).slice(0, 500);
    if (kind === 'uncertain') return settle(t, 'uncertain', { error: msg });
    if (kind === 'final' || t.attempts >= MAX_ATTEMPTS) return settle(t, 'failed', { error: msg });
    await q(`update social_targets set status='scheduled', error=$2, run_at=now() + make_interval(mins => $3), updated_at=now() where id=$1`, [t.id, msg, 2 ** t.attempts]);
  }
}

export async function socialTick(budgetMs = 40_000) {
  const until = Date.now() + budgetMs;
  for (const t of await q<any>(`update social_targets set status='missed', updated_at=now() where status='scheduled' and attempts=0 and run_at < now() - make_interval(hours => $1) returning *`, [LATE_HOURS])) await settle(t, 'missed');
  // Fonction coupée en plein envoi : on ne sait pas si c'est parti, donc pas de relance automatique.
  for (const t of await q<any>(`update social_targets set status='uncertain', updated_at=now() where status='sending' and started_at < now() - interval '10 minutes' returning *`)) await settle(t, 'uncertain');
  while (Date.now() < until) {
    const t = await one<any>(`update social_targets set status='sending', attempts=attempts+1, started_at=now(), updated_at=now()
      where id = (select id from social_targets where status='scheduled' and run_at <= now() order by run_at, network limit 1 for update skip locked) returning *`);
    if (!t) break;
    await send(t);
  }
  while (Date.now() < until) {
    // Suivi chez Buffer : toutes les 30 s au début, puis de plus en plus espacé (limite d'appels de la formule gratuite).
    const t = await one<any>(`update social_targets set next_check_at = now() + greatest(interval '30 seconds', (now() - started_at) / 4)
      where id = (select id from social_targets where status='processing' and next_check_at <= now() order by next_check_at limit 1 for update skip locked) returning *`);
    if (!t) break;
    try {
      const r = await checkBuffer(t.workspace_id, t.external_id);
      if (r.status !== 'processing') await settle(t, r.status, { error: r.error, url: r.url });
      else if (Date.now() - new Date(t.started_at).getTime() > 24 * 3600_000) await settle(t, 'uncertain', { error: 'Buffer n’a pas confirmé la publication après 24 heures.' });
    } catch (e: any) { console.error('[social] suivi', e.message); if (Date.now() - new Date(t.started_at).getTime() > 24 * 3600_000) await settle(t, 'uncertain', { error: String(e.message).slice(0, 300) }); }
  }
}
