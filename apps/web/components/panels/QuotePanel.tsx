'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { api, ApiError, openApi } from '@/lib/api';
import { money } from '@/lib/format';
import { Button, Card, Input, useToast } from '../ui';
import PaymentLinkBox from './PaymentLinkBox';
import ManualPaymentBox from './ManualPaymentBox';

type Item = { label: string; quantity: number; unit_price: number; discount_pct?: number; tax_pct?: number };

export default function QuotePanel({ id, row }: { id: string; row: any }) {
  const [items, setItems] = useState<Item[]>(row.items?.length ? row.items : [{ label: '', quantity: 1, unit_price: 0, discount_pct: 0, tax_pct: 18 }]);
  const [discount, setDiscount] = useState<number>(Number(row.global_discount ?? 0)); const toast = useToast(); const qc = useQueryClient(); const router = useRouter();
  const set = (i: number, k: keyof Item, v: string) => setItems(items.map((it, j) => (j === i ? { ...it, [k]: k === 'label' ? v : Number(v) } : it)));
  const net = items.reduce((s, i) => s + i.quantity * i.unit_price * (1 - (i.discount_pct ?? 0) / 100), 0);
  const save = async () => {
    try { await api(`/quotes/${id}`, { method: 'PATCH', body: { items, global_discount: discount } }); toast('Devis recalculé et enregistré.'); qc.invalidateQueries({ queryKey: ['quotes', id] }); }
    catch (e) { toast(e instanceof ApiError ? e.message : 'Erreur', 'error'); }
  };
  const dup = async () => { const r = await api<any>(`/quotes/${id}/duplicate`, { method: 'POST' }); router.push(`/r/quotes/${r.id}`); };
  return <><Card title={`Lignes du devis ${row.number}`} action={<div className="flex gap-2"><Button size="sm" variant="ghost" onClick={() => openApi(`/api/v1/quotes/${id}/html`, { html: true }).catch((e) => toast(e.message, 'error'))}>Aperçu / PDF</Button><Button size="sm" variant="ghost" onClick={dup}>Dupliquer</Button></div>}>
    <div className="overflow-x-auto"><table className="w-full min-w-[560px] text-sm"><thead className="text-left text-xs text-muted"><tr><th className="pb-2">Prestation</th><th>Qté</th><th>Prix unitaire</th><th>Remise %</th><th>Taxe %</th><th /></tr></thead>
      <tbody>{items.map((it, i) => <tr key={i}><td className="pr-2 pb-2"><Input value={it.label} onChange={(e) => set(i, 'label', e.target.value)} /></td>
        <td className="pr-2"><Input type="number" className="w-16" value={it.quantity} onChange={(e) => set(i, 'quantity', e.target.value)} /></td>
        <td className="pr-2"><Input type="number" className="w-32" value={it.unit_price} onChange={(e) => set(i, 'unit_price', e.target.value)} /></td>
        <td className="pr-2"><Input type="number" className="w-20" value={it.discount_pct ?? 0} onChange={(e) => set(i, 'discount_pct', e.target.value)} /></td>
        <td className="pr-2"><Input type="number" className="w-20" value={it.tax_pct ?? 0} onChange={(e) => set(i, 'tax_pct', e.target.value)} /></td>
        <td><button className="text-xs text-danger" onClick={() => setItems(items.filter((_, j) => j !== i))} aria-label="Retirer la ligne">✕</button></td></tr>)}</tbody></table></div>
    <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
      <Button size="sm" variant="ghost" onClick={() => setItems([...items, { label: '', quantity: 1, unit_price: 0, discount_pct: 0, tax_pct: 18 }])}>+ Ajouter une ligne</Button>
      <label className="flex items-center gap-2 text-sm">Remise globale <Input type="number" className="w-32" value={discount} onChange={(e) => setDiscount(Number(e.target.value))} /></label>
    </div>
    <div className="mt-4 flex items-center justify-between border-t border-line pt-4"><p className="text-sm">Net HT estimé : <strong>{money(net - discount, row.currency)}</strong> · Total TTC enregistré : <strong>{money(row.total, row.currency)}</strong></p><Button onClick={save}>Enregistrer et recalculer</Button></div>
  </Card>
  {row.status !== 'accepted' && Number(row.total) > 0 && <PaymentLinkBox amount={Number(row.total)} currency={row.currency ?? 'XOF'} description={`le devis ${row.number}`} contactId={row.contact_id} quoteId={id} />}
  {row.status !== 'accepted' && Number(row.total) > 0 && <ManualPaymentBox amount={Number(row.total)} description={`le devis ${row.number}`} contactId={row.contact_id} quoteId={id} />}</>;
}
