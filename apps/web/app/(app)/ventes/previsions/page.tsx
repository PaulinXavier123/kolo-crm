'use client';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { money, num, pct } from '@/lib/format';
import { Bars, Card, CardsSkeleton, PageHeader, Stat } from '@/components/ui';

export default function Forecast() {
  const { data: d, isLoading } = useQuery({ queryKey: ['forecast'], queryFn: () => api<any>('/forecast') });
  if (isLoading || !d) return <><PageHeader title="Prévisions commerciales" /><CardsSkeleton n={8} /></>;
  const t = d.totals; const closed = t.won_count + t.lost_count;
  return (
    <div>
      <PageHeader title="Prévisions commerciales" subtitle="Montants ouverts, pondérés par la probabilité, et historique des affaires clôturées." />
      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Pipeline ouvert" value={money(t.open_total)} hint={`${num(t.open_count)} opportunités`} />
        <Stat label="Montant pondéré" value={money(t.weighted)} />
        <Stat label="Ventes gagnées" value={money(t.won_total)} hint={`${num(t.won_count)} affaires`} />
        <Stat label="Ventes perdues" value={money(t.lost_total)} hint={`${num(t.lost_count)} affaires`} />
        <Stat label="Taux de transformation" value={pct(closed ? (t.won_count / closed) * 100 : 0)} />
        <Stat label="Cycle de vente moyen" value={d.cycle?.avg_days != null ? `${d.cycle.avg_days} j` : '—'} />
        <Stat label="Valeur moyenne gagnée" value={money(d.cycle?.avg_value)} />
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Prévisions par mois de clôture (pondéré)"><Bars data={d.byMonth.map((m: any) => ({ label: m.month, value: m.weighted }))} format={(n) => `${Math.round(n / 1000)} k`} /></Card>
        <Card title="Par commercial"><table className="w-full text-sm"><thead className="text-left text-muted"><tr><th className="py-1">Commercial</th><th>Ouvert</th><th>Gagné</th><th>Transfo.</th></tr></thead>
          <tbody>{d.byOwner.map((o: any) => <tr key={o.owner} className="border-t border-line"><td className="py-2 font-semibold">{o.owner}</td><td>{money(o.open_total)}</td><td>{money(o.won_total)}</td><td>{o.closed ? pct((o.won / o.closed) * 100) : '—'}</td></tr>)}</tbody></table></Card>
      </div>
    </div>
  );
}
