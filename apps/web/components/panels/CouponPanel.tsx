'use client';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { date } from '@/lib/format';
import { Card, Skeleton } from '../ui';

export default function CouponPanel({ id }: { id: string; row: any }) {
  const w = useQuery({ queryKey: ['coupons', id, 'wallet'], queryFn: () => api<any>(`/coupons/${id}/wallet`) });
  if (w.isLoading) return <Skeleton className="h-40" />;
  const c = w.data;
  return <Card title="Carte numérique (mobile wallet)">
    <div className="rounded-2xl bg-ink p-6 text-white"><p className="text-xs uppercase tracking-widest text-white/60">Kolo Brand Studio</p>
      <p className="mt-3 text-3xl font-semibold">{c.kind === 'percent' ? `-${c.value} %` : `-${c.value} XOF`}</p>
      <p className="mt-1 text-sm text-white/70">{[c.first_name, c.last_name].filter(Boolean).join(' ') || 'Coupon'} · expire {date(c.expires_at)}</p>
      <p className="mt-5 inline-block rounded-lg bg-white px-3 py-2 font-mono text-sm text-ink">{c.code}</p></div>
    <p className="mt-3 break-all text-xs text-muted">Contenu signé du QR code : {c.qr}</p>
    <p className="mt-2 text-xs text-muted">{c.note}</p>
  </Card>;
}
