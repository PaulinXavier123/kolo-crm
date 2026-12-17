'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { NAV } from '@/lib/nav';
import { can, useDebounced, useMe } from '@/lib/hooks';
import { cx, Skeleton } from './ui';
import { dateTime, initials } from '@/lib/format';
import { apiUrl, appHref, appPath, CROSS_SITE } from '@/lib/site';

function Logo() {
  return <Link href="/" className="flex items-center gap-2 px-2"><span className="grid size-8 place-items-center rounded-lg bg-ink text-sm font-semibold text-white">K</span><span className="text-[15px] font-semibold tracking-tight">KOLO CRM</span></Link>;
}

function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const path = usePathname() ?? '/'; const { data: me } = useMe();
  const sections = useMemo(() => NAV.filter((s) => can(me, s.module)), [me]);
  const activeKey = sections.find((s) => s.href === path || s.items?.some((i) => path.startsWith(i.href.split('?')[0])))?.key;
  const [open, setOpen] = useState<string | undefined>(activeKey);
  useEffect(() => setOpen(activeKey), [activeKey]);
  return (
    <nav aria-label="Navigation principale" className="flex flex-col gap-0.5 text-sm">
      {sections.map((s) => s.href ? (
        <Link key={s.key} href={s.href} onClick={onNavigate} className={cx('rounded-lg px-3 py-2', (s.href === '/' ? path === '/' : path.startsWith(s.href.split('?')[0])) ? 'bg-lavande font-semibold' : 'hover:bg-mist')}>{s.label}</Link>
      ) : (
        <div key={s.key}>
          <button onClick={() => setOpen(open === s.key ? undefined : s.key)} aria-expanded={open === s.key} className={cx('flex w-full items-center justify-between rounded-lg px-3 py-2 text-left hover:bg-mist', activeKey === s.key && 'font-semibold')}>
            {s.label}<span className={cx('text-xs text-muted transition-transform', open === s.key && 'rotate-90')}>›</span>
          </button>
          {open === s.key && <div className="mb-1 ml-3 flex flex-col border-l border-line pl-2">
            {s.items!.map((i) => <Link key={i.href} href={i.href} onClick={onNavigate} className={cx('rounded-md px-2.5 py-1.5', path === i.href.split('?')[0] ? 'bg-mist font-semibold' : 'text-muted hover:text-ink')}>{i.label}</Link>)}
          </div>}
        </div>
      ))}
    </nav>
  );
}

/** Recherche globale : debounce 250 ms (règle 4), résultats mis en cache par terme (règle 3). */
function GlobalSearch() {
  const [term, setTerm] = useState(''); const [focus, setFocus] = useState(false);
  const q = useDebounced(term.trim(), 250); const router = useRouter(); const ref = useRef<HTMLInputElement>(null);
  const { data, isFetching } = useQuery({ queryKey: ['search', q], enabled: q.length >= 2, queryFn: ({ signal }) => api<any[]>(`/search?q=${encodeURIComponent(q)}`, { signal }) });
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key === 'k') { e.preventDefault(); ref.current?.focus(); } };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  }, []);
  const href = (r: any) => ({ contact: `/r/contacts/${r.id}`, company: `/r/companies/${r.id}`, deal: `/r/deals/${r.id}`, ticket: `/r/tickets/${r.id}`, campaign: `/campagnes/${r.id}` } as any)[r.kind] ?? '/';
  const KIND: Record<string, string> = { contact: 'Contact', company: 'Entreprise', deal: 'Opportunité', ticket: 'Ticket', campaign: 'Campagne' };
  return (
    <div className="relative w-full max-w-md">
      <input ref={ref} value={term} onChange={(e) => setTerm(e.target.value)} onFocus={() => setFocus(true)} onBlur={() => setTimeout(() => setFocus(false), 150)}
        placeholder="Rechercher un contact, une entreprise, un ticket…  (Ctrl K)" aria-label="Recherche globale"
        className="h-10 w-full rounded-full border border-line bg-mist px-4 text-sm focus:border-ink focus:bg-white focus:outline-none" />
      {focus && q.length >= 2 && (
        <div className="absolute left-0 right-0 top-12 z-40 overflow-hidden rounded-xl border border-line bg-white shadow-lg">
          {isFetching && !data ? <div className="space-y-2 p-3"><Skeleton /><Skeleton className="h-4 w-2/3" /></div>
            : !data?.length ? <p className="p-4 text-sm text-muted">Aucun résultat pour « {q} ».</p>
            : data.map((r) => (
              <button key={r.kind + r.id} onMouseDown={() => { router.push(href(r)); setTerm(''); }} className="flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left text-sm hover:bg-mist">
                <span className="min-w-0"><span className="block truncate font-semibold">{r.label}</span><span className="block truncate text-xs text-muted">{r.sub}</span></span>
                <span className="shrink-0 rounded-full bg-lavande px-2 py-0.5 text-[11px]">{KIND[r.kind] ?? r.kind}</span>
              </button>))}
        </div>
      )}
    </div>
  );
}

// Adresse d'une notification dans le CRM. Corrige aussi les anciennes adresses déjà enregistrées (avant le 2026-12-17).
export function notifHref(link?: string | null): { href: string; external?: boolean } {
  if (!link) return { href: '/' };
  if (link.startsWith('/api/')) return { href: apiUrl(link), external: true };
  const [path, query] = link.split('?');
  const legacy: [RegExp, string][] = [[/^\/crm\/contacts\/([^/]+)\/?$/, '/r/contacts/$1/'], [/^\/crm\/contacts\/?$/, '/r/contacts'], [/^\/ventes\/taches\/?$/, '/r/tasks'],
    [/^\/ventes\/rendez-vous\/?$/, '/r/meetings'], [/^\/service-client\/?$/, '/r/tickets']];
  let p = path; for (const [re, to] of legacy) if (re.test(p)) { p = p.replace(re, to); break; }
  return { href: query ? `${p}?${query}` : p };
}

function Notifications() {
  const [open, setOpen] = useState(false); const qc = useQueryClient();
  const { data } = useQuery({ queryKey: ['notifications'], queryFn: () => api<any[]>('/notifications'), refetchInterval: 60_000 });
  const unread = data?.filter((n) => !n.read_at).length ?? 0;
  // Règle 14 — optimiste : le compteur passe à zéro tout de suite, restauré si le serveur échoue.
  const read = useMutation({
    mutationFn: () => api('/notifications/read', { method: 'POST' }),
    onMutate: async () => {
      await qc.cancelQueries({ queryKey: ['notifications'] });
      const prev = qc.getQueryData<any[]>(['notifications']);
      const now = new Date().toISOString();
      qc.setQueryData<any[]>(['notifications'], (old) => old?.map((n) => (n.read_at ? n : { ...n, read_at: now })));
      return { prev };
    },
    onError: (_e, _v, c) => qc.setQueryData(['notifications'], c?.prev),
    onSettled: () => qc.invalidateQueries({ queryKey: ['notifications'] }),
  });
  return (
    <div className="relative">
      <button onClick={() => { setOpen(!open); if (!open && unread) read.mutate(); }} aria-label={`Notifications (${unread} non lue${unread > 1 ? "s" : ""})`} className="relative grid size-10 place-items-center rounded-full border border-line hover:bg-mist">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden><path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8" /><path d="M10 21a2 2 0 0 0 4 0" /></svg>
        {unread > 0 && <span className="absolute -right-0.5 -top-0.5 grid size-5 place-items-center rounded-full bg-ink text-[10px] font-semibold text-white">{unread}</span>}
      </button>
      {open && <div className="absolute right-0 top-12 z-40 w-80 overflow-hidden rounded-xl border border-line bg-white shadow-lg">
        <p className="border-b border-line px-4 py-3 text-sm font-semibold">Notifications</p>
        <div className="max-h-96 overflow-y-auto scroll-thin">{!data?.length ? <p className="p-4 text-sm text-muted">Rien de nouveau.</p> : data.map((n) => (
          (() => { const t = notifHref(n.link); const inner = <><span className="block font-semibold">{n.title}</span><span className="block text-muted">{n.body}</span><span className="text-[11px] text-muted">{dateTime(n.created_at)}{n.link ? ' · Voir le détail →' : ''}</span></>;
            const cls = 'block border-b border-line px-4 py-3 text-sm last:border-0 hover:bg-mist';
            return t.external ? <a key={n.id} href={t.href} target="_blank" rel="noopener" className={cls}>{inner}</a> : <Link key={n.id} href={t.href} onClick={() => setOpen(false)} className={cls}>{inner}</Link>; })()
        ))}</div>
      </div>}
    </div>
  );
}

function UserMenu() {
  const { data: me } = useMe(); const [open, setOpen] = useState(false);
  const logout = async () => { await api('/auth/logout', { method: 'POST' }).catch(() => {}); location.href = appHref('/login'); };
  return (
    <div className="relative">
      <button onClick={() => setOpen(!open)} className="flex items-center gap-2 rounded-full border border-line py-1 pl-1 pr-3 hover:bg-mist" aria-label="Mon compte">
        <span className="grid size-8 place-items-center rounded-full bg-sauge text-xs font-semibold">{initials(me?.name)}</span>
        <span className="hidden text-left text-xs leading-tight md:block"><span className="block font-semibold">{me?.name}</span><span className="text-muted">{me?.role_name}</span></span>
      </button>
      {open && <div className="absolute right-0 top-12 z-40 w-56 overflow-hidden rounded-xl border border-line bg-white text-sm shadow-lg">
        <Link href="/compte" onClick={() => setOpen(false)} className="block px-4 py-2.5 hover:bg-mist">Mon compte et sécurité</Link>
        <a href={apiUrl(CROSS_SITE ? '/api/docs/json' : '/api/docs')} target="_blank" rel="noopener" className="block px-4 py-2.5 hover:bg-mist">Documentation API</a>
        <button onClick={logout} className="block w-full px-4 py-2.5 text-left text-danger hover:bg-rose">Se déconnecter</button>
      </div>}
    </div>
  );
}

export default function Shell({ children }: { children: React.ReactNode }) {
  const { data: me, isLoading, isError } = useMe(); const [mobile, setMobile] = useState(false); const router = useRouter();
  useEffect(() => { if (isError) router.replace(`/login?next=${encodeURIComponent(appPath())}`); }, [isError, router]);
  if (isLoading || !me) return <div className="grid min-h-dvh place-items-center"><div className="w-64 space-y-3"><Skeleton className="h-8 w-32" /><Skeleton /><Skeleton className="h-4 w-2/3" /></div></div>;
  return (
    <div className="flex min-h-dvh">
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col gap-5 overflow-y-auto border-r border-line px-3 py-5 lg:flex scroll-thin">
        <Logo /><Sidebar />
        <p className="mt-auto px-3 text-[11px] text-muted">{me.workspace_name}</p>
      </aside>
      {mobile && <div className="fixed inset-0 z-50 lg:hidden"><button aria-label="Fermer le menu" className="absolute inset-0 bg-ink/20" onClick={() => setMobile(false)} />
        <aside className="relative h-full w-72 overflow-y-auto bg-white px-3 py-5"><div className="mb-5"><Logo /></div><Sidebar onNavigate={() => setMobile(false)} /></aside></div>}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-line bg-white/95 px-4 py-3 backdrop-blur md:px-8">
          <button className="grid size-10 place-items-center rounded-full border border-line lg:hidden" onClick={() => setMobile(true)} aria-label="Ouvrir le menu">☰</button>
          <GlobalSearch />
          <div className="ml-auto flex items-center gap-2"><Notifications /><UserMenu /></div>
        </header>
        <main className="min-w-0 flex-1 px-4 py-6 md:px-8 md:py-8">{children}</main>
      </div>
    </div>
  );
}
