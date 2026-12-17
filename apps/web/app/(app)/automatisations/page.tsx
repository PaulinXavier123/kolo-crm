'use client';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { dateTime, num } from '@/lib/format';
import { TRIGGER_LABEL } from '@/lib/automation';
import { Badge, Button, Card, Empty, PageHeader, TableSkeleton } from '@/components/ui';

export default function Workflows() {
  const { data, isLoading } = useQuery({ queryKey: ['workflows'], queryFn: () => api<any[]>('/workflows') });
  return <div>
    <PageHeader title="Automatisations" subtitle="Scénarios déclenchés par les événements du CRM : exécution en file d’attente, reprises automatiques, journal complet." actions={<Link href="/automatisations/nouveau"><Button>Nouveau scénario</Button></Link>} />
    <Card>{isLoading ? <TableSkeleton cols={5} /> : !data?.length ? <Empty title="Aucun scénario" text="Créez votre premier parcours automatisé." /> :
      <div className="overflow-x-auto"><table className="w-full text-sm"><thead className="text-left text-xs uppercase text-muted"><tr><th className="py-2">Scénario</th><th>Déclencheur</th><th>Statut</th><th>Exécutions</th><th>En cours</th><th>Échecs</th><th>Modifié</th></tr></thead>
        <tbody>{data.map((w) => <tr key={w.id} className="border-t border-line"><td className="py-3 font-semibold"><Link href={`/automatisations/${w.id}`}>{w.name}</Link></td><td>{TRIGGER_LABEL[w.trigger?.type] ?? w.trigger?.type}</td>
          <td><Badge value={w.status} /></td><td>{num(w.executions)}</td><td>{num(w.active_runs)}</td><td className={w.failed ? 'text-danger' : ''}>{num(w.failed)}</td><td className="text-muted">{dateTime(w.updated_at)}</td></tr>)}</tbody></table></div>}</Card>
  </div>;
}
