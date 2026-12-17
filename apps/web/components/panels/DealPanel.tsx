'use client';
import Link from 'next/link';
import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api, ApiError } from '@/lib/api';
import { dateTime, money } from '@/lib/format';
import { Badge, Button, Card, Skeleton, useToast } from '../ui';
import { RefSelect } from '../RecordForm';
import AiBox from './AiBox';
import TaskCheck from '../TaskCheck';

export default function DealPanel({ id, row }: { id: string; row: any }) {
  const qc = useQueryClient(); const toast = useToast(); const [contact, setContact] = useState<string | null>(null);
  const rel = useQuery({ queryKey: ['deals', id, 'related'], queryFn: () => api<any>(`/deals/${id}/related`) });
  const link = async (contactId: string, remove = false) => {
    try { await api(`/deals/${id}/contacts`, { body: { contactId, remove } }); qc.invalidateQueries({ queryKey: ['deals', id, 'related'] }); setContact(null); }
    catch (e) { toast(e instanceof ApiError ? e.message : 'Erreur', 'error'); }
  };
  if (rel.isLoading) return <Skeleton className="h-64" />;
  const r = rel.data;
  return <>
    <Card title="Contacts associés">
      <ul className="mb-3 divide-y divide-line text-sm">{r.contacts.map((c: any) => <li key={c.id} className="flex justify-between py-2"><Link href={`/r/contacts/${c.id}`} className="font-semibold">{c.first_name} {c.last_name}</Link><button className="text-xs text-danger" onClick={() => link(c.id, true)}>Retirer</button></li>)}</ul>
      <div className="flex gap-2"><div className="flex-1"><RefSelect refTable="contacts" value={contact} onChange={setContact} /></div><Button size="sm" disabled={!contact} onClick={() => contact && link(contact)}>Associer</Button></div>
    </Card>
    <Card title="Devis" action={<Link href={`/r/quotes?deal=${id}`}><Button size="sm" variant="ghost">Tous les devis</Button></Link>}>
      {!r.quotes.length ? <p className="text-sm text-muted">Aucun devis.</p> : <ul className="divide-y divide-line text-sm">{r.quotes.map((q: any) => <li key={q.id} className="flex justify-between py-2"><Link href={`/r/quotes/${q.id}`} className="font-semibold">{q.number}</Link><span className="flex gap-2">{money(q.total, q.currency)}<Badge value={q.status} /></span></li>)}</ul>}
    </Card>
    <Card title="Tâches et activités">
      <ul className="space-y-2 text-sm">{r.tasks.map((t: any) => <li key={t.id} className="flex justify-between"><TaskCheck task={t} /><Badge value={t.priority ?? t.status} /></li>)}
        {r.activities.map((a: any) => <li key={a.id} className="text-muted">{dateTime(a.occurred_at ?? a.at)} — {a.subject}</li>)}</ul>
    </Card>
    <Card title="Conseil de relance (IA)"><AiBox feature="follow_up" prompt={`Opportunité « ${row.name} », valeur ${row.value ?? 0} ${row.currency ?? 'XOF'}, statut ${row.status}. Propose une relance courte et professionnelle.`} label="Proposer une relance" /></Card>
  </>;
}
