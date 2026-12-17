'use client';
import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { api, ApiError } from '@/lib/api';
import { money } from '@/lib/format';
import { Button, Card, Input, Label, Select, useToast } from '../ui';

const METHODES: Record<string, string> = { wave: 'Wave', orange_money: 'Orange Money', mtn_money: 'MTN Money', moov_money: 'Moov Money', virement: 'Virement bancaire', especes: 'Espèces', cheque: 'Chèque' };

// Paiement déjà reçu hors du CRM : on l'enregistre, et le CRM fait la suite (remerciement, devis accepté, points de fidélité).
export default function ManualPaymentBox({ amount, description, contactId, orderId, quoteId }: { amount?: number; description: string; contactId?: string | null; orderId?: string; quoteId?: string }) {
  const [method, setMethod] = useState('wave'); const [amt, setAmt] = useState(amount ? String(amount) : ''); const [ref, setRef] = useState(''); const [busy, setBusy] = useState(false);
  const toast = useToast(); const qc = useQueryClient();
  const save = async () => {
    if (!confirm(`Confirmer la réception de ${money(Number(amt), 'XOF')} par ${METHODES[method]} ?`)) return;
    setBusy(true);
    try {
      await api('/payments/manual', { body: { method, amount: Number(amt), reference: ref || undefined, description, contactId: contactId ?? undefined, orderId, quoteId } });
      toast('Paiement enregistré : remerciement et points de fidélité partent automatiquement.'); setRef('');
      qc.invalidateQueries({ queryKey: ['payments'] }); qc.invalidateQueries({ queryKey: ['quotes'] }); qc.invalidateQueries({ queryKey: ['orders'] }); qc.invalidateQueries({ queryKey: ['contacts'] });
    } catch (e) { toast(e instanceof ApiError ? e.message : 'Enregistrement impossible', 'error'); } finally { setBusy(false); }
  };
  return <Card title="Paiement déjà reçu">
    <p className="mb-3 text-sm text-muted">Le client a payé par Wave, Orange Money, MTN Money, virement ou espèces : enregistrez-le ici. Rien n’est débité : c’est une confirmation de ce que vous avez reçu.</p>
    <div className="grid gap-3 sm:grid-cols-3">
      <label className="block"><Label>Moyen</Label><Select value={method} onChange={(e) => setMethod(e.target.value)}>{Object.entries(METHODES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></label>
      <label className="block"><Label>Montant reçu (FCFA)</Label><Input inputMode="decimal" value={amt} onChange={(e) => setAmt(e.target.value)} /></label>
      <label className="block"><Label>Référence de la transaction</Label><Input placeholder="Facultatif" value={ref} onChange={(e) => setRef(e.target.value)} /></label>
    </div>
    <div className="mt-3"><Button disabled={busy || !(Number(amt) > 0)} onClick={save}>{busy ? 'Enregistrement…' : 'Enregistrer le paiement reçu'}</Button></div>
  </Card>;
}
