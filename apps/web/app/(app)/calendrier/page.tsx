'use client';
import { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { can, useMe } from '@/lib/hooks';
import { BASE } from '@/lib/site';
import { Badge, Button, Card, CardsSkeleton, Drawer, PageHeader, Select, Stat, Tabs, useToast } from '@/components/ui';
import { Manuel } from './manuel';
import { Comptes, Etats, LABEL, pretes, useRun, Validation, type SocialPost } from './social';

type Post = { n: number; date: string; jour: string; heure: string; format: string; plateformes: string; etape: string; cible: string; message: string; hook: string;
  cta: string; legende: string; kpi: string; audit: boolean; page: string; pageNom: string; img: string; video?: string | null; slides: number; corrige: string | null };
type Cal = { mois: string; publications: Post[] };

const MOIS = [{ key: '2027-01', label: 'Janvier 2027' }, { key: 'videos-services', label: 'Vidéos des services' }, { key: 'rubriques', label: 'Rubriques du matin' }];
const NET: Record<string, string> = { facebook: 'Facebook', instagram: 'Instagram', linkedin: 'LinkedIn', tiktok: 'TikTok', whatsapp: 'Statut WhatsApp' };
const WA = '2250749623233';
// Les réseaux où le lien est cliquable dans la légende ; ailleurs on renvoie au lien en bio.
const LIEN_CLIQUABLE = new Set(['facebook', 'linkedin', 'whatsapp']);
const toDate = (d: string, h: string) => { const [j, m, a] = d.split('/').map(Number); const [hh, mm] = h.replace('h', ':').split(':').map(Number); return new Date(a, m - 1, j, hh || 0, mm || 0); };

// Calendrier éditorial : les publications préparées pour les réseaux sociaux. Une fois validée, une publication part toute seule
// à l'heure prévue sur les comptes confirmés de l'entreprise. Sans validation, rien ne part.
export default function CalendrierPage() {
  const toast = useToast();
  const [mois, setMois] = useState(MOIS[0].key);
  const [net, setNet] = useState('facebook');
  const [etape, setEtape] = useState('');
  const [vue, setVue] = useState<'a-venir' | 'tout' | 'a-publier'>('a-venir');
  const [ouvert, setOuvert] = useState<string | null>(null);
  const [onglet, setOnglet] = useState<'prepare' | 'manuel'>('prepare');
  const { run, busy } = useRun(); const qc = useQueryClient(); const { data: me } = useMe();
  const peut = (d: string) => { const [m, a] = d.split(':'); return can(me, m, a); };
  const social = useQuery({ queryKey: ['social-posts', mois], queryFn: () => api<SocialPost[]>(`/social/posts?mois=${mois}`), refetchInterval: (q) => (q.state.data?.some((p) => p.targets.some((t) => ['sending', 'processing'].includes(t.status) || (t.status === 'scheduled' && new Date(t.run_at).getTime() <= Date.now()))) ? 10_000 : 60_000) });
  const etat = useMemo(() => new Map((social.data ?? []).map((p) => [Number(p.ref), p])), [social.data]);
  const maj = (p: SocialPost) => qc.setQueryData<SocialPost[]>(['social-posts', mois], (l) => l?.map((x) => (x.id === p.id ? p : x)));
  const faits: Record<number, boolean> = Object.fromEntries((social.data ?? []).map((p) => [p.ref, p.manualDone || p.targets.some((t) => t.status === 'published')]));
  const marquer = (id: string, v: boolean) => run(async () => maj(await api<SocialPost>(`/social/posts/${id}`, { method: 'PATCH', body: { manualDone: v } })));

  const { data, isLoading } = useQuery({ queryKey: ['calendrier', mois], queryFn: async () => (await fetch(`${BASE}/calendrier/${mois}/publications.json`)).json() as Promise<Cal>, staleTime: Infinity });
  const app = typeof window !== 'undefined' ? `${window.location.origin}${BASE}` : '';
  const lienPage = (p: Post) => `${app}/p/${p.page}/?utm_source=${net}`;
  const lienWa = () => `https://wa.me/${WA}?text=${encodeURIComponent(`AUDIT (vu sur ${NET[net]})`)}`;
  const legende = (p: Post) => etat.get(p.n)?.texts[net] ?? `${p.legende}\n\n${LIEN_CLIQUABLE.has(net) ? (p.audit ? `Écrire AUDIT sur WhatsApp : ${lienWa()}\nOu : ${lienPage(p)}` : lienPage(p)) : 'Lien en bio.'}`;
  const copier = (t: string, m: string) => navigator.clipboard.writeText(t).then(() => toast(m));

  const maintenant = Date.now();
  const posts = useMemo(() => (data?.publications ?? []).filter((p) => (!etape || p.etape === etape)
    && (vue === 'tout' || (vue === 'a-publier' ? !faits[p.n] : toDate(p.date, p.heure).getTime() >= maintenant - 864e5))), [data, etape, vue, faits, maintenant]);
  const ONGLETS = [{ key: 'prepare', label: 'Calendrier préparé' }, { key: 'manuel', label: 'Ajouter et gérer moi-même' }];
  const entete = <><PageHeader title="Calendrier éditorial" subtitle="Vérifiez une publication, validez-la : le CRM l’envoie à l’heure prévue sur les comptes de l’entreprise. Sans validation, rien ne part." />
    <div className="mb-6"><Tabs tabs={ONGLETS} value={onglet} onChange={(k) => setOnglet(k as typeof onglet)} /></div></>;
  if (onglet === 'manuel') return <div>{entete}<Comptes canLink={peut('integrations:update')} /><Manuel peut={peut} /></div>;
  if (isLoading || !data) return <>{entete}<CardsSkeleton /></>;
  const all = data.publications;
  const etapes = [...new Set(all.map((p) => p.etape))];
  const nbFaits = all.filter((p) => faits[p.n]).length;
  const programmees = (social.data ?? []).filter((p) => p.targets.some((t) => t.status === 'scheduled'));
  const soucis = (social.data ?? []).filter((p) => p.targets.some((t) => ['failed', 'missed', 'uncertain'].includes(t.status)));
  const prochaine = programmees[0];
  const aValider = posts.map((p) => etat.get(p.n)).filter((p): p is SocialPost => !!p && !p.targets.length && !p.manualDone && pretes(p).length > 0 && new Date(p.scheduledAt).getTime() > maintenant);
  const validerTout = () => run(async () => {
    if (!window.confirm(`Valider ${aValider.length} publication(s) ? Chacune partira à son heure, sur les réseaux déjà reliés.`)) return;
    let n = 0; for (const p of aValider) { try { maj(await api<SocialPost>(`/social/posts/${p.id}/validate`, { body: { networks: pretes(p) } })); n++; } catch (e) { toast(`${p.title} : ${(e as Error).message}`, 'error'); } }
    toast(`${n} publication(s) programmée(s).`);
  });
  const annuler = (p: SocialPost) => run(async () => { if (!window.confirm('Annuler les envois qui ne sont pas encore partis ?')) return; maj(await api<SocialPost>(`/social/posts/${p.id}/cancel`, { method: 'POST' })); toast('Envois annulés.'); });
  const enCours = ouvert ? (social.data ?? []).find((p) => p.id === ouvert) : undefined;

  return <div>
    {entete}

    <Comptes canLink={peut('integrations:update')} />
    {social.isError && <Card className="mb-6"><p className="text-sm text-danger">Publication automatique indisponible : {(social.error as Error).message}</p></Card>}

    <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
      <Stat label="Publications du mois" value={all.length} />
      <Stat label="Programmées" value={programmees.length} hint={prochaine ? `Prochaine : ${prochaine.title}` : 'Aucune validée pour le moment'} />
      <Stat label="Publiées" value={`${nbFaits} / ${all.length}`} />
      <Stat label="À corriger" value={soucis.length} hint={soucis.length ? 'Échecs ou envois à vérifier' : 'Aucun problème'} />
    </div>

    <Card className="mb-6">
      <div className="flex flex-wrap items-end gap-4">
        <label className="text-sm">Mois<Select value={mois} onChange={(e) => setMois(e.target.value)} className="mt-1 block">{MOIS.map((m) => <option key={m.key} value={m.key}>{m.label}</option>)}</Select></label>
        <label className="text-sm">Texte à copier pour<Select value={net} onChange={(e) => setNet(e.target.value)} className="mt-1 block">{Object.entries(NET).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></label>
        <label className="text-sm">Étape<Select value={etape} onChange={(e) => setEtape(e.target.value)} className="mt-1 block"><option value="">Toutes</option>{etapes.map((e) => <option key={e}>{e}</option>)}</Select></label>
        <label className="text-sm">Afficher<Select value={vue} onChange={(e) => setVue(e.target.value as typeof vue)} className="mt-1 block">
          <option value="a-venir">À venir</option><option value="a-publier">Pas encore publiées</option><option value="tout">Tout le mois</option></Select></label>
        {peut('marketing:update') && aValider.length > 0 && <Button className="ml-auto" disabled={busy} onClick={validerTout}>Valider les {aValider.length} publications prêtes</Button>}
      </div>
      <p className="mt-3 text-xs text-muted">Les liens copiés portent la mention du réseau choisi : les demandes reçues apparaissent ensuite avec leur source dans « Liens & partage ».</p>
    </Card>

    {posts.length === 0 && <Card><p className="text-sm">{all.length === 0 ? 'Rien n’est encore prêt pour cette série.' : <>Aucune publication pour ce filtre. Choisissez « Tout le mois » pour tout revoir.</>}</p></Card>}
    <div className="space-y-4">
      {posts.map((p) => { const s = etat.get(p.n); const reste = !!s && Object.keys(s.problems).length > 0; return <Card key={p.n}>
        <div className="flex flex-col gap-4 md:flex-row">
          {p.video ? <video controls playsInline preload="none" poster={`${BASE}/${p.img}`} src={`${BASE}/${p.video}`} aria-label={p.hook} className="mx-auto w-full max-w-[260px] rounded-xl bg-ink md:mx-0 md:w-[220px] md:self-start" /> : <img src={`${BASE}/${p.img}`} alt={p.hook} loading="lazy" width={220} height={220} className="h-auto w-full rounded-xl object-cover md:w-[220px] md:self-start" />}
          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <strong>{p.jour} {p.date} · {p.heure}</strong><Badge>{p.format}</Badge><Badge>{p.etape}</Badge>
              {faits[p.n] && <Badge value="active">Publiée</Badge>}
            </div>
            <p className="font-semibold">{p.hook}</p>
            <p className="text-sm text-muted">{p.plateformes} · Cible : {p.cible}</p>
            <p className="whitespace-pre-line text-sm">{p.legende}</p>
            <p className="text-sm">Mène vers : <strong>{p.pageNom}</strong> · Appel à l’action : {p.cta}</p>
            <p className="text-xs text-muted">Indicateur suivi : {p.kpi}</p>
            {p.corrige && <p className="text-xs">Visuel corrigé : {p.corrige} (fichier dans « Kolo CRM / 07_Liens_reseaux_sociaux / visuels_corriges »)</p>}
            {s && <Etats p={s} onChange={maj} />}
            {s && !s.targets.length && s.images.length < s.imagesExpected && <p className="text-sm text-danger">Carrousel incomplet : {s.images.length} image{s.images.length > 1 ? 's' : ''} sur {s.imagesExpected}. Ajoutez les autres avant de valider.</p>}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              {s && reste && peut('marketing:update') && <Button size="sm" onClick={() => setOuvert(s.id)}>{s.targets.length ? `Ajouter ${Object.keys(s.problems).map((n) => LABEL[n]).join(', ')}` : 'Vérifier et valider'}</Button>}
              {s && s.targets.some((t) => ['scheduled', 'failed', 'missed'].includes(t.status)) && peut('marketing:update') && <Button size="sm" variant="danger" disabled={busy} onClick={() => annuler(s)}>{s.targets.some((t) => t.status === 'scheduled') ? 'Annuler l’envoi' : 'Abandonner l’envoi'}</Button>}
              <Button size="sm" variant="ghost" onClick={() => copier(legende(p), `Légende copiée pour ${NET[net]}.`)}>Copier la légende</Button>
              <Button size="sm" variant="ghost" onClick={() => copier(p.audit ? lienWa() : lienPage(p), 'Lien copié.')}>Copier le lien</Button>
              <a className="inline-flex h-8 items-center rounded-full px-3 text-sm underline" href={`${BASE}/${p.video ?? p.img}`} download={`kolo-${p.date.replace(/\//g, '-')}.${p.video ? 'mp4' : 'jpg'}`}>{p.video ? 'Télécharger la vidéo' : 'Télécharger le visuel'}</a>
              {s && !s.targets.length && <label className="ml-auto flex items-center gap-2 text-sm"><input type="checkbox" checked={s.manualDone} onChange={(e) => marquer(s.id, e.target.checked)} /> Publiée à la main</label>}
            </div>
          </div>
        </div>
      </Card>; })}
    </div>
    <Drawer open={!!enCours} onClose={() => setOuvert(null)} title="Vérifier et valider" wide>{enCours && <Validation key={enCours.id} p={enCours} onClose={() => setOuvert(null)} onChange={maj} />}</Drawer>
  </div>;
}
