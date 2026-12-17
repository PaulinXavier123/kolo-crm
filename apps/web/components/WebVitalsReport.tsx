'use client';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { num } from '@/lib/format';
import { Card, Empty, Select, Skeleton, cx } from './ui';

const LABEL: Record<string, [string, string]> = {
  LCP: ['Affichage du contenu principal', 'LCP'], INP: ['Réactivité aux clics', 'INP'], CLS: ['Stabilité visuelle', 'CLS'],
  FCP: ['Premier affichage', 'FCP'], TTFB: ['Réponse du serveur', 'TTFB'],
};
const RATING: Record<string, [string, string]> = { good: ['Bon', 'bg-sauge'], 'needs-improvement': ['À améliorer', 'bg-lavande'], poor: ['Mauvais', 'bg-rose'] };
const fmt = (metric: string, v: number | null | undefined) => v == null ? '—' : metric === 'CLS' ? Number(v).toFixed(3) : `${num(Math.round(v))} ms`;
const rate = (t: Record<string, [number, number]>, metric: string, v?: number) => v == null ? '' : v <= t[metric][0] ? 'good' : v <= t[metric][1] ? 'needs-improvement' : 'poor';

// Règle 30 — tableau de bord des Core Web Vitals mesurés chez les vrais utilisateurs (75e centile).
export default function WebVitalsReport() {
  const [days, setDays] = useState(7);
  const { data, isLoading } = useQuery({ queryKey: ['web-vitals', days], queryFn: () => api<any>(`/system/web-vitals?days=${days}`) });
  if (isLoading || !data) return <Skeleton className="h-64" />;
  const order = ['LCP', 'INP', 'CLS', 'FCP', 'TTFB'];
  const metrics = order.map((k) => data.metrics.find((m: any) => m.metric === k)).filter(Boolean);
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-2xl text-sm text-muted">Mesures envoyées par les navigateurs de l’équipe à chaque visite (75ᵉ centile, référence Google). Aucune donnée personnelle : seuls l’écran, la valeur, le type de réseau et d’appareil sont conservés, 90 jours maximum.</p>
        <div className="w-44"><Select value={days} onChange={(e) => setDays(Number(e.target.value))} aria-label="Période"><option value={1}>24 heures</option><option value={7}>7 jours</option><option value={30}>30 jours</option><option value={90}>90 jours</option></Select></div>
      </div>
      {!metrics.length ? <Empty title="Pas encore de mesure" text="Les mesures arrivent dès que des utilisateurs naviguent dans le CRM puis changent d’onglet ou ferment la page." /> : <>
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">{metrics.map((m: any) => (
          <div key={m.metric} className="rounded-[14px] border border-line bg-white p-4">
            <p className="text-xs text-muted">{LABEL[m.metric][0]} <span className="font-semibold">({LABEL[m.metric][1]})</span></p>
            <p className="mt-2 text-2xl font-semibold">{fmt(m.metric, m.p75)}</p>
            <p className="mt-2 flex items-center gap-2 text-xs"><span className={cx('rounded-full px-2 py-0.5 font-semibold', RATING[m.rating][1])}>{RATING[m.rating][0]}</span><span className="text-muted">{m.good_pct} % bons · {num(m.samples)} mesures</span></p>
          </div>))}
        </div>
        <Card title="Écrans les plus lents (LCP au 75ᵉ centile)">
          <table className="w-full text-sm"><thead className="text-left text-muted"><tr><th className="py-1">Écran</th><th>LCP</th><th>INP</th><th>CLS</th><th className="text-right">Visites</th></tr></thead>
            <tbody>{data.pages.map((p: any) => <tr key={p.page} className="border-t border-line"><td className="py-2 font-semibold">{p.page}</td>
              {['LCP', 'INP', 'CLS'].map((k) => <td key={k}><span className={cx('rounded-full px-2 py-0.5', p[k] != null && RATING[rate(data.thresholds, k, p[k])][1])}>{fmt(k, p[k])}</span></td>)}
              <td className="text-right">{num(p.samples)}</td></tr>)}</tbody></table>
        </Card>
        <p className="text-xs text-muted">Seuils « bon » : LCP ≤ 2,5 s · INP ≤ 200 ms · CLS ≤ 0,1 · FCP ≤ 1,8 s · TTFB ≤ 0,8 s.</p>
      </>}
    </div>
  );
}
