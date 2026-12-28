'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useQuery, useQueryClient, keepPreviousData } from '@tanstack/react-query';
import { api, qs } from '@/lib/api';
import { useDebounced } from '@/lib/hooks';
import { Badge, Button, Card, Drawer, Empty, Input, PageHeader, Select, Stat, TableSkeleton, cx, useToast } from '@/components/ui';
import { CLIENT_STATUS, HEALTH, PHASE_LABEL, fcfa, frDay } from '@/lib/clients';

type Row = { id: string; name: string; status: string; phase: string; health: string; offers: string[]; started_at: string; engagement_end: string | null; monthly_fee: number;
  owner_name: string | null; open: number; late: number; next_due: string | null; next_title: string | null; leads30: number; spend: number; active_ads: number; last_report_at: string | null };
type List = { data: Row[]; total: number; page: number; pageSize: number; counts: Record<string, number> };

const FILTERS = [{ key: '', label: 'Tous' }, { key: 'onboarding', label: 'Démarrage' }, { key: 'active', label: 'En cours' }, { key: 'alert', label: 'Alertes' },
  { key: 'paused', label: 'En pause' }, { key: 'ended', label: 'Terminés' }, { key: 'archived', label: 'Archivés' }];
const HEALTH_TONE: Record<string, 'sauge' | 'lavande' | 'rose'> = { good: 'sauge', watch: 'lavande', risk: 'rose' };

// Espace clients : la liste de tous les clients engagés. Chaque client signé arrive ici automatiquement ;
// un clic ouvre son tableau de bord complet. Liste paginée côté serveur : rapide avec 1 000 clients et plus.
export default function ClientsPage() {
  const qc = useQueryClient(); const toast = useToast();
  const [status, setStatus] = useState(''); const [search, setSearch] = useState(''); const [page, setPage] = useState(1); const [sort, setSort] = useState('recent');
  const q = useDebounced(search, 300);
  const { data, isLoading, isFetching } = useQuery({ queryKey: ['clients', status, q, page, sort], placeholderData: keepPreviousData,
    queryFn: () => api<List>(`/clients${qs({ status, q, page, sort, pageSize: 25 })}`) });
  const [adding, setAdding] = useState(false); const [syncing, setSyncing] = useState(false);
  const sync = async () => {
    setSyncing(true);
    try { const r = await api<{ created: number }>('/clients/sync', { method: 'POST', body: {} }); toast(r.created ? `${r.created} espace(s) client créé(s).` : 'Tous les clients ont déjà leur espace.'); qc.invalidateQueries({ queryKey: ['clients'] }); }
    catch (e) { toast((e as Error).message, 'error'); } finally { setSyncing(false); }
  };
  const c = data?.counts ?? {}; const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;

  return <div>
    <PageHeader title="Espace clients" subtitle="Chaque client qui signe arrive ici automatiquement. Cliquez sur un nom pour ouvrir son tableau de bord : accompagnement, publicité, plateformes, leads, rapports et historique."
      actions={<><Button variant="ghost" onClick={sync} disabled={syncing}>{syncing ? 'Synchronisation…' : 'Synchroniser'}</Button><Button onClick={() => setAdding(true)}>Ajouter un client</Button></>} />

    <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
      <Stat label="Clients accompagnés" value={(c.onboarding ?? 0) + (c.active ?? 0)} hint={`${c.onboarding ?? 0} en démarrage`} />
      <Stat label="En pause" value={c.paused ?? 0} />
      <Stat label="Accompagnements terminés" value={c.ended ?? 0} hint="À relancer pour une nouvelle offre" />
      <Stat label="Total des espaces" value={Object.values(c).reduce((a, b) => a + b, 0)} />
    </div>

    <Card>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="flex flex-wrap gap-1">{FILTERS.map((f) => <button key={f.key} onClick={() => { setStatus(f.key); setPage(1); }}
          className={cx('rounded-full px-3 py-1.5 text-sm', status === f.key ? 'bg-clay text-white shadow-sm shadow-clay/30' : 'bg-white border border-line hover:bg-clay-soft')}>{f.label}</button>)}</div>
        <div className="ml-auto flex gap-2">
          <Input placeholder="Rechercher un client" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} className="w-56" aria-label="Rechercher un client" />
          <Select value={sort} onChange={(e) => setSort(e.target.value)} className="w-44" aria-label="Trier">
            <option value="recent">Activité récente</option><option value="name">Nom (A → Z)</option><option value="started">Début le plus récent</option><option value="end">Fin d’engagement</option>
          </Select>
        </div>
      </div>
      {isLoading ? <TableSkeleton rows={8} cols={6} /> : !data?.data.length ? <Empty title="Aucun client ici" text="Un espace client est créé automatiquement quand une opportunité est gagnée, quand un paiement est confirmé ou quand un contact passe au statut « client »." /> :
        <div className={cx('overflow-x-auto', isFetching && 'opacity-70')}>
          <table className="w-full min-w-[860px] text-sm">
            <thead><tr className="border-b border-line text-left text-xs text-muted"><th className="py-2 pr-3">Client</th><th className="pr-3">Offres</th><th className="pr-3">Étape</th><th className="pr-3">Prochain livrable</th><th className="pr-3 text-right">Leads 30 j</th><th className="pr-3 text-right">Publicité</th><th className="pr-3">Responsable</th><th>Santé</th></tr></thead>
            <tbody>{data.data.map((r) => <tr key={r.id} className="border-b border-line/60 align-top hover:bg-mist/50">
              <td className="py-3 pr-3"><Link href={`/clients/${r.id}`} className="font-semibold hover:underline">{r.name}</Link>
                <span className="block text-xs text-muted">{CLIENT_STATUS[r.status]} · depuis le {frDay(r.started_at)}{r.engagement_end ? ` · fin ${frDay(r.engagement_end)}` : ''}</span></td>
              <td className="pr-3 py-3 text-xs">{r.offers.length ? r.offers.join(', ') : <span className="text-muted">À préciser</span>}{Number(r.monthly_fee) > 0 && <span className="block text-muted">{fcfa(r.monthly_fee)} / mois</span>}</td>
              <td className="pr-3 py-3 whitespace-nowrap">{PHASE_LABEL[r.phase]}</td>
              <td className="pr-3 py-3 text-xs">{r.next_title ? <>{r.next_title}<span className="block text-muted">{frDay(r.next_due)}</span></> : <span className="text-muted">Rien de prévu</span>}
                {r.late > 0 && <span className="mt-1 block font-semibold text-danger">{r.late} en retard</span>}</td>
              <td className="pr-3 py-3 text-right">{r.leads30}</td>
              <td className="pr-3 py-3 text-right text-xs">{Number(r.spend) > 0 ? fcfa(r.spend) : '—'}{r.active_ads > 0 && <span className="block text-muted">{r.active_ads} active(s)</span>}</td>
              <td className="pr-3 py-3 text-xs">{r.owner_name ?? '—'}</td>
              <td className="py-3"><Badge t={HEALTH_TONE[r.health]}>{HEALTH[r.health]}</Badge></td>
            </tr>)}</tbody>
          </table>
        </div>}
      {data && data.total > data.pageSize && <div className="mt-4 flex items-center justify-between text-sm">
        <span className="text-muted">{data.total} clients · page {data.page} sur {pages}</span>
        <div className="flex gap-2"><Button size="sm" variant="ghost" disabled={page <= 1} onClick={() => setPage(page - 1)}>Précédent</Button><Button size="sm" variant="ghost" disabled={page >= pages} onClick={() => setPage(page + 1)}>Suivant</Button></div>
      </div>}
    </Card>
    <AddClient open={adding} onClose={() => setAdding(false)} onDone={() => { setAdding(false); qc.invalidateQueries({ queryKey: ['clients'] }); }} />
  </div>;
}

function AddClient({ open, onClose, onDone }: { open: boolean; onClose: () => void; onDone: () => void }) {
  const toast = useToast(); const [search, setSearch] = useState(''); const q = useDebounced(search, 300); const [offers, setOffers] = useState<string[]>([]); const [busy, setBusy] = useState(false);
  const { data: contacts } = useQuery({ enabled: open && q.length > 1, queryKey: ['contacts-pick', q], queryFn: () => api<{ data: any[] }>(`/contacts${qs({ q, pageSize: 8 })}`) });
  const { data: meta } = useQuery({ enabled: open, queryKey: ['clients-offers'], queryFn: () => api<{ offers: string[] }>('/clients/offers'), staleTime: 3600_000 });
  const add = async (contactId: string) => {
    setBusy(true);
    try { const r = await api<{ created: boolean }>('/clients', { body: { contactId, offers } }); toast(r.created ? 'Espace client créé.' : 'Ce client avait déjà un espace : offres mises à jour.'); onDone(); }
    catch (e) { toast((e as Error).message, 'error'); } finally { setBusy(false); }
  };
  return <Drawer open={open} onClose={onClose} title="Ajouter un client">
    <p className="mb-4 text-sm text-muted">En temps normal, rien à faire : l’espace est créé dès qu’une opportunité est gagnée. Utilisez ce formulaire pour un client signé hors du CRM.</p>
    <p className="mb-2 text-[13px] font-semibold">Offres signées</p>
    <div className="mb-5 flex flex-wrap gap-2">{(meta?.offers ?? []).map((o) => <label key={o} className={cx('cursor-pointer rounded-full border px-3 py-1 text-sm', offers.includes(o) ? 'border-ink bg-ink text-white' : 'border-line')}>
      <input type="checkbox" className="sr-only" checked={offers.includes(o)} onChange={(e) => setOffers(e.target.checked ? [...offers, o] : offers.filter((x) => x !== o))} />{o}</label>)}</div>
    <p className="mb-2 text-[13px] font-semibold">Contact du client</p>
    <Input placeholder="Nom, e-mail ou téléphone du contact" value={search} onChange={(e) => setSearch(e.target.value)} />
    <ul className="mt-3 divide-y divide-line">{(contacts?.data ?? []).map((c) => <li key={c.id} className="flex items-center justify-between gap-3 py-2 text-sm">
      <span>{[c.first_name, c.last_name].filter(Boolean).join(' ') || c.email}<span className="block text-xs text-muted">{c.company_name ?? c.email ?? ''}</span></span>
      <Button size="sm" disabled={busy} onClick={() => add(c.id)}>Créer son espace</Button></li>)}</ul>
    {q.length > 1 && contacts && !contacts.data.length && <p className="mt-3 text-sm text-muted">Aucun contact trouvé. Créez d’abord le contact dans CRM → Contacts.</p>}
  </Drawer>;
}
