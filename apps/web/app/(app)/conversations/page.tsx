'use client';
import { Suspense, useEffect, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api, ApiError, qs } from '@/lib/api';
import { useUsers } from '@/lib/hooks';
import { dateTime } from '@/lib/format';
import { valueLabel } from '@/lib/labels';
import { Badge, Button, Empty, Select, Skeleton, Textarea, cx, useToast } from '@/components/ui';
import AiBox from '@/components/panels/AiBox';

function Inbox() {
  const sp = useSearchParams()!; const router = useRouter(); const qc = useQueryClient(); const toast = useToast(); const users = useUsers();
  const [channel, setChannel] = useState(''); const [status, setStatus] = useState('open');
  const id = sp.get('id');
  const list = useQuery({ queryKey: ['conversations', 'list', { channel, status }], refetchInterval: 30_000,
    queryFn: () => api<any>(`/conversations${qs({ pageSize: 50, 'filter[channel]': channel, 'filter[status]': status, sort: 'last_message_at:desc' })}`) });
  const conv = useQuery({ queryKey: ['conversations', id, 'messages'], enabled: !!id, refetchInterval: 15_000, queryFn: () => api<any>(`/conversations/${id}/messages`) });
  const replies = useQuery({ queryKey: ['reply-templates', 'list', {}], queryFn: () => api<any>('/reply-templates?pageSize=100') });
  const [body, setBody] = useState(''); const [internal, setInternal] = useState(false); const end = useRef<HTMLDivElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }); }, [conv.data?.messages?.length]);
  const run = (fn: () => Promise<void>) => fn().catch((e) => toast(e instanceof ApiError ? e.message : 'Erreur', 'error'));
  const send = () => run(async () => { await api(`/conversations/${id}/reply`, { body: { body, internal } }); setBody(''); qc.invalidateQueries({ queryKey: ['conversations'] }); });
  const patch = (b: any) => run(async () => { await api(`/conversations/${id}`, { method: 'PATCH', body: b }); qc.invalidateQueries({ queryKey: ['conversations'] }); });
  const c = conv.data?.conversation;
  return (
    <div className="-mx-4 -my-6 grid h-[calc(100dvh-65px)] md:-mx-8 md:-my-8 lg:grid-cols-[340px_1fr]">
      <aside className={cx('flex min-h-0 flex-col border-r border-line', id && 'hidden lg:flex')}>
        <div className="flex gap-2 border-b border-line p-3">
          <Select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Statut"><option value="open">Ouvertes</option><option value="pending">En attente</option><option value="closed">Fermées</option><option value="">Toutes</option></Select>
          <Select value={channel} onChange={(e) => setChannel(e.target.value)} aria-label="Canal"><option value="">Tous canaux</option>{['email', 'chat', 'whatsapp', 'sms', 'messenger', 'instagram'].map((x) => <option key={x} value={x}>{valueLabel(x)}</option>)}</Select>
        </div>
        <div className="flex-1 overflow-y-auto scroll-thin">{list.isLoading ? <div className="space-y-3 p-3">{[1, 2, 3, 4, 5].map((i) => <Skeleton key={i} className="h-14" />)}</div>
          : list.error ? <Empty title="Chargement impossible" text={(list.error as Error).message} />
          : !list.data.data.length ? <Empty title="Boîte vide" text="Aucune conversation dans ce filtre." />
          : list.data.data.map((x: any) => <button key={x.id} onClick={() => router.push(`/conversations?id=${x.id}`)} className={cx('block w-full border-b border-line px-4 py-3 text-left hover:bg-mist', id === x.id && 'bg-lavande')}>
            <div className="flex items-center justify-between gap-2"><span className={cx('truncate text-sm', x.unread && 'font-semibold')}>{x.contact_name || x.contact_email || 'Visiteur'}</span><span className="shrink-0 text-[11px] text-muted">{dateTime(x.last_message_at)}</span></div>
            <div className="mt-0.5 flex items-center gap-2 text-xs text-muted"><Badge t="mist">{valueLabel(x.channel)}</Badge><span className="truncate">{x.subject}</span>{x.priority === 'high' || x.priority === 'urgent' ? <Badge value={x.priority} /> : null}</div></button>)}</div>
      </aside>
      <section className={cx('flex min-h-0 flex-col', !id && 'hidden lg:flex')}>
        {!id ? <Empty title="Sélectionnez une conversation" text="E-mail, chat web, WhatsApp, SMS, Messenger et Instagram arrivent dans cette boîte unique." />
          : !c ? <div className="p-6"><Skeleton className="h-40" /></div> : <>
          <header className="flex flex-wrap items-center gap-2 border-b border-line px-4 py-3">
            <button className="lg:hidden" onClick={() => router.push('/conversations')}>←</button>
            <div className="min-w-0 flex-1"><p className="truncate font-semibold">{[c.first_name, c.last_name].filter(Boolean).join(' ') || c.email || 'Visiteur'}</p><p className="text-xs text-muted">{valueLabel(c.channel)} · {c.email ?? c.phone ?? ''}</p></div>
            <Select className="h-8 w-auto text-xs" value={c.assignee_id ?? ''} onChange={(e) => run(async () => { await api(`/conversations/${id}/assign`, { body: { assigneeId: e.target.value || null } }); qc.invalidateQueries({ queryKey: ['conversations'] }); toast('Conversation attribuée.'); })} aria-label="Attribuer"><option value="">Non attribuée</option>{users.data?.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</Select>
            <Select className="h-8 w-auto text-xs" value={c.priority} onChange={(e) => patch({ priority: e.target.value })} aria-label="Priorité">{['low', 'normal', 'high', 'urgent'].map((p) => <option key={p} value={p}>{valueLabel(p)}</option>)}</Select>
            <Button size="sm" variant="ghost" onClick={() => patch({ status: c.status === 'closed' ? 'open' : 'closed' })}>{c.status === 'closed' ? 'Rouvrir' : 'Fermer'}</Button>
          </header>
          <div className="flex-1 space-y-3 overflow-y-auto bg-mist/50 p-4 scroll-thin">{conv.data.messages.map((m: any) => (
            <div key={m.id} className={cx('max-w-[80%] rounded-2xl px-4 py-2.5 text-sm', m.direction === 'in' ? 'bg-white' : m.direction === 'note' ? 'ml-auto border border-dashed border-line bg-rose/50' : 'ml-auto bg-ink text-white')}>
              <p className="whitespace-pre-wrap">{m.body}</p><p className={cx('mt-1 text-[11px]', m.direction === 'out' ? 'text-white/60' : 'text-muted')}>{m.author_name ?? ''} {dateTime(m.created_at)}{m.direction === 'note' && ' · note interne'}{m.status && m.direction === 'out' ? ` · ${valueLabel(m.status)}` : ''}</p></div>))}<div ref={end} /></div>
          <footer className="space-y-2 border-t border-line p-3">
            <Select aria-label="Modèle de réponse" value="" onChange={(e) => { const r = replies.data?.data.find((x: any) => x.id === e.target.value); if (r) setBody(String(r.body).replace(/\{prénom\}/g, c?.first_name || '').replace(/Bonjour ,/g, 'Bonjour,')); }}>
              <option value="">Insérer un modèle de réponse…</option>{[...(replies.data?.data ?? [])].sort((x: any, y: any) => x.name.localeCompare(y.name, 'fr')).map((r: any) => <option key={r.id} value={r.id}>{r.name}</option>)}</Select>
            <Textarea value={body} onChange={(e) => setBody(e.target.value)} placeholder={internal ? 'Note interne visible de l’équipe uniquement…' : 'Votre réponse…'} className="min-h-20" />
            <div className="flex items-center justify-between gap-2"><label className="flex items-center gap-2 text-sm"><input type="checkbox" className="accent-ink" checked={internal} onChange={(e) => setInternal(e.target.checked)} />Note interne</label>
              <Button disabled={!body.trim()} onClick={send}>{internal ? 'Ajouter la note' : 'Envoyer'}</Button></div>
            <details className="text-sm"><summary className="cursor-pointer text-muted">Résumé IA de la conversation</summary><div className="mt-2"><AiBox feature="summarize_conversation" conversationId={id} prompt="Résume la conversation et propose une réponse." label="Résumer" /></div></details>
          </footer></>}
      </section>
    </div>
  );
}
export default function ConversationsPage() { return <Suspense><Inbox /></Suspense>; }
