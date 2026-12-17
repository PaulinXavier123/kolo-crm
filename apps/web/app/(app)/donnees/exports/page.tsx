'use client';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api, ApiError, openApi } from '@/lib/api';
import { dateTime, num } from '@/lib/format';
import { valueLabel } from '@/lib/labels';
import { Badge, Button, Card, PageHeader, TableSkeleton, useToast } from '@/components/ui';

const TYPES = [['contacts', 'Contacts'], ['companies', 'Entreprises'], ['deals', 'Opportunités'], ['orders', 'Commandes'], ['form_submissions', 'Réponses aux formulaires']];
export default function Exports() {
  const qc = useQueryClient(); const toast = useToast();
  const { data, isLoading } = useQuery({ queryKey: ['exports'], queryFn: () => api<any[]>('/exports'), refetchInterval: (q) => ((q.state.data as any[])?.some((x) => ['queued', 'running'].includes(x.status)) ? 2000 : false) });
  const go = async (type: string, format: string) => { try { await api('/exports', { body: { type, format } }); qc.invalidateQueries({ queryKey: ['exports'] }); toast('Export lancé en arrière-plan.'); } catch (e) { toast(e instanceof ApiError ? e.message : 'Erreur', 'error'); } };
  return <div>
    <PageHeader title="Exports" subtitle="Les exports sont produits en tâche de fond puis proposés au téléchargement. Chaque téléchargement est journalisé." />
    <Card className="mb-6" title="Nouvel export"><div className="space-y-2">{TYPES.map(([k, l]) => <div key={k} className="flex flex-wrap items-center justify-between gap-2 border-b border-line py-2 text-sm last:border-0"><span className="font-semibold">{l}</span><span className="flex gap-2">{['csv', 'xlsx', 'json'].map((f) => <Button key={f} size="sm" variant="ghost" onClick={() => go(k, f)}>{f.toUpperCase()}</Button>)}</span></div>)}</div></Card>
    <Card title="Historique">{isLoading ? <TableSkeleton cols={4} /> : <table className="w-full text-sm"><tbody>{data!.map((x) => <tr key={x.id} className="border-t border-line"><td className="py-2">{valueLabel(x.type)}</td><td>{x.format.toUpperCase()}</td><td>{num(x.rows)} lignes</td><td><Badge value={x.status} /></td><td className="text-muted">{dateTime(x.created_at)}</td>
      <td className="text-right">{x.file_id && <button type="button" className="underline" onClick={() => openApi(`/api/v1/files/${x.file_id}?download=1`, { download: true }).catch((e) => toast(e.message, 'error'))}>Télécharger</button>}{x.error && <span className="text-danger">{x.error}</span>}</td></tr>)}</tbody></table>}</Card>
  </div>;
}
