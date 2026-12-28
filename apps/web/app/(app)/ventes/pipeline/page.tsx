'use client';
import Link from 'next/link';
import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api, ApiError } from '@/lib/api';
import { money } from '@/lib/format';
import { Button, PageHeader, Select, Skeleton, cx, useToast } from '@/components/ui';

export default function PipelinePage() {
  const qc = useQueryClient(); const toast = useToast();
  const pipelines = useQuery({ queryKey: ['pipelines', 'list', {}], queryFn: () => api<any>('/pipelines?pageSize=50') });
  const [pid, setPid] = useState<string>('');
  const current = pid || pipelines.data?.data.find((p: any) => p.is_default)?.id || pipelines.data?.data[0]?.id;
  const board = useQuery({ queryKey: ['board', current], enabled: !!current, queryFn: () => api<any>(`/pipelines/${current}/board`) });
  const [drag, setDrag] = useState<string | null>(null); const [over, setOver] = useState<string | null>(null); const [moving, setMoving] = useState<string | null>(null);

  const drop = (stage: any, e?: React.DragEvent) => { e?.preventDefault(); const id = drag ?? e?.dataTransfer.getData('text/plain') ?? null; setDrag(null); setOver(null); if (id) move(id, stage); };
  const move = async (id: string, stage: any) => {
    const deal = board.data.deals.find((d: any) => d.id === id); if (!deal || deal.stage_id === stage.id) return;
    let lostReason: string | undefined;
    if (stage.kind === 'lost') { lostReason = prompt('Motif de perte (obligatoire pour l’analyse) :') ?? undefined; if (!lostReason) return; }
    // Règle 14 — interface optimiste : la carte change de colonne immédiatement,
    // puis revient à sa place (avec un message) si le serveur refuse.
    const key = ['board', current];
    await qc.cancelQueries({ queryKey: key });
    const snapshot = qc.getQueryData<any>(key);
    qc.setQueryData<any>(key, (old: any) => old && ({ ...old, deals: old.deals.map((d: any) => d.id === id ? { ...d, stage_id: stage.id, status: stage.kind === 'open' ? 'open' : stage.kind } : d) }));
    setMoving(id);
    try {
      const r = await api<any>(`/deals/${id}/move`, { body: { stageId: stage.id, lostReason } });
      if (r.status === 'won') toast('Bravo, opportunité gagnée !');
      qc.invalidateQueries({ queryKey: ['dashboard'] });
    } catch (e) {
      qc.setQueryData(key, snapshot);
      toast(e instanceof ApiError ? `${e.message} — l’opportunité a été remise à sa place.` : 'Déplacement impossible : l’opportunité a été remise à sa place.', 'error');
    } finally { setMoving(null); qc.invalidateQueries({ queryKey: key }); }
  };

  return (
    <div>
      <PageHeader title="Pipeline commercial" subtitle="Glissez une opportunité d’une étape à l’autre. Les montants sont pondérés par la probabilité de l’étape."
        actions={<>
          <Select className="w-auto" value={current ?? ''} onChange={(e) => setPid(e.target.value)} aria-label="Pipeline">{pipelines.data?.data.map((p: any) => <option key={p.id} value={p.id}>{p.name}</option>)}</Select>
          <Link href="/r/deals"><Button variant="ghost">Vue tableau</Button></Link>
        </>} />
      {board.isLoading || !board.data ? <div className="flex gap-4 overflow-hidden">{[1, 2, 3, 4].map((i) => <div key={i} className="w-72 shrink-0 space-y-3 rounded-[14px] bg-mist p-3"><Skeleton className="h-5 w-1/2" /><Skeleton className="h-20" /><Skeleton className="h-20" /></div>)}</div> : (
        <div className="flex gap-4 overflow-x-auto pb-4 scroll-thin">
          {board.data.stages.map((s: any) => {
            const deals = board.data.deals.filter((d: any) => d.stage_id === s.id);
            const total = deals.reduce((a: number, d: any) => a + Number(d.value ?? 0), 0);
            return (
              <section key={s.id} onDragOver={(e) => { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; if (over !== s.id) setOver(s.id); }} onDragLeave={() => setOver(null)} onDrop={(e) => drop(s, e)}
                style={{ ['--d' as any]: board.data.stages.indexOf(s) }} className={cx('r flex w-72 shrink-0 flex-col rounded-[24px] p-3 transition-[background-color,box-shadow] duration-500', over === s.id ? 'bg-sauge shadow-[inset_0_0_0_2px_var(--color-green)]' : s.kind === 'won' ? 'bg-sauge' : s.kind === 'lost' ? 'bg-rose' : ['bg-lavande', 'bg-mist'][board.data.stages.indexOf(s) % 2])}>
                <header className="mb-3 px-1"><div className="flex items-center justify-between"><h2 className="text-sm">{s.name}</h2><span className="rounded-full bg-white px-2 py-0.5 text-xs font-semibold text-muted">{deals.length}</span></div>
                  <p className="text-xs text-muted">{money(total)} · {s.probability ?? 0} %</p></header>
                <div className="flex min-h-24 flex-col gap-2">{deals.map((d: any) => (
                  <article key={d.id} draggable onDragStart={(e) => { e.dataTransfer.setData('text/plain', d.id); e.dataTransfer.effectAllowed = 'move'; setDrag(d.id); }} onDragEnd={() => setDrag(null)}
                    className={cx('cursor-grab rounded-[18px] bg-white p-3.5 text-sm shadow-[0_10px_24px_-16px_rgba(23,24,28,.45)] transition-[transform,box-shadow] duration-500 ease-[var(--ease-out)] hover:-translate-y-1 hover:shadow-[0_22px_36px_-18px_rgba(23,24,28,.5)] active:cursor-grabbing', moving === d.id && 'animate-pulse', drag === d.id && 'rotate-2 scale-[1.03] ring-2 ring-green', drag && drag !== d.id && '[&_*]:pointer-events-none')}>
                    <Link href={`/r/deals/${d.id}`} className="block font-semibold leading-snug">{d.name}</Link>
                    <p className="mt-1 text-xs text-muted">{d.company_name ?? '—'}</p>
                    <div className="mt-2 flex items-center justify-between text-xs"><strong>{money(d.value, d.currency)}</strong><span className="text-muted">{d.owner_name ?? ''}</span></div>
                    <select aria-label={`Déplacer « ${d.name} » vers une autre étape`} value="" onChange={(e) => { const st = board.data.stages.find((x: any) => x.id === e.target.value); if (st) move(d.id, st); }}
                      className="mt-2 w-full rounded-lg border border-line bg-fr px-2 py-1 text-xs text-muted"><option value="">Déplacer vers…</option>{board.data.stages.filter((x: any) => x.id !== s.id).map((x: any) => <option key={x.id} value={x.id}>{x.name}</option>)}</select>
                  </article>))}</div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
