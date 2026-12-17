'use client';
import { useRouteParams } from '@/lib/route';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api, ApiError } from '@/lib/api';
import { useUsers } from '@/lib/hooks';
import { dateTime } from '@/lib/format';
import { valueLabel } from '@/lib/labels';
import { STEP_FIELDS, STEP_LABEL, TRIGGER_LABEL } from '@/lib/automation';
import { Badge, Button, Card, Input, Label, PageHeader, Select, Skeleton, Tabs, Textarea, cx, useToast } from '@/components/ui';

type Step = { key: string; type: string; config: Record<string, any>; next_key?: string | null; else_key?: string | null };
const newKey = (steps: Step[]) => { let i = steps.length + 1; while (steps.some((s) => s.key === `s${i}`)) i++; return `s${i}`; };

function StepCard({ s, steps, onChange, onRemove }: { s: Step; steps: Step[]; onChange: (s: Step) => void; onRemove: () => void }) {
  const users = useUsers(); const lists = useQuery({ queryKey: ['lists', 'list', {}], queryFn: () => api<any>('/lists?pageSize=100') });
  const programs = useQuery({ queryKey: ['loyalty-programs', 'list', {}], queryFn: () => api<any>('/loyalty-programs?pageSize=100'), enabled: s.type === 'add_points' });
  const templates = useQuery({ queryKey: ['templates', 'list', {}], queryFn: () => api<any>('/templates?pageSize=100'), enabled: s.type === 'send_email' });
  const set = (k: string, v: any) => onChange({ ...s, config: { ...s.config, [k]: v } });
  const others = steps.filter((x) => x.key !== s.key);
  return <div className={cx('rounded-[14px] border bg-white p-4', s.type === 'condition' ? 'border-ink' : s.type === 'wait' ? 'border-line bg-lavande/40' : 'border-line')}>
    <div className="mb-3 flex items-center justify-between gap-2"><div className="flex items-center gap-2"><span className="rounded-full bg-ink px-2 py-0.5 font-mono text-[11px] text-white">{s.key}</span>
      <Select className="h-8 w-auto text-[13px]" value={s.type} onChange={(e) => onChange({ ...s, type: e.target.value, config: {} })}>{Object.entries(STEP_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select></div>
      <button className="text-xs text-danger" onClick={onRemove}>Supprimer</button></div>
    <div className="grid gap-3 sm:grid-cols-2">{(STEP_FIELDS[s.type] ?? []).map(([k, label, kind, opts]) => <label key={k} className={kind === 'textarea' ? 'sm:col-span-2' : ''}><Label>{label}</Label>
      {kind === 'textarea' ? <Textarea value={s.config[k] ?? ''} onChange={(e) => set(k, e.target.value)} />
        : kind === 'number' ? <Input type="number" value={s.config[k] ?? ''} onChange={(e) => set(k, e.target.value === '' ? undefined : Number(e.target.value))} />
        : kind === 'user' ? <Select value={s.config[k] ?? ''} onChange={(e) => set(k, e.target.value || undefined)}><option value="">— Responsable du contact —</option>{users.data?.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</Select>
        : kind === 'list' ? <Select value={s.config[k] ?? ''} onChange={(e) => set(k, e.target.value)}><option value="">—</option>{lists.data?.data.map((l: any) => <option key={l.id} value={l.id}>{l.name}</option>)}</Select>
        : kind === 'template' ? <Select value={s.config[k] ?? ''} onChange={(e) => set(k, e.target.value || undefined)}><option value="">— Aucun : objet et message ci-dessous —</option>{templates.data?.data.filter((t: any) => (t.channel ?? 'email') === 'email').map((t: any) => <option key={t.id} value={t.id}>{t.name}</option>)}</Select>
        : kind === 'program' ? <Select value={s.config[k] ?? ''} onChange={(e) => set(k, e.target.value || undefined)}><option value="">—</option>{programs.data?.data.map((p: any) => <option key={p.id} value={p.id}>{p.name}</option>)}</Select>
        : kind === 'bool' ? <label className="flex h-10 items-center gap-2 text-sm"><input type="checkbox" className="accent-ink" checked={!!s.config[k]} onChange={(e) => set(k, e.target.checked || undefined)} /> Oui</label>
        : kind === 'select' ? <Select value={s.config[k] ?? ''} onChange={(e) => set(k, e.target.value)}><option value="">—</option>{opts!.map((o) => <option key={o} value={o}>{valueLabel(o)}</option>)}</Select>
        : <Input value={s.config[k] ?? ''} onChange={(e) => set(k, e.target.value)} />}</label>)}
      {s.type === 'assign' && <label className="sm:col-span-2"><Label>Répartition entre (tour de rôle)</Label><div className="flex flex-wrap gap-3">{users.data?.map((u) => <label key={u.id} className="flex items-center gap-1 text-sm"><input type="checkbox" className="accent-ink" checked={(s.config.userIds ?? []).includes(u.id)} onChange={(e) => set('userIds', e.target.checked ? [...(s.config.userIds ?? []), u.id] : (s.config.userIds ?? []).filter((x: string) => x !== u.id))} />{u.name}</label>)}</div></label>}
    </div>
    {s.type !== 'end' && <div className="mt-3 grid gap-3 border-t border-line pt-3 sm:grid-cols-2">
      <label><Label>{s.type === 'condition' ? 'Si OUI, aller à' : 'Étape suivante'}</Label><Select value={s.next_key ?? ''} onChange={(e) => onChange({ ...s, next_key: e.target.value || null })}><option value="">— Fin —</option>{others.map((o) => <option key={o.key} value={o.key}>{o.key} · {STEP_LABEL[o.type]}</option>)}</Select></label>
      {s.type === 'condition' && <label><Label>Si NON, aller à</Label><Select value={s.else_key ?? ''} onChange={(e) => onChange({ ...s, else_key: e.target.value || null })}><option value="">— Fin —</option>{others.map((o) => <option key={o.key} value={o.key}>{o.key} · {STEP_LABEL[o.type]}</option>)}</Select></label>}
    </div>}
  </div>;
}

export default function WorkflowEditor() {
  const { id } = useRouteParams<{ id: string }>('/automatisations/[id]'); const isNew = id === 'nouveau'; const router = useRouter(); const qc = useQueryClient(); const toast = useToast();
  const wf = useQuery({ queryKey: ['workflows', id], enabled: !isNew, queryFn: () => api<any>(`/workflows/${id}`) });
  const [d, setD] = useState<any>(isNew ? { name: 'Nouveau scénario', trigger: { type: 'contact.created' }, allow_reentry: false, steps: [{ key: 's1', type: 'send_email', config: { subject: 'Bienvenue {{contact.first_name|}}', body: 'Merci pour votre confiance.' }, next_key: null }] } : null);
  const [tab, setTab] = useState('builder'); const [execId, setExecId] = useState<string | null>(null);
  useEffect(() => { if (wf.data && !d) setD(wf.data); }, [wf.data, d]);
  const execs = useQuery({ queryKey: ['workflows', id, 'executions'], enabled: !isNew && tab === 'runs', queryFn: () => api<any[]>(`/workflows/${id}/executions`) });
  const logs = useQuery({ queryKey: ['exec-logs', execId], enabled: !!execId, queryFn: () => api<any[]>(`/workflow-executions/${execId}/logs`) });
  if (!d) return <Skeleton className="h-96" />;
  const run = (fn: () => Promise<void>) => fn().catch((e) => toast(e instanceof ApiError ? e.message : 'Erreur', 'error'));
  const save = () => run(async () => {
    const body = { name: d.name, trigger: d.trigger, allow_reentry: !!d.allow_reentry, steps: d.steps.map((s: Step) => ({ key: s.key, type: s.type, config: s.config ?? {}, next_key: s.next_key ?? null, else_key: s.else_key ?? null })) };
    const r = isNew ? await api<any>('/workflows', { body }) : await api<any>(`/workflows/${id}`, { method: 'PUT', body });
    toast('Scénario enregistré (graphe validé : pas de boucle sans délai).'); qc.invalidateQueries({ queryKey: ['workflows'] }); if (isNew) router.replace(`/automatisations/${r.id}`);
  });
  const status = (verb: 'activate' | 'pause') => run(async () => { await api(`/workflows/${id}/${verb}`, { method: 'POST' }); setD({ ...d, status: verb === 'activate' ? 'active' : 'paused' }); qc.invalidateQueries({ queryKey: ['workflows'] }); toast(verb === 'activate' ? 'Scénario activé.' : 'Scénario en pause : les exécutions en cours reprendront à la réactivation.'); });
  const setStep = (i: number, s: Step) => setD({ ...d, steps: d.steps.map((x: Step, j: number) => (j === i ? s : x)) });
  return <div>
    <p className="mb-2 text-sm"><Link href="/automatisations" className="text-muted hover:text-ink">← Automatisations</Link></p>
    <PageHeader title={d.name} subtitle={isNew ? 'Brouillon' : `Version ${d.version}`} actions={<>
      {!isNew && <Badge value={d.status} />}
      {!isNew && (d.status === 'active' ? <Button variant="ghost" onClick={() => status('pause')}>Mettre en pause</Button> : <Button variant="soft" onClick={() => status('activate')}>Activer</Button>)}
      <Button onClick={save}>Enregistrer</Button></>} />
    {!isNew && <Tabs value={tab} onChange={setTab} tabs={[{ key: 'builder', label: 'Constructeur' }, { key: 'runs', label: 'Exécutions et journal' }]} />}
    {tab === 'builder' && <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
      <Card title="Déclencheur"><div className="space-y-3">
        <label className="block"><Label>Nom</Label><Input value={d.name} onChange={(e) => setD({ ...d, name: e.target.value })} /></label>
        <label className="block"><Label>Quand</Label><Select value={d.trigger.type} onChange={(e) => setD({ ...d, trigger: { ...d.trigger, type: e.target.value } })}>{Object.entries(TRIGGER_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select></label>
        <label className="block"><Label hint="JSON, facultatif">Filtre sur l’événement</Label><Input placeholder='{"slug":"demande-audit"}' defaultValue={d.trigger.filter ? JSON.stringify(d.trigger.filter) : ''} onBlur={(e) => { try { setD({ ...d, trigger: { ...d.trigger, filter: e.target.value ? JSON.parse(e.target.value) : undefined } }); } catch { toast('Filtre JSON invalide', 'error'); } }} /></label>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="accent-ink" checked={!!d.allow_reentry} onChange={(e) => setD({ ...d, allow_reentry: e.target.checked })} />Un contact peut repasser dans le scénario</label>
        <p className="text-xs text-muted">Protection : un même événement ne déclenche jamais deux exécutions (contrôle de doublons) ; 50 étapes maximum par exécution.</p>
      </div></Card>
      <div className="space-y-3">{d.steps.map((s: Step, i: number) => <div key={s.key}><StepCard s={s} steps={d.steps} onChange={(x) => setStep(i, x)} onRemove={() => setD({ ...d, steps: d.steps.filter((_: Step, j: number) => j !== i).map((x: Step) => ({ ...x, next_key: x.next_key === s.key ? null : x.next_key, else_key: x.else_key === s.key ? null : x.else_key })) })} />
        {i < d.steps.length - 1 && <div className="ml-6 h-4 border-l-2 border-dashed border-line" />}</div>)}
        <Button variant="ghost" onClick={() => { const key = newKey(d.steps); const last = d.steps[d.steps.length - 1]; setD({ ...d, steps: [...d.steps.map((x: Step) => (x === last && !x.next_key && x.type !== 'end' ? { ...x, next_key: key } : x)), { key, type: 'wait', config: { days: 1 }, next_key: null }] }); }}>+ Ajouter une étape</Button>
      </div>
    </div>}
    {tab === 'runs' && <div className="grid gap-6 lg:grid-cols-2">
      <Card title="Dernières exécutions">{execs.isLoading ? <Skeleton className="h-40" /> : <ul className="divide-y divide-line text-sm">{execs.data!.map((e) => <li key={e.id}><button onClick={() => setExecId(e.id)} className={cx('flex w-full items-center justify-between gap-2 py-2.5 text-left', execId === e.id && 'font-semibold')}>
        <span className="min-w-0"><span className="block truncate">{e.contact_name || e.email || 'Contact'}</span><span className="text-xs text-muted">{dateTime(e.created_at)} · étape {e.current_step ?? '—'} · {e.steps_run} exécutées{e.next_run_at ? ` · reprise ${dateTime(e.next_run_at)}` : ''}</span></span><Badge value={e.status} /></button></li>)}</ul>}</Card>
      <Card title="Journal d’exécution">{!execId ? <p className="text-sm text-muted">Sélectionnez une exécution.</p> : logs.isLoading ? <Skeleton className="h-32" /> :
        <ol className="space-y-2 text-sm">{logs.data!.map((l: any, i: number) => <li key={i} className="rounded-lg bg-mist p-2"><span className="text-xs text-muted">{dateTime(l.created_at)} · {l.step_key} · {valueLabel(l.status ?? l.level)}</span><p>{l.message}</p></li>)}</ol>}</Card>
    </div>}
  </div>;
}
