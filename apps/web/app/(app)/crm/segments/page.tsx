'use client';
import Link from 'next/link';
import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api, ApiError } from '@/lib/api';
import { useDebounced } from '@/lib/hooks';
import { Button, Card, Input, PageHeader, Select, Skeleton, useToast } from '@/components/ui';

type Rule = { field: string; operator: string; value?: any; days?: number };
type Group = { op: 'and' | 'or'; not?: boolean; rules: (Rule | Group)[] };
const FIELDS = [['status', 'Statut'], ['score', 'Score'], ['city', 'Ville'], ['country', 'Pays'], ['source', 'Source'], ['job_title', 'Fonction'], ['email', 'E-mail'], ['phone', 'Téléphone'], ['created_at', 'Date de création'], ['last_interaction_at', 'Dernière interaction'], ['tags', 'Tags'], ['list', 'Liste'], ['event', 'Comportement observé']];
const OPS: Record<string, [string, string][]> = {
  default: [['eq', 'est égal à'], ['neq', 'est différent de'], ['contains', 'contient'], ['not_contains', 'ne contient pas'], ['empty', 'est vide'], ['not_empty', 'n’est pas vide'], ['gt', 'supérieur à'], ['lt', 'inférieur à']],
  date: [['before', 'avant le'], ['after', 'après le'], ['empty', 'est vide'], ['not_empty', 'n’est pas vide']],
  tags: [['has_tag', 'a le tag'], ['not_has_tag', 'n’a pas le tag']], list: [['in_list', 'est abonné à la liste']],
  event: [['did_event', 'a réalisé l’événement'], ['not_did_event', 'n’a pas réalisé l’événement']],
};
const opsFor = (f: string) => OPS[f] ?? (f.endsWith('_at') ? OPS.date : OPS.default);
const isGroup = (r: any): r is Group => Array.isArray(r?.rules);

function GroupEditor({ g, onChange, depth = 0 }: { g: Group; onChange: (g: Group) => void; depth?: number }) {
  const lists = useQuery({ queryKey: ['lists', 'list', {}], queryFn: () => api<any>('/lists?pageSize=100') });
  const upd = (i: number, r: Rule | Group) => onChange({ ...g, rules: g.rules.map((x, j) => (j === i ? r : x)) });
  return (
    <div className={depth ? 'rounded-xl border border-dashed border-line p-3' : ''}>
      <div className="mb-3 flex flex-wrap items-center gap-2 text-sm">
        <Select className="w-auto" value={g.op} onChange={(e) => onChange({ ...g, op: e.target.value as any })}><option value="and">Toutes les conditions (ET)</option><option value="or">Au moins une condition (OU)</option></Select>
        <label className="flex items-center gap-1"><input type="checkbox" className="accent-ink" checked={!!g.not} onChange={(e) => onChange({ ...g, not: e.target.checked })} />Négation (NON)</label>
      </div>
      <div className="space-y-2">{g.rules.map((r, i) => isGroup(r) ? <div key={i} className="flex gap-2"><div className="flex-1"><GroupEditor g={r} depth={depth + 1} onChange={(x) => upd(i, x)} /></div><button className="text-xs text-danger" onClick={() => onChange({ ...g, rules: g.rules.filter((_, j) => j !== i) })}>✕</button></div> : (
        <div key={i} className="flex flex-wrap items-center gap-2">
          <Select className="w-44" value={r.field} onChange={(e) => upd(i, { field: e.target.value, operator: opsFor(e.target.value)[0][0] })}>{FIELDS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select>
          <Select className="w-52" value={r.operator} onChange={(e) => upd(i, { ...r, operator: e.target.value })}>{opsFor(r.field).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select>
          {!['empty', 'not_empty'].includes(r.operator) && (r.field === 'list'
            ? <Select className="w-52" value={r.value ?? ''} onChange={(e) => upd(i, { ...r, value: e.target.value })}><option value="">— Liste —</option>{lists.data?.data.map((l: any) => <option key={l.id} value={l.id}>{l.name}</option>)}</Select>
            : <Input className="w-48" type={r.field.endsWith('_at') ? 'date' : r.field === 'score' ? 'number' : 'text'} placeholder={r.field === 'event' ? 'ex. email.clicked' : 'Valeur'} value={r.value ?? ''} onChange={(e) => upd(i, { ...r, value: r.field === 'score' ? Number(e.target.value) : e.target.value })} />)}
          {r.field === 'event' && <Input className="w-28" type="number" placeholder="jours" value={r.days ?? ''} onChange={(e) => upd(i, { ...r, days: Number(e.target.value) || undefined })} />}
          <button className="text-xs text-danger" onClick={() => onChange({ ...g, rules: g.rules.filter((_, j) => j !== i) })} aria-label="Retirer la condition">✕</button>
        </div>))}</div>
      <div className="mt-3 flex gap-2"><Button size="sm" variant="ghost" onClick={() => onChange({ ...g, rules: [...g.rules, { field: 'status', operator: 'eq', value: 'lead' }] })}>+ Condition</Button>
        {depth < 2 && <Button size="sm" variant="ghost" onClick={() => onChange({ ...g, rules: [...g.rules, { op: 'or', rules: [{ field: 'city', operator: 'eq', value: 'Abidjan' }] }] })}>+ Groupe</Button>}</div>
    </div>
  );
}

export default function Segments() {
  const qc = useQueryClient(); const toast = useToast();
  const segs = useQuery({ queryKey: ['segments', 'list', {}], queryFn: () => api<any>('/segments?pageSize=100') });
  const [editing, setEditing] = useState<{ id?: string; name: string; definition: Group } | null>(null);
  const def = useDebounced(editing?.definition, 500);
  const preview = useQuery({ queryKey: ['segment-preview', def], enabled: !!def, queryFn: () => api<any>('/segments/preview', { body: { definition: def } }) });
  const save = async () => {
    if (!editing) return;
    try { if (editing.id) await api(`/segments/${editing.id}`, { method: 'PATCH', body: { name: editing.name, definition: editing.definition } }); else await api('/segments', { body: { name: editing.name, definition: editing.definition } });
      toast('Segment enregistré.'); setEditing(null); qc.invalidateQueries({ queryKey: ['segments'] }); }
    catch (e) { toast(e instanceof ApiError ? e.message : 'Erreur', 'error'); }
  };
  return (
    <div>
      <PageHeader title="Segments dynamiques" subtitle="Les segments se recalculent à chaque utilisation : une campagne vise toujours les contacts qui correspondent au moment de l’envoi."
        actions={<Button onClick={() => setEditing({ name: 'Nouveau segment', definition: { op: 'and', rules: [{ field: 'status', operator: 'eq', value: 'lead' }] } })}>Nouveau segment</Button>} />
      {editing && <Card className="mb-6" title={editing.id ? 'Modifier le segment' : 'Nouveau segment'} action={<span className="text-sm">{preview.isFetching ? 'Calcul…' : <><strong>{preview.data?.count ?? 0}</strong> contacts correspondent</>}</span>}>
        <Input className="mb-4 max-w-md" value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} aria-label="Nom du segment" />
        <GroupEditor g={editing.definition} onChange={(definition) => setEditing({ ...editing, definition })} />
        {preview.error && <p className="mt-3 text-sm text-danger">{(preview.error as Error).message}</p>}
        {!!preview.data?.sample?.length && <p className="mt-4 text-xs text-muted">Exemples : {preview.data.sample.slice(0, 5).map((c: any) => `${c.first_name} ${c.last_name}`).join(', ')}</p>}
        <div className="mt-4 flex gap-2"><Button onClick={save}>Enregistrer</Button><Button variant="ghost" onClick={() => setEditing(null)}>Annuler</Button></div>
      </Card>}
      <Card>{segs.isLoading ? <Skeleton className="h-24" /> : <ul className="divide-y divide-line">{segs.data.data.map((s: any) => <li key={s.id} className="flex items-center justify-between py-3 text-sm">
        <span className="font-semibold">{s.name}</span><span className="flex gap-2"><Button size="sm" variant="ghost" onClick={() => setEditing({ id: s.id, name: s.name, definition: s.definition })}>Modifier</Button><Link href={`/r/campaigns`}><Button size="sm" variant="soft">Cibler dans une campagne</Button></Link></span></li>)}</ul>}</Card>
    </div>
  );
}
