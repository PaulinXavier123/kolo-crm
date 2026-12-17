'use client';
import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api, ApiError } from '@/lib/api';
import { money, num, pct } from '@/lib/format';
import { valueLabel } from '@/lib/labels';
import { Bars, Button, Card, Input, PageHeader, Select, Skeleton, Tabs, useToast } from '@/components/ui';

const DIM: Record<string, string> = { source: 'Source', status: 'Statut', city: 'Ville', month: 'Mois', owner: 'Responsable', stage: 'Étape', service: 'Prestation', priority: 'Priorité', category: 'Catégorie' };
const MEAS: Record<string, string> = { count: 'Nombre', avg_score: 'Score moyen', value: 'Montant', avg_value: 'Valeur moyenne', win_rate: 'Taux de transformation (%)', revenue: 'Chiffre d’affaires' };

export default function Analytics() {
  const toast = useToast(); const qc = useQueryClient(); const [tab, setTab] = useState('explore');
  const meta = useQuery({ queryKey: ['analytics-meta'], staleTime: Infinity, queryFn: () => api<any>('/analytics/meta') });
  const [r, setR] = useState({ entity: 'deals', dimension: 'stage', measure: 'value', from: '', to: '' });
  const result = useQuery({ queryKey: ['analytics-run', r], queryFn: () => api<any>('/analytics/run', { body: { ...r, from: r.from || undefined, to: r.to || undefined } }) });
  const mk = useQuery({ queryKey: ['analytics-marketing'], enabled: tab === 'marketing', queryFn: () => api<any>('/analytics/marketing') });
  const fmt = (n: number) => (['value', 'avg_value', 'revenue'].includes(r.measure) ? money(n) : r.measure === 'win_rate' ? pct(n) : num(n));
  const saveReport = async () => { try { await api('/reports', { body: { name: `${valueLabel(r.entity)} par ${DIM[r.dimension] ?? r.dimension}`, definition: r } }); qc.invalidateQueries({ queryKey: ['reports'] }); toast('Rapport enregistré.'); } catch (e) { toast(e instanceof ApiError ? e.message : 'Erreur', 'error'); } };
  const csv = () => { const rows = [['Dimension', MEAS[r.measure]], ...(result.data?.rows ?? []).map((x: any) => [x.label, x.value])]; const blob = new Blob(['\ufeff' + rows.map((x) => x.join(';')).join('\n')], { type: 'text/csv' }); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'rapport-kolo.csv'; a.click(); };
  return <div>
    <PageHeader title="Analytics" subtitle="Croisez n’importe quel indicateur avec une dimension, sur la période de votre choix." />
    <Tabs value={tab} onChange={setTab} tabs={[{ key: 'explore', label: 'Explorateur' }, { key: 'marketing', label: 'Marketing et acquisition' }]} />
    {tab === 'explore' && <>
      <Card className="mb-6"><div className="grid gap-3 md:grid-cols-5">
        <Select value={r.entity} onChange={(e) => { const entity = e.target.value; setR({ ...r, entity, dimension: meta.data.dimensions[entity][0], measure: meta.data.measures[entity][0] }); }} aria-label="Objet">{Object.keys(meta.data?.dimensions ?? {}).map((k) => <option key={k} value={k}>{valueLabel(k)}{k === 'tickets' ? 'Tickets' : k === 'orders' ? 'Commandes' : ''}</option>)}</Select>
        <Select value={r.dimension} onChange={(e) => setR({ ...r, dimension: e.target.value })} aria-label="Dimension">{(meta.data?.dimensions[r.entity] ?? []).map((k: string) => <option key={k} value={k}>Par {DIM[k]?.toLowerCase() ?? k}</option>)}</Select>
        <Select value={r.measure} onChange={(e) => setR({ ...r, measure: e.target.value })} aria-label="Mesure">{(meta.data?.measures[r.entity] ?? []).map((k: string) => <option key={k} value={k}>{MEAS[k] ?? k}</option>)}</Select>
        <Input type="date" value={r.from} onChange={(e) => setR({ ...r, from: e.target.value })} aria-label="Du" /><Input type="date" value={r.to} onChange={(e) => setR({ ...r, to: e.target.value })} aria-label="Au" />
      </div></Card>
      <Card title={`${MEAS[r.measure] ?? r.measure} par ${DIM[r.dimension]?.toLowerCase() ?? r.dimension}`} action={<div className="flex gap-2"><Button size="sm" variant="ghost" onClick={csv}>Exporter CSV</Button><Button size="sm" variant="soft" onClick={saveReport}>Enregistrer le rapport</Button></div>}>
        {result.isLoading ? <Skeleton className="h-52" /> : result.error ? <p className="text-sm text-danger">{(result.error as Error).message}</p> : <>
          <Bars height={220} data={result.data.rows.slice(0, 14).map((x: any) => ({ label: valueLabel(x.label ?? '—'), value: Number(x.value) }))} format={(n) => (['value', 'avg_value', 'revenue'].includes(r.measure) ? `${Math.round(n / 1000)} k` : String(Math.round(n * 10) / 10))} />
          <table className="mt-6 w-full text-sm"><tbody>{result.data.rows.map((x: any) => <tr key={String(x.label)} className="border-t border-line"><td className="py-2">{valueLabel(x.label ?? '—')}</td><td className="text-right font-semibold">{fmt(Number(x.value))}</td></tr>)}</tbody></table></>}
      </Card></>}
    {tab === 'marketing' && (mk.isLoading ? <Skeleton className="h-64" /> : <div className="grid gap-6 lg:grid-cols-2">
      <Card title="Performance par source d’acquisition"><table className="w-full text-sm"><thead className="text-left text-muted"><tr><th className="py-1">Source</th><th>Contacts</th><th>Clients</th><th>Conversion</th></tr></thead>
        <tbody>{mk.data.sources.map((s: any) => <tr key={s.source ?? '—'} className="border-t border-line"><td className="py-2">{s.source ?? '—'}</td><td>{s.contacts}</td><td>{s.customers}</td><td>{pct(s.contacts ? (s.customers / s.contacts) * 100 : 0)}</td></tr>)}</tbody></table></Card>
      <Card title="Messages par canal"><table className="w-full text-sm"><thead className="text-left text-muted"><tr><th className="py-1">Canal</th><th>Envoyés</th><th>Délivrés</th><th>Échecs</th></tr></thead>
        <tbody>{mk.data.byChannel.map((c: any) => <tr key={c.channel} className="border-t border-line"><td className="py-2">{valueLabel(c.channel)}</td><td>{c.sent}</td><td>{c.delivered}</td><td>{c.failed}</td></tr>)}</tbody></table></Card>
      <Card title="Dernières campagnes" className="lg:col-span-2"><table className="w-full text-sm"><tbody>{mk.data.campaigns.map((c: any) => <tr key={c.id} className="border-t border-line"><td className="py-2 font-semibold">{c.name}</td><td>{valueLabel(c.channel)}</td><td>{num(c.sent)} envois</td><td>{num(c.clicked ?? 0)} clics</td></tr>)}</tbody></table></Card>
    </div>)}
  </div>;
}
