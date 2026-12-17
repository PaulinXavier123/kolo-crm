'use client';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { money } from '@/lib/format';
import { Card, Skeleton } from '../ui';
import PaymentLinkBox from './PaymentLinkBox';
import ManualPaymentBox from './ManualPaymentBox';

export default function OrderPanel({ id, row }: { id: string; row: any }) {
  const items = useQuery({ queryKey: ['orders', id, 'items'], queryFn: () => api<any[]>(`/orders/${id}/items`) });
  return <><Card title="Articles">{items.isLoading ? <Skeleton className="h-20" /> : <table className="w-full text-sm"><tbody>{items.data!.map((i) => <tr key={i.id} className="border-b border-line"><td className="py-2">{i.name}</td><td>× {i.quantity}</td><td className="text-right">{money(i.unit_price * i.quantity, row.currency)}</td></tr>)}</tbody>
    <tfoot><tr><td className="pt-3 font-semibold" colSpan={2}>Total</td><td className="pt-3 text-right font-semibold">{money(row.total, row.currency)}</td></tr></tfoot></table>}</Card>
    {['pending', 'cart', 'abandoned'].includes(row.status) && <PaymentLinkBox amount={Number(row.total)} currency={row.currency} description={`la commande ${row.number}`} contactId={row.contact_id} orderId={row.id} />}
    {['pending', 'cart', 'abandoned'].includes(row.status) && <ManualPaymentBox amount={Number(row.total)} description={`la commande ${row.number}`} contactId={row.contact_id} orderId={row.id} />}</>;
}
