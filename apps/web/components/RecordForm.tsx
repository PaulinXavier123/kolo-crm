'use client';
import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api, ApiError, openApi, qs } from '@/lib/api';
import { FieldMeta, ResourceMeta, useDebounced, useUsers } from '@/lib/hooks';
import { fieldLabel, refResource, valueLabel } from '@/lib/labels';
import { labelOf } from '@/lib/format';
import { Button, Input, Label, Select, Textarea, cx } from './ui';

/** Sélecteur de référence avec recherche différée (règle 4) et pagination côté serveur (règle 5). */
export function RefSelect({ refTable, value, onChange, filter }: { refTable: string; value: string | null; onChange: (v: string | null) => void; filter?: Record<string, string> }) {
  const users = useUsers();
  const res = refResource(refTable);
  const [term, setTerm] = useState(''); const q = useDebounced(term, 300);
  const list = useQuery({ queryKey: ['ref', res, q, filter], enabled: res !== 'users', queryFn: ({ signal }) =>
    api<any>(`/${res}${qs({ q, pageSize: 20, ...Object.fromEntries(Object.entries(filter ?? {}).map(([k, v]) => [`filter[${k}]`, v])) })}`, { signal }) });
  const current = useQuery({ queryKey: [res, value], enabled: !!value && res !== 'users', queryFn: () => api<any>(`/${res}/${value}`) });
  if (res === 'users') return (
    <Select value={value ?? ''} onChange={(e) => onChange(e.target.value || null)}>
      <option value="">— Non attribué —</option>{users.data?.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
    </Select>
  );
  const options = [...(current.data && !list.data?.data?.some((r: any) => r.id === value) ? [current.data] : []), ...(list.data?.data ?? [])];
  return (
    <div className="flex gap-2">
      <Input className="w-2/5" placeholder="Filtrer…" value={term} onChange={(e) => setTerm(e.target.value)} aria-label="Filtrer la liste" />
      <Select className="w-3/5" value={value ?? ''} onChange={(e) => onChange(e.target.value || null)}>
        <option value="">— Aucun —</option>{options.map((r: any) => <option key={r.id} value={r.id}>{labelOf(r)}</option>)}
      </Select>
    </div>
  );
}

const HIDDEN_ON_FORM = new Set(['position', 'attributes', 'metadata']);

export function FieldInput({ f, value, onChange, all }: { f: FieldMeta; value: any; onChange: (v: any) => void; all: Record<string, any> }) {
  if (f.ref === 'files') return <FileInput value={value} onChange={onChange} />;
  if (f.ref) return <RefSelect refTable={f.ref} value={value ?? null} onChange={onChange} filter={f.name === 'stage_id' && all.pipeline_id ? { pipeline_id: all.pipeline_id } : undefined} />;
  switch (f.type) {
    case 'enum': return <Select value={value ?? ''} onChange={(e) => onChange(e.target.value || null)}><option value="">—</option>{f.values!.map((v) => <option key={v} value={v}>{valueLabel(v)}</option>)}</Select>;
    case 'bool': return <label className="flex h-10 items-center gap-2 text-sm"><input type="checkbox" className="size-4 accent-ink" checked={!!value} onChange={(e) => onChange(e.target.checked)} />Oui</label>;
    case 'int': case 'num': return <Input type="number" step={f.type === 'int' ? 1 : 'any'} value={value ?? ''} onChange={(e) => onChange(e.target.value === '' ? null : Number(e.target.value))} />;
    case 'date': return <Input type="date" value={value ? String(value).slice(0, 10) : ''} onChange={(e) => onChange(e.target.value || null)} />;
    case 'ts': return <Input type="datetime-local" value={value ? toLocal(value) : ''} onChange={(e) => onChange(e.target.value ? new Date(e.target.value).toISOString() : null)} />;
    case 'textarr': return <Input value={(value ?? []).join(', ')} placeholder="Séparés par des virgules" onChange={(e) => onChange(e.target.value.split(',').map((s) => s.trim()).filter(Boolean))} />;
    case 'json': return <JsonInput value={value} onChange={onChange} />;
    case 'email': return <Input type="email" value={value ?? ''} onChange={(e) => onChange(e.target.value || null)} />;
    case 'url': return <Input type="url" value={value ?? ''} onChange={(e) => onChange(e.target.value || null)} />;
    default: return ['body', 'description', 'content', 'terms', 'notes', 'summary', 'consent_text', 'success_message'].includes(f.name)
      ? <Textarea value={value ?? ''} onChange={(e) => onChange(e.target.value || null)} />
      : <Input value={value ?? ''} onChange={(e) => onChange(e.target.value || null)} />;
  }
}
export function FileInput({ value, onChange }: { value: string | null; onChange: (v: string | null) => void }) {
  const [state, setState] = useState<string | null>(value ? 'Fichier joint' : null);
  return <div className="flex items-center gap-3"><input type="file" className="text-sm" onChange={async (e) => {
    const file = e.target.files?.[0]; if (!file) return; setState('Envoi…');
    const fd = new FormData(); fd.append('file', file);
    try { const r = await api<any>('/files', { body: fd }); onChange(r.id); setState(`${r.name} (${Math.round(r.size / 1024)} Ko)`); } catch (x) { setState(x instanceof ApiError ? x.message : 'Échec de l’envoi'); }
  }} />{state && <span className="text-xs text-muted">{state}</span>}{value && <button type="button" className="text-xs underline" onClick={() => openApi(`/api/v1/files/${value}?download=1`, { download: true }).catch(() => {})}>Télécharger</button>}</div>;
}
const toLocal = (v: string) => { const d = new Date(v); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16); };

function JsonInput({ value, onChange }: { value: any; onChange: (v: any) => void }) {
  const [txt, setTxt] = useState(() => (value === undefined || value === null ? '' : JSON.stringify(value, null, 2)));
  const [bad, setBad] = useState(false);
  return <div><Textarea className={cx('font-mono text-xs', bad && 'border-danger')} value={txt} onChange={(e) => {
    setTxt(e.target.value);
    if (!e.target.value.trim()) { setBad(false); onChange(null); return; }
    try { onChange(JSON.parse(e.target.value)); setBad(false); } catch { setBad(true); }
  }} />{bad && <p className="mt-1 text-xs text-danger">JSON invalide</p>}</div>;
}

/** Formulaire généré depuis le schéma serveur : création (POST) ou modification (PATCH). */
export function RecordForm({ meta, initial, onSaved, onCancel }: { meta: ResourceMeta; initial?: Record<string, any>; onSaved: (row: any) => void; onCancel?: () => void }) {
  const editing = !!initial?.id;
  const [data, setData] = useState<Record<string, any>>(() => Object.fromEntries(meta.fields.map((f) => [f.name, initial?.[f.name] ?? (f.name === 'currency' ? 'XOF' : undefined)])));
  const [errors, setErrors] = useState<Record<string, string>>({}); const [err, setErr] = useState<string | null>(null); const [busy, setBusy] = useState(false);
  const [advanced, setAdvanced] = useState(false);
  const fields = useMemo(() => meta.fields.filter((f) => !HIDDEN_ON_FORM.has(f.name)), [meta]);
  const main = fields.filter((f) => f.type !== 'json'); const adv = fields.filter((f) => f.type === 'json');

  const save = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setErr(null); setErrors({});
    const body: Record<string, any> = {};
    for (const f of meta.fields) {
      const v = data[f.name];
      if (editing ? JSON.stringify(v ?? null) !== JSON.stringify(initial?.[f.name] ?? null) : v !== undefined && v !== null && v !== '') body[f.name] = v === '' ? null : v;
    }
    try {
      const row = editing ? await api(`/${meta.name}/${initial!.id}`, { method: 'PATCH', body }) : await api(`/${meta.name}`, { body });
      onSaved(row);
    } catch (x) {
      if (x instanceof ApiError && x.details) setErrors(Object.fromEntries(x.details.map((d) => [d.path, d.message])));
      setErr(x instanceof ApiError ? x.message : 'Enregistrement impossible');
    } finally { setBusy(false); }
  };
  const one = (f: FieldMeta) => (
    <label key={f.name} className={cx('block', ['body', 'description', 'content', 'terms'].includes(f.name) || f.ref || f.type === 'json' ? 'sm:col-span-2' : '')}>
      <Label>{fieldLabel(f.name)}{f.required && ' *'}</Label>
      <FieldInput f={f} value={data[f.name]} all={data} onChange={(v) => setData((d) => ({ ...d, [f.name]: v }))} />
      {errors[f.name] && <span className="mt-1 block text-xs text-danger">{errors[f.name]}</span>}
    </label>
  );
  return (
    <form onSubmit={save} className="space-y-5">
      {err && <p role="alert" className="rounded-xl bg-rose px-4 py-3 text-sm text-danger">{err}</p>}
      <div className="grid gap-4 sm:grid-cols-2">{main.map(one)}</div>
      {adv.length > 0 && <div>
        <button type="button" className="text-sm underline underline-offset-4" onClick={() => setAdvanced(!advanced)}>{advanced ? 'Masquer' : 'Afficher'} les paramètres avancés (JSON)</button>
        {advanced && <div className="mt-4 grid gap-4">{adv.map(one)}</div>}
      </div>}
      <div className="flex gap-2 border-t border-line pt-4"><Button disabled={busy}>{busy ? 'Enregistrement…' : editing ? 'Enregistrer' : 'Créer'}</Button>{onCancel && <Button type="button" variant="ghost" onClick={onCancel}>Annuler</Button>}</div>
    </form>
  );
}
