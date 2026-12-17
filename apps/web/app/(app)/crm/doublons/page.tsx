'use client';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api, ApiError } from '@/lib/api';
import { Button, Card, Empty, PageHeader, TableSkeleton, useToast } from '@/components/ui';

export default function Duplicates() {
  const qc = useQueryClient(); const toast = useToast();
  const { data, isLoading } = useQuery({ queryKey: ['contacts', 'duplicates'], queryFn: () => api<any[]>('/contacts/duplicates') });
  const merge = async (targetId: string, sourceId: string) => {
    if (!confirm('Fusionner ces deux fiches ? Les historiques, opportunités et listes sont rattachés à la fiche conservée ; l’autre est archivée.')) return;
    try { await api('/contacts/merge', { body: { targetId, sourceId } }); toast('Fiches fusionnées.'); qc.invalidateQueries({ queryKey: ['contacts'] }); }
    catch (e) { toast(e instanceof ApiError ? e.message : 'Fusion impossible', 'error'); }
  };
  return <div>
    <PageHeader title="Détection des doublons" subtitle="Rapprochement par e-mail, téléphone et similarité des noms (trigrammes PostgreSQL)." />
    <Card>{isLoading ? <TableSkeleton cols={3} /> : !data?.length ? <Empty title="Aucun doublon probable" text="La base est propre." /> :
      <ul className="divide-y divide-line">{data.map((d) => <li key={d.a_id + d.b_id} className="grid gap-3 py-4 text-sm md:grid-cols-[1fr_1fr_auto] md:items-center">
        <div><p className="font-semibold">{d.a_name}</p><p className="text-muted">{d.a_email} · {d.a_phone}</p></div>
        <div><p className="font-semibold">{d.b_name}</p><p className="text-muted">{d.b_email} · {d.b_phone}</p><p className="text-xs text-muted">Motif : {d.reason}</p></div>
        <div className="flex gap-2"><Button size="sm" variant="ghost" onClick={() => merge(d.a_id, d.b_id)}>Garder la 1re</Button><Button size="sm" variant="ghost" onClick={() => merge(d.b_id, d.a_id)}>Garder la 2de</Button></div>
      </li>)}</ul>}</Card>
  </div>;
}
