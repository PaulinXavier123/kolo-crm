'use client';
import { useQueryClient } from '@tanstack/react-query';
import { api, ApiError } from '@/lib/api';
import { Badge, Button, Card, useToast } from '../ui';

export default function PaymentPanel({ id, row }: { id: string; row: any }) {
  const qc = useQueryClient(); const toast = useToast();
  const act = async (verb: 'simulate' | 'refund') => {
    if (verb === 'refund' && !confirm('Marquer ce paiement comme remboursé ? Le remboursement réel s’effectue chez le prestataire.')) return;
    try { await api(`/payments/${id}/${verb}`, { method: 'POST' }); toast('Statut mis à jour.'); qc.invalidateQueries({ queryKey: ['payments'] }); }
    catch (e) { toast(e instanceof ApiError ? e.message : 'Erreur', 'error'); }
  };
  return <Card title="Transaction" action={<Badge value={row.status} />}>
    <p className="mb-3 text-sm text-muted">KOLO CRM ne stocke jamais de données de carte : le paiement est traité par le prestataire ({row.provider}). Le statut est confirmé par webhook signé.</p>
    {row.payment_url && <p className="mb-4 break-all text-sm">Lien de paiement : <a className="underline" href={row.payment_url} target="_blank" rel="noopener">{row.payment_url}</a></p>}
    <div className="flex gap-2">{row.provider === 'sandbox' && row.status === 'pending' && <Button variant="soft" onClick={() => act('simulate')}>Simuler le paiement (test)</Button>}
      {row.status === 'succeeded' && <Button variant="danger" onClick={() => act('refund')}>Marquer remboursé</Button>}</div>
  </Card>;
}
