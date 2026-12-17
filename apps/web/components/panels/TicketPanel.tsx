'use client';
import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api, ApiError, openApi } from '@/lib/api';
import { dateTime } from '@/lib/format';
import { Button, Card, Skeleton, Textarea, cx, useToast } from '../ui';

export default function TicketPanel({ id, row }: { id: string; row: any }) {
  const qc = useQueryClient(); const toast = useToast(); const [body, setBody] = useState(''); const [internal, setInternal] = useState(false);
  const replies = useQuery({ queryKey: ['tickets', id, 'replies'], queryFn: () => api<any[]>(`/tickets/${id}/replies`) });
  const send = async () => {
    try { await api(`/tickets/${id}/replies`, { body: { body, internal } }); setBody(''); qc.invalidateQueries({ queryKey: ['tickets', id] }); toast(internal ? 'Note interne ajoutée.' : 'Réponse envoyée au client.'); }
    catch (e) { toast(e instanceof ApiError ? e.message : 'Erreur', 'error'); }
  };
  return <Card title={`Ticket #${row.number ?? ''} — échanges`}>
    {row.due_at && <p className="mb-3 text-sm text-muted">Échéance SLA : <strong className="text-ink">{dateTime(row.due_at)}</strong></p>}
    {replies.isLoading ? <Skeleton className="h-32" /> : <div className="mb-4 space-y-3">{replies.data!.length ? replies.data!.map((r) => (
      <div key={r.id} className={cx('rounded-xl p-3 text-sm', r.internal ? 'border border-dashed border-line bg-rose/40' : 'bg-mist')}>
        <p className="mb-1 text-xs text-muted">{r.author_name ?? 'Client'} · {dateTime(r.created_at)}{r.internal && ' · note interne'}</p><p className="whitespace-pre-wrap">{r.body}</p>
        {r.file_id && <button type="button" className="mt-1 block text-xs underline" onClick={() => openApi(`/api/v1/files/${r.file_id}?download=1`, { download: true }).catch(() => {})}>{r.file_name}</button>}
      </div>)) : <p className="text-sm text-muted">Aucun échange pour le moment.</p>}</div>}
    <Textarea value={body} onChange={(e) => setBody(e.target.value)} placeholder="Votre réponse…" />
    <div className="mt-2 flex items-center justify-between"><label className="flex items-center gap-2 text-sm"><input type="checkbox" className="accent-ink" checked={internal} onChange={(e) => setInternal(e.target.checked)} />Note interne (invisible du client)</label><Button size="sm" disabled={!body.trim()} onClick={send}>Envoyer</Button></div>
  </Card>;
}
