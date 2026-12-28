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

function Logo({ dark }: { dark?: boolean }) {
  return <Link href="/" className="flex items-center gap-2.5 px-2"><span className="grid size-9 place-items-center rounded-xl bg-white shadow-sm"><img src={appHref('/brand/kolo-logo.svg')} alt="" width={28} height={28} className="size-7" /></span>
    <span className="leading-tight"><span className={cx('block text-[15px] font-semibold tracking-tight', dark && 'text-white')}>KOLO <span className="text-clay">CRM</span></span><span className={cx('block text-[11px]', dark ? 'text-white/50' : 'text-muted')}>Kolo Brand Studio</span></span></Link>;
}

// Icônes au trait (24 px), une couleur d'accent par rubrique.
const ICON: Record<string, { d: string; c: string }> = {
  home: { d: 'M3 11l9-7 9 7M5 10v10h14V10', c: 'text-clay' },
  funnel: { d: 'M3 4h18l-7 8v6l-4 2v-8z', c: 'text-kraft' },
  clients: { d: 'M3 21V8l9-5 9 5v13M9 21v-6h6v6', c: 'text-sky' },
  crm: { d: 'M16 19v-1a4 4 0 0 0-8 0v1M12 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6M20 19v-1a3 3 0 0 0-2-2.8M17 5.2a3 3 0 0 1 0 5.6', c: 'text-sky' },
  sales: { d: 'M4 19V9M10 19V5M16 19v-7M22 19H2', c: 'text-olive' },
  marketing: { d: 'M3 11v2l13 5V6L3 11zM16 9a3 3 0 0 1 0 6M7 13v5h3', c: 'text-fig' },
  automation: { d: 'M13 2L4 14h7l-1 8 9-12h-7z', c: 'text-clay' },
  conversations: { d: 'M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z', c: 'text-sky' },
  support: { d: 'M4 13a8 8 0 0 1 16 0v4a2 2 0 0 1-2 2h-1v-6h3M4 13h3v6H6a2 2 0 0 1-2-2z', c: 'text-heather' },
  campaigns: { d: 'M22 3L2 11l7 3 3 7zM9 14l13-11', c: 'text-clay' },
  forms: { d: 'M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h6', c: 'text-kraft' },
  ecommerce: { d: 'M6 7h15l-2 9H8zM6 7L5 3H2M9 21a1 1 0 1 0 0-2 1 1 0 0 0 0 2M18 21a1 1 0 1 0 0-2 1 1 0 0 0 0 2', c: 'text-olive' },
  loyalty: { d: 'M12 3l2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3 6.5 20.2l1-6.2L3 9.6l6.2-.9z', c: 'text-kraft' },
  data: { d: 'M4 6c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3zM4 6v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3', c: 'text-heather' },
  analytics: { d: 'M3 3v18h18M7 15l4-4 3 3 5-6', c: 'text-sky' },
  integrations: { d: 'M9 7V3M15 7V3M6 7h12v4a6 6 0 0 1-12 0zM12 17v4', c: 'text-fig' },
  admin: { d: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z', c: 'text-white/70' },
};
function NavIcon({ k }: { k: string }) {
  const i = ICON[k] ?? ICON.home;
  return <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden className={cx('shrink-0', i.c)}><path d={i.d} /></svg>;
}

function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const path = usePathname() ?? '/'; const { data: me } = useMe();
  const sections = useMemo(() => NAV.filter((s) => can(me, s.module)), [me]);
  const activeKey = sections.find((s) => s.href === path || s.items?.some((i) => path.startsWith(i.href.split('?')[0])))?.key;
  const [open, setOpen] = useState<string | undefined>(activeKey);
  useEffect(() => setOpen(activeKey), [activeKey]);
  return (
    <nav aria-label="Navigation principale" className="flex flex-col gap-0.5 text-sm text-white/80">
      {sections.map((s) => s.href ? (
        <Link key={s.key} href={s.href} onClick={onNavigate} className={cx('relative flex items-center gap-3 rounded-xl px-3 py-2 transition-colors', (s.href === '/' ? path === '/' : path.startsWith(s.href.split('?')[0])) ? 'bg-white/10 font-semibold text-white before:absolute before:-left-3 before:top-1.5 before:h-6 before:w-1 before:rounded-r-full before:bg-clay' : 'hover:bg-white/5 hover:text-white')}><NavIcon k={s.key} />{s.label}</Link>
      ) : (
        <div key={s.key}>
          <button onClick={() => setOpen(open === s.key ? undefined : s.key)} aria-expanded={open === s.key} className={cx('relative flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left transition-colors hover:bg-white/5 hover:text-white', activeKey === s.key && 'font-semibold text-white before:absolute before:-left-3 before:top-1.5 before:h-6 before:w-1 before:rounded-r-full before:bg-clay')}>
            <NavIcon k={s.key} /><span className="flex-1">{s.label}</span><span className={cx('text-xs text-white/40 transition-transform', open === s.key && 'rotate-90')}>›</span>
          </button>
          {open === s.key && <div className="mb-1 ml-[21px] flex flex-col border-l border-white/10 pl-3">
            {s.items!.map((i) => <Link key={i.href} href={i.href} onClick={onNavigate} className={cx('rounded-lg px-2.5 py-1.5 transition-colors', path === i.href.split('?')[0] ? 'bg-clay/20 font-semibold text-[#F4B9A2]' : 'text-white/55 hover:text-white')}>{i.label}</Link>)}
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
        className="h-10 w-full rounded-full border border-line bg-white/80 px-4 text-sm shadow-sm transition-shadow focus:border-clay focus:bg-white focus:outline-none focus:ring-4 focus:ring-clay/15" />
      {focus && q.length >= 2 && (
        <div className="absolute left-0 right-0 top-12 z-40 overflow-hidden rounded-xl border border-line bg-white shadow-lg">
          {isFetching && !data ? <div className="space-y-2 p-3"><Skeleton /><Skeleton className="h-4 w-2/3" /></div>
            : !data?.length ? <p className="p-4 text-sm text-muted">Aucun résultat pour « {q} ».</p>
            : data.map((r) => (
              <button key={r.kind + r.id} onMouseDown={() => { router.push(href(r)); setTerm(''); }} className="flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left text-sm hover:bg-mist">
                <span className="min-w-0"><span className="block truncate font-semibold">{r.label}</span><span className="block truncate text-xs text-muted">{r.sub}</span></span>
                <span className="shrink-0 rounded-full bg-clay-soft px-2 py-0.5 text-[11px] font-semibold text-clay-dark">{KIND[r.kind] ?? r.kind}</span>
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
      <button onClick={() => { setOpen(!open); if (!open && unread) read.mutate(); }} aria-label={`Notifications (${unread} non lue${unread > 1 ? "s" : ""})`} className="relative grid size-10 place-items-center rounded-full border border-line bg-white hover:bg-clay-soft">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden><path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8" /><path d="M10 21a2 2 0 0 0 4 0" /></svg>
        {unread > 0 && <span className="absolute -right-0.5 -top-0.5 grid size-5 place-items-center rounded-full bg-clay text-[10px] font-semibold text-white ring-2 ring-white">{unread}</span>}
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
      <button onClick={() => setOpen(!open)} className="flex items-center gap-2 rounded-full border border-line bg-white py-1 pl-1 pr-3 hover:bg-clay-soft" aria-label="Mon compte">
        <span className="grid size-8 place-items-center rounded-full bg-gradient-to-br from-clay to-kraft text-xs font-semibold text-white">{initials(me?.name)}</span>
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
    <div className="app-bg flex min-h-dvh">
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col gap-6 overflow-y-auto bg-ink px-3 py-5 lg:flex scroll-thin [color-scheme:dark]">
        <Logo dark /><Sidebar />
        <div className="mt-auto rounded-2xl border border-white/10 bg-gradient-to-br from-clay/25 to-transparent p-3 text-[11px] text-white/60"><p className="font-semibold text-white/90">{me.workspace_name}</p><p>Votre marque, visible et rentable.</p></div>
      </aside>
      {mobile && <div className="fixed inset-0 z-50 lg:hidden"><button aria-label="Fermer le menu" className="absolute inset-0 bg-ink/40 backdrop-blur-[2px]" onClick={() => setMobile(false)} />
        <aside className="relative h-full w-72 overflow-y-auto bg-ink px-3 py-5 [color-scheme:dark]"><div className="mb-5"><Logo dark /></div><Sidebar onNavigate={() => setMobile(false)} /></aside></div>}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-line/70 bg-cream/85 px-4 py-3 backdrop-blur md:px-8">
          <button className="grid size-10 place-items-center rounded-full border border-line bg-white lg:hidden" onClick={() => setMobile(true)} aria-label="Ouvrir le menu">☰</button>
          <GlobalSearch />
          <div className="ml-auto flex items-center gap-2"><Notifications /><UserMenu /></div>
        </header>
        <main className="min-w-0 flex-1 px-4 py-6 md:px-8 md:py-8">{children}</main>
      </div>
    </div>
  );
}
