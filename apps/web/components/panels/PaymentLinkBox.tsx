'use client';
import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { api, ApiError } from '@/lib/api';
import { money } from '@/lib/format';
import { Button, Card, Input, Label, Select, useToast } from '../ui';

// Lien de paiement chez un prestataire agréé (aucune donnée de carte dans le CRM). Montant et devise modifiables avant création.
export default function PaymentLinkBox({ amount, currency, description, contactId, orderId, quoteId }: { amount: number; currency: string; description: string; contactId?: string | null; orderId?: string; quoteId?: string }) {
  const [provider, setProvider] = useState('cinetpay'); const [amt, setAmt] = useState(String(amount || '')); const [cur, setCur] = useState(currency || 'XOF');
  const [link, setLink] = useState<{ url: string; sandbox: boolean } | null>(null); const [busy, setBusy] = useState(false);
  const toast = useToast(); const qc = useQueryClient();
  // Les données de la fiche arrivent parfois après le premier affichage : on reprend le montant tant que l'utilisateur ne l'a pas saisi.
  useEffect(() => { if (Number(amount) > 0) setAmt((a) => (a && Number(a) > 0 ? a : String(Number(amount)))); }, [amount]);
  useEffect(() => { if (currency) setCur((c) => (c && c !== 'XOF' ? c : currency)); }, [currency]);
  const create = async () => {
    setBusy(true);
    try {
      const r = await api<any>('/payments/link', { body: { provider, amount: Number(amt), currency: cur.toUpperCase(), description, contactId: contactId ?? undefined, orderId, quoteId } });
      setLink({ url: r.url, sandbox: r.sandbox }); qc.invalidateQueries({ queryKey: ['payments'] });
      toast(r.sandbox ? 'Lien de test créé : aucun prestataire réel n’est connecté.' : 'Lien de paiement créé.', r.sandbox ? 'error' : 'ok');
    } catch (e) { toast(e instanceof ApiError ? e.message : 'Création impossible', 'error'); } finally { setBusy(false); }
  };
  const wa = link ? `https://wa.me/?text=${encodeURIComponent(`Bonjour, voici le lien pour régler ${description} (${money(Number(amt), cur)}) : ${link.url}`)}` : '';
  return <Card title="Encaisser">
    <div className="grid gap-3 sm:grid-cols-3">
      <label className="block"><Label>Moyen de paiement</Label><Select value={provider} onChange={(e) => { setProvider(e.target.value); if (e.target.value === 'paypal' && cur === 'XOF') setCur('EUR'); }}>
        <option value="cinetpay">Mobile Money / carte (CinetPay)</option><option value="stripe">Carte bancaire (Stripe)</option><option value="paypal">PayPal (EUR / USD)</option><option value="sandbox">Lien de test</option></Select></label>
      <label className="block"><Label>Montant</Label><Input inputMode="decimal" value={amt} onChange={(e) => setAmt(e.target.value)} /></label>
      <label className="block"><Label>Devise</Label><Input maxLength={3} value={cur} onChange={(e) => setCur(e.target.value.toUpperCase())} /></label>
    </div>
    <div className="mt-3"><Button disabled={busy || !(Number(amt) > 0)} onClick={create}>{busy ? 'Création…' : 'Créer le lien de paiement'}</Button></div>
    {link && <div className="mt-4 rounded-xl bg-mist p-3 text-sm">
      <p className="font-semibold">{link.sandbox ? 'Lien de test (aucun encaissement réel)' : 'Lien à envoyer au client'}</p>
      <code className="mt-1 block break-all">{link.url}</code>
      <div className="mt-2 flex flex-wrap gap-2"><Button size="sm" variant="ghost" onClick={() => navigator.clipboard.writeText(link.url).then(() => toast('Copié.'))}>Copier</Button>
        <a className="inline-flex h-8 items-center rounded-full border border-line px-3 text-sm" href={wa} target="_blank" rel="noopener">Envoyer par WhatsApp</a></div>
      <p className="mt-2 text-xs text-muted">Le statut passe à « Réussi » automatiquement quand le prestataire confirme le paiement.</p>
    </div>}
  </Card>;
}
