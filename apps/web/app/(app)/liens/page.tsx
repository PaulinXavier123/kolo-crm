'use client';
import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { Badge, Button, Card, CardsSkeleton, Input, PageHeader, Stat, useToast } from '@/components/ui';

type Wf = { id: string; name: string; status: string; emails: number; runs: number };
type Form = { id: string; name: string; slug: string; status: string; submissions_count: number; workflows: Wf[]; sources: Record<string, number> };
type Page = { id: string; title: string; slug: string; status: string; views: number; conversions: number; description: string | null; headline: string | null; price: string | null; url: string; forms: Form[] };
type Data = { app: string; networks: string[]; pages: Page[]; forms: Form[]; booking: { id: string; slug: string; title: string; active: boolean; duration_min: number; meetings: number; url: string }[]; whatsapp: string };

const NET: Record<string, string> = { '': 'Sans suivi', linkedin: 'LinkedIn', facebook: 'Facebook', instagram: 'Instagram', tiktok: 'TikTok', youtube: 'YouTube', whatsapp: 'WhatsApp' };
const withSrc = (url: string, net: string) => (net ? `${url}${url.includes('?') ? '&' : '?'}utm_source=${net}` : url);
const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 1000) / 10} %` : '—');

// Liens & partage : chaque adresse publique du CRM, ce qu'elle propose, ce qu'elle déclenche et ce qu'elle rapporte.
export default function SharePage() {
  const toast = useToast();
  const { data, isLoading } = useQuery({ queryKey: ['share-links'], queryFn: () => api<Data>('/share-links') });
  const [net, setNet] = useState('facebook');
  const [search, setSearch] = useState('');
  const copy = (t: string) => navigator.clipboard.writeText(t).then(() => toast('Lien copié.'));
  const pages = useMemo(() => (data?.pages ?? []).filter((p) => !search || `${p.title} ${p.slug} ${p.description ?? ''}`.toLowerCase().includes(search.toLowerCase())), [data, search]);

  if (isLoading || !data) return <><PageHeader title="Liens & partage" /><CardsSkeleton /></>;
  const bio = data.pages.find((p) => p.slug === 'kolo-liens');
  const totals = data.pages.reduce((a, p) => ({ v: a.v + p.views, c: a.c + p.conversions }), { v: 0, c: 0 });
  const all = [...data.pages.filter((p) => p.status === 'published').map((p) => `${p.title}${p.price ? ` (${p.price})` : ''} : ${withSrc(p.url, net)}`), ...data.booking.map((b) => `${b.title} : ${withSrc(b.url, net)}`)].join('\n');

  return <div>
    <PageHeader title="Liens & partage" subtitle="Toutes les pages publiques du CRM : ce qu'elles proposent, le scénario qu'elles déclenchent et les demandes qu'elles rapportent. Choisissez le réseau où vous publiez, puis copiez le lien."
      actions={<Button variant="ghost" onClick={() => copy(all)}>Copier tous les liens</Button>} />

    <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
      <Stat label="Pages publiées" value={data.pages.filter((p) => p.status === 'published').length} />
      <Stat label="Visites" value={totals.v} />
      <Stat label="Demandes reçues" value={totals.c} hint={`Taux de conversion ${pct(totals.c, totals.v)}`} />
      <Stat label="Rendez-vous réservés" value={data.booking.reduce((a, b) => a + b.meetings, 0)} />
    </div>

    <Card className="mb-6" title="1. Où allez-vous publier ?">
      <div className="flex flex-wrap gap-2">{Object.entries(NET).map(([k, l]) => <button key={k} onClick={() => setNet(k)} className={`rounded-full px-4 py-1.5 text-sm ${net === k ? 'bg-ink text-white' : 'bg-mist hover:bg-lavande'}`}>{l}</button>)}</div>
      <p className="mt-3 text-sm text-muted">Les liens ci-dessous contiennent ce réseau : chaque demande reçue indiquera sur la fiche du contact le réseau d'où elle vient.</p>
      {bio && <div className="mt-4 rounded-xl bg-lavande p-4"><p className="text-sm font-semibold">Lien à mettre dans la bio de vos profils</p>
        <div className="mt-2 flex flex-wrap items-center gap-2"><code className="min-w-0 flex-1 break-all text-sm">{withSrc(bio.url, net)}</code>
          <Button size="sm" onClick={() => copy(withSrc(bio.url, net))}>Copier</Button><a href={withSrc(bio.url, net)} target="_blank" rel="noreferrer"><Button size="sm" variant="ghost">Ouvrir</Button></a></div></div>}
    </Card>

    <div className="mb-4 flex items-center justify-between gap-3"><h2 className="text-lg">2. Pages et offres ({pages.length})</h2>
      <Input placeholder="Rechercher une page…" value={search} onChange={(e) => setSearch(e.target.value)} className="max-w-xs" /></div>
    <div className="grid gap-4 lg:grid-cols-2">
      {pages.map((p) => {
        const url = withSrc(p.url, net);
        const share = `https://wa.me/?text=${encodeURIComponent(`${p.headline ?? p.title}\n${url}`)}`;
        const sources = p.forms.flatMap((f) => Object.entries(f.sources));
        return <Card key={p.id} title={<span className="flex flex-wrap items-center gap-2">{p.title}{p.price && <Badge t="sauge">{p.price}</Badge>}{p.status !== 'published' && <Badge value={p.status} />}</span>}
          action={<Link href={`/r/pages/${p.id}/`} className="text-sm text-muted underline">Modifier</Link>}>
          {p.headline && <p className="font-semibold">{p.headline}</p>}
          {p.description && <p className="mt-1 line-clamp-3 text-sm text-muted">{p.description}</p>}
          <div className="mt-3 grid grid-cols-3 gap-2 text-center text-sm">
            <div className="rounded-xl bg-mist p-2"><p className="text-lg font-semibold">{p.views}</p>visites</div>
            <div className="rounded-xl bg-mist p-2"><p className="text-lg font-semibold">{p.conversions}</p>demandes</div>
            <div className="rounded-xl bg-mist p-2"><p className="text-lg font-semibold">{pct(p.conversions, p.views)}</p>conversion</div>
          </div>
          {sources.length > 0 && <p className="mt-2 text-xs text-muted">Origine des demandes : {sources.map(([s, n]) => `${NET[s] ?? (s === 'direct' ? 'lien direct' : s)} ${n}`).join(' · ')}</p>}
          <div className="mt-3 flex items-center gap-2 rounded-xl border border-line p-2"><code className="min-w-0 flex-1 truncate text-xs">{url}</code>
            <Button size="sm" onClick={() => copy(url)}>Copier</Button>
            <a href={url} target="_blank" rel="noreferrer"><Button size="sm" variant="ghost">Ouvrir</Button></a>
            <a href={share} target="_blank" rel="noreferrer"><Button size="sm" variant="soft">WhatsApp</Button></a></div>
          {p.forms.map((f) => <div key={f.id} className="mt-3 text-sm">
            <p><span className="text-muted">Formulaire :</span> {f.name} · {f.submissions_count} envoi(s)</p>
            {f.workflows.length ? f.workflows.map((w) => <p key={w.id} className="mt-1"><span className="text-muted">Déclenche :</span>{' '}
              <Link href={`/automatisations/${w.id}/`} className="underline">{w.name}</Link> <Badge value={w.status} /> <span className="text-xs text-muted">{w.emails} e-mail(s) · {w.runs} contact(s) passés</span></p>)
              : <p className="mt-1 text-xs text-muted">Aucun scénario relié à ce formulaire.</p>}
          </div>)}
        </Card>;
      })}
    </div>

    <h2 className="mb-4 mt-8 text-lg">3. Réservation de rendez-vous</h2>
    <div className="grid gap-4 lg:grid-cols-2">{data.booking.map((b) => <Card key={b.id} title={<span className="flex items-center gap-2">{b.title}<Badge value={b.active ? 'active' : 'inactive'} /></span>}>
      <p className="text-sm text-muted">{b.duration_min} minutes · {b.meetings} rendez-vous réservé(s). Chaque réservation arrête les relances du prospect et vous crée une tâche de préparation.</p>
      <div className="mt-3 flex items-center gap-2 rounded-xl border border-line p-2"><code className="min-w-0 flex-1 truncate text-xs">{withSrc(b.url, net)}</code>
        <Button size="sm" onClick={() => copy(withSrc(b.url, net))}>Copier</Button><a href={withSrc(b.url, net)} target="_blank" rel="noreferrer"><Button size="sm" variant="ghost">Ouvrir</Button></a></div>
    </Card>)}
      <Card title="WhatsApp Kolo Brand Studio"><p className="text-sm text-muted">Lien direct vers la conversation WhatsApp.</p>
        <div className="mt-3 flex items-center gap-2 rounded-xl border border-line p-2"><code className="min-w-0 flex-1 truncate text-xs">{data.whatsapp}</code><Button size="sm" onClick={() => copy(data.whatsapp)}>Copier</Button></div></Card>
    </div>

    {data.forms.length > 0 && <><h2 className="mb-4 mt-8 text-lg">4. Autres formulaires</h2>
      <div className="grid gap-4 lg:grid-cols-2">{data.forms.map((f) => <Card key={f.id} title={f.name}><p className="text-sm text-muted">{f.submissions_count} envoi(s) · identifiant « {f.slug} »</p>
        {f.workflows.map((w) => <p key={w.id} className="mt-1 text-sm"><span className="text-muted">Déclenche :</span> <Link href={`/automatisations/${w.id}/`} className="underline">{w.name}</Link></p>)}</Card>)}</div></>}
  </div>;
}
