'use client';
import { useRouteParams } from '@/lib/route';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api, ApiError } from '@/lib/api';
import { can, useMe, useResourceMeta } from '@/lib/hooks';
import { labelOf, dateTime } from '@/lib/format';
import { RecordForm } from '@/components/RecordForm';
import { Badge, Button, Card, PageHeader, Skeleton, useToast } from '@/components/ui';

// Règle 22 : chaque panneau spécialisé est un morceau de JavaScript chargé seulement quand on ouvre ce type de fiche.
const PANELS: Record<string, React.ComponentType<{ id: string; row: any }>> = {
  contacts: dynamic(() => import('@/components/panels/ContactPanel')),
  companies: dynamic(() => import('@/components/panels/CompanyPanel')),
  deals: dynamic(() => import('@/components/panels/DealPanel')),
  tickets: dynamic(() => import('@/components/panels/TicketPanel')),
  quotes: dynamic(() => import('@/components/panels/QuotePanel')),
  forms: dynamic(() => import('@/components/panels/FormPanel')),
  pages: dynamic(() => import('@/components/panels/PagePanel')),
  orders: dynamic(() => import('@/components/panels/OrderPanel')),
  payments: dynamic(() => import('@/components/panels/PaymentPanel')),
  coupons: dynamic(() => import('@/components/panels/CouponPanel')),
  lists: dynamic(() => import('@/components/panels/ListPanel')),
  'booking-pages': dynamic(() => import('@/components/panels/BookingPanel')),
};

export default function DetailPage() {
  const { resource, id } = useRouteParams<{ resource: string; id: string }>('/r/[resource]/[id]');
  const { data: meta } = useResourceMeta(resource); const { data: me } = useMe();
  const qc = useQueryClient(); const toast = useToast(); const router = useRouter();
  const { data: row, isLoading, error } = useQuery({ queryKey: [resource, id], queryFn: () => api<any>(`/${resource}/${id}`) });
  if (isLoading || !meta) return <div className="space-y-4"><Skeleton className="h-8 w-64" /><div className="grid gap-6 lg:grid-cols-[1fr_380px]"><Skeleton className="h-96" /><Skeleton className="h-64" /></div></div>;
  if (error || !row) return <PageHeader title="Introuvable" subtitle={(error as Error)?.message} />;
  const Panel = PANELS[resource];
  const act = async (verb: 'archive' | 'restore' | 'delete') => {
    if (verb === 'delete' && !confirm('Supprimer définitivement cet élément ? Cette action est tracée et irréversible.')) return;
    try {
      if (verb === 'delete') await api(`/${resource}/${id}`, { method: 'DELETE' }); else await api(`/${resource}/${id}/${verb}`, { method: 'POST' });
      toast(verb === 'delete' ? 'Supprimé.' : verb === 'archive' ? 'Archivé.' : 'Restauré.');
      qc.invalidateQueries({ queryKey: [resource] });
      if (verb === 'delete') router.push(`/r/${resource}`);
    } catch (e) { toast(e instanceof ApiError ? e.message : 'Action impossible', 'error'); }
  };
  const editable = can(me, meta.module, 'update') && !meta.readOnly;
  return (
    <div>
      <p className="mb-2 text-sm"><Link href={`/r/${resource}`} className="text-muted hover:text-ink">← {meta.label}s</Link></p>
      <PageHeader title={labelOf(row)} subtitle={`Créé ${dateTime(row.created_at)}${row.updated_at ? ` · modifié ${dateTime(row.updated_at)}` : ''}`}
        actions={<>
          {row.archived_at && <Badge t="rose">Archivé</Badge>}
          {meta.softDelete && editable && <Button variant="ghost" onClick={() => act(row.archived_at ? 'restore' : 'archive')}>{row.archived_at ? 'Restaurer' : 'Archiver'}</Button>}
          {can(me, meta.module, 'delete') && !meta.readOnly && meta.name !== 'payments' && <Button variant="danger" onClick={() => act('delete')}>Supprimer</Button>}
        </>} />
      <div className={Panel ? 'grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]' : 'max-w-3xl'}>
        <Card title="Informations">
          {editable ? <RecordForm key={row.updated_at} meta={meta} initial={row} onSaved={(r) => { toast('Modifications enregistrées.'); qc.setQueryData([resource, id], { ...row, ...r }); qc.invalidateQueries({ queryKey: [resource, 'list'] }); }} />
            : <dl className="grid gap-3 text-sm sm:grid-cols-2">{meta.fields.map((f) => <div key={f.name}><dt className="text-muted">{f.name}</dt><dd>{String(row[f.name] ?? '—')}</dd></div>)}</dl>}
        </Card>
        {Panel && <div className="min-w-0 space-y-6"><Panel id={id} row={row} /></div>}
      </div>
    </div>
  );
}
