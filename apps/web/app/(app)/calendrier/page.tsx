'use client';
import { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { BASE } from '@/lib/site';
import { Badge, Button, Card, CardsSkeleton, PageHeader, Select, Stat, useToast } from '@/components/ui';

type Post = { n: number; date: string; jour: string; heure: string; format: string; plateformes: string; etape: string; cible: string; message: string; hook: string;
  cta: string; legende: string; kpi: string; audit: boolean; page: string; pageNom: string; img: string; slides: number; corrige: string | null };
type Cal = { mois: string; publications: Post[] };

const MOIS = [{ key: '2027-01', label: 'Janvier 2027' }];
const NET: Record<string, string> = { facebook: 'Facebook', instagram: 'Instagram', linkedin: 'LinkedIn', tiktok: 'TikTok', whatsapp: 'Statut WhatsApp' };
const WA = '2250749623233';
// Les réseaux où le lien est cliquable dans la légende ; ailleurs on renvoie au lien en bio.
const LIEN_CLIQUABLE = new Set(['facebook', 'linkedin', 'whatsapp']);
const toDate = (d: string, h: string) => { const [j, m, a] = d.split('/').map(Number); const [hh, mm] = h.replace('h', ':').split(':').map(Number); return new Date(a, m - 1, j, hh || 0, mm || 0); };

// Calendrier éditorial : les publications préparées pour les réseaux sociaux, avec leur visuel, leur légende et le lien
// du CRM vers lequel elles mènent. Le CRM ne publie pas lui-même : on copie la légende et on programme dans Meta Business Suite.
export default function CalendrierPage() {
  const toast = useToast();
  const [mois, setMois] = useState(MOIS[0].key);
  const [net, setNet] = useState('facebook');
  const [etape, setEtape] = useState('');
  const [vue, setVue] = useState<'a-venir' | 'tout' | 'a-publier'>('a-venir');
  const [faits, setFaits] = useState<Record<string, boolean>>({});
  const cle = `kolo-calendrier-${mois}`;
  useEffect(() => { try { setFaits(JSON.parse(localStorage.getItem(cle) ?? '{}')); } catch { setFaits({}); } }, [cle]);
  const marquer = (n: number, v: boolean) => { const f = { ...faits, [n]: v }; setFaits(f); localStorage.setItem(cle, JSON.stringify(f)); };

  const { data, isLoading } = useQuery({ queryKey: ['calendrier', mois], queryFn: async () => (await fetch(`${BASE}/calendrier/${mois}/publications.json`)).json() as Promise<Cal>, staleTime: Infinity });
  const app = typeof window !== 'undefined' ? `${window.location.origin}${BASE}` : '';
  const lienPage = (p: Post) => `${app}/p/${p.page}/?utm_source=${net}`;
  const lienWa = () => `https://wa.me/${WA}?text=${encodeURIComponent(`AUDIT (vu sur ${NET[net]})`)}`;
  const legende = (p: Post) => `${p.legende}\n\n${LIEN_CLIQUABLE.has(net) ? (p.audit ? `Écrire AUDIT sur WhatsApp : ${lienWa()}\nOu : ${lienPage(p)}` : lienPage(p)) : 'Lien en bio.'}`;
  const copier = (t: string, m: string) => navigator.clipboard.writeText(t).then(() => toast(m));

  const maintenant = Date.now();
  const posts = useMemo(() => (data?.publications ?? []).filter((p) => (!etape || p.etape === etape)
    && (vue === 'tout' || (vue === 'a-publier' ? !faits[p.n] : toDate(p.date, p.heure).getTime() >= maintenant - 864e5))), [data, etape, vue, faits, maintenant]);
  if (isLoading || !data) return <><PageHeader title="Calendrier éditorial" /><CardsSkeleton /></>;
  const all = data.publications;
  const etapes = [...new Set(all.map((p) => p.etape))];
  const nbFaits = all.filter((p) => faits[p.n]).length;
  const prochaine = all.find((p) => !faits[p.n] && toDate(p.date, p.heure).getTime() >= maintenant);

  return <div>
    <PageHeader title="Calendrier éditorial" subtitle="Les publications préparées pour vos réseaux sociaux : visuel, légende prête à copier et lien du CRM vers lequel chacune mène. Le CRM ne publie pas à votre place : copiez la légende, puis programmez la publication dans Meta Business Suite (Facebook, Instagram) ou publiez-la à la main." />

    <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
      <Stat label="Publications du mois" value={all.length} />
      <Stat label="Marquées publiées" value={`${nbFaits} / ${all.length}`} hint="Suivi enregistré sur cet appareil" />
      <Stat label="Avec appel « AUDIT »" value={all.filter((p) => p.audit).length} hint="Mènent à l'audit gratuit" />
      <Stat label="Prochaine à publier" value={prochaine ? `${prochaine.date.slice(0, 5)} · ${prochaine.heure}` : '—'} hint={prochaine?.hook} />
    </div>

    <Card className="mb-6">
      <div className="flex flex-wrap items-end gap-4">
        <label className="text-sm">Mois<Select value={mois} onChange={(e) => setMois(e.target.value)} className="mt-1 block">{MOIS.map((m) => <option key={m.key} value={m.key}>{m.label}</option>)}</Select></label>
        <label className="text-sm">Je publie sur<Select value={net} onChange={(e) => setNet(e.target.value)} className="mt-1 block">{Object.entries(NET).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></label>
        <label className="text-sm">Étape<Select value={etape} onChange={(e) => setEtape(e.target.value)} className="mt-1 block"><option value="">Toutes</option>{etapes.map((e) => <option key={e}>{e}</option>)}</Select></label>
        <label className="text-sm">Afficher<Select value={vue} onChange={(e) => setVue(e.target.value as typeof vue)} className="mt-1 block">
          <option value="a-venir">À venir</option><option value="a-publier">Pas encore publiées</option><option value="tout">Tout le mois</option></Select></label>
      </div>
      <p className="mt-3 text-xs text-muted">Les liens copiés portent la mention du réseau choisi : les demandes reçues apparaissent ensuite avec leur source dans « Liens & partage ».</p>
    </Card>

    {posts.length === 0 && <Card><p className="text-sm">Aucune publication pour ce filtre. Choisissez « Tout le mois » pour tout revoir.</p></Card>}
    <div className="space-y-4">
      {posts.map((p) => <Card key={p.n}>
        <div className="flex flex-col gap-4 md:flex-row">
          <img src={`${BASE}/${p.img}`} alt={p.hook} loading="lazy" width={220} height={220} className="h-auto w-full rounded-xl object-cover md:w-[220px]" />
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
            <div className="flex flex-wrap gap-2 pt-1">
              <Button size="sm" onClick={() => copier(legende(p), `Légende copiée pour ${NET[net]}.`)}>Copier la légende</Button>
              <Button size="sm" variant="ghost" onClick={() => copier(p.audit ? lienWa() : lienPage(p), 'Lien copié.')}>Copier le lien</Button>
              <a className="inline-flex h-8 items-center rounded-full px-3 text-sm underline" href={`${BASE}/${p.img}`} download={`kolo-${p.date.replace(/\//g, '-')}.jpg`}>Télécharger le visuel</a>
              <label className="ml-auto flex items-center gap-2 text-sm"><input type="checkbox" checked={!!faits[p.n]} onChange={(e) => marquer(p.n, e.target.checked)} /> Publiée</label>
            </div>
          </div>
        </div>
      </Card>)}
    </div>
  </div>;
}
