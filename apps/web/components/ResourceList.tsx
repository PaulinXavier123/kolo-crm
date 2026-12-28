'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, ApiError, qs } from '@/lib/api';
import { can, ResourceMeta, useDebounced, useMe, useUsers } from '@/lib/hooks';
import { fieldLabel, JOIN_LABEL, MONEY_FIELDS, valueLabel } from '@/lib/labels';
import { date, dateTime, money, num } from '@/lib/format';
import { RESOURCE_UI, TITLES } from '@/lib/nav';
import { Badge, Button, Drawer, Empty, Input, PageHeader, Select, TableSkeleton, useToast, cx } from './ui';
import { RecordForm } from './RecordForm';
import TaskCheck from './TaskCheck';

export function Cell({ name, type, row }: { name: string; type?: string; row: any }) {
  const v = row[name];
  if (JOIN_LABEL[name] && row[JOIN_LABEL[name]] !== undefined) return <>{row[JOIN_LABEL[name]] || '—'}</>;
  if (v === null || v === undefined || v === '') return <span className="text-muted">—</span>;
  if (['status', 'priority', 'channel', 'kind', 'type', 'direction'].includes(name) && typeof v === 'string') return <Badge value={v} />;
  if (MONEY_FIELDS.has(name)) return <>{money(v, row.currency)}</>;
  if (type === 'bool' || typeof v === 'boolean') return <>{v ? 'Oui' : 'Non'}</>;
  if (Array.isArray(v) && v.some((x) => typeof x === 'object')) return <span className="text-xs text-muted">{v.length} élément(s)</span>;
  if (Array.isArray(v)) return <span className="flex flex-wrap gap-1">{v.slice(0, 3).map((t: string) => <span key={t} className="rounded-full bg-mist px-2 py-0.5 text-xs">{t}</span>)}{v.length > 3 && <span className="text-xs text-muted">+{v.length - 3}</span>}</span>;
  if (type === 'date') return <>{date(v)}</>;
  if (/_at$/.test(name) || type === 'ts') return <>{dateTime(v)}</>;
  if (typeof v === 'object') return <span className="text-xs text-muted">{Object.keys(v).length ? Object.entries(v).slice(0, 2).map(([k, x]) => `${k}: ${typeof x === 'object' ? '…' : x}`).join(' · ') : '—'}</span>;
  if (typeof v === 'number') return <>{num(v)}</>;
  return <>{valueLabel(v)}</>;
}

export default function ResourceList({ meta, title, base = {} }: { meta: ResourceMeta; title?: string; base?: Record<string, string> }) {
  const ui = RESOURCE_UI[meta.name] ?? { title: title ?? TITLES[meta.name] ?? meta.label };
  const router = useRouter(); const qc = useQueryClient(); const toast = useToast();
  const { data: me } = useMe(); const users = useUsers();
  const [term, setTerm] = useState(''); const q = useDebounced(term, 300);
  const [page, setPage] = useState(1); const [sort, setSort] = useState<string>(''); const [archived, setArchived] = useState(false);
  const [filters, setFilters] = useState<Record<string, string>>({}); const [creating, setCreating] = useState(false);
  const pageSize = 25;
  const params = { q, page, pageSize, sort, archived: archived ? 'true' : undefined, ...Object.fromEntries(Object.entries({ ...filters, ...base }).map(([k, v]) => [`filter[${k}]`, v])) };
  const { data, isLoading, isFetching, error } = useQuery({
    queryKey: [meta.name, 'list', params], placeholderData: keepPreviousData,
    queryFn: ({ signal }) => api<{ data: any[]; total: number }>(`/${meta.name}${qs(params)}`, { signal }),
  });
  const fieldType = (n: string) => meta.fields.find((f) => f.name === n)?.type;
  const cols = meta.list.filter((c) => c !== 'id' && !(ui.hide ?? []).includes(c)).slice(0, 7);
  const enumFilters = meta.filters.filter((f) => meta.fields.find((x) => x.name === f)?.type === 'enum' || f === 'owner_id' || f === 'assignee_id');
  const href = (id: string) => ui.detailHref?.(id) ?? `/r/${meta.name}/${id}`;
  const canCreate = can(me, meta.module, 'create') && !meta.noCreate && !meta.readOnly;
  const pages = Math.max(1, Math.ceil((data?.total ?? 0) / pageSize));

  const exportIt = async () => {
    try { await api('/exports', { body: { type: ui.exportType, format: 'xlsx', params: filters } }); toast('Export lancé en arrière-plan : vous serez notifié quand le fichier sera prêt.'); }
    catch (e) { toast(e instanceof ApiError ? e.message : 'Export impossible', 'error'); }
  };
  const toggleSort = (c: string) => { if (!meta.sorts.includes(c)) return; setSort(sort === `${c}:asc` ? `${c}:desc` : `${c}:asc`); setPage(1); };

  return (
    <div>
      <PageHeader title={ui.title} subtitle={data ? `${num(data.total)} ${meta.label.toLowerCase()}${data.total > 1 ? 's' : ''}` : undefined}
        actions={<>
          {ui.exportType && can(me, meta.module, 'export') && <Button variant="ghost" onClick={exportIt}>Exporter (XLSX)</Button>}
          {meta.name === 'contacts' && <Link href="/donnees/import"><Button variant="ghost">Importer</Button></Link>}
          {canCreate && <Button onClick={() => setCreating(true)}>Nouveau</Button>}
        </>} />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {meta.search && <Input className="max-w-xs" placeholder="Rechercher…" value={term} onChange={(e) => { setTerm(e.target.value); setPage(1); }} aria-label="Rechercher" />}
        {enumFilters.map((f) => {
          const fm = meta.fields.find((x) => x.name === f);
          return <Select key={f} className="w-auto" value={filters[f] ?? ''} aria-label={fieldLabel(f)} onChange={(e) => { setFilters({ ...filters, [f]: e.target.value }); setPage(1); }}>
            <option value="">{fieldLabel(f)} : tous</option>
            {fm?.type === 'enum' ? fm.values!.map((v) => <option key={v} value={v}>{valueLabel(v)}</option>) : users.data?.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
          </Select>;
        })}
        {meta.softDelete && <label className="ml-auto flex items-center gap-2 text-sm text-muted"><input type="checkbox" className="accent-ink" checked={archived} onChange={(e) => { setArchived(e.target.checked); setPage(1); }} />Archivés</label>}
      </div>
      <div className={cx('r overflow-hidden rounded-[22px] bg-white shadow-[inset_0_0_0_1px_var(--color-line)] transition-opacity', isFetching && !isLoading && 'opacity-70')}>
        {isLoading ? <TableSkeleton cols={Math.min(cols.length, 5)} />
          : error ? <Empty title="Chargement impossible" text={(error as Error).message} />
          : !data?.data.length ? <Empty title={`Aucun élément`} text={q ? 'Aucun résultat pour cette recherche.' : 'Commencez par créer le premier élément.'} action={canCreate && <Button size="sm" onClick={() => setCreating(true)}>Créer</Button>} />
          : <div className="overflow-x-auto scroll-thin"><table className="w-full text-left text-sm">
            <thead className="bg-lavande/60 text-[12px] uppercase tracking-wide text-muted"><tr>{meta.name === 'tasks' && <th className="w-10 px-4 py-3"><span className="sr-only">Terminée</span></th>}{cols.map((c) => (
              <th key={c} className={cx('px-4 py-3 font-semibold', meta.sorts.includes(c) && 'cursor-pointer select-none hover:text-ink')} onClick={() => toggleSort(c)} aria-sort={sort.startsWith(c + ':') ? (sort.endsWith('asc') ? 'ascending' : 'descending') : undefined}>
                {fieldLabel(c)}{sort.startsWith(c + ':') && (sort.endsWith('asc') ? ' ↑' : ' ↓')}</th>))}</tr></thead>
            <tbody className="divide-y divide-line">{data.data.map((r) => (
              <tr key={r.id} className="cursor-pointer transition-colors hover:bg-lavande/40" onClick={() => router.push(href(r.id))}>
                {meta.name === 'tasks' && <td className="px-4 py-3"><TaskCheck task={r} compact invalidate={[meta.name]} /></td>}
                {cols.map((c, i) => <td key={c} className={cx('max-w-[260px] truncate px-4 py-3', i === 0 && 'font-semibold')}>
                  {i === 0 ? <Link href={href(r.id)} onClick={(e) => e.stopPropagation()}>{c === 'first_name' ? `${r.first_name ?? ''} ${r.last_name ?? ''}`.trim() || r.email : <Cell name={c} type={fieldType(c)} row={r} />}</Link> : <Cell name={c} type={fieldType(c)} row={r} />}
                </td>)}
              </tr>))}</tbody>
          </table></div>}
      </div>
      {data && data.total > pageSize && <div className="mt-4 flex items-center justify-end gap-2 text-sm">
        <span className="text-muted">Page {page} / {pages}</span>
        <Button size="sm" variant="ghost" disabled={page <= 1} onClick={() => setPage(page - 1)}>Précédent</Button>
        <Button size="sm" variant="ghost" disabled={page >= pages} onClick={() => setPage(page + 1)}>Suivant</Button>
      </div>}
      <Drawer open={creating} onClose={() => setCreating(false)} title={`Nouveau : ${meta.label}`}>
        <RecordForm meta={meta} initial={base} onCancel={() => setCreating(false)} onSaved={(row) => {
          setCreating(false); toast(`${meta.label} créé(e).`); qc.invalidateQueries({ queryKey: [meta.name] });
          if (row?.id) router.push(href(row.id));
        }} />
      </Drawer>
    </div>
  );
}
