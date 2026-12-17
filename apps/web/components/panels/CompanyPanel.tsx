'use client';
import Link from 'next/link';
import { useQueries } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { money } from '@/lib/format';
import { Badge, Card, Skeleton } from '../ui';

export default function CompanyPanel({ id }: { id: string; row: any }) {
  const [contacts, deals] = useQueries({ queries: [
    { queryKey: ['contacts', 'list', { company: id }], queryFn: () => api<any>(`/contacts?filter[company_id]=${id}&pageSize=50`) },
    { queryKey: ['deals', 'list', { company: id }], queryFn: () => api<any>(`/deals?filter[company_id]=${id}&pageSize=50`) },
  ] });
  return <>
    <Card title={`Contacts (${contacts.data?.total ?? '…'})`}>{contacts.isLoading ? <Skeleton className="h-20" /> :
      <ul className="divide-y divide-line text-sm">{contacts.data.data.map((c: any) => <li key={c.id} className="flex justify-between py-2"><Link href={`/r/contacts/${c.id}`} className="font-semibold">{c.first_name} {c.last_name}</Link><span className="text-muted">{c.job_title ?? c.email}</span></li>)}</ul>}</Card>
    <Card title={`Opportunités (${deals.data?.total ?? '…'})`}>{deals.isLoading ? <Skeleton className="h-20" /> :
      <ul className="divide-y divide-line text-sm">{deals.data.data.map((d: any) => <li key={d.id} className="flex items-center justify-between gap-2 py-2"><Link href={`/r/deals/${d.id}`} className="font-semibold">{d.name}</Link><span className="flex items-center gap-2">{money(d.value, d.currency)}<Badge value={d.status} /></span></li>)}</ul>}</Card>
  </>;
}
