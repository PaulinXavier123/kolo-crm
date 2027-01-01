'use client';
import { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { apiUrl, BASE, credentials } from '@/lib/site';
import { Badge, Button, Card, CardsSkeleton, Drawer, Input, Label, Select, Textarea } from '@/components/ui';
import { enJpeg, estVideo, Etats, LABEL, pretes, quand, useRun, Validation, VideoPrive, Vignette, type SocialPost } from './social';

const MAX_VIDEO = 30 * 1024 * 1024; // même limite que le serveur

// Onglet « Ajouter et gérer moi-même » : tout ce que fait l'assistant dans le calendrier, à la main.
// Ajouter une publication, ses visuels et sa légende, la classer, la programmer ou la publier, la corriger, la supprimer.
export const RUBRIQUES = ['Le regard stratégique', 'La marque en question', 'Les dessous du marketing', 'Le déclic business', 'Communication & influence', 'La question de la semaine', 'Parole de stratège', 'Vidéo de service', 'Visuel de l’offre', 'Étude de cas', 'Autre'];
export const THEMES = ['Attirer', 'Convaincre', 'Convertir', 'Fidéliser'];
const RESEAUX = ['instagram', 'facebook', 'linkedin', 'tiktok'];
const WA = '2250749623233';
const AUDIT = 'Audit gratuit ce mois-ci : 10 places, pour les 10 premières entreprises qui écrivent AUDIT sur WhatsApp.\n\nVotre marque, visible et rentable.';

const jour = (d: Date) => d.toLocaleDateString('fr-CA', { timeZone: 'Africa/Abidjan' });
const heure = (d: Date) => d.toLocaleTimeString('fr-FR', { timeZone: 'Africa/Abidjan', hour: '2-digit', minute: '2-digit' });
const moisDe = (d: string) => d.slice(0, 7);

type Form = { date: string; heure: string; rubrique: string; theme: string; title: string; caption: string; networks: string[]; page: string; audit: boolean; imagesExpected: number };

export function Manuel({ peut }: { peut: (d: string) => boolean }) {
  const qc = useQueryClient(); const { run, busy, toast } = useRun();
  const [edit, setEdit] = useState<SocialPost | 'nouveau' | null>(null);
  const [valide, setValide] = useState<string | null>(null);
  const [mois, setMois] = useState(''); const [rub, setRub] = useState(''); const [theme, setTheme] = useState(''); const [vue, setVue] = useState<'a-venir' | 'tout'>('a-venir');
  const { data, isLoading } = useQuery({ queryKey: ['social-posts', 'manuel'], queryFn: () => api<SocialPost[]>('/social/posts?mois=manuel') });
  const pages = useQuery({ queryKey: ['social-pages'], queryFn: () => api<{ slug: string; title: string }[]>('/social/pages'), staleTime: 300_000 });
  const maj = (p: SocialPost) => qc.setQueryData<SocialPost[]>(['social-posts', 'manuel'], (l) => (l?.some((x) => x.id === p.id) ? l.map((x) => (x.id === p.id ? p : x)) : [...(l ?? []), p].sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt))));
  const tous = data ?? [];
  const listeMois = [...new Set(tous.map((p) => moisDe(jour(new Date(p.scheduledAt)))))].sort();
  const maintenant = Date.now();
  const posts = useMemo(() => tous.filter((p) => (!mois || moisDe(jour(new Date(p.scheduledAt))) === mois) && (!rub || p.rubrique === rub) && (!theme || p.theme === theme)
    && (vue === 'tout' || new Date(p.scheduledAt).getTime() >= maintenant - 864e5 || p.targets.some((t) => t.status !== 'published'))), [tous, mois, rub, theme, vue, maintenant]);
  const enCours = valide ? tous.find((p) => p.id === valide) : undefined;

  const copier = (t: string, m: string) => navigator.clipboard.writeText(t).then(() => toast(m));
  const lien = (p: SocialPost, net: string) => (p.audit ? `https://wa.me/${WA}?text=${encodeURIComponent(`AUDIT (vu sur ${LABEL[net] ?? net})`)}` : p.page ? `${window.location.origin}${BASE}/p/${p.page}/?utm_source=${net}` : '');
  const telecharger = (p: SocialPost) => run(async () => {
    for (const [n, i] of p.images.entries()) {
      const url = i.kind === 'file' ? apiUrl(`/api/v1/social/posts/${p.id}/images/${i.n}`) : `${BASE}/${i.path}`;
      const r = await fetch(url, { credentials }); if (!r.ok) throw new Error('visuel');
      const a = document.createElement('a'); a.href = URL.createObjectURL(await r.blob()); a.download = `kolo-${jour(new Date(p.scheduledAt))}-${n + 1}.${estVideo(i) ? 'mp4' : 'jpg'}`; a.click(); URL.revokeObjectURL(a.href);
    }
  });
  const annuler = (p: SocialPost) => run(async () => { if (!window.confirm('Annuler les envois qui ne sont pas encore partis ?')) return; maj(await api<SocialPost>(`/social/posts/${p.id}/cancel`, { method: 'POST' })); toast('Envois annulés : vous pouvez corriger la publication.'); });
  const supprimer = (p: SocialPost) => run(async () => {
    if (!window.confirm(`Supprimer « ${p.title} » ? Elle disparaît du calendrier.`)) return;
    await api(`/social/posts/${p.id}`, { method: 'DELETE' }); qc.setQueryData<SocialPost[]>(['social-posts', 'manuel'], (l) => l?.filter((x) => x.id !== p.id)); toast('Publication supprimée.');
  });

  return <div>
    <Card className="mb-6">
      <div className="flex flex-wrap items-end gap-4">
        <label className="text-sm">Mois<Select value={mois} onChange={(e) => setMois(e.target.value)} className="mt-1 block"><option value="">Tous</option>{listeMois.map((m) => <option key={m} value={m}>{new Date(`${m}-15`).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })}</option>)}</Select></label>
        <label className="text-sm">Rubrique<Select value={rub} onChange={(e) => setRub(e.target.value)} className="mt-1 block"><option value="">Toutes</option>{RUBRIQUES.map((r) => <option key={r}>{r}</option>)}</Select></label>
        <label className="text-sm">Thématique<Select value={theme} onChange={(e) => setTheme(e.target.value)} className="mt-1 block"><option value="">Toutes</option>{THEMES.map((r) => <option key={r}>{r}</option>)}</Select></label>
        <label className="text-sm">Afficher<Select value={vue} onChange={(e) => setVue(e.target.value as typeof vue)} className="mt-1 block"><option value="a-venir">À venir</option><option value="tout">Tout</option></Select></label>
        {peut('marketing:create') && <Button className="ml-auto" onClick={() => setEdit('nouveau')}>Ajouter une publication</Button>}
      </div>
      <p className="mt-3 text-xs text-muted">Ajoutez le visuel et la légende, choisissez la date, la rubrique et les réseaux. Rien ne part tant que vous n’avez pas cliqué sur « Programmer » ou « Publier maintenant ».</p>
    </Card>

    {isLoading ? <CardsSkeleton /> : posts.length === 0 ? <Card><p className="text-sm">{tous.length ? 'Aucune publication pour ce filtre.' : 'Aucune publication ajoutée à la main pour le moment. Cliquez sur « Ajouter une publication ».'}</p></Card>
      : <div className="space-y-4">{posts.map((p) => { const d = new Date(p.scheduledAt); const envoi = p.targets.some((t) => ['scheduled', 'failed', 'missed'].includes(t.status)); const fige = p.targets.length > 0; const restant = Object.keys(p.problems).length > 0;
        return <Card key={p.id}>
          <div className="flex flex-col gap-4 md:flex-row">
            <div className="flex flex-wrap gap-2 md:w-[220px] md:self-start">{p.images.length ? p.images.slice(0, 4).map((i, n) => i.kind === 'file' && estVideo(i) ? <VideoPrive key={n} src={apiUrl(`/api/v1/social/posts/${p.id}/images/${i.n}`)} /> : <Vignette key={n} prive={i.kind === 'file'} src={i.kind === 'file' ? apiUrl(`/api/v1/social/posts/${p.id}/images/${i.n}`) : `${BASE}/${i.kind === 'video' ? i.poster : i.path}`} />)
              : <p className="rounded-xl bg-rose p-3 text-sm">Aucun visuel ni vidéo : ajoutez-les avec « Corriger ».</p>}</div>
            <div className="min-w-0 flex-1 space-y-2">
              <div className="flex flex-wrap items-center gap-2 text-sm"><strong>{d.toLocaleDateString('fr-FR', { timeZone: 'Africa/Abidjan', weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' })} · {heure(d)}</strong>
                {p.rubrique && <Badge t="lavande">{p.rubrique}</Badge>}{p.theme && <Badge t="sauge">{p.theme}</Badge>}{!fige && <Badge t="mist">Brouillon</Badge>}</div>
              <p className="font-semibold">{p.title}</p>
              <p className="text-sm text-muted">{p.networks.map((n) => LABEL[n]).join(', ')}{p.page ? ` · Mène vers : ${pages.data?.find((x) => x.slug === p.page)?.title ?? p.page}` : ''}{p.audit ? ' · Lien WhatsApp AUDIT' : ''}</p>
              <p className="line-clamp-6 whitespace-pre-line text-sm">{p.caption}</p>
              <Etats p={p} onChange={maj} />
              {!fige && restant && Object.entries(p.problems).filter(([, v]) => v).map(([n, v]) => <p key={n} className="text-xs text-danger">{LABEL[n]} : {v}</p>)}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                {peut('marketing:update') && restant && <Button size="sm" onClick={() => setValide(p.id)} disabled={!pretes(p).length}>{fige ? 'Ajouter un réseau' : 'Programmer ou publier'}</Button>}
                {peut('marketing:update') && !fige && <Button size="sm" variant="ghost" onClick={() => setEdit(p)}>Corriger</Button>}
                {peut('marketing:update') && envoi && <Button size="sm" variant="danger" disabled={busy} onClick={() => annuler(p)}>Annuler l’envoi pour corriger</Button>}
                {p.networks.map((n) => <Button key={n} size="sm" variant="ghost" onClick={() => copier(p.texts[n], `Légende copiée pour ${LABEL[n]}.`)}>Copier pour {LABEL[n]}</Button>)}
                {(p.audit || p.page) && <Button size="sm" variant="ghost" onClick={() => copier(lien(p, p.networks[0]), 'Lien copié.')}>Copier le lien</Button>}
                {p.images.length > 0 && <Button size="sm" variant="ghost" disabled={busy} onClick={() => telecharger(p)}>Télécharger {p.images.some(estVideo) ? 'la vidéo' : p.images.length > 1 ? 'les visuels' : 'le visuel'}</Button>}
                {peut('marketing:delete') && !fige && <Button size="sm" variant="ghost" className="ml-auto text-danger" disabled={busy} onClick={() => supprimer(p)}>Supprimer</Button>}
              </div>
            </div>
          </div>
        </Card>; })}</div>}

    <Drawer open={!!edit} onClose={() => setEdit(null)} title={edit === 'nouveau' ? 'Ajouter une publication' : 'Corriger la publication'} wide>
      {edit && <Formulaire key={edit === 'nouveau' ? 'n' : edit.id} p={edit === 'nouveau' ? null : edit} pages={pages.data ?? []} onDone={(p, suite) => { maj(p); setEdit(null); if (suite) setValide(p.id); }} />}
    </Drawer>
    <Drawer open={!!enCours} onClose={() => setValide(null)} title="Programmer ou publier" wide>{enCours && <Validation key={enCours.id} p={enCours} onClose={() => setValide(null)} onChange={maj} />}</Drawer>
  </div>;
}

function Formulaire({ p, pages, onDone }: { p: SocialPost | null; pages: { slug: string; title: string }[]; onDone: (p: SocialPost, suite: boolean) => void }) {
  const { run, busy, toast } = useRun(); const qc = useQueryClient();
  const demain = new Date(Date.now() + 864e5);
  const [f, setF] = useState<Form>(() => p ? { date: jour(new Date(p.scheduledAt)), heure: heure(new Date(p.scheduledAt)), rubrique: p.rubrique ?? '', theme: p.theme ?? '', title: p.title, caption: p.caption, networks: p.networks, page: p.page ?? '', audit: !!p.audit, imagesExpected: p.imagesExpected }
    : { date: jour(demain), heure: '07:00', rubrique: '', theme: 'Attirer', title: '', caption: '', networks: ['instagram', 'facebook', 'linkedin'], page: '', audit: true, imagesExpected: 1 });
  const [fichiers, setFichiers] = useState<File[]>([]); const [avance, setAvance] = useState('');
  const videoChoisie = fichiers.find((x) => x.type.startsWith('video/') || /\.mp4$/i.test(x.name));
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setF((x) => ({ ...x, [k]: v }));
  const quandEnvoi = new Date(`${f.date}T${f.heure}:00Z`); // Abidjan = UTC toute l'année
  const manque = !f.title.trim() ? 'Écrivez l’accroche.' : !f.caption.trim() ? 'Écrivez la légende.' : !f.networks.length ? 'Choisissez au moins un réseau.' : Number.isNaN(quandEnvoi.getTime()) ? 'Date ou heure illisible.' : !p && !fichiers.length ? 'Ajoutez un visuel ou une vidéo.' : videoChoisie && fichiers.length > 1 ? 'Une vidéo se publie seule : choisissez soit une vidéo, soit des images.' : videoChoisie && videoChoisie.size > MAX_VIDEO ? `Vidéo trop lourde (${Math.round(videoChoisie.size / 1048576)} Mo) : 30 Mo au maximum. Exportez-la en 1080p pour la réduire.` : '';

  const enregistrer = (suite: boolean) => run(async () => {
    const body = { title: f.title, caption: f.caption, scheduledAt: quandEnvoi.toISOString(), networks: f.networks, page: f.page || null, audit: f.audit, rubrique: f.rubrique || null, theme: f.theme || null, imagesExpected: videoChoisie ? 1 : fichiers.length || f.imagesExpected };
    let post = await api<SocialPost>(p ? `/social/posts/${p.id}` : '/social/posts', { method: p ? 'PATCH' : 'POST', body });
    if (fichiers.length) {
      const l = [...fichiers].sort((a, b) => a.name.localeCompare(b.name, 'fr', { numeric: true }));
      try {
        if (videoChoisie) { setAvance(`Envoi de la vidéo (${Math.round(videoChoisie.size / 1048576)} Mo)… ne fermez pas la fenêtre.`); const fd = new FormData(); fd.append('file', new Blob([videoChoisie], { type: 'video/mp4' }), `${videoChoisie.name.replace(/\.\w+$/, '')}.mp4`); await api(`/social/posts/${post.id}/images?reset=1`, { body: fd }); }
        else for (const [i, file] of l.entries()) { setAvance(`Visuel ${i + 1} sur ${l.length}…`); const fd = new FormData(); fd.append('file', await enJpeg(file), `${file.name.replace(/\.\w+$/, '')}.jpg`); await api(`/social/posts/${post.id}/images${i ? '' : '?reset=1'}`, { body: fd }); }
      }
      finally { setAvance(''); }
      post = (await api<SocialPost[]>('/social/posts?mois=manuel')).find((x) => x.id === post.id) ?? post;
      qc.invalidateQueries({ queryKey: ['social-posts', 'manuel'] });
    }
    toast(p ? 'Publication corrigée.' : 'Publication ajoutée au calendrier (brouillon).'); onDone(post, suite);
  });

  return <div className="space-y-5 text-sm">
    <section className="grid gap-3 sm:grid-cols-2">
      <label><Label hint="heure d’Abidjan">Date</Label><Input type="date" value={f.date} onChange={(e) => set('date', e.target.value)} /></label>
      <label><Label>Heure</Label><Input type="time" value={f.heure} onChange={(e) => set('heure', e.target.value)} /></label>
      <label><Label>Rubrique</Label><Select value={f.rubrique} onChange={(e) => set('rubrique', e.target.value)}><option value="">Sans rubrique</option>{RUBRIQUES.map((r) => <option key={r}>{r}</option>)}</Select></label>
      <label><Label>Thématique</Label><Select value={f.theme} onChange={(e) => set('theme', e.target.value)}><option value="">Sans thématique</option>{THEMES.map((r) => <option key={r}>{r}</option>)}</Select></label>
    </section>
    <label className="block"><Label hint="sert de titre dans le calendrier">Accroche</Label><Input value={f.title} maxLength={500} onChange={(e) => set('title', e.target.value)} placeholder="Ex. : Votre logo parle-t-il à vos clients ?" /></label>
    <label className="block"><Label hint={`${f.caption.length} caractères`}>Légende</Label><Textarea rows={9} value={f.caption} maxLength={5000} onChange={(e) => set('caption', e.target.value)} />
      {!f.caption.includes('AUDIT') && <button type="button" className="mt-1 text-xs underline" onClick={() => set('caption', `${f.caption.trim()}\n\n${AUDIT}`.trim())}>Ajouter la phrase de l’audit gratuit et la signature</button>}</label>
    <section><Label>Réseaux</Label><div className="flex flex-wrap gap-4">{RESEAUX.map((n) => <label key={n} className="flex items-center gap-2"><input type="checkbox" checked={f.networks.includes(n)} onChange={(e) => set('networks', e.target.checked ? [...f.networks, n] : f.networks.filter((x) => x !== n))} />{LABEL[n]}</label>)}</div></section>
    <section className="grid gap-3 sm:grid-cols-2">
      <label><Label hint="lien ajouté sur Facebook et LinkedIn">Page de destination</Label><Select value={f.page} onChange={(e) => set('page', e.target.value)}><option value="">Aucune</option>{pages.map((x) => <option key={x.slug} value={x.slug}>{x.title}</option>)}</Select></label>
      <label className="flex items-center gap-2 self-end pb-3"><input type="checkbox" checked={f.audit} onChange={(e) => set('audit', e.target.checked)} /> Ajouter le lien WhatsApp « AUDIT »</label>
    </section>
    <label className="block rounded-xl border border-dashed border-line p-3"><Label hint="images JPEG, PNG, WebP ou vidéo MP4">{p ? 'Remplacer les visuels ou la vidéo (facultatif)' : 'Visuels ou vidéo'}</Label>
      <span className="block text-xs text-muted">Un visuel, plusieurs pour un carrousel (jusqu’à 10, rangés dans l’ordre de leur nom), ou une seule vidéo MP4 de 30 Mo au maximum, publiée en Reel sur Instagram et Facebook.</span>
      <input type="file" accept="image/*,video/mp4" multiple disabled={busy} className="mt-2 block w-full text-xs" onChange={(e) => setFichiers([...(e.target.files ?? [])].slice(0, 10))} />
      {fichiers.length > 0 && <span className="mt-1 block">{videoChoisie && fichiers.length === 1 ? `1 vidéo choisie (${Math.round(videoChoisie.size / 1048576)} Mo).` : `${fichiers.length} fichier${fichiers.length > 1 ? 's' : ''} choisi${fichiers.length > 1 ? 's' : ''}.`}</span>}
      {avance && <span className="mt-1 block text-muted" aria-live="polite">{avance}</span>}</label>
    <section className="space-y-2 border-t border-line pt-4">
      {manque && <p className="text-danger">{manque}</p>}
      <div className="flex flex-wrap gap-2">
        <Button disabled={busy || !!manque} onClick={() => enregistrer(true)}>Enregistrer et programmer</Button>
        <Button variant="ghost" disabled={busy || !!manque} onClick={() => enregistrer(false)}>Enregistrer en brouillon</Button>
      </div>
      <p className="text-xs text-muted">Envoi prévu le {quand(quandEnvoi.toISOString())}. Après « Enregistrer et programmer », vérifiez l’aperçu puis validez : c’est là que la publication est réellement programmée.</p>
    </section>
  </div>;
}
