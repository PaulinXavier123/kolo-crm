'use client';
import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { api, ApiError } from '@/lib/api';
import { apiUrl, BASE, credentials } from '@/lib/site';
import { Badge, Button, Card, Drawer, Label, Skeleton, Tabs, Textarea, useToast } from '@/components/ui';

export type Target = { id: string; network: string; status: string; run_at: string; error: string | null; external_url: string | null; published_at: string | null; account_name: string };
export type SocialPost = { id: string; ref: string; scheduledAt: string; title: string; caption: string; networks: string[]; imagesExpected: number; manualDone: boolean;
  manual?: boolean; rubrique?: string | null; theme?: string | null; page?: string | null; audit?: boolean;
  images: ({ kind: 'url'; path: string } | { kind: 'video'; path: string; poster: string } | { kind: 'file'; n: number; mime?: string })[]; targets: Target[]; texts: Record<string, string>; problems: Record<string, string | null> };
type Account = { route: string; externalId: string; name: string; handle: string | null; url: string | null; avatar: string | null };
type Row = { network: string; label: string; account: Account | null };
type Candidate = Account & { network: string; blocked: string | null; brand: boolean };

export const LABEL: Record<string, string> = { facebook: 'Facebook', instagram: 'Instagram', linkedin: 'LinkedIn', tiktok: 'TikTok' };
const STATUS: Record<string, { text: string; t: 'sauge' | 'rose' | 'lavande' | 'mist' }> = {
  scheduled: { text: 'Programmée', t: 'lavande' }, sending: { text: 'Envoi en cours', t: 'lavande' }, processing: { text: 'Envoi en cours', t: 'lavande' },
  published: { text: 'Publiée', t: 'sauge' }, failed: { text: 'Échec', t: 'rose' }, missed: { text: 'Non envoyée', t: 'rose' }, uncertain: { text: 'À vérifier', t: 'rose' } };
export const quand = (d: string) => new Date(d).toLocaleString('fr-FR', { timeZone: 'Africa/Abidjan', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
export const pretes = (p: SocialPost) => p.networks.filter((n) => p.problems[n] === null);

export function useRun() {
  const toast = useToast(); const [busy, setBusy] = useState(false);
  const run = async (fn: () => Promise<unknown>) => { setBusy(true); try { await fn(); } catch (e) { toast(e instanceof ApiError ? e.message : 'L’opération a échoué. Réessayez.', 'error'); } finally { setBusy(false); } };
  return { run, busy, toast };
}

/** Comptes de l'entreprise sur lesquels le CRM a le droit de publier. Chacun est confirmé à la main. */
export function Comptes({ canLink }: { canLink: boolean }) {
  const qc = useQueryClient(); const { run, busy, toast } = useRun(); const [open, setOpen] = useState<Row | null>(null); const [autre, setAutre] = useState<string | null>(null);
  const { data } = useQuery({ queryKey: ['social-accounts'], queryFn: () => api<Row[]>('/social/accounts') });
  const cand = useQuery({ queryKey: ['social-candidates'], enabled: !!open, staleTime: 0, queryFn: () => api<{ configured: string[]; accounts: Candidate[]; errors: string[]; brand: string }>('/social/candidates') });
  const refresh = () => { qc.invalidateQueries({ queryKey: ['social-accounts'] }); qc.invalidateQueries({ queryKey: ['social-posts'] }); };
  const n = data?.filter((r) => r.account).length ?? 0;
  const list = cand.data?.accounts.filter((a) => a.network === open?.network) ?? [];
  return <Card className="mb-6" title={`Comptes reliés (${n} sur 4)`}>
    <p className="mb-3 text-sm text-muted">Le CRM publie uniquement sur les comptes confirmés ici. Les profils personnels LinkedIn et Instagram sont refusés.</p>
    {!data ? <Skeleton className="h-24" /> : <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{data.map((r) => <li key={r.network} className="flex flex-col gap-2 rounded-xl border border-line p-3 text-sm">
      <div className="flex items-center justify-between gap-2"><strong>{r.label}</strong><Badge t={r.account ? 'sauge' : 'mist'}>{r.account ? 'Relié' : 'À relier'}</Badge></div>
      <p className="min-w-0 flex-1 break-words">{r.account ? (r.account.url ? <a className="underline" href={r.account.url} target="_blank" rel="noopener noreferrer">{r.account.name}</a> : r.account.name) : <span className="text-muted">Aucun compte</span>}</p>
      {canLink && <Button size="sm" variant="ghost" onClick={() => { setAutre(null); setOpen(r); }}>{r.account ? 'Changer' : 'Choisir le compte'}</Button>}
    </li>)}</ul>}
    <Drawer open={!!open} onClose={() => setOpen(null)} title={`Compte ${open?.label ?? ''} à utiliser`}>{open && <div className="space-y-4 text-sm">
      {cand.isFetching && <Skeleton className="h-24" />}
      {cand.isError && <p className="rounded-xl bg-rose p-3">{(cand.error as Error).message}</p>}
      {!cand.isFetching && cand.data && <>
        {cand.data.errors.map((e) => <p key={e} className="rounded-xl bg-rose p-3">{e}</p>)}
        {open.network === 'facebook' && !list.length && !cand.data.errors.length && <EtapesFacebook brand={cand.data.brand} />}
        {open.network !== 'facebook' && !cand.data.configured.includes('buffer') && <div className="space-y-2 rounded-xl bg-lavande p-4"><p className="font-semibold">Aucun outil de publication n’est encore connecté.</p>
          <ol className="list-decimal space-y-1 pl-5"><li>Créez un compte sur buffer.com et reliez-y le compte {open.label} de {cand.data.brand}.</li><li>Dans Buffer : Settings → API → créez une clé.</li><li>Collez cette clé dans <Link className="underline" href="/integrations/">Intégrations</Link>, ligne « Buffer ».</li><li>Revenez ici : le compte apparaîtra.</li></ol></div>}
        {open.network !== 'facebook' && cand.data.configured.includes('buffer') && !list.length && !cand.data.errors.length && <p className="rounded-xl bg-mist p-3">Aucun compte {open.label} trouvé. Reliez-le dans Buffer, puis rouvrez cette fenêtre.</p>}
        <ul className="space-y-3">{list.map((a) => { const k = `${a.route}:${a.externalId}`; const actuel = open.account?.externalId === a.externalId; return <li key={k} className="space-y-2 rounded-xl border border-line p-4">
          <div className="flex items-start justify-between gap-3"><div className="min-w-0"><p className="font-semibold">{a.name}</p><p className="break-all text-muted">{a.url ?? a.handle}</p><p className="text-xs text-muted">{a.route === 'buffer' ? 'Par Buffer' : 'Page Facebook en direct'}</p></div>{actuel && <Badge t="sauge">Utilisé</Badge>}</div>
          {a.blocked ? <p className="rounded-lg bg-rose px-3 py-2">{a.blocked}</p> : !a.brand && !actuel && <label className="flex items-start gap-2 rounded-lg bg-rose px-3 py-2"><input type="checkbox" className="mt-1" checked={autre === k} onChange={(e) => setAutre(e.target.checked ? k : null)} /><span>Ce compte ne porte pas le nom de {cand.data!.brand}. Je confirme que ce n’est pas un compte personnel.</span></label>}
          {!a.blocked && !actuel && <Button size="sm" disabled={busy || (!a.brand && autre !== k)} onClick={() => run(async () => { await api(`/social/accounts/${open.network}`, { method: 'PUT', body: { route: a.route, externalId: a.externalId, confirmOther: autre === k } }); refresh(); setOpen(null); toast(`${open.label} : ${a.name} confirmé.`); })}>C’est le bon compte</Button>}
        </li>; })}</ul>
        {open.account && <Button size="sm" variant="danger" disabled={busy} onClick={() => run(async () => { if (!window.confirm(`Retirer le compte ${open.label} ? Ses publications programmées seront annulées.`)) return; await api(`/social/accounts/${open.network}`, { method: 'DELETE' }); refresh(); setOpen(null); toast('Compte retiré.'); })}>Retirer ce compte</Button>}
      </>}
    </div>}</Drawer>
  </Card>;
}

/** Facebook passe directement par Meta, avec l'application déjà utilisée pour WhatsApp. */
function EtapesFacebook({ brand }: { brand: string }) {
  return <div className="space-y-2 rounded-xl bg-lavande p-4"><p className="font-semibold">Relier la Page Facebook par Meta (gratuit)</p>
    <ol className="list-decimal space-y-2 pl-5">
      <li>Ouvrez <a className="underline" href="https://business.facebook.com/latest/settings/system_users" target="_blank" rel="noopener noreferrer">Meta Business → Paramètres → Utilisateurs système</a>, puis choisissez celui de WhatsApp.</li>
      <li>Bouton « Attribuer des éléments » → Pages → {brand} → activez l’accès au contenu, puis enregistrez.</li>
      <li>Bouton « Générer un jeton » → l’application de WhatsApp → expiration « Jamais ».</li>
      <li>Cochez <b>pages_show_list</b>, <b>pages_read_engagement</b>, <b>pages_manage_posts</b> et <b>business_management</b>, puis copiez le jeton.</li>
      <li>Dans <Link className="underline" href="/integrations/">Intégrations</Link>, ligne « Page Facebook en direct », collez le jeton, enregistrez puis testez.</li>
      <li>Revenez ici et confirmez la Page.</li>
    </ol>
    <p className="text-muted">Ne changez pas le jeton de WhatsApp : celui-ci s’ajoute, il ne le remplace pas.</p></div>;
}

/** État de chaque réseau pour une publication, avec la marche à suivre en cas de souci. */
export function Etats({ p, onChange }: { p: SocialPost; onChange: (p: SocialPost) => void }) {
  const { run, busy, toast } = useRun();
  if (!p.targets.length) return null;
  const agir = (t: Target, action: 'retry' | 'online', msg: string) => run(async () => { onChange(await api<SocialPost>(`/social/targets/${t.id}/${action}`, { method: 'POST' })); toast(msg); });
  return <ul className="space-y-1.5 rounded-xl bg-mist p-3 text-sm">{p.targets.map((t) => <li key={t.id} className="flex flex-wrap items-center gap-x-3 gap-y-1">
    <strong className="w-20">{LABEL[t.network]}</strong><Badge t={STATUS[t.status]?.t}>{STATUS[t.status]?.text ?? t.status}</Badge>
    <span className="text-muted">{t.status === 'published' ? `le ${quand(t.published_at!)} · ` : t.status === 'scheduled' ? `le ${quand(t.run_at)} · ` : ''}{t.account_name}</span>
    {t.external_url && t.status === 'published' && <a className="underline" href={t.external_url} target="_blank" rel="noopener noreferrer">Voir en ligne</a>}
    {['failed', 'missed'].includes(t.status) && <Button size="sm" variant="ghost" disabled={busy} onClick={() => agir(t, 'retry', 'Nouvel envoi lancé.')}>Réessayer maintenant</Button>}
    {t.status === 'uncertain' && <><Button size="sm" variant="ghost" disabled={busy} onClick={() => agir(t, 'online', 'Notée comme publiée.')}>Elle est en ligne</Button><Button size="sm" variant="ghost" disabled={busy} onClick={() => { if (window.confirm(`Avez-vous vérifié sur ${LABEL[t.network]} que la publication n’y est pas ? Sinon elle paraîtra deux fois.`)) agir(t, 'retry', 'Nouvel envoi lancé.'); }}>Pas en ligne, renvoyer</Button></>}
    {t.error && t.status !== 'published' && <span className="basis-full text-xs text-danger">{t.error}</span>}
  </li>)}</ul>;
}

/** Image déposée dans le CRM : lue avec la session courante. */
export function Vignette({ src, prive }: { src: string; prive: boolean }) {
  const [url, setUrl] = useState(prive ? '' : src);
  useEffect(() => { if (!prive) { setUrl(src); return; } let u = ''; let on = true; fetch(src, { credentials }).then((r) => (r.ok ? r.blob() : Promise.reject())).then((b) => { if (on) { u = URL.createObjectURL(b); setUrl(u); } }).catch(() => {}); return () => { on = false; if (u) URL.revokeObjectURL(u); }; }, [src, prive]);
  return url ? <img src={url} alt="" className="h-24 w-24 rounded-lg border border-line object-cover" /> : <Skeleton className="h-24 w-24 rounded-lg" />;
}

/** Vidéo déposée dans le CRM : téléchargée seulement quand on demande à la voir (elle peut peser plusieurs dizaines de Mo). */
export function VideoPrive({ src, grand = false }: { src: string; grand?: boolean }) {
  const [url, setUrl] = useState(''); const [etat, setEtat] = useState<'' | 'charge' | 'erreur'>('');
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);
  const voir = () => { setEtat('charge'); fetch(src, { credentials }).then((r) => (r.ok ? r.blob() : Promise.reject())).then((b) => { setUrl(URL.createObjectURL(b)); setEtat(''); }).catch(() => setEtat('erreur')); };
  if (url) return <video controls playsInline autoPlay src={url} className={grand ? 'max-h-[60vh] rounded-xl bg-ink' : 'w-full max-w-[220px] rounded-xl bg-ink'} />;
  return <button type="button" onClick={voir} disabled={etat === 'charge'} className={`flex items-center justify-center rounded-xl bg-ink text-sm font-semibold text-white ${grand ? 'h-64 w-44' : 'h-40 w-28'}`}>
    {etat === 'charge' ? 'Chargement…' : etat === 'erreur' ? 'Réessayer' : '▶ Voir la vidéo'}</button>;
}
export const estVideo = (i: SocialPost['images'][number]) => i.kind === 'video' || (i.kind === 'file' && !!i.mime?.startsWith('video/'));

/** Les réseaux attendent du JPEG : toute image choisie est convertie, et réduite si elle est très grande. */
export async function enJpeg(f: File): Promise<Blob> {
  const img = await createImageBitmap(f); const k = Math.min(1, 1440 / img.width, 1800 / img.height);
  const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
  const x = c.getContext('2d')!; x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
  return new Promise((ok, ko) => c.toBlob((b) => (b ? ok(b) : ko(new Error('image'))), 'image/jpeg', 0.92));
}

export function Validation({ p, onClose, onChange }: { p: SocialPost; onClose: () => void; onChange: (p: SocialPost) => void }) {
  const { run, busy, toast } = useRun(); const qc = useQueryClient();
  const libres = p.networks.filter((n) => n in p.problems); const ok = pretes(p);
  const [choix, setChoix] = useState<string[]>(ok); const [apercu, setApercu] = useState(p.networks[0]); const [texte, setTexte] = useState(p.caption); const [avance, setAvance] = useState('');
  const cle = ok.join(); useEffect(() => setChoix(cle ? cle.split(',') : []), [cle]);
  const video = p.images.find((i) => i.kind === 'video'); const videoPrive = p.images.find((i) => i.kind === 'file' && i.mime?.startsWith('video/')); const fige = p.targets.length > 0; const passe = new Date(p.scheduledAt).getTime() < Date.now();
  const valider = (now: boolean) => run(async () => {
    const noms = choix.map((n) => LABEL[n]).join(', ');
    if (now && !window.confirm(`Publier tout de suite sur ${noms} ?`)) return;
    onChange(await api<SocialPost>(`/social/posts/${p.id}/validate`, { body: { networks: choix, now } }));
    toast(now ? 'Envoi lancé : résultat dans une à deux minutes.' : `Programmée le ${quand(p.scheduledAt)} sur ${noms}.`); onClose();
  });
  const deposer = (files: FileList | null) => run(async () => {
    const l = [...(files ?? [])].sort((a, b) => a.name.localeCompare(b.name, 'fr', { numeric: true })); if (!l.length) return;
    try { for (const [i, f] of l.entries()) { setAvance(`Image ${i + 1} sur ${l.length}…`); const fd = new FormData(); fd.append('file', await enJpeg(f), `${f.name.replace(/\.\w+$/, '')}.jpg`); await api(`/social/posts/${p.id}/images${i ? '' : '?reset=1'}`, { body: fd }); } toast(`${l.length} image(s) ajoutée(s).`); }
    finally { setAvance(''); await qc.invalidateQueries({ queryKey: ['social-posts'] }); }
  });
  return <div className="space-y-6 text-sm">
    <section><Label>{video || videoPrive ? '1. Vidéo' : `1. Images (${p.images.length} sur ${p.imagesExpected})`}</Label>
      {videoPrive?.kind === 'file' && <><VideoPrive grand src={apiUrl(`/api/v1/social/posts/${p.id}/images/${videoPrive.n}`)} /><p className="mt-2 text-xs text-muted">Regardez-la en entier, avec le son. Elle paraît en Reel sur Instagram et Facebook. Pour la remplacer, utilisez « Corriger ».</p></>}
      {video ? <><video controls playsInline preload="metadata" poster={`${BASE}/${video.poster}`} src={`${BASE}/${video.path}`} className="max-h-[60vh] rounded-xl bg-ink" /><p className="mt-2 text-xs text-muted">Regardez-la en entier, avec le son. Elle paraît en Reel sur Instagram et Facebook.</p></> : videoPrive ? null : <div className="flex flex-wrap gap-2">{p.images.map((i, n) => <Vignette key={i.kind === 'file' ? `f${n}` : i.path} prive={i.kind === 'file'} src={i.kind === 'file' ? apiUrl(`/api/v1/social/posts/${p.id}/images/${i.n}`) : `${BASE}/${i.path}`} />)}</div>}
      {!fige && !video && !videoPrive && <label className="mt-3 block rounded-xl border border-dashed border-line p-3">
        <span className="block">{p.images.length < p.imagesExpected ? `Carrousel : choisissez ses ${p.imagesExpected} images en une fois, la couverture comprise. Elles se rangent dans l’ordre de leur nom.` : 'Remplacer les images (facultatif)'}</span>
        <input type="file" accept="image/*" multiple disabled={busy} className="mt-2 block w-full text-xs" onChange={(e) => { deposer(e.target.files); e.target.value = ''; }} />{avance && <span className="mt-1 block text-muted" aria-live="polite">{avance}</span>}</label>}
    </section>
    <section><Label>2. Texte</Label>
      {!fige && <><Textarea rows={7} value={texte} onChange={(e) => setTexte(e.target.value)} />
        {texte.trim() !== p.caption && <Button size="sm" className="mt-2" disabled={busy || !texte.trim()} onClick={() => run(async () => { onChange(await api<SocialPost>(`/social/posts/${p.id}`, { method: 'PATCH', body: { caption: texte } })); toast('Texte enregistré.'); })}>Enregistrer le texte</Button>}</>}
      <div className="mt-3"><Tabs tabs={p.networks.map((n) => ({ key: n, label: LABEL[n] }))} value={apercu} onChange={setApercu} /><p className="whitespace-pre-line break-words rounded-xl bg-mist p-3">{p.texts[apercu]}</p></div>
      {p.networks.includes('tiktok') && <p className="mt-2 text-xs text-muted">Sur TikTok, la mention « Contenu promotionnel » est ajoutée : TikTok l’exige quand on présente sa propre entreprise.</p>}
    </section>
    {!!libres.length && <section><Label>3. Réseaux</Label>
      <ul className="space-y-2">{libres.map((n) => <li key={n}><label className="flex items-start gap-2"><input type="checkbox" className="mt-1" disabled={!!p.problems[n]} checked={choix.includes(n)} onChange={(e) => setChoix(e.target.checked ? [...choix, n] : choix.filter((x) => x !== n))} /><span>{LABEL[n]}{p.problems[n] && <span className="block text-xs text-danger">{p.problems[n]}</span>}</span></label></li>)}</ul></section>}
    {!!libres.length && <section className="space-y-2 border-t border-line pt-4">
      {texte.trim() !== p.caption && !fige && <p className="text-danger">Enregistrez d’abord le texte modifié.</p>}
      {passe && <p>L’heure prévue ({quand(p.scheduledAt)}) est passée.</p>}
      <div className="flex flex-wrap gap-2">
        {!passe && <Button disabled={busy || !choix.length || (!fige && texte.trim() !== p.caption)} onClick={() => valider(false)}>Valider pour le {quand(p.scheduledAt)}</Button>}
        <Button variant="ghost" disabled={busy || !choix.length || (!fige && texte.trim() !== p.caption)} onClick={() => valider(true)}>Publier maintenant</Button></div></section>}
  </div>;
}
