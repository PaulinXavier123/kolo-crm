'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api, qs } from '@/lib/api';
import { dateTime, money, num, pct } from '@/lib/format';
import { useMe } from '@/lib/hooks';
import { Bars, Button, Card, CardsSkeleton, PageHeader, Select, Skeleton, Stat, WordReveal, cx, useToast } from '@/components/ui';

type W = { widget: string; size: 's' | 'm' | 'l' };
const WIDGETS: Record<string, { label: string; size: W['size'] }> = {
  contacts: { label: 'Total des contacts', size: 's' }, new_contacts: { label: 'Nouveaux contacts', size: 's' }, qualified: { label: 'Prospects qualifiés', size: 's' },
  open_deals: { label: 'Opportunités ouvertes', size: 's' }, won: { label: 'Opportunités gagnées', size: 's' }, lost: { label: 'Opportunités perdues', size: 's' },
  revenue: { label: 'Chiffre d’affaires signé', size: 's' }, forecast: { label: 'Prévisions pondérées', size: 's' }, conversion: { label: 'Taux de conversion', size: 's' },
  campaigns: { label: 'Campagnes actives', size: 's' }, click_rate: { label: 'Taux de clic', size: 's' }, deliverability: { label: 'Délivrabilité', size: 's' },
  overdue: { label: 'Tâches en retard', size: 's' }, tickets: { label: 'Tickets ouverts', size: 's' }, automations: { label: 'Automatisations', size: 's' },
  revenue_chart: { label: 'CA signé par mois', size: 'l' }, meetings: { label: 'Rendez-vous à venir', size: 'm' }, activity: { label: 'Activités récentes', size: 'm' },
  team: { label: 'Performances individuelles', size: 'l' },
};
const DEFAULT: W[] = ['contacts', 'new_contacts', 'open_deals', 'revenue', 'forecast', 'conversion', 'deliverability', 'overdue', 'revenue_chart', 'meetings', 'activity', 'team']
  .map((w) => ({ widget: w, size: WIDGETS[w].size }));
const span = { s: 'col-span-12 sm:col-span-6 lg:col-span-3', m: 'col-span-12 lg:col-span-6', l: 'col-span-12' };
const iso = (d: Date) => d.toISOString().slice(0, 10);

export default function Dashboard() {
  const { data: me } = useMe(); const toast = useToast(); const qc = useQueryClient();
  const [days, setDays] = useState(30); const [edit, setEdit] = useState(false);
  const to = new Date(); const from = new Date(Date.now() - days * 86400_000);
  const dash = useQuery({ queryKey: ['dashboard', days], queryFn: () => api<any>(`/analytics/dashboard${qs({ from: iso(from), to: iso(to) })}`) });
  const saved = useQuery({ queryKey: ['dashboards'], queryFn: () => api<any[]>('/dashboards') });
  const [layout, setLayout] = useState<W[] | null>(null);
  useEffect(() => { if (saved.data && !layout) setLayout(saved.data.find((d) => d.is_default)?.layout ?? saved.data[0]?.layout ?? DEFAULT); }, [saved.data, layout]);
  const L = layout ?? DEFAULT;
  const move = (i: number, d: number) => { const n = [...L]; const [x] = n.splice(i, 1); n.splice(Math.max(0, Math.min(n.length, i + d)), 0, x); setLayout(n); };
  const save = async () => {
    const cur = saved.data?.find((d) => d.is_default);
    await api('/dashboards', { method: 'PUT', body: { id: cur?.id, name: 'Mon tableau de bord', layout: L, is_default: true } });
    qc.invalidateQueries({ queryKey: ['dashboards'] }); setEdit(false); toast('Disposition enregistrée.');
  };
  const d = dash.data;
  const render = (w: string) => {
    if (!d) return <Skeleton className="h-16" />;
    switch (w) {
      case 'contacts': return <Stat label="Total des contacts" value={num(d.contacts.total)} hint={`${num(d.contacts.customers)} clients`} />;
      case 'new_contacts': return <Stat label="Nouveaux contacts" value={num(d.contacts.new)} hint={`sur ${days} jours`} />;
      case 'qualified': return <Stat label="Prospects qualifiés" value={num(d.contacts.qualified)} />;
      case 'open_deals': return <Stat label="Opportunités ouvertes" value={num(d.deals.open)} />;
      case 'won': return <Stat label="Opportunités gagnées" value={num(d.deals.won)} hint={`sur ${days} jours`} />;
      case 'lost': return <Stat label="Opportunités perdues" value={num(d.deals.lost)} hint={`sur ${days} jours`} />;
      case 'revenue': return <Stat label="Chiffre d’affaires signé" value={money(d.deals.revenue, me?.currency)} hint={`sur ${days} jours`} />;
      case 'forecast': return <Stat label="Prévisions pondérées" value={money(d.deals.forecast, me?.currency)} hint="pipeline ouvert × probabilité" />;
      case 'conversion': return <Stat label="Taux de conversion" value={pct(d.conversion)} hint="gagnées / clôturées" />;
      case 'campaigns': return <Stat label="Campagnes actives" value={num(d.campaigns.active)} hint={`${num(d.campaigns.sent)} envoyées sur la période`} />;
      case 'click_rate': return <Stat label="Taux de clic" value={pct(d.email.clickRate)} hint="indicateur fiable (≠ ouvertures)" />;
      case 'deliverability': return <Stat label="Délivrabilité e-mail" value={pct(d.email.deliverability)} hint={`${num(d.email.delivered)} / ${num(d.email.sent)} délivrés`} />;
      case 'overdue': return <Stat label="Tâches en retard" value={<span className={cx(d.tasks.overdue > 0 && 'text-danger')}>{num(d.tasks.overdue)}</span>} hint={`${num(d.tasks.open)} ouvertes`} />;
      case 'tickets': return <Stat label="Tickets ouverts" value={num(d.tickets.open)} hint={`${num(d.tickets.breached)} hors SLA`} />;
      case 'automations': return <Stat label="Automatisations actives" value={num(d.automations.active)} hint={`${num(d.automations.failed_7d)} échecs sur 7 j`} />;
      case 'revenue_chart': return <Card title="Chiffre d’affaires signé par mois"><Bars data={d.revenueByMonth.map((r: any) => ({ label: r.month, value: Number(r.revenue) }))} format={(n) => `${Math.round(n / 1000)} k`} /></Card>;
      case 'meetings': return <Card title="Rendez-vous à venir" action={<Link href="/r/meetings" className="text-sm underline">Tout voir</Link>}>
        {!d.meetings.length ? <p className="text-sm text-muted">Aucun rendez-vous prévu.</p> : <ul className="divide-y divide-line text-sm">{d.meetings.map((m: any) => <li key={m.id} className="flex justify-between gap-3 py-2"><Link href={`/r/meetings/${m.id}`} className="font-semibold">{m.title}</Link><span className="shrink-0 text-muted">{dateTime(m.starts_at)}{m.contact_name ? ` · ${m.contact_name}` : ''}</span></li>)}</ul>}</Card>;
      case 'activity': return <Card title="Activités récentes"><ul className="space-y-2 text-sm">{d.activity.slice(0, 8).map((a: any) => <li key={a.id} className="flex justify-between gap-3"><span className="truncate">{a.subject}</span><span className="shrink-0 text-xs text-muted">{dateTime(a.occurred_at)}</span></li>)}</ul></Card>;
      case 'team': return <Card title="Performances individuelles"><div className="overflow-x-auto"><table className="w-full text-sm"><thead className="text-left text-muted"><tr><th className="py-1">Collaborateur</th><th>Affaires gagnées</th><th>CA signé</th><th>Tâches terminées</th></tr></thead>
        <tbody>{d.team.map((t: any) => <tr key={t.name} className="border-t border-line"><td className="py-2 font-semibold">{t.name}</td><td>{t.won}</td><td>{money(t.revenue, me?.currency)}</td><td>{t.tasks_done}</td></tr>)}</tbody></table></div></Card>;
      default: return null;
    }
  };
  return (
    <div>
      <PageHeader title={`Bonjour ${me?.name?.split(' ')[0] ?? ''}`} subtitle="Vue d’ensemble de l’activité commerciale, marketing et relation client."
        actions={<>
          <Select className="w-auto" value={days} onChange={(e) => setDays(Number(e.target.value))} aria-label="Période"><option value={7}>7 derniers jours</option><option value={30}>30 derniers jours</option><option value={90}>90 derniers jours</option><option value={365}>12 derniers mois</option></Select>
          {edit ? <><Button variant="ghost" onClick={() => { setLayout(null); setEdit(false); }}>Annuler</Button><Button onClick={save}>Enregistrer</Button></> : <Button variant="ghost" onClick={() => setEdit(true)}>Personnaliser</Button>}
        </>} />
      <section className="r relative mb-5 overflow-hidden rounded-[30px] bg-ink text-fr">
        <div aria-hidden className="flo pointer-events-none absolute -right-20 -top-28 size-[380px] rounded-full bg-[radial-gradient(closest-side,rgba(228,232,246,.22),transparent)]" />
        <div aria-hidden className="flo pointer-events-none absolute -bottom-32 left-1/3 size-[300px] rounded-full bg-[radial-gradient(closest-side,rgba(13,107,78,.45),transparent)] [--f:8s]" />
        <div className="relative flex flex-wrap items-end justify-between gap-6 p-6 md:p-9">
          <div className="max-w-2xl"><p className="text-sm font-medium text-sauge">Kolo Brand Studio</p>
            <p className="mt-2 text-[24px] font-extrabold leading-[1.1] tracking-[-0.03em] md:text-[34px]"><WordReveal text="La stratégie donne la direction. La marque crée la différence." /></p>
            <p className="mt-3 max-w-xl text-[15px] text-fr/70">Le développement transforme le potentiel en opportunités.</p></div>
          <div className="flex flex-wrap gap-2">
            <Link href="/r/contacts" className="btn-av inline-flex items-center gap-4 rounded-full bg-fr py-1.5 pl-6 pr-1.5 text-sm font-semibold text-ink transition-transform duration-500 ease-[var(--ease-out)] hover:-translate-y-0.5">Contacts<i className="grid size-9 place-items-center rounded-full bg-green text-fr"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M13 6l6 6-6 6" /></svg></i></Link>
            <Link href="/ventes/pipeline" className="inline-flex h-12 items-center rounded-full px-5 text-sm font-semibold shadow-[inset_0_0_0_1.5px_rgba(248,249,254,.5)] transition-colors duration-300 hover:bg-fr hover:text-ink">Pipeline</Link>
            <Link href="/r/campaigns" className="inline-flex h-12 items-center rounded-full px-5 text-sm font-semibold shadow-[inset_0_0_0_1.5px_rgba(248,249,254,.5)] transition-colors duration-300 hover:bg-fr hover:text-ink">Campagnes</Link>
          </div>
        </div>
        <div aria-hidden className="relative overflow-hidden whitespace-nowrap bg-lavande py-3 text-[18px] text-ink md:text-[22px]"><div className="marquee">{[0, 1].map((k) => <span key={k} className="contents">{['Stratégie', 'Marque', 'Marketing', 'Développement des affaires', 'Contenus', 'Publicité', 'Prospection', 'Fidélisation'].map((w) => <span key={w + k}>{w}</span>)}</span>)}</div></div>
      </section>
      {edit && <div className="mb-4 flex flex-wrap items-center gap-2 rounded-[20px] bg-lavande p-3 text-sm"><span className="font-semibold">Ajouter un widget :</span>
        {Object.entries(WIDGETS).filter(([k]) => !L.some((w) => w.widget === k)).map(([k, v]) => <Button key={k} size="sm" variant="ghost" onClick={() => setLayout([...L, { widget: k, size: v.size }])}>+ {v.label}</Button>)}</div>}
      {dash.isLoading ? <><CardsSkeleton n={8} /><div className="mt-4"><Skeleton className="h-56" /></div></> : (
        <div className="grid grid-cols-12 gap-4">{L.map((w, i) => (
          <div key={w.widget} className={cx(span[w.size], 'relative', edit && 'rounded-[16px] ring-2 ring-green/40 ring-offset-2 ring-offset-fr')}>
            {render(w.widget)}
            {edit && <div className="absolute right-2 top-2 flex gap-1 rounded-full bg-white p-1 text-xs shadow">
              <button className="px-1.5" onClick={() => move(i, -1)} aria-label="Monter">↑</button><button className="px-1.5" onClick={() => move(i, 1)} aria-label="Descendre">↓</button>
              <button className="px-1.5" onClick={() => setLayout(L.map((x, j) => j === i ? { ...x, size: x.size === 's' ? 'm' : x.size === 'm' ? 'l' : 's' } : x))} aria-label="Redimensionner">⇔</button>
              <button className="px-1.5 text-danger" onClick={() => setLayout(L.filter((_, j) => j !== i))} aria-label="Retirer">✕</button></div>}
          </div>))}</div>)}
    </div>
  );
}
