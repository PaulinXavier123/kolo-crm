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
  return <Link href="/" className="group flex items-center gap-2.5 px-2"><img src={appHref('/brand/kolo-logo.svg')} alt="" width={36} height={36} className="size-9 transition-transform duration-700 ease-[var(--ease-pop)] group-hover:rotate-[-8deg] group-hover:scale-105" />
    <span className="leading-none"><span className="block text-[22px] font-semibold tracking-[-0.03em]">kolo</span><span className="mt-0.5 block text-[11px] font-medium uppercase tracking-[0.14em] text-green">CRM</span></span></Link>;
}

// Icônes au trait (24 px), une couleur d'accent par rubrique.
const ICON: Record<string, { d: string }> = {
  home: { d: 'M3 11l9-7 9 7M5 10v10h14V10' },
  funnel: { d: 'M3 4h18l-7 8v6l-4 2v-8z' },
  clients: { d: 'M3 21V8l9-5 9 5v13M9 21v-6h6v6' },
  prospection: { d: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14M21 21l-5-5M11 8v6M8 11h6' },
  crm: { d: 'M16 19v-1a4 4 0 0 0-8 0v1M12 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6M20 19v-1a3 3 0 0 0-2-2.8M17 5.2a3 3 0 0 1 0 5.6' },
  sales: { d: 'M4 19V9M10 19V5M16 19v-7M22 19H2' },
  marketing: { d: 'M3 11v2l13 5V6L3 11zM16 9a3 3 0 0 1 0 6M7 13v5h3' },
  automation: { d: 'M13 2L4 14h7l-1 8 9-12h-7z' },
  conversations: { d: 'M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z' },
  support: { d: 'M4 13a8 8 0 0 1 16 0v4a2 2 0 0 1-2 2h-1v-6h3M4 13h3v6H6a2 2 0 0 1-2-2z' },
  campaigns: { d: 'M22 3L2 11l7 3 3 7zM9 14l13-11' },
  forms: { d: 'M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h6' },
  ecommerce: { d: 'M6 7h15l-2 9H8zM6 7L5 3H2M9 21a1 1 0 1 0 0-2 1 1 0 0 0 0 2M18 21a1 1 0 1 0 0-2 1 1 0 0 0 0 2' },
  loyalty: { d: 'M12 3l2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3 6.5 20.2l1-6.2L3 9.6l6.2-.9z' },
  data: { d: 'M4 6c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3zM4 6v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3' },
  analytics: { d: 'M3 3v18h18M7 15l4-4 3 3 5-6' },
  integrations: { d: 'M9 7V3M15 7V3M6 7h12v4a6 6 0 0 1-12 0zM12 17v4' },
  admin: { d: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z' },
};
function NavIcon({ k, on }: { k: string; on?: boolean }) {
  const i = ICON[k] ?? ICON.home;
  return <span className={cx('grid size-8 shrink-0 place-items-center rounded-[10px] transition-[background-color,color,transform] duration-500 ease-[var(--ease-pop)] group-hover:scale-110', on ? 'bg-green text-fr' : 'bg-white/70 text-ink group-hover:bg-white')}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="shrink-0"><path d={i.d} /></svg></span>;
}

function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const path = usePathname() ?? '/'; const { data: me } = useMe();
  const sections = useMemo(() => NAV.filter((s) => can(me, s.module)), [me]);
  const activeKey = sections.find((s) => s.href === path || s.items?.some((i) => path.startsWith(i.href.split('?')[0])))?.key;
  const [open, setOpen] = useState<string | undefined>(activeKey);
  useEffect(() => setOpen(activeKey), [activeKey]);
  return (
    <nav aria-label="Navigation principale" className="flex flex-col gap-0.5 text-[14.5px]">
      {sections.map((s, n) => { const on = s.href ? (s.href === '/' ? path === '/' : path.startsWith(s.href.split('?')[0])) : activeKey === s.key; return s.href ? (
        <Link key={s.key} href={s.href} onClick={onNavigate} aria-current={on ? 'page' : undefined} style={{ ['--d' as any]: n }} className={cx('navin group flex items-center gap-3 rounded-[14px] px-2 py-1.5 transition-[background-color,box-shadow] duration-500 ease-[var(--ease-out)]', on ? 'bg-fr font-semibold shadow-[0_12px_26px_-14px_rgba(23,24,28,.45)]' : 'hover:bg-white/50')}><NavIcon k={s.key} on={on} />{s.label}</Link>
      ) : (
        <div key={s.key} className="navin" style={{ ['--d' as any]: n }}>
          <button onClick={() => setOpen(open === s.key ? undefined : s.key)} aria-expanded={open === s.key} className={cx('group flex w-full items-center gap-3 rounded-[14px] px-2 py-1.5 text-left transition-[background-color,box-shadow] duration-500 ease-[var(--ease-out)]', on ? 'bg-fr font-semibold shadow-[0_12px_26px_-14px_rgba(23,24,28,.45)]' : 'hover:bg-white/50')}>
            <NavIcon k={s.key} on={on} /><span className="flex-1">{s.label}</span><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden className={cx('text-ink/50 transition-transform duration-500 ease-[var(--ease-out)]', open === s.key && 'rotate-90')}><path d="M9 6l6 6-6 6" /></svg>
          </button>
          {open === s.key && <div className="mb-1.5 ml-[26px] mt-1 flex flex-col border-l-2 border-ink/10 pl-3">
            {s.items!.map((i, k) => { const cur = path === i.href.split('?')[0]; return <Link key={i.href} href={i.href} onClick={onNavigate} style={{ ['--d' as any]: k }} className={cx('navin relative rounded-[10px] px-2.5 py-1.5 transition-colors duration-300', cur ? 'font-semibold text-ink before:absolute before:-left-[14px] before:top-1/2 before:h-4 before:w-[2px] before:-translate-y-1/2 before:rounded-full before:bg-green' : 'text-ink/65 hover:text-ink')}>{i.label}</Link>; })}
          </div>}
        </div>
      ); })}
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
        className="h-11 w-full rounded-full border-0 bg-white px-5 text-sm shadow-[inset_0_0_0_1px_var(--color-line)] transition-shadow duration-300 focus:shadow-[inset_0_0_0_2px_var(--color-green),0_20px_44px_-22px_rgba(23,24,28,.45)] focus:outline-none" />
      {focus && q.length >= 2 && (
        <div className="pop-in absolute left-0 right-0 top-13 z-40 overflow-hidden rounded-[20px] bg-white shadow-[0_30px_60px_-24px_rgba(23,24,28,.5)] ring-1 ring-line">
          {isFetching && !data ? <div className="space-y-2 p-3"><Skeleton /><Skeleton className="h-4 w-2/3" /></div>
            : !data?.length ? <p className="p-4 text-sm text-muted">Aucun résultat pour « {q} ».</p>
            : data.map((r) => (
              <button key={r.kind + r.id} onMouseDown={() => { router.push(href(r)); setTerm(''); }} className="flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left text-sm transition-colors hover:bg-lavande/60">
                <span className="min-w-0"><span className="block truncate font-semibold">{r.label}</span><span className="block truncate text-xs text-muted">{r.sub}</span></span>
                <span className="shrink-0 rounded-full bg-lavande px-2.5 py-0.5 text-[11px] font-semibold">{KIND[r.kind] ?? r.kind}</span>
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
      <button onClick={() => { setOpen(!open); if (!open && unread) read.mutate(); }} aria-label={`Notifications (${unread} non lue${unread > 1 ? "s" : ""})`} className="relative grid size-11 place-items-center rounded-full bg-white shadow-[inset_0_0_0_1px_var(--color-line)] transition-transform duration-500 ease-[var(--ease-pop)] hover:scale-105">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden><path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8" /><path d="M10 21a2 2 0 0 0 4 0" /></svg>
        {unread > 0 && <span className="absolute -right-0.5 -top-0.5 grid size-5 place-items-center rounded-full bg-green text-[10px] font-semibold text-white ring-2 ring-fr bat">{unread}</span>}
      </button>
      {open && <div className="pop-in absolute right-0 top-13 z-40 w-80 overflow-hidden rounded-[20px] bg-white shadow-[0_30px_60px_-24px_rgba(23,24,28,.5)] ring-1 ring-line">
        <p className="border-b border-line px-4 py-3 text-sm font-semibold">Notifications</p>
        <div className="max-h-96 overflow-y-auto scroll-thin">{!data?.length ? <p className="p-4 text-sm text-muted">Rien de nouveau.</p> : data.map((n) => (
          (() => { const t = notifHref(n.link); const inner = <><span className="block font-semibold">{n.title}</span><span className="block text-muted">{n.body}</span><span className="text-[11px] text-muted">{dateTime(n.created_at)}{n.link ? ' · Voir le détail →' : ''}</span></>;
            const cls = 'block border-b border-line px-4 py-3 text-sm transition-colors last:border-0 hover:bg-lavande/60';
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
      <button onClick={() => setOpen(!open)} className="flex items-center gap-2 rounded-full bg-white py-1 pl-1 pr-3.5 shadow-[inset_0_0_0_1px_var(--color-line)] transition-shadow duration-500 hover:shadow-[inset_0_0_0_1px_var(--color-line),0_14px_26px_-14px_rgba(23,24,28,.45)]" aria-label="Mon compte">
        <span className="grid size-9 place-items-center rounded-full bg-ink text-xs font-semibold text-lavande">{initials(me?.name)}</span>
        <span className="hidden text-left text-xs leading-tight md:block"><span className="block font-semibold">{me?.name}</span><span className="text-muted">{me?.role_name}</span></span>
      </button>
      {open && <div className="pop-in absolute right-0 top-13 z-40 w-60 overflow-hidden rounded-[20px] bg-white text-sm shadow-[0_30px_60px_-24px_rgba(23,24,28,.5)] ring-1 ring-line">
        <Link href="/compte" onClick={() => setOpen(false)} className="block px-4 py-3 transition-colors hover:bg-lavande/60">Mon compte et sécurité</Link>
        <a href={apiUrl(CROSS_SITE ? '/api/docs/json' : '/api/docs')} target="_blank" rel="noopener" className="block px-4 py-3 transition-colors hover:bg-lavande/60">Documentation API</a>
        <button onClick={logout} className="block w-full px-4 py-2.5 text-left text-danger hover:bg-rose">Se déconnecter</button>
      </div>}
    </div>
  );
}

/** Apparitions au défilement (comme le site) : chaque bloc .r monte quand il entre à l'écran, en cascade. */
function useReveal(ready: boolean) {
  useEffect(() => {
    if (!ready) return;
    const root = document.documentElement;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    root.classList.add('motion');
    const io = new IntersectionObserver((es) => {
      let n = 0;
      for (const e of es) if (e.isIntersecting) { const el = e.target as HTMLElement; el.style.setProperty('--d', String(Math.min(n++, 8))); el.classList.add('on'); io.unobserve(el); }
    }, { rootMargin: '0px 0px -6% 0px' });
    const scan = () => document.querySelectorAll('main .r:not(.on)').forEach((el) => io.observe(el));
    scan(); const mo = new MutationObserver(scan); mo.observe(document.body, { childList: true, subtree: true });
    // Filet de sécurité : rien ne doit rester invisible.
    const t = setInterval(() => document.querySelectorAll('main .r:not(.on)').forEach((el) => { const r = el.getBoundingClientRect(); if (r.top < innerHeight && r.bottom > 0) el.classList.add('on'); }), 1500);
    return () => { io.disconnect(); mo.disconnect(); clearInterval(t); root.classList.remove('motion'); };
  }, [ready]);
}

export default function Shell({ children }: { children: React.ReactNode }) {
  const { data: me, isLoading, isError } = useMe(); const [mobile, setMobile] = useState(false); const router = useRouter(); const path = usePathname() ?? '/';
  useReveal(!!me);
  useEffect(() => { if (isError) router.replace(`/login?next=${encodeURIComponent(appPath())}`); }, [isError, router]);
  if (isLoading || !me) return <div className="grid min-h-dvh place-items-center"><div className="w-64 space-y-3"><Skeleton className="h-8 w-32" /><Skeleton /><Skeleton className="h-4 w-2/3" /></div></div>;
  return (
    <div className="flex min-h-dvh">
      <aside className="sticky top-0 hidden h-dvh w-[264px] shrink-0 flex-col gap-6 overflow-y-auto px-3 pb-4 pt-6 lg:flex scroll-thin">
        <Logo /><Sidebar />
        <div className="navin mt-auto rounded-[20px] bg-ink p-4 text-[12px] text-fr/75" style={{ ['--d' as any]: 18 }}><p className="font-semibold text-fr">{me.workspace_name}</p><p className="mt-0.5">Votre marque, visible et rentable.</p></div>
      </aside>
      {mobile && <div className="fixed inset-0 z-50 lg:hidden"><button aria-label="Fermer le menu" className="fade-in absolute inset-0 bg-ink/60 backdrop-blur-[5px]" onClick={() => setMobile(false)} />
        <aside className="drawer-in relative h-full w-[290px] overflow-y-auto rounded-r-[28px] bg-lavande px-3 py-5 [animation-name:navin]"><div className="mb-5"><Logo /></div><Sidebar onNavigate={() => setMobile(false)} /></aside></div>}
      <div className="kpage my-0 flex min-w-0 flex-1 flex-col overflow-clip lg:my-3 lg:mr-3 lg:rounded-[30px]">
        <header className="sticky top-0 z-30 flex items-center gap-3 bg-fr/85 px-4 py-3.5 backdrop-blur-[14px] md:px-9">
          <button className="grid size-11 shrink-0 place-items-center rounded-full shadow-[inset_0_0_0_1.5px_var(--color-ink)] lg:hidden" onClick={() => setMobile(true)} aria-label="Ouvrir le menu"><span className="flex flex-col gap-1"><i className="block h-0.5 w-4 bg-ink" /><i className="block h-0.5 w-4 bg-ink" /></span></button>
          <GlobalSearch />
          <div className="ml-auto flex items-center gap-2"><Notifications /><UserMenu /></div>
        </header>
        <main key={path} className="page-in min-w-0 flex-1 px-4 py-6 md:px-9 md:py-8">{children}</main>
      </div>
    </div>
  );
}
