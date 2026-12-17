'use client';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { valueLabel } from '@/lib/labels';
import { Bars, Card, CardsSkeleton, PageHeader, Stat } from '@/components/ui';

export default function SupportReport() {
  const { data: d, isLoading } = useQuery({ queryKey: ['tickets-report'], queryFn: () => api<any>('/tickets-report') });
  if (isLoading || !d) return <><PageHeader title="Rapport du service client" /><CardsSkeleton /></>;
  return <div>
    <PageHeader title="Rapport du service client" subtitle="Volumes, respect des SLA et délais moyens." />
    <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4"><Stat label="Tickets ouverts" value={d.sla.open} /><Stat label="Hors SLA" value={d.sla.breached} />
      <Stat label="1re réponse moyenne" value={d.sla.avg_first_response_h != null ? `${d.sla.avg_first_response_h} h` : '—'} /><Stat label="Résolution moyenne" value={d.sla.avg_resolution_h != null ? `${d.sla.avg_resolution_h} h` : '—'} /></div>
    <div className="grid gap-6 lg:grid-cols-2"><Card title="Par statut"><Bars data={d.byStatus.map((x: any) => ({ label: valueLabel(x.status), value: x.n }))} /></Card>
      <Card title="Par catégorie"><Bars data={d.byCategory.map((x: any) => ({ label: x.category ?? '—', value: x.n }))} /></Card></div>
  </div>;
}
