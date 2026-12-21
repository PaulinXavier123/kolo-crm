'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { Badge, Card, CardsSkeleton, PageHeader, Stat, useToast, cx } from '@/components/ui';

type Asset = { kind: 'page' | 'booking' | 'workflow' | 'link'; label: string; id?: string; status?: string; url?: string; href?: string; views?: number; conversions?: number; meetings?: number; runs?: number; active?: number; submissions?: number; missing?: boolean };
type Ct = { id: string; first_name: string | null; last_name: string | null; company: string | null; score: number; reco: string | null; last_interaction_at: string | null; tags?: string[] };
type Stage = { key: string; code: string; name: string; goal: string; message: string; hooks: string[]; channels: string[]; kpi: string; next: string; assets: Asset[]; count: number; new30: number; reached: number; rate: number | null; contacts: Ct[] };
type Data = {
  stages: Stage[]; reactivate: { count: number; contacts: Ct[] };
  offers: { key: string; name: string; price: string; role: string; url: string; pageId: string | null; views: number; conversions: number; clients: number }[];
  upsell: { from: string; clients: number; next: { days: number; offer: string; proposed: number; converted: number }[] }[];
  promos: { id: string; name: string; status: string; subject: string; at: string | null }[];
  actions: { idleDeals: { id: string; name: string; value: number; stage: string; updated_at: string }[]; untasked: (Ct & { stage: string })[]; auditPlaces: number; auditThisMonth: number };
  revenue: { won30: number; wins30: number; open_value: number; open_deals: number };
};

const money = (n: number) => `${Math.round(n).toLocaleString('fr-FR')} FCFA`;
const pct = (r: number | null) => (r == null ? '—' : `${Math.round(r * 1000) / 10} %`);
const name = (c: Ct) => [c.first_name, c.last_name].filter(Boolean).join(' ') || 'Sans nom';
// Largeur décroissante de l'entonnoir et couleur par étape (charte Kolo : accents lavande, rose, sauge sur base noire et blanche).
const SHAPE: Record<string, { w: string; bg: string }> = {
  tofu: { w: 'w-full', bg: 'bg-lavande' }, mofu: { w: 'w-[88%]', bg: 'bg-lavande' }, bofu: { w: 'w-[76%]', bg: 'bg-rose' },
  client: { w: 'w-[64%]', bg: 'bg-sauge' }, fidele: { w: 'w-[52%]', bg: 'bg-ink text-white' },
};
const KIND: Record<string, string> = { page: 'Page', booking: 'Réservation', workflow: 'Scénario', link: 'Outil' };

// Funnel marketing : le parcours complet de Kolo Brand Studio, du premier contact à la recommandation, avec les chiffres réels du CRM.
export default function FunnelPage() {
  const toast = useToast();
  const { data, isLoading } = useQuery({ queryKey: ['funnel'], queryFn: () => api<Data>('/funnel') });
  const [sel, setSel] = useState('tofu');
  if (isLoading || !data) return <><PageHeader title="Funnel marketing" /><CardsSkeleton /></>;
  const st = data.stages.find((s) => s.key === sel) ?? data.stages[0];
  const total = data.stages.reduce((a, s) => a + s.count, 0);
  const copy = (t: string) => navigator.clipboard.writeText(t).then(() => toast('Lien copié.'));
  const a = data.actions;

  return <div>
    <PageHeader title="Funnel marketing" subtitle="Du premier contact à la recommandation : ce qui attire à chaque étape, ce qui est automatisé, et où en sont vos contacts. Une marque claire attire. Une marque suivie vend." />

    <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
      <Stat label="Contacts dans le funnel" value={total} hint={`${data.stages.reduce((x, s) => x + s.new30, 0)} nouveaux sur 30 jours`} />
      <Stat label="Opportunités ouvertes" value={money(data.revenue.open_value)} hint={`${data.revenue.open_deals} opportunité(s)`} />
      <Stat label="Signé sur 30 jours" value={money(data.revenue.won30)} hint={`${data.revenue.wins30} vente(s)`} />
      <Stat label="Audits gratuits ce mois" value={`${Math.min(a.auditThisMonth, a.auditPlaces)} / ${a.auditPlaces}`} hint={a.auditThisMonth >= a.auditPlaces ? 'Places du mois complètes' : 'Places restantes à remplir'} />
    </div>

    <div className="grid gap-6 xl:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <Card title="L’entonnoir">
        <div className="flex flex-col items-center gap-1.5">
          {data.stages.map((s, i) => <div key={s.key} className="flex w-full flex-col items-center">
            {i > 0 && <p className="py-0.5 text-xs text-muted">↓ {pct(s.rate)} passent à l’étape suivante</p>}
            <button onClick={() => setSel(s.key)} aria-pressed={sel === s.key}
              className={cx('flex items-center justify-between gap-3 rounded-xl px-4 py-3 text-left transition', SHAPE[s.key].w, SHAPE[s.key].bg, sel === s.key ? 'ring-2 ring-ink ring-offset-2' : 'hover:opacity-90')}>
              <span><span className="block text-[11px] font-semibold tracking-wide opacity-70">{s.code}</span><span className="font-semibold">{s.name}</span></span>
              <span className="text-right"><span className="block text-xl font-semibold">{s.count}</span><span className="whitespace-nowrap text-[11px] opacity-70">+{s.new30} sur 30 j</span></span>
            </button>
          </div>)}
        </div>
        <p className="mt-4 text-xs text-muted">Chaque contact est placé à l’étape la plus avancée qu’il a atteinte : demandes faites, tags posés par les scénarios, opportunités, devis et score. Cliquez sur une étape pour voir son plan.</p>
        {data.reactivate.count > 0 && <p className="mt-2 text-xs"><Link className="underline" href="/r/contacts">{data.reactivate.count} contact(s) perdus ou inactifs</Link> à réactiver (relance automatique à 60 jours après une opportunité perdue).</p>}
      </Card>

      <Card title={<span>{st.code} · {st.name}{st.key === 'client' ? ' et montée en gamme' : st.key === 'fidele' ? ' et recommandation' : ''}</span>} action={<Badge t="mist">{st.count} contact(s)</Badge>}>
        <p className="text-sm">{st.goal}</p>
        <p className="mt-3 rounded-xl bg-mist px-4 py-3 text-sm font-semibold">« {st.message} »</p>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <div><h3 className="mb-2 text-[13px] font-semibold">Ce qui accroche</h3><ul className="space-y-1.5 text-sm">{st.hooks.map((h) => <li key={h} className="flex gap-2"><span aria-hidden>•</span>{h}</li>)}</ul></div>
          <div className="space-y-3 text-sm">
            <div><h3 className="mb-1 text-[13px] font-semibold">Canaux</h3><div className="flex flex-wrap gap-1.5">{st.channels.map((c) => <Badge key={c} t="lavande">{c}</Badge>)}</div></div>
            <div><h3 className="mb-1 text-[13px] font-semibold">À mesurer</h3><p className="text-muted">{st.kpi}</p></div>
            <div><h3 className="mb-1 text-[13px] font-semibold">Étape suivante</h3><p className="text-muted">{st.next}</p></div>
          </div>
        </div>
      </Card>
    </div>

    <Card className="mt-6" title={`Ce qui tourne dans le CRM pour l’étape ${st.code}`}>
      <div className="overflow-x-auto"><table className="w-full text-sm">
        <thead><tr className="text-left text-muted"><th className="py-2 pr-3 font-normal">Type</th><th className="pr-3 font-normal">Élément</th><th className="pr-3 font-normal">État</th><th className="pr-3 font-normal">Résultats</th><th className="font-normal" /></tr></thead>
        <tbody>{st.assets.map((x, i) => <tr key={i} className="border-t border-line align-top">
          <td className="py-2 pr-3 text-muted">{KIND[x.kind]}</td>
          <td className="py-2 pr-3 font-semibold">{x.label}</td>
          <td className="py-2 pr-3">{x.missing ? <Badge t="rose">À installer</Badge> : x.status ? <Badge value={x.status} /> : null}</td>
          <td className="py-2 pr-3 text-muted">{x.kind === 'page' && !x.missing ? `${x.views} visites · ${x.conversions} demandes` : x.kind === 'booking' && !x.missing ? `${x.meetings} rendez-vous` : x.kind === 'workflow' && !x.missing ? `${x.runs} contact(s) entrés · ${x.active} en cours${x.submissions != null ? ` · ${x.submissions} formulaires reçus` : ''}` : ''}</td>
          <td className="py-2 text-right whitespace-nowrap">
            {x.kind === 'page' && x.id && <Link className="mr-3 underline" href={`/r/pages/${x.id}/`}>Modifier</Link>}
            {x.kind === 'workflow' && x.id && <Link className="mr-3 underline" href={`/automatisations/${x.id}/`}>Ouvrir</Link>}
            {x.kind === 'link' && x.href && <Link className="mr-3 underline" href={x.href}>Ouvrir</Link>}
            {x.url && <button className="underline" onClick={() => copy(x.url!)}>Copier le lien</button>}
          </td>
        </tr>)}</tbody>
      </table></div>
    </Card>

    <Card className="mt-6" title={`Contacts en ${st.code} (les plus avancés)`} action={<Link className="text-sm underline" href="/r/contacts">Tous les contacts</Link>}>
      {st.contacts.length ? <div className="overflow-x-auto"><table className="w-full text-sm">
        <thead><tr className="text-left text-muted"><th className="py-2 pr-3 font-normal">Contact</th><th className="pr-3 font-normal">Entreprise</th><th className="pr-3 font-normal">Score</th><th className="pr-3 font-normal">Signaux</th><th className="font-normal">Dernier échange</th></tr></thead>
        <tbody>{st.contacts.map((c) => <tr key={c.id} className="border-t border-line">
          <td className="py-2 pr-3"><Link className="font-semibold underline" href={`/r/contacts/${c.id}/`}>{name(c)}</Link>{c.reco && <span className="block text-xs text-muted">Test de marque : {c.reco}</span>}</td>
          <td className="pr-3">{c.company ?? '—'}</td><td className="pr-3">{c.score}</td>
          <td className="pr-3"><div className="flex flex-wrap gap-1">{(c.tags ?? []).map((t) => <Badge key={t} t="mist">{t}</Badge>)}</div></td>
          <td className="text-muted">{c.last_interaction_at ? new Date(c.last_interaction_at).toLocaleDateString('fr-FR') : '—'}</td>
        </tr>)}</tbody>
      </table></div> : <p className="text-sm text-muted">Aucun contact à cette étape pour le moment.</p>}
    </Card>

    <div className="mt-6 grid gap-6 xl:grid-cols-2">
      <Card title="À faire aujourd’hui">
        <h3 className="mb-2 text-[13px] font-semibold">Prospects chauds sans tâche prévue</h3>
        {a.untasked.length ? <ul className="mb-4 space-y-1 text-sm">{a.untasked.map((c) => <li key={c.id} className="flex justify-between gap-3"><Link className="underline" href={`/r/contacts/${c.id}/`}>{name(c)}{c.company ? ` · ${c.company}` : ''}</Link><Badge t={c.stage === 'bofu' ? 'rose' : 'lavande'}>{c.stage.toUpperCase()}</Badge></li>)}</ul>
          : <p className="mb-4 text-sm text-muted">Chaque prospect MOFU et BOFU a une tâche prévue.</p>}
        <h3 className="mb-2 text-[13px] font-semibold">Opportunités sans mouvement depuis 3 jours</h3>
        {a.idleDeals.length ? <ul className="space-y-1 text-sm">{a.idleDeals.map((d) => <li key={d.id} className="flex justify-between gap-3"><Link className="underline" href={`/r/deals/${d.id}/`}>{d.name}</Link><span className="whitespace-nowrap text-muted">{d.stage} · {money(Number(d.value))}</span></li>)}</ul>
          : <p className="text-sm text-muted">Toutes les opportunités ont bougé récemment.</p>}
      </Card>

      <Card title="Montée en gamme après la vente" action={<span className="text-xs text-muted">E-mail + tâche, automatiques</span>}>
        <div className="overflow-x-auto"><table className="w-full text-sm">
          <thead><tr className="text-left text-muted"><th className="py-2 pr-3 font-normal">Offre signée</th><th className="pr-3 font-normal">Clients</th><th className="font-normal">Offre proposée ensuite</th></tr></thead>
          <tbody>{data.upsell.map((u) => <tr key={u.from} className="border-t border-line align-top">
            <td className="py-2 pr-3 font-semibold">{u.from}</td><td className="py-2 pr-3">{u.clients}</td>
            <td className="py-2">{u.next.map((n) => <div key={n.offer}>J+{n.days} : {n.offer} <span className="text-xs text-muted">({n.proposed} proposé(s), {n.converted} client(s))</span></div>)}</td>
          </tr>)}</tbody>
        </table></div>
        <p className="mt-3 text-xs text-muted">Pour que la montée en gamme parte, le nom de l’opportunité gagnée doit contenir le nom de l’offre (c’est le cas des opportunités créées par les formulaires). La proposition s’arrête si le client a déjà l’offre suivante.</p>
      </Card>
    </div>

    <Card className="mt-6" title="Échelle des offres : de la porte d’entrée à l’accompagnement complet">
      <div className="overflow-x-auto"><table className="w-full text-sm">
        <thead><tr className="text-left text-muted"><th className="py-2 pr-3 font-normal">Offre</th><th className="pr-3 font-normal">Rôle dans le funnel</th><th className="pr-3 font-normal">Prix</th><th className="pr-3 font-normal">Visites</th><th className="pr-3 font-normal">Demandes</th><th className="pr-3 font-normal">Clients</th><th className="font-normal" /></tr></thead>
        <tbody>{data.offers.map((o) => <tr key={o.key} className="border-t border-line">
          <td className="py-2 pr-3 font-semibold">{o.name}</td><td className="pr-3 text-muted">{o.role}</td><td className="pr-3">{o.price}</td>
          <td className="pr-3">{o.views}</td><td className="pr-3">{o.conversions}</td><td className="pr-3">{o.clients}</td>
          <td className="text-right whitespace-nowrap">{o.pageId && <Link className="mr-3 underline" href={`/r/pages/${o.pageId}/`}>Modifier</Link>}<button className="underline" onClick={() => copy(o.url)}>Copier le lien</button></td>
        </tr>)}</tbody>
      </table></div>
    </Card>

    <Card className="mt-6" title="Promotions" action={<Link className="text-sm underline" href="/r/campaigns">Toutes les campagnes</Link>}>
      {data.promos.length ? <ul className="divide-y divide-line text-sm">{data.promos.map((p) => <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
        <Link className="underline" href={`/campagnes/${p.id}/`}>{p.name}</Link>
        <span className="flex items-center gap-2 text-muted">{p.at ? new Date(p.at).toLocaleDateString('fr-FR') : 'Sans date'}<Badge value={p.status} /></span>
      </li>)}</ul> : <p className="text-sm text-muted">Aucune promotion.</p>}
      <p className="mt-3 text-xs text-muted">Chaque promotion met en avant une offre auprès des abonnés de la lettre et des prospects. Une promotion en brouillon ne part pas : programmez-la quand la prospection démarre.</p>
    </Card>
  </div>;
}
