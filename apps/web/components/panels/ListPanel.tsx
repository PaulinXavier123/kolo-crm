'use client';
import Link from 'next/link';
import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api, ApiError } from '@/lib/api';
import { Badge, Button, Card, Skeleton, useToast } from '../ui';
import { RefSelect } from '../RecordForm';

export default function ListPanel({ id }: { id: string; row: any }) {
  const qc = useQueryClient(); const toast = useToast(); const [c, setC] = useState<string | null>(null);
  const m = useQuery({ queryKey: ['lists', id, 'members'], queryFn: () => api<any[]>(`/lists/${id}/members`) });
  const act = async (contactIds: string[], action: 'add' | 'remove' | 'unsubscribe') => {
    try { await api(`/lists/${id}/members`, { body: { contactIds, action } }); qc.invalidateQueries({ queryKey: ['lists'] }); setC(null); }
    catch (e) { toast(e instanceof ApiError ? e.message : 'Erreur', 'error'); }
  };
  return <Card title="Membres (50 derniers)">
    <div className="mb-4 flex gap-2"><div className="flex-1"><RefSelect refTable="contacts" value={c} onChange={setC} /></div><Button size="sm" disabled={!c} onClick={() => c && act([c], 'add')}>Ajouter</Button></div>
    {m.isLoading ? <Skeleton className="h-24" /> : <ul className="divide-y divide-line text-sm">{m.data!.map((x) => <li key={x.id} className="flex items-center justify-between gap-2 py-2">
      <Link href={`/r/contacts/${x.id}`} className="font-semibold">{x.first_name} {x.last_name}</Link>
      <span className="flex items-center gap-2"><Badge value={x.status} />{x.status === 'subscribed' && <button className="text-xs underline" onClick={() => act([x.id], 'unsubscribe')}>Désabonner</button>}<button className="text-xs text-danger" onClick={() => act([x.id], 'remove')}>Retirer</button></span></li>)}</ul>}
  </Card>;
}
