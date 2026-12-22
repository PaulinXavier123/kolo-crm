'use client';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useRouteParams } from '@/lib/route';
import { useUsers } from '@/lib/hooks';
import { dateTime } from '@/lib/format';
import { Badge, Button, Card, CardsSkeleton, Drawer, Empty, Input, Label, PageHeader, Select, Stat, Tabs, Textarea, cx, useToast } from '@/components/ui';
import { ACCESS, AD_PLATFORM, AD_STATUS, CLIENT_STATUS, DL_KIND, DL_STATUS, HEALTH, LEAD_SOURCE, LEAD_STATUS, PHASES, PHASE_LABEL, PLATFORM, REPORT_STATUS, d10, fcfa, frDay, today } from '@/lib/clients';

type F = { name: string; label: string; type?: 'text' | 'textarea' | 'date' | 'number' | 'select' | 'month' | 'url' | 'email'; options?: Record<string, string>; required?: boolean; hint?: string };
const TABS = [{ key: 'overview', label: 'Vue d’ensemble' }, { key: 'deliverables', label: 'Accompagnement' }, { key: 'strategy', label: 'Stratégie' }, { key: 'platforms', label: 'Plateformes' },
  { key: 'ads', label: 'Publicité' }, { key: 'kpis', label: 'Indicateurs' }, { key: 'leads', label: 'Leads du client' }, { key: 'sales', label: 'Suivi commercial' }, { key: 'reports', label: 'Rapports' }, { key: 'journal', label: 'Journal' }];
const HEALTH_TONE: Record<string, 'sauge' | 'lavande' | 'rose'> = { good: 'sauge', watch: 'lavande', risk: 'rose' };

// Formulaire générique (ajout ou modification) d'un élément du client.
function FormDrawer({ open, title, fields, initial, onClose, onSubmit, onChange }: { open: boolean; title: string; fields: F[]; initial?: Record<string, any>; onClose: () => void; onSubmit: (v: Record<string, any>) => Promise<void>; onChange?: (v: Record<string, any>) => void }) {
  const [v, setV0] = useState<Record<string, any>>({}); const [busy, setBusy] = useState(false);
  const setV = (x: Record<string, any>) => { setV0(x); onChange?.(x); };
  useEffect(() => {
    if (!open) return;
    const init: Record<string, any> = { ...(initial ?? {}) };
    for (const f of fields) if (init[f.name]) { if (f.type === 'date') init[f.name] = d10(init[f.name]); if (f.type === 'month') init[f.name] = String(init[f.name]).slice(0, 7); }
    setV0(init);
  }, [open, initial]); // eslint-disable-line react-hooks/exhaustive-deps
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true);
    const out: Record<string, any> = {};
    for (const f of fields) {
      let x = v[f.name]; if (x === undefined) continue;
      if (x === '' ) x = f.required ? x : null;
      if (f.type === 'number' && x !== null) x = Number(x);
      if (f.type === 'month' && x) x = `${x}-01`;
      out[f.name] = x;
    }
    try { await onSubmit(out); } finally { setBusy(false); }
  };
  return <Drawer open={open} onClose={onClose} title={title}>
    <form onSubmit={submit} className="space-y-4">
      {fields.map((f) => <label key={f.name} className="block"><Label hint={f.hint}>{f.label}{f.required ? ' *' : ''}</Label>
        {f.type === 'textarea' ? <Textarea value={v[f.name] ?? ''} onChange={(e) => setV({ ...v, [f.name]: e.target.value })} />
          : f.type === 'select' ? <Select value={v[f.name] ?? ''} required={f.required} onChange={(e) => setV({ ...v, [f.name]: e.target.value })}>{!f.required && <option value="">—</option>}{Object.entries(f.options ?? {}).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select>
            : <Input type={f.type === 'number' ? 'number' : f.type === 'date' ? 'date' : f.type === 'month' ? 'month' : f.type === 'url' ? 'url' : f.type === 'email' ? 'email' : 'text'} required={f.required} step={f.type === 'number' ? 'any' : undefined}
              value={f.type === 'month' ? String(v[f.name] ?? '').slice(0, 7) : f.type === 'date' ? d10(v[f.name]) : v[f.name] ?? ''} onChange={(e) => setV({ ...v, [f.name]: e.target.value })} />}
      </label>)}
      <div className="flex gap-2 pt-2"><Button type="submit" disabled={busy}>{busy ? 'Enregistrement…' : 'Enregistrer'}</Button><Button type="button" variant="ghost" onClick={onClose}>Annuler</Button></div>
    </form>
  </Drawer>;
}

export default function ClientDashboard() {
  const { id } = useRouteParams<{ id: string }>('/clients/[id]'); const qc = useQueryClient(); const toast = useToast();
  const [tab, setTab] = useState('overview');
  useEffect(() => { const t = new URLSearchParams(location.search).get('tab'); if (t) setTab(t); }, []);
  const { data, isLoading, error } = useQuery({ queryKey: ['client', id], queryFn: () => api<any>(`/clients/${id}`), enabled: !!id && id !== '_' });
  const refresh = (sub?: string) => { qc.invalidateQueries({ queryKey: ['client', id] }); if (sub) qc.invalidateQueries({ queryKey: ['client-sub', id, sub] }); qc.invalidateQueries({ queryKey: ['clients'] }); };
  const call = async (path: string, method: string, body?: unknown, ok?: string, sub?: string) => {
    try { const r = await api<any>(`/clients/${id}${path}`, { method, body }); if (ok) toast(ok); refresh(sub); return r; }
    catch (e) { toast((e as Error).message, 'error'); throw e; }
  };
  if (error) return <Empty title="Client introuvable" text={(error as Error).message} action={<Link href="/clients" className="underline">Retour à la liste</Link>} />;
  if (isLoading || !data) return <><PageHeader title="Espace client" /><CardsSkeleton /></>;
  const a = data.account;
  const ctx = { id, data, call, refresh };

  return <div>
    <p className="mb-2 text-sm"><Link href="/clients" className="text-muted hover:underline">← Espace clients</Link></p>
    <PageHeader title={a.name} subtitle={`${CLIENT_STATUS[a.status]} · ${PHASE_LABEL[a.phase]} · depuis le ${frDay(a.started_at)}${a.engagement_end ? ` · engagement jusqu’au ${frDay(a.engagement_end)}` : ''}${a.owner_name ? ` · suivi par ${a.owner_name}` : ''}`}
      actions={<><Badge t={HEALTH_TONE[a.health]}>{HEALTH[a.health]}</Badge>{a.contact_id && <Link href={`/r/contacts/${a.contact_id}`} className="inline-flex h-10 items-center rounded-full border border-line px-4 text-sm font-semibold hover:bg-mist">Fiche contact</Link>}</>} />
    <Tabs tabs={TABS} value={tab} onChange={setTab} />
    {tab === 'overview' && <Overview {...ctx} go={setTab} />}
    {tab === 'deliverables' && <Deliverables {...ctx} />}
    {tab === 'strategy' && <Strategy {...ctx} />}
    {tab === 'platforms' && <Platforms {...ctx} />}
    {tab === 'ads' && <Ads {...ctx} />}
    {tab === 'kpis' && <Kpis {...ctx} />}
    {tab === 'leads' && <Leads {...ctx} />}
    {tab === 'sales' && <Sales {...ctx} />}
    {tab === 'reports' && <Reports {...ctx} />}
    {tab === 'journal' && <Journal {...ctx} />}
  </div>;
}
type Ctx = { id: string; data: any; call: (path: string, method: string, body?: unknown, ok?: string, sub?: string) => Promise<any>; refresh: (sub?: string) => void };
const money = (n: unknown, cur?: string | null) => (!cur || cur === 'XOF' ? fcfa(n) : `${Number(n ?? 0).toLocaleString('fr-FR')} ${cur}`);
const useMetaAccounts = () => useQuery({ queryKey: ['meta-ad-accounts'], queryFn: () => api<{ connected: boolean; data: any[] }>('/clients/meta/ad-accounts'), staleTime: 300_000, retry: false });
const useSub = (id: string, name: string) => useQuery({ queryKey: ['client-sub', id, name], queryFn: () => api<{ data: any[]; total: number }>(`/clients/${id}/${name}?pageSize=100`) });

function Overview({ data, call, go }: Ctx & { go: (t: string) => void }) {
  const a = data.account; const users = useUsers(); const [edit, setEdit] = useState(false);
  const ph = Object.fromEntries((data.phases as any[]).map((p) => [p.phase, p]));
  const cur = PHASES.findIndex((p) => p.key === a.phase);
  const { data: next } = useSub(a.id, 'deliverables');
  const upcoming = (next?.data ?? []).filter((d) => !['valide', 'publie', 'annule'].includes(d.status)).slice(0, 6);
  return <div className="space-y-6">
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
      <Stat label="Chiffre d’affaires signé" value={fcfa(data.revenue.won)} hint={`Encaissé : ${fcfa(data.revenue.paid)}`} />
      <Stat label="Leads du client (30 j)" value={data.leads.last30} hint={`${data.leads.total} au total · ${data.leads.converted} converti${data.leads.converted > 1 ? 's' : ''}`} />
      <Stat label="Publicité" value={fcfa(data.ads.spend)} hint={`${data.ads.results} résultats · ${data.ads.active} campagne(s) active(s)`} />
      <Stat label="Livrables" value={`${data.deliverables.open} en cours`} hint={data.deliverables.late ? <span className="font-semibold text-danger">{data.deliverables.late} en retard</span> : `${data.deliverables.done_month} réalisé${data.deliverables.done_month > 1 ? 's' : ''} ce mois`} />
    </div>
    <Card title="Méthode Kolo : où en est l’accompagnement" action={<Button size="sm" variant="ghost" onClick={() => go('deliverables')}>Voir les livrables</Button>}>
      <ol className="grid gap-2 md:grid-cols-5">{PHASES.map((p, i) => { const s = ph[p.key]; const pc = s?.total ? Math.round((s.done / s.total) * 100) : null;
        return <li key={p.key}><button onClick={() => call('', 'PATCH', { phase: p.key }, `Étape : ${p.label}`)} title="Définir comme étape en cours"
          className={cx('h-full w-full rounded-xl border p-3 text-left transition', i === cur ? 'border-ink bg-ink text-white' : i < cur ? 'border-line bg-sauge' : 'border-line hover:bg-mist')}>
          <span className="block text-sm font-semibold">{p.label}</span><span className="block text-xs opacity-75">{p.text}</span>
          <span className="mt-2 block text-xs">{pc === null ? 'Aucun livrable' : `${s.done}/${s.total} livrables · ${pc} %`}</span></button></li>; })}</ol>
    </Card>
    <div className="grid gap-6 xl:grid-cols-2">
      <Card title="Fiche client" action={<Button size="sm" variant="ghost" onClick={() => setEdit(true)}>Modifier</Button>}>
        <dl className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-x-4 gap-y-2 text-sm">
          <dt className="text-muted">Contact</dt><dd>{[a.contact_first_name, a.contact_last_name].filter(Boolean).join(' ') || '—'}{a.contact_email && <span className="block text-xs text-muted">{a.contact_email}{a.contact_phone ? ` · ${a.contact_phone}` : ''}</span>}</dd>
          <dt className="text-muted">Entreprise</dt><dd>{a.company_name ?? '—'}{a.sector ? ` · ${a.sector}` : ''}</dd>
          <dt className="text-muted">Offres</dt><dd>{a.offers?.length ? a.offers.join(', ') : 'À préciser'}</dd>
          <dt className="text-muted">Montant mensuel</dt><dd>{Number(a.monthly_fee) > 0 ? `${fcfa(a.monthly_fee)} / mois` : '—'}</dd>
          <dt className="text-muted">Plateformes</dt><dd>{data.platforms.granted}/{data.platforms.total} accès accordés</dd>
          <dt className="text-muted">Dernier rapport</dt><dd>{a.last_report_at ? frDay(a.last_report_at) : 'Aucun rapport envoyé'}</dd>
          <dt className="text-muted">Objectifs</dt><dd className="whitespace-pre-line">{a.objectives || <button className="text-muted underline" onClick={() => go('strategy')}>À définir</button>}</dd>
        </dl>
      </Card>
      <Card title="Prochains livrables">
        {upcoming.length ? <ul className="divide-y divide-line text-sm">{upcoming.map((d) => <li key={d.id} className="flex items-start justify-between gap-3 py-2">
          <span>{d.title}<span className="block text-xs text-muted">{PHASE_LABEL[d.phase]} · {DL_STATUS[d.status]}</span></span>
          <span className={cx('whitespace-nowrap text-xs', d.due_date && d10(d.due_date) < today() ? 'font-semibold text-danger' : 'text-muted')}>{frDay(d.due_date)}</span></li>)}</ul>
          : <p className="text-sm text-muted">Aucun livrable en cours.</p>}
      </Card>
    </div>
    <Card title="Indicateurs suivis" action={<Button size="sm" variant="ghost" onClick={() => go('kpis')}>Saisir</Button>}>
      {data.kpis.length ? <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{data.kpis.map((k: any) => <div key={k.metric} className="rounded-xl bg-mist p-3">
        <p className="text-xs text-muted">{k.label}</p><p className="text-xl font-semibold">{Number(k.value).toLocaleString('fr-FR')}</p>
        <p className="text-xs text-muted">{String(k.period).slice(0, 7)}{k.target != null ? ` · objectif ${Number(k.target).toLocaleString('fr-FR')}` : ''}</p></div>)}</div>
        : <p className="text-sm text-muted">Aucun indicateur saisi. Ajoutez chaque mois les chiffres réels du client (abonnés, messages, visites, ventes), avec leur source.</p>}
    </Card>
    <Card title="Dernières actions" action={<Button size="sm" variant="ghost" onClick={() => go('journal')}>Tout le journal</Button>}>
      <ul className="space-y-2 text-sm">{(data.events as any[]).slice(0, 6).map((e) => <li key={e.id}><span className="text-xs text-muted">{dateTime(e.created_at)}{e.actor ? ` · ${e.actor}` : ''}</span><span className="block">{e.message}</span></li>)}</ul>
    </Card>
    <FormDrawer open={edit} title="Modifier la fiche client" onClose={() => setEdit(false)} initial={{ ...a, started_at: d10(a.started_at), engagement_end: d10(a.engagement_end), offers: undefined }}
      fields={[{ name: 'name', label: 'Nom affiché', required: true }, { name: 'status', label: 'Statut', type: 'select', options: CLIENT_STATUS, required: true },
        { name: 'health', label: 'Santé de la relation', type: 'select', options: HEALTH, required: true }, { name: 'owner_id', label: 'Responsable', type: 'select', options: Object.fromEntries((users.data ?? []).map((u) => [u.id, u.name])) },
        { name: 'started_at', label: 'Début de l’accompagnement', type: 'date', required: true }, { name: 'engagement_end', label: 'Fin d’engagement', type: 'date', hint: '3 mois minimum pour les offres mensuelles' },
        { name: 'monthly_fee', label: 'Montant mensuel (FCFA)', type: 'number' }, { name: 'sector', label: 'Secteur' }]}
      onSubmit={async (v) => { await call('', 'PATCH', v, 'Fiche enregistrée.'); setEdit(false); }} />
  </div>;
}

function Deliverables({ id, call }: Ctx) {
  const { data } = useSub(id, 'deliverables'); const users = useUsers(); const [form, setForm] = useState<any>(null);
  const groups = useMemo(() => PHASES.map((p) => ({ ...p, items: (data?.data ?? []).filter((d) => d.phase === p.key) })), [data]);
  const fields: F[] = [{ name: 'title', label: 'Livrable', required: true }, { name: 'phase', label: 'Étape de la méthode', type: 'select', options: PHASE_LABEL, required: true },
    { name: 'kind', label: 'Type', type: 'select', options: DL_KIND, required: true }, { name: 'status', label: 'Statut', type: 'select', options: DL_STATUS, required: true },
    { name: 'due_date', label: 'Échéance', type: 'date' }, { name: 'assignee_id', label: 'Responsable', type: 'select', options: Object.fromEntries((users.data ?? []).map((u) => [u.id, u.name])) },
    { name: 'link', label: 'Lien (fichier, maquette, publication)', type: 'url' }, { name: 'notes', label: 'Notes', type: 'textarea' }];
  return <div className="space-y-4">
    <div className="flex justify-end"><Button onClick={() => setForm({ phase: 'production', kind: 'publication', status: 'a_faire' })}>Ajouter un livrable</Button></div>
    {groups.map((g) => <Card key={g.key} title={`${g.label} · ${g.items.length}`}>
      {g.items.length ? <div className="overflow-x-auto"><table className="w-full min-w-[640px] text-sm"><tbody>{g.items.map((d) => <tr key={d.id} className="border-b border-line/60 last:border-0">
        <td className="py-2 pr-3"><button className="text-left font-medium hover:underline" onClick={() => setForm(d)}>{d.title}</button><span className="block text-xs text-muted">{DL_KIND[d.kind]}{d.link ? <> · <a href={d.link} target="_blank" rel="noreferrer" className="underline">ouvrir</a></> : ''}</span></td>
        <td className={cx('whitespace-nowrap pr-3 text-xs', d.due_date && d10(d.due_date) < today() && !['valide', 'publie', 'annule'].includes(d.status) ? 'font-semibold text-danger' : 'text-muted')}>{frDay(d.due_date)}</td>
        <td className="w-48"><Select value={d.status} aria-label="Statut" onChange={(e) => call(`/deliverables/${d.id}`, 'PATCH', { status: e.target.value }, 'Statut mis à jour.', 'deliverables')}>{Object.entries(DL_STATUS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select></td>
      </tr>)}</tbody></table></div> : <p className="text-sm text-muted">Aucun livrable pour cette étape.</p>}
    </Card>)}
    <FormDrawer open={!!form} title={form?.id ? 'Modifier le livrable' : 'Nouveau livrable'} fields={fields} initial={form ?? undefined} onClose={() => setForm(null)}
      onSubmit={async (v) => { await call(form?.id ? `/deliverables/${form.id}` : '/deliverables', form?.id ? 'PATCH' : 'POST', v, 'Livrable enregistré.', 'deliverables'); setForm(null); }} />
  </div>;
}

function Strategy({ data, call }: Ctx) {
  const a = data.account; const [v, setV] = useState({ objectives: a.objectives ?? '', targets: a.targets ?? '', strategy: a.strategy ?? '', notes: a.notes ?? '' }); const [busy, setBusy] = useState(false);
  const save = async () => { setBusy(true); try { await call('', 'PATCH', v, 'Stratégie enregistrée.'); } finally { setBusy(false); } };
  const f = (k: keyof typeof v, label: string, hint: string) => <label className="block"><Label hint={hint}>{label}</Label><Textarea className="min-h-32" value={v[k]} onChange={(e) => setV({ ...v, [k]: e.target.value })} /></label>;
  return <Card title="Stratégie du client" action={<Button onClick={save} disabled={busy}>{busy ? 'Enregistrement…' : 'Enregistrer'}</Button>}>
    <div className="grid gap-4 lg:grid-cols-2">
      {f('objectives', 'Objectifs mesurables', 'Ce que le client veut obtenir, avec un chiffre et une date')}
      {f('targets', 'Cibles et marchés', 'À qui la marque s’adresse')}
      {f('strategy', 'Positionnement et messages clés', 'Promesse, ton, piliers de contenu, canaux prioritaires')}
      {f('notes', 'Notes internes', 'Contexte, décisions, points d’attention (non envoyées au client)')}
    </div>
  </Card>;
}

function Platforms({ id, call }: Ctx) {
  const { data } = useSub(id, 'platforms'); const [form, setForm] = useState<any>(null);
  const meta = useMetaAccounts();
  const metaOpts = meta.data?.connected && meta.data.data.length ? Object.fromEntries(meta.data.data.map((x) => [x.id, `${x.name} (${x.id})${x.clients.length ? ` · relié à ${x.clients.map((c: any) => c.name).join(', ')}` : ''}`])) : null;
  const adField: F = metaOpts ? { name: 'external_id', label: 'Compte publicitaire Meta à importer', type: 'select', options: metaOpts, hint: 'Seulement pour « Compte publicitaire Meta » : comptes partagés avec Kolo' }
    : { name: 'external_id', label: 'Identifiant du compte publicitaire Meta (act_…)', hint: 'Seulement pour « Compte publicitaire Meta ». Visible dans le gestionnaire de publicités du client, ou collez le lien.' };
  const fields: F[] = [{ name: 'kind', label: 'Plateforme', type: 'select', options: PLATFORM, required: true }, ...(form?.kind === 'meta_ads' ? [adField] : []), { name: 'label', label: 'Nom du compte ou de la page' }, { name: 'url', label: 'Lien', type: 'url' },
    { name: 'access', label: 'Accès de Kolo', type: 'select', options: ACCESS, required: true }, { name: 'access_method', label: 'Comment l’accès est donné', hint: 'ex. rôle administrateur via Business Manager' },
    { name: 'followers', label: 'Abonnés', type: 'number' }, { name: 'last_check', label: 'Dernière vérification', type: 'date' }, { name: 'notes', label: 'Notes', type: 'textarea' }];
  return <Card title="Plateformes du client" action={<Button onClick={() => setForm({ access: 'a_demander' })}>Ajouter une plateforme</Button>}>
    <p className="mb-4 rounded-xl bg-rose px-4 py-3 text-sm">Sécurité : ne demandez et n’enregistrez jamais de mot de passe. Demandez un rôle (administrateur, éditeur, annonceur) via Business Manager, Google ou l’outil de la plateforme. Le client garde la propriété de ses comptes.</p>
    {data?.data.length ? <div className="overflow-x-auto"><table className="w-full min-w-[720px] text-sm">
      <thead><tr className="border-b border-line text-left text-xs text-muted"><th className="py-2 pr-3">Plateforme</th><th className="pr-3">Lien</th><th className="pr-3">Méthode d’accès</th><th className="pr-3 text-right">Abonnés</th><th className="w-44">Accès</th></tr></thead>
      <tbody>{data.data.map((p) => <tr key={p.id} className="border-b border-line/60">
        <td className="py-2 pr-3"><button className="font-medium hover:underline" onClick={() => setForm(p)}>{PLATFORM[p.kind]}</button>{p.label && <span className="block text-xs text-muted">{p.label}</span>}
          {p.kind === 'meta_ads' && <span className={cx('block text-xs', p.sync_error ? 'text-red-700' : 'text-muted')}>{p.sync_error ? `Import en erreur : ${p.sync_error}` : p.external_id ? (p.last_sync_at ? `Import automatique · dernier le ${dateTime(p.last_sync_at)}` : `Relié (${p.external_id}) · premier import au prochain passage`) : 'Choisissez le compte publicitaire pour l’import automatique'}</span>}</td>
        <td className="pr-3 text-xs">{p.url ? <a href={p.url} target="_blank" rel="noreferrer" className="underline">Ouvrir</a> : <span className="text-muted">—</span>}</td>
        <td className="pr-3 text-xs">{p.access_method ?? '—'}</td><td className="pr-3 text-right">{p.followers != null ? Number(p.followers).toLocaleString('fr-FR') : '—'}</td>
        <td><Select value={p.access} aria-label="Accès" onChange={(e) => call(`/platforms/${p.id}`, 'PATCH', { access: e.target.value }, 'Accès mis à jour.', 'platforms')}>{Object.entries(ACCESS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select></td>
      </tr>)}</tbody></table></div> : <p className="text-sm text-muted">Aucune plateforme enregistrée.</p>}
    <FormDrawer open={!!form} title={form?.id ? 'Modifier la plateforme' : 'Nouvelle plateforme'} fields={fields} initial={form ?? undefined} onClose={() => setForm(null)} onChange={(v) => { if (v.kind !== form?.kind) setForm({ ...form, ...v }); }}
      onSubmit={async (v) => { await call(form?.id ? `/platforms/${form.id}` : '/platforms', form?.id ? 'PATCH' : 'POST', v, 'Plateforme enregistrée.', 'platforms'); setForm(null); }} />
  </Card>;
}

function Ads({ id, call }: Ctx) {
  const { data } = useSub(id, 'ads'); const [form, setForm] = useState<any>(null); const [syncing, setSyncing] = useState(false); const toast = useToast();
  const sync = async () => {
    setSyncing(true);
    try { const r = await call('/meta-sync', 'POST', {}, undefined, 'ads'); refreshKpis();
      toast(r.errors.length ? `Import partiel : ${r.errors.join(' ; ')}` : `Import Meta terminé : ${r.campaigns} campagne${r.campaigns > 1 ? 's' : ''} à jour.`, r.errors.length ? 'error' : undefined); }
    catch { /* message déjà affiché */ } finally { setSyncing(false); }
  };
  const qc = useQueryClient(); const refreshKpis = () => qc.invalidateQueries({ queryKey: ['client-sub', id, 'kpis'] });
  const fields: F[] = [{ name: 'name', label: 'Nom de la campagne', required: true }, { name: 'platform', label: 'Plateforme', type: 'select', options: AD_PLATFORM, required: true },
    { name: 'objective', label: 'Objectif', hint: 'ex. messages WhatsApp, demandes de devis' }, { name: 'status', label: 'Statut', type: 'select', options: AD_STATUS, required: true },
    { name: 'start_date', label: 'Début', type: 'date' }, { name: 'end_date', label: 'Fin', type: 'date' }, { name: 'budget', label: 'Budget prévu (FCFA, payé par le client)', type: 'number' },
    { name: 'spend', label: 'Montant dépensé (FCFA)', type: 'number' }, { name: 'impressions', label: 'Impressions', type: 'number' }, { name: 'clicks', label: 'Clics', type: 'number' },
    { name: 'leads', label: 'Demandes (formulaires)', type: 'number' }, { name: 'messages', label: 'Messages reçus', type: 'number' }, { name: 'notes', label: 'Notes et optimisations', type: 'textarea' }];
  const rows = data?.data ?? []; const spend = rows.reduce((s, r) => s + Number(r.spend), 0); const res = rows.reduce((s, r) => s + Number(r.leads) + Number(r.messages), 0);
  return <div className="space-y-4">
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
      <Stat label="Dépensé (total)" value={fcfa(spend)} /><Stat label="Résultats" value={res} hint="Demandes et messages" />
      <Stat label="Coût par résultat" value={res ? fcfa(spend / res) : '—'} /><Stat label="Campagnes actives" value={rows.filter((r) => r.status === 'active').length} />
    </div>
    <Card title="Campagnes publicitaires" action={<div className="flex gap-2"><Button variant="ghost" onClick={sync} disabled={syncing}>{syncing ? 'Import en cours…' : 'Importer depuis Meta'}</Button><Button onClick={() => setForm({ platform: 'meta', status: 'preparation' })}>Ajouter une campagne</Button></div>}>
      <p className="mb-4 text-sm text-muted">Les campagnes Meta (Facebook, Instagram) sont importées automatiquement chaque nuit depuis le compte publicitaire du client relié dans l’onglet Plateformes, en lecture seule. Les autres plateformes se saisissent à la main. Le budget est payé directement par le client sur son propre compte.</p>
      {rows.length ? <div className="overflow-x-auto"><table className="w-full min-w-[760px] text-sm">
        <thead><tr className="border-b border-line text-left text-xs text-muted"><th className="py-2 pr-3">Campagne</th><th className="pr-3">Statut</th><th className="pr-3 text-right">Budget</th><th className="pr-3 text-right">Dépensé</th><th className="pr-3 text-right">Clics</th><th className="pr-3 text-right">Résultats</th><th className="text-right">Coût / résultat</th></tr></thead>
        <tbody>{rows.map((r) => { const n = Number(r.leads) + Number(r.messages); return <tr key={r.id} className="border-b border-line/60">
          <td className="py-2 pr-3"><button className="font-medium hover:underline" onClick={() => setForm(r)}>{r.name}</button><span className="block text-xs text-muted">{AD_PLATFORM[r.platform]}{r.objective ? ` · ${r.objective}` : ''} · {frDay(r.start_date)}{r.synced_at ? ` · importée le ${dateTime(r.synced_at)}` : ''}</span></td>
          <td className="pr-3"><Badge value={r.status}>{AD_STATUS[r.status]}</Badge></td><td className="pr-3 text-right">{Number(r.budget) ? money(r.budget, r.currency) : '—'}</td><td className="pr-3 text-right">{money(r.spend, r.currency)}</td>
          <td className="pr-3 text-right">{Number(r.clicks).toLocaleString('fr-FR')}</td><td className="pr-3 text-right">{n}</td><td className="text-right">{n ? money(Math.round(Number(r.spend) / n), r.currency) : '—'}</td></tr>; })}</tbody></table></div>
        : <p className="text-sm text-muted">Aucune campagne enregistrée.</p>}
    </Card>
    <FormDrawer open={!!form} title={form?.id ? 'Mettre à jour la campagne' : 'Nouvelle campagne'} fields={fields} initial={form ? { ...form, start_date: d10(form.start_date), end_date: d10(form.end_date) } : undefined} onClose={() => setForm(null)}
      onSubmit={async (v) => { await call(form?.id ? `/ads/${form.id}` : '/ads', form?.id ? 'PATCH' : 'POST', v, 'Campagne enregistrée.', 'ads'); setForm(null); }} />
  </div>;
}

function Kpis({ id, data: dash, call }: Ctx) {
  const { data } = useSub(id, 'kpis'); const [form, setForm] = useState<any>(null);
  const rows = data?.data ?? []; const months = [...new Set(rows.map((r) => String(r.period).slice(0, 7)))].sort().reverse().slice(0, 6);
  const metrics = [...new Set(rows.map((r) => r.metric))]; const val = (m: string, mo: string) => rows.find((r) => r.metric === m && String(r.period).slice(0, 7) === mo);
  const fields: F[] = [{ name: 'period', label: 'Mois', type: 'month', required: true }, { name: 'metric', label: 'Indicateur', type: 'select', options: dash.metrics, required: true },
    { name: 'value', label: 'Valeur réelle', type: 'number', required: true }, { name: 'target', label: 'Objectif', type: 'number' }, { name: 'source', label: 'Source du chiffre', hint: 'ex. Meta Business Suite, Google Analytics, client' }, { name: 'notes', label: 'Commentaire', type: 'textarea' }];
  return <Card title="Indicateurs mensuels" action={<Button onClick={() => setForm({ period: today().slice(0, 7), metric: 'abonnes' })}>Saisir un chiffre</Button>}>
    <p className="mb-4 text-sm text-muted">Uniquement des chiffres réels, avec leur source. Ils alimentent automatiquement les rapports envoyés au client.</p>
    {metrics.length ? <div className="overflow-x-auto"><table className="w-full min-w-[640px] text-sm">
      <thead><tr className="border-b border-line text-left text-xs text-muted"><th className="py-2 pr-3">Indicateur</th>{months.map((m) => <th key={m} className="pr-3 text-right">{m}</th>)}</tr></thead>
      <tbody>{metrics.map((m) => <tr key={m} className="border-b border-line/60"><td className="py-2 pr-3">{dash.metrics[m] ?? m}</td>{months.map((mo) => { const k = val(m, mo);
        return <td key={mo} className="pr-3 text-right">{k ? <button className="hover:underline" onClick={() => setForm({ ...k, period: mo })}>{Number(k.value).toLocaleString('fr-FR')}{k.target != null && <span className="block text-[11px] text-muted">obj. {Number(k.target).toLocaleString('fr-FR')}</span>}</button> : <span className="text-muted">—</span>}</td>; })}</tr>)}</tbody>
    </table></div> : <p className="text-sm text-muted">Aucun indicateur saisi.</p>}
    <FormDrawer open={!!form} title="Indicateur du mois" fields={fields} initial={form ?? undefined} onClose={() => setForm(null)}
      onSubmit={async (v) => { await call('/kpis', 'POST', v, 'Indicateur enregistré.', 'kpis'); setForm(null); }} />
  </Card>;
}

function Leads({ id, call }: Ctx) {
  const { data } = useSub(id, 'leads'); const { data: ads } = useSub(id, 'ads'); const [form, setForm] = useState<any>(null);
  const fields: F[] = [{ name: 'name', label: 'Nom', required: true }, { name: 'phone', label: 'Téléphone' }, { name: 'email', label: 'E-mail', type: 'email' },
    { name: 'source', label: 'Provenance', type: 'select', options: LEAD_SOURCE, required: true }, { name: 'ad_campaign_id', label: 'Campagne publicitaire', type: 'select', options: Object.fromEntries((ads?.data ?? []).map((x) => [x.id, x.name])) },
    { name: 'status', label: 'Statut', type: 'select', options: LEAD_STATUS, required: true }, { name: 'value', label: 'Montant de la vente (FCFA)', type: 'number' }, { name: 'notes', label: 'Notes', type: 'textarea' }];
  const rows = data?.data ?? [];
  return <Card title={`Leads du client · ${data?.total ?? 0}`} action={<Button onClick={() => setForm({ source: 'facebook', status: 'nouveau' })}>Ajouter un lead</Button>}>
    <p className="mb-4 text-sm text-muted">Les demandes reçues par le client grâce à l’accompagnement (messages, formulaires, appels). Elles restent séparées des contacts de Kolo et servent aux rapports.</p>
    {rows.length ? <div className="overflow-x-auto"><table className="w-full min-w-[720px] text-sm">
      <thead><tr className="border-b border-line text-left text-xs text-muted"><th className="py-2 pr-3">Nom</th><th className="pr-3">Provenance</th><th className="pr-3">Reçu le</th><th className="pr-3 text-right">Vente</th><th className="w-48">Statut</th></tr></thead>
      <tbody>{rows.map((l) => <tr key={l.id} className="border-b border-line/60">
        <td className="py-2 pr-3"><button className="font-medium hover:underline" onClick={() => setForm(l)}>{l.name}</button><span className="block text-xs text-muted">{[l.phone, l.email].filter(Boolean).join(' · ')}</span></td>
        <td className="pr-3">{LEAD_SOURCE[l.source]}</td><td className="pr-3 text-xs">{frDay(l.received_at)}</td><td className="pr-3 text-right">{l.value ? fcfa(l.value) : '—'}</td>
        <td><Select value={l.status} aria-label="Statut" onChange={(e) => call(`/leads/${l.id}`, 'PATCH', { status: e.target.value }, 'Statut mis à jour.', 'leads')}>{Object.entries(LEAD_STATUS).map(([k, x]) => <option key={k} value={k}>{x}</option>)}</Select></td>
      </tr>)}</tbody></table></div> : <p className="text-sm text-muted">Aucun lead enregistré.</p>}
    <FormDrawer open={!!form} title={form?.id ? 'Modifier le lead' : 'Nouveau lead'} fields={fields} initial={form ?? undefined} onClose={() => setForm(null)}
      onSubmit={async (v) => { await call(form?.id ? `/leads/${form.id}` : '/leads', form?.id ? 'PATCH' : 'POST', v, 'Lead enregistré.', 'leads'); setForm(null); }} />
  </Card>;
}

function Sales({ data }: Ctx) {
  const L = ({ href, children }: { href: string; children: React.ReactNode }) => <Link href={href} className="font-medium hover:underline">{children}</Link>;
  return <div className="grid gap-6 xl:grid-cols-2">
    <Card title="Ventes signées">{data.revenue.deals.length ? <ul className="divide-y divide-line text-sm">{data.revenue.deals.map((d: any) => <li key={d.id} className="flex justify-between gap-3 py-2"><L href={`/r/deals/${d.id}`}>{d.name}</L><span className="whitespace-nowrap">{fcfa(d.value)}</span></li>)}</ul> : <p className="text-sm text-muted">Aucune vente liée.</p>}</Card>
    <Card title="Tâches en cours">{data.tasks.length ? <ul className="divide-y divide-line text-sm">{data.tasks.map((t: any) => <li key={t.id} className="flex justify-between gap-3 py-2"><L href={`/r/tasks/${t.id}`}>{t.title}</L><span className="whitespace-nowrap text-xs text-muted">{t.due_at ? dateTime(t.due_at) : '—'}</span></li>)}</ul> : <p className="text-sm text-muted">Aucune tâche ouverte.</p>}</Card>
    <Card title="Rendez-vous">{data.meetings.length ? <ul className="divide-y divide-line text-sm">{data.meetings.map((m: any) => <li key={m.id} className="flex justify-between gap-3 py-2"><L href={`/r/meetings/${m.id}`}>{m.title}</L><span className="whitespace-nowrap text-xs text-muted">{dateTime(m.starts_at)}</span></li>)}</ul> : <p className="text-sm text-muted">Aucun rendez-vous récent.</p>}</Card>
    <Card title="Devis">{data.quotes.length ? <ul className="divide-y divide-line text-sm">{data.quotes.map((x: any) => <li key={x.id} className="flex justify-between gap-3 py-2"><L href={`/r/quotes/${x.id}`}>{x.number}{x.title ? ` · ${x.title}` : ''}</L><span className="whitespace-nowrap">{fcfa(x.total)} <Badge value={x.status} /></span></li>)}</ul> : <p className="text-sm text-muted">Aucun devis.</p>}</Card>
    <Card title="Paiements">{data.payments.length ? <ul className="divide-y divide-line text-sm">{data.payments.map((p: any) => <li key={p.id} className="flex justify-between gap-3 py-2"><span>{frDay(p.created_at)} · {p.provider}</span><span className="whitespace-nowrap">{fcfa(p.amount)} <Badge value={p.status} /></span></li>)}</ul> : <p className="text-sm text-muted">Aucun paiement enregistré.</p>}</Card>
  </div>;
}

function Reports({ id, data: dash, call }: Ctx) {
  const toast = useToast(); const { data } = useSub(id, 'reports'); const [open, setOpen] = useState<any>(null); const [print, setPrint] = useState<any>(null);
  const now = new Date(); const lastStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1)).toISOString().slice(0, 10); const lastEnd = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 0)).toISOString().slice(0, 10);
  const [start, setStart] = useState(lastStart); const [end, setEnd] = useState(lastEnd); const [busy, setBusy] = useState(false);
  const gen = async () => { setBusy(true); try { await call('/reports/generate', 'POST', { start, end }, 'Rapport préparé : complétez-le, validez-le, puis envoyez-le.', 'reports'); } catch { /* message affiché */ } finally { setBusy(false); } };
  const send = async (r: any) => {
    const to = window.prompt(`Envoyer le rapport « ${r.title} » par e-mail à :`, dash.account.contact_email ?? ''); if (!to) return;
    try { await call(`/reports/${r.id}/send`, 'POST', { to }, `Rapport envoyé à ${to}.`, 'reports'); } catch { /* message affiché */ }
  };
  return <div className="space-y-4">
    <Card title="Préparer un rapport">
      <div className="flex flex-wrap items-end gap-3">
        <label><Label>Du</Label><Input type="date" value={start} onChange={(e) => setStart(e.target.value)} /></label>
        <label><Label>Au</Label><Input type="date" value={end} onChange={(e) => setEnd(e.target.value)} /></label>
        <Button onClick={gen} disabled={busy}>{busy ? 'Préparation…' : 'Préparer le rapport'}</Button>
      </div>
      <p className="mt-3 text-sm text-muted">Le rapport reprend les chiffres réels du CRM (livrables, leads, publicité, indicateurs). Un brouillon est aussi préparé automatiquement chaque début de mois, avec une tâche pour le responsable. Rien n’est envoyé sans votre validation.</p>
    </Card>
    <Card title="Rapports">
      {data?.data.length ? <ul className="divide-y divide-line">{data.data.map((r) => <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
        <span><span className="font-medium">{r.title}</span><span className="block text-xs text-muted">{REPORT_STATUS[r.status]}{r.sent_at ? ` le ${dateTime(r.sent_at)} à ${r.sent_to}` : ''}</span></span>
        <span className="flex flex-wrap gap-2">
          <Button size="sm" variant="ghost" onClick={() => setPrint(r)}>Aperçu et PDF</Button>
          {r.status !== 'envoye' && <Button size="sm" variant="ghost" onClick={() => setOpen(r)}>Compléter</Button>}
          {r.status === 'brouillon' && <Button size="sm" variant="soft" onClick={() => call(`/reports/${r.id}`, 'PATCH', { status: 'valide' }, 'Rapport validé.', 'reports')}>Valider</Button>}
          {r.status === 'valide' && <Button size="sm" onClick={() => send(r)}>Envoyer au client</Button>}
        </span></li>)}</ul> : <p className="text-sm text-muted">Aucun rapport pour l’instant.</p>}
    </Card>
    <Drawer open={!!open} onClose={() => setOpen(null)} title="Compléter le rapport" wide>{open && <ReportForm r={open} onSave={async (v) => { await call(`/reports/${open.id}`, 'PATCH', v, 'Rapport enregistré.', 'reports'); setOpen(null); }}
      onRefresh={async () => { await call(`/reports/${open.id}/refresh`, 'POST', {}, 'Chiffres mis à jour.', 'reports'); setOpen(null); toast('Rouvrez le rapport pour voir les nouveaux chiffres.'); }} />}</Drawer>
    {print && <ReportPrint r={print} a={dash.account} onClose={() => setPrint(null)} />}
  </div>;
}

function ReportForm({ r, onSave, onRefresh }: { r: any; onSave: (v: any) => Promise<void>; onRefresh: () => Promise<void> }) {
  const [v, setV] = useState({ title: r.title, summary: r.summary ?? '', highlights: r.highlights ?? '', recommendations: r.recommendations ?? '', next_steps: r.next_steps ?? '' }); const [busy, setBusy] = useState(false);
  const f = (k: keyof typeof v, label: string, hint?: string) => <label className="block"><Label hint={hint}>{label}</Label>{k === 'title' ? <Input value={v[k]} onChange={(e) => setV({ ...v, [k]: e.target.value })} /> : <Textarea className="min-h-28" value={v[k]} onChange={(e) => setV({ ...v, [k]: e.target.value })} />}</label>;
  return <div className="space-y-4">
    {r.snapshot?.hints?.length > 0 && <div className="rounded-xl bg-lavande px-4 py-3 text-sm"><p className="mb-1 font-semibold">Points à vérifier (note interne, non envoyée)</p><ul className="list-disc pl-5">{r.snapshot.hints.map((h: string) => <li key={h}>{h}</li>)}</ul></div>}
    {f('title', 'Titre')}{f('summary', 'Résumé chiffré', 'Préparé à partir des données du CRM : relisez-le')}{f('highlights', 'Ce que nous avons réalisé', 'Faits marquants de la période')}
    {f('recommendations', 'Nos recommandations', 'Concrètes et priorisées')}{f('next_steps', 'Prochaines étapes', 'Ce qui est prévu le mois suivant')}
    <div className="flex flex-wrap gap-2"><Button disabled={busy} onClick={async () => { setBusy(true); try { await onSave(v); } finally { setBusy(false); } }}>Enregistrer</Button><Button variant="ghost" onClick={onRefresh}>Recalculer les chiffres</Button></div>
  </div>;
}

function ReportPrint({ r, a, onClose }: { r: any; a: any; onClose: () => void }) {
  const s = r.snapshot ?? {};
  return <div className="print-area fixed inset-0 z-50 overflow-y-auto bg-white">
    <div className="mx-auto max-w-3xl px-8 py-10">
      <div className="mb-8 flex items-center justify-between print:hidden"><Button variant="ghost" onClick={onClose}>Fermer</Button><Button onClick={() => window.print()}>Imprimer ou enregistrer en PDF</Button></div>
      <p className="text-xs font-semibold tracking-wide text-muted">KOLO BRAND STUDIO · RAPPORT D’ACCOMPAGNEMENT</p>
      <h1 className="mt-2 text-3xl tracking-tight">{a.name}</h1>
      <p className="mt-1 text-muted">Du {frDay(r.period_start)} au {frDay(r.period_end)}{a.offers?.length ? ` · ${a.offers.join(', ')}` : ''}</p>
      <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[['Livrables réalisés', s.deliverables?.done?.length ?? 0], ['Demandes reçues', s.leads?.total ?? 0], ['Ventes converties', s.leads?.converted ?? 0], ['Budget publicitaire dépensé', fcfa(s.ads?.spend ?? 0)]].map(([l, x]) =>
          <div key={String(l)} className="rounded-xl bg-mist p-4"><p className="text-xs text-muted">{l}</p><p className="mt-1 text-xl font-semibold">{x}</p></div>)}
      </div>
      {r.summary && <Sec t="Résumé"><p className="whitespace-pre-line">{r.summary}</p></Sec>}
      {r.highlights && <Sec t="Ce que nous avons réalisé"><p className="whitespace-pre-line">{r.highlights}</p></Sec>}
      {s.deliverables?.done?.length > 0 && <Sec t="Livrables de la période"><ul className="list-disc pl-5">{s.deliverables.done.map((d: any, i: number) => <li key={i}>{d.title} <span className="text-muted">({frDay(d.done_at)})</span></li>)}</ul></Sec>}
      {s.kpis?.length > 0 && <Sec t="Indicateurs"><table className="w-full text-sm"><thead><tr className="border-b border-line text-left text-xs text-muted"><th className="py-1">Indicateur</th><th className="text-right">Valeur</th><th className="text-right">Mois précédent</th><th className="text-right">Objectif</th><th className="pl-3">Source</th></tr></thead>
        <tbody>{s.kpis.map((k: any) => <tr key={k.metric} className="border-b border-line/60"><td className="py-1">{k.label}</td><td className="text-right">{Number(k.value).toLocaleString('fr-FR')}</td><td className="text-right">{k.previous != null ? Number(k.previous).toLocaleString('fr-FR') : '—'}</td><td className="text-right">{k.target != null ? Number(k.target).toLocaleString('fr-FR') : '—'}</td><td className="pl-3 text-xs text-muted">{k.source ?? ''}</td></tr>)}</tbody></table></Sec>}
      {s.ads?.campaigns?.length > 0 && <Sec t="Publicité"><table className="w-full text-sm"><thead><tr className="border-b border-line text-left text-xs text-muted"><th className="py-1">Campagne</th><th className="text-right">Dépensé</th><th className="text-right">Clics</th><th className="text-right">Résultats</th></tr></thead>
        <tbody>{s.ads.campaigns.map((c: any, i: number) => <tr key={i} className="border-b border-line/60"><td className="py-1">{c.name}</td><td className="text-right">{fcfa(c.spend)}</td><td className="text-right">{Number(c.clicks).toLocaleString('fr-FR')}</td><td className="text-right">{Number(c.leads) + Number(c.messages)}</td></tr>)}</tbody></table>
        {s.ads.costPerResult && <p className="mt-2 text-sm">Coût moyen par résultat : {fcfa(s.ads.costPerResult)}.</p>}</Sec>}
      {s.leads?.bySource?.length > 0 && <Sec t="Provenance des demandes"><p>{s.leads.bySource.map((b: any) => `${LEAD_SOURCE[b.source] ?? b.source} : ${b.n}`).join(' · ')}</p></Sec>}
      {r.recommendations && <Sec t="Nos recommandations"><p className="whitespace-pre-line">{r.recommendations}</p></Sec>}
      {r.next_steps && <Sec t="Prochaines étapes"><p className="whitespace-pre-line">{r.next_steps}</p></Sec>}
      <p className="mt-12 border-t border-line pt-4 text-sm">Kolo Brand Studio · Votre marque, visible et rentable.<span className="block text-muted">WhatsApp : +225 07 49 62 32 33 · xavier.kadjo@kolobrandstudio.com · kolobrandstudio.com</span></p>
    </div>
  </div>;
}
const Sec = ({ t, children }: { t: string; children: React.ReactNode }) => <section className="mt-8 break-inside-avoid"><h2 className="mb-2 text-lg">{t}</h2><div className="text-sm leading-relaxed">{children}</div></section>;

function Journal({ data }: Ctx) {
  return <Card title="Journal du client">
    <p className="mb-4 text-sm text-muted">Chaque action est tracée avec sa date et son auteur : création, offres, livrables, accès, campagnes, rapports.</p>
    <ul className="divide-y divide-line text-sm">{(data.events as any[]).map((e) => <li key={e.id} className="py-2"><span className="text-xs text-muted">{dateTime(e.created_at)} · {e.actor ?? 'Automatique'}</span><span className="block">{e.message}</span></li>)}</ul>
  </Card>;
}
