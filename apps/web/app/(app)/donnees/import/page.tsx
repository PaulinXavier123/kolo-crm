'use client';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api, ApiError } from '@/lib/api';
import { fieldLabel } from '@/lib/labels';
import { num } from '@/lib/format';
import { Button, Card, PageHeader, Select, useToast } from '@/components/ui';

export default function ImportPage() {
  const toast = useToast(); const [p, setP] = useState<any>(null); const [mapping, setMapping] = useState<Record<string, string>>({}); const [busy, setBusy] = useState(false);
  const [onDup, setOnDup] = useState<'skip' | 'update'>('skip'); const [listId, setListId] = useState(''); const [consent, setConsent] = useState(false); const [done, setDone] = useState(false);
  const lists = useQuery({ queryKey: ['lists', 'list', {}], queryFn: () => api<any>('/lists?pageSize=100') });
  const upload = async (f: File) => {
    setBusy(true); setDone(false);
    try { const fd = new FormData(); fd.append('file', f); const r = await api<any>('/contacts/import/preview', { body: fd }); setP(r); setMapping(r.mapping); }
    catch (e) { toast(e instanceof ApiError ? e.message : 'Fichier illisible', 'error'); } finally { setBusy(false); }
  };
  const commit = async () => {
    try { await api('/contacts/import/commit', { body: { token: p.token, mapping, onDuplicate: onDup, listId: listId || undefined, consent } }); setDone(true); toast('Import lancé : vous recevrez une notification à la fin.'); }
    catch (e) { toast(e instanceof ApiError ? e.message : 'Import impossible', 'error'); }
  };
  return <div>
    <PageHeader title="Importer des contacts" subtitle="CSV (séparateur ; ou ,), XLSX ou JSON — 50 000 lignes maximum. Aperçu, contrôle des colonnes et des doublons avant validation." />
    <Card className="mb-6"><input type="file" accept=".csv,.xlsx,.json" disabled={busy} onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} className="text-sm" />{busy && <p className="mt-2 text-sm text-muted">Analyse du fichier…</p>}</Card>
    {p && <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">{[['Lignes', p.total], ['Déjà en base (e-mail)', p.duplicates], ['Lignes en erreur', p.errorCount], ['Colonnes', p.headers.length]].map(([l, v]) => <div key={l} className="rounded-[14px] border border-line p-4"><p className="text-xs text-muted">{l}</p><p className="text-xl font-semibold">{num(v)}</p></div>)}</div>
      <Card title="Correspondance des colonnes"><div className="grid gap-3 md:grid-cols-2">{p.headers.map((h: string) => <label key={h} className="flex items-center gap-3 text-sm"><span className="w-40 truncate font-semibold">{h}</span>
        <Select value={mapping[h] ?? ''} onChange={(e) => setMapping({ ...mapping, [h]: e.target.value })}><option value="">— Ignorer —</option>{p.targetColumns.map((t: string) => <option key={t} value={t}>{fieldLabel(t)}</option>)}</Select></label>)}</div></Card>
      {p.errors.length > 0 && <Card title="Erreurs détectées"><ul className="max-h-48 overflow-y-auto text-sm text-danger">{p.errors.map((e: any, i: number) => <li key={i}>Ligne {e.row} : {e.message}</li>)}</ul></Card>}
      <Card title="Aperçu (10 premières lignes)"><div className="overflow-x-auto"><table className="w-full text-xs"><thead><tr>{p.headers.map((h: string) => <th key={h} className="px-2 py-1 text-left">{h}</th>)}</tr></thead><tbody>{p.sample.map((r: any, i: number) => <tr key={i} className="border-t border-line">{p.headers.map((h: string) => <td key={h} className="px-2 py-1">{r[h]}</td>)}</tr>)}</tbody></table></div></Card>
      <Card title="Options"><div className="grid gap-4 md:grid-cols-3">
        <label className="text-sm">Doublons<Select value={onDup} onChange={(e) => setOnDup(e.target.value as any)}><option value="skip">Ignorer les contacts existants</option><option value="update">Mettre à jour les contacts existants</option></Select></label>
        <label className="text-sm">Ajouter à la liste<Select value={listId} onChange={(e) => setListId(e.target.value)}><option value="">— Aucune —</option>{lists.data?.data.map((l: any) => <option key={l.id} value={l.id}>{l.name}</option>)}</Select></label>
        <label className="flex items-center gap-2 pt-6 text-sm"><input type="checkbox" className="accent-ink" checked={consent} onChange={(e) => setConsent(e.target.checked)} />J’atteste disposer du consentement e-mail de ces contacts</label></div>
        <Button className="mt-5" onClick={commit} disabled={done || !Object.values(mapping).some((v) => v === 'email' || v === 'phone')}>{done ? 'Import en cours…' : `Importer ${num(p.total - p.errorCount)} contacts`}</Button></Card>
    </div>}
  </div>;
}
