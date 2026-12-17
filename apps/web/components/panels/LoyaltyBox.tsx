'use client';
import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api, ApiError } from '@/lib/api';
import { Badge, Button, Input, Label, Select, Skeleton, useToast } from '../ui';

type Prog = { program_id: string; name: string; points: number; tiers: { name: string; min: number }[]; rewards: { name: string; points: number; detail?: string }[]; terms: string | null };
const tierOf = (tiers: Prog['tiers'], n: number) => [...(tiers ?? [])].sort((a, b) => a.min - b.min).filter((t) => n >= t.min).pop();
const nextTier = (tiers: Prog['tiers'], n: number) => [...(tiers ?? [])].sort((a, b) => a.min - b.min).find((t) => t.min > n);

// Fidélité d'un contact : solde par programme, palier, récompenses disponibles, ajout de points à la main.
export default function LoyaltyBox({ contactId }: { contactId: string }) {
  const toast = useToast(); const qc = useQueryClient();
  const { data, isLoading } = useQuery({ queryKey: ['contacts', contactId, 'loyalty'], queryFn: () => api<Prog[]>(`/loyalty/balance/${contactId}`) });
  const [prog, setProg] = useState(''); const [pts, setPts] = useState(''); const [reason, setReason] = useState('');
  const refresh = () => qc.invalidateQueries({ queryKey: ['contacts', contactId, 'loyalty'] });
  const redeem = async (p: Prog, r: Prog['rewards'][number]) => {
    if (!confirm(`Utiliser ${r.points} points pour « ${r.name} » ? Un code est créé et le client est prévenu par e-mail.`)) return;
    try { const res = await api<any>('/loyalty/redeem', { body: { programId: p.program_id, contactId, points: r.points, reward: r.name } }); toast(`Récompense enregistrée. Code : ${res.coupon}`); refresh(); }
    catch (e) { toast(e instanceof ApiError ? e.message : 'Erreur', 'error'); }
  };
  const add = async () => {
    try { await api('/loyalty-transactions', { body: { program_id: prog || data?.[0]?.program_id, contact_id: contactId, points: Number(pts), reason } }); toast('Points ajoutés.'); setPts(''); setReason(''); refresh(); }
    catch (e) { toast(e instanceof ApiError ? e.message : 'Erreur', 'error'); }
  };
  if (isLoading) return <Skeleton className="h-24" />;
  if (!data?.length) return <p className="text-sm text-muted">Aucun programme de fidélité actif.</p>;
  return <div className="space-y-4">
    {data.map((p) => { const t = tierOf(p.tiers, p.points); const nt = nextTier(p.tiers, p.points); return <div key={p.program_id} className="rounded-xl border border-line p-4">
      <div className="flex flex-wrap items-center justify-between gap-2"><strong>{p.name}</strong><span className="text-sm"><strong>{p.points}</strong> points{t && <> · <Badge>{t.name}</Badge></>}</span></div>
      {nt && <p className="mt-1 text-xs text-muted">Encore {nt.min - p.points} points pour le palier {nt.name}.</p>}
      <ul className="mt-3 space-y-1 text-sm">{(p.rewards ?? []).map((r) => <li key={r.name} className="flex items-center justify-between gap-2">
        <span>{r.name} <span className="text-muted">({r.points} pts)</span></span>
        <Button size="sm" variant="ghost" disabled={p.points < r.points} onClick={() => redeem(p, r)}>Utiliser</Button></li>)}</ul>
    </div>; })}
    <div className="rounded-xl bg-mist p-4"><h3 className="mb-2 text-sm">Ajouter ou retirer des points à la main</h3>
      <div className="grid gap-3 sm:grid-cols-3">
        <label><Label>Programme</Label><Select value={prog || data[0].program_id} onChange={(e) => setProg(e.target.value)}>{data.map((p) => <option key={p.program_id} value={p.program_id}>{p.name}</option>)}</Select></label>
        <label><Label>Points (négatif pour retirer)</Label><Input type="number" value={pts} onChange={(e) => setPts(e.target.value)} /></label>
        <label><Label>Motif</Label><Input placeholder="Ex. : entreprise recommandée signée" value={reason} onChange={(e) => setReason(e.target.value)} /></label>
      </div>
      <Button className="mt-3" size="sm" disabled={!Number(pts) || !reason.trim()} onClick={add}>Enregistrer le mouvement</Button></div>
  </div>;
}
