'use client';
import { createPortal } from 'react-dom';
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { tone, valueLabel } from '@/lib/labels';

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');

// Boutons du site Kolo : pilule noire qui se soulève au survol et s'enfonce au clic.
export function Button({ variant = 'primary', size = 'md', className, ...p }: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'ghost' | 'soft' | 'danger' | 'dark' | 'green'; size?: 'sm' | 'md' }) {
  return <button {...p} className={cx(
    'inline-flex items-center justify-center gap-2 rounded-full font-semibold whitespace-nowrap transition-[transform,background-color,box-shadow,color] duration-500 ease-[var(--ease-out)] hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50',
    size === 'sm' ? 'h-8 px-3.5 text-[13px]' : 'h-11 px-6 text-sm',
    (variant === 'primary' || variant === 'dark') && 'bg-ink text-fr hover:shadow-[0_14px_26px_-12px_rgba(23,24,28,.6)]',
    variant === 'green' && 'bg-green text-fr hover:shadow-[0_14px_26px_-12px_rgba(13,107,78,.7)]',
    variant === 'ghost' && 'bg-transparent text-ink shadow-[inset_0_0_0_1.5px_var(--color-ink)] hover:bg-ink hover:text-fr',
    variant === 'soft' && 'bg-lavande text-ink hover:bg-[#d7dcf0]',
    variant === 'danger' && 'bg-white text-danger shadow-[inset_0_0_0_1.5px_#f0c4c0] hover:bg-rose',
    className)} />;
}

const field = 'w-full rounded-[14px] border-0 bg-white px-4 text-sm shadow-[inset_0_0_0_1px_var(--color-line)] transition-shadow duration-300 placeholder:text-muted/70 focus:outline-none focus:shadow-[inset_0_0_0_2px_var(--color-green)]';
export function Input({ className, ...p }: React.InputHTMLAttributes<HTMLInputElement>) { return <input {...p} className={cx(field, 'h-11', className)} />; }
export function Textarea({ className, ...p }: React.TextareaHTMLAttributes<HTMLTextAreaElement>) { return <textarea {...p} className={cx(field, 'py-2.5 min-h-24', className)} />; }
export function Select({ className, children, ...p }: React.SelectHTMLAttributes<HTMLSelectElement>) { return <select {...p} className={cx(field, 'h-11 pr-8', className)}>{children}</select>; }
export function Label({ children, hint }: { children: React.ReactNode; hint?: string }) {
  return <span className="mb-1.5 block text-[13px] font-semibold text-ink">{children}{hint && <span className="ml-1 font-normal text-muted">{hint}</span>}</span>;
}

// Étiquette avec pastille, comme les « tags » du site.
export function Badge({ value, children, t }: { value?: unknown; children?: React.ReactNode; t?: ReturnType<typeof tone> }) {
  const c = t ?? tone(value);
  const bg = { sauge: 'bg-sauge text-green', rose: 'bg-rose text-[#8E2A47]', lavande: 'bg-lavande text-ink', mist: 'bg-mist text-muted', ink: 'bg-ink text-fr' }[c];
  const dot = { sauge: 'bg-green', rose: 'bg-[#C2416A]', lavande: 'bg-ink', mist: 'bg-muted/50', ink: 'bg-sauge' }[c];
  return <span className={cx('inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold', bg)}><span aria-hidden className={cx('size-1.5 rounded-full', dot)} />{children ?? valueLabel(value)}</span>;
}

export function Card({ title, action, children, className }: { title?: React.ReactNode; action?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={cx('r card-shadow rounded-[var(--radius-card)] bg-white p-5 md:p-6', className)}>
      {(title || action) && <header className="mb-4 flex items-center justify-between gap-3"><h2 className="text-[16px]">{title}</h2>{action}</header>}
      {children}
    </section>
  );
}

/** Titre animé mot par mot, comme les titres du site. */
export function WordReveal({ text, className }: { text: string; className?: string }) {
  return <span className={cx('wr', className)} aria-label={text}>{text.split(' ').map((w, i, all) => <span key={i}><span className="w" aria-hidden><i style={{ ['--k' as any]: i }}>{w}</i></span>{i < all.length - 1 ? ' ' : ''}</span>)}</span>;
}

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: React.ReactNode }) {
  return (
    <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
      <div><h1 className="text-[30px] leading-[1.05] md:text-[40px]"><WordReveal text={title} /></h1>{subtitle && <p className="fade-in mt-2 max-w-3xl text-[15px] text-muted [animation-delay:.25s]">{subtitle}</p>}</div>
      {actions && <div className="fade-in flex flex-wrap gap-2 [animation-delay:.3s]">{actions}</div>}
    </div>
  );
}

/** Règle 1 : squelettes à la place des spinners. */
export function Skeleton({ className }: { className?: string }) { return <div className={cx('skeleton', className ?? 'h-4 w-full')} />; }
export function TableSkeleton({ rows = 8, cols = 5 }: { rows?: number; cols?: number }) {
  return <div className="divide-y divide-line">{Array.from({ length: rows }).map((_, i) => (
    <div key={i} className="grid gap-4 px-4 py-3.5" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0,1fr))` }}>
      {Array.from({ length: cols }).map((__, j) => <Skeleton key={j} className={cx('h-4', j === 0 ? 'w-3/4' : 'w-1/2')} />)}
    </div>))}</div>;
}
export function CardsSkeleton({ n = 4 }: { n?: number }) {
  return <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">{Array.from({ length: n }).map((_, i) => <div key={i} className="rounded-[22px] bg-white p-5 shadow-[inset_0_0_0_1px_var(--color-line)]"><Skeleton className="mb-3 h-3 w-1/2" /><Skeleton className="h-7 w-2/3" /></div>)}</div>;
}

export function Empty({ title, text, action }: { title: string; text?: string; action?: React.ReactNode }) {
  return <div className="flex flex-col items-center justify-center gap-2 px-6 py-14 text-center"><span aria-hidden className="flo mb-2 grid size-14 place-items-center rounded-2xl bg-lavande"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg></span><p className="font-semibold">{title}</p>{text && <p className="max-w-md text-sm text-muted">{text}</p>}{action}</div>;
}

export function Drawer({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: React.ReactNode; wide?: boolean }) {
  useEffect(() => {
    if (!open) return; const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  }, [open, onClose]);
  if (!open || typeof document === 'undefined') return null;
  // Rendu dans <body> : un parent animé (transform) ferait sinon défiler le panneau avec la page, hors de l'écran.
  return createPortal(
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label={title}>
      <button aria-label="Fermer" className="fade-in absolute inset-0 bg-ink/60 backdrop-blur-[5px]" onClick={onClose} />
      <div className={cx('drawer-in relative m-2 flex h-[calc(100%-16px)] w-full flex-col overflow-hidden rounded-[28px] bg-fr shadow-2xl', wide ? 'max-w-3xl' : 'max-w-xl')}>
        <header className="flex items-center justify-between px-7 pb-3 pt-6"><h2 className="text-2xl font-extrabold tracking-tight">{title}</h2>
          <button onClick={onClose} aria-label="Fermer" className="grid size-11 place-items-center rounded-full bg-lavande transition-transform duration-500 ease-[var(--ease-pop)] hover:rotate-90"><svg width="14" height="14" viewBox="0 0 16 16" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M2 2l12 12M14 2L2 14" /></svg></button></header>
        <div className="flex-1 overflow-y-auto px-7 pb-6 pt-2 scroll-thin">{children}</div>
      </div>
    </div>,
    document.body,
  );
}

// Onglets en pilule sur fond lavande, comme le sélecteur d'offres du site.
export function Tabs({ tabs, value, onChange }: { tabs: { key: string; label: string }[]; value: string; onChange: (k: string) => void }) {
  return <div className="mb-5 flex max-w-full gap-1 overflow-x-auto rounded-full bg-lavande p-1.5 scroll-thin w-fit">{tabs.map((t) => (
    <button key={t.key} onClick={() => onChange(t.key)} aria-pressed={value === t.key} className={cx('whitespace-nowrap rounded-full px-4 py-2 text-sm font-medium transition-[background-color,color] duration-400 ease-[var(--ease-out)]', value === t.key ? 'bg-ink text-fr' : 'text-ink/75 hover:text-ink')}>{t.label}</button>
  ))}</div>;
}

/** Chiffre qui défile jusqu'à sa valeur (900 ms), seulement quand il apparaît à l'écran. */
function CountUp({ text }: { text: string }) {
  const m = text.match(/^(\D*?)(\d(?:[\d\s\u202f\u00a0]*\d)?)(.*)$/);
  const target = m ? Number(m[2].replace(/\D/g, '')) : NaN;
  const [n, setN] = useState(0); const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!m || !Number.isFinite(target) || target === 0 || matchMedia('(prefers-reduced-motion: reduce)').matches) { setN(target); return; }
    let raf = 0; const el = ref.current!;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return; io.disconnect(); const t0 = performance.now();
      const step = (t: number) => { const k = Math.min(1, (t - t0) / 900); setN(Math.round(target * (1 - Math.pow(1 - k, 4)))); if (k < 1) raf = requestAnimationFrame(step); };
      raf = requestAnimationFrame(step);
    });
    io.observe(el); return () => { io.disconnect(); cancelAnimationFrame(raf); };
  }, [text]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!m || !Number.isFinite(target)) return <>{text}</>;
  return <span ref={ref} className="tabular-nums">{m[1]}{n.toLocaleString('fr-FR').replace(/\u202f/g, '\u00a0')}{m[3]}</span>;
}

// Chaque indicateur reçoit une teinte de la charte, stable, déduite de son libellé.
const TINTS = ['bg-white', 'bg-lavande', 'bg-rose', 'bg-sauge', 'bg-white', 'bg-ink text-fr'];
const tintOf = (s: string) => TINTS[[...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7) % TINTS.length];
export function Stat({ label, value, hint }: { label: string; value: React.ReactNode; hint?: React.ReactNode }) {
  const t = tintOf(label); const dark = t.includes('bg-ink');
  return <div className={cx('r lift card-shadow relative h-full overflow-hidden rounded-[22px] p-5', t)}>
    <p className={cx('flex items-center gap-2 text-[13px] font-medium', dark ? 'text-fr/75' : 'text-muted')}><span aria-hidden className={cx('size-2 rounded-full', dark ? 'bg-sauge' : 'bg-green')} />{label}</p>
    <p className={cx('mt-2 text-[30px] font-extrabold leading-none tracking-[-0.04em]', dark && 'text-lavande')}>{typeof value === 'string' ? <CountUp text={value} /> : value}</p>
    {hint && <p className={cx('mt-2 text-xs', dark ? 'text-fr/70' : 'text-muted')}>{hint}</p>}</div>;
}

// ——— Notifications éphémères ———
type Toast = { id: number; text: string; kind: 'ok' | 'error' };
const ToastCtx = createContext<(text: string, kind?: Toast['kind']) => void>(() => {});
export const useToast = () => useContext(ToastCtx);
export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<Toast[]>([]);
  const push = useCallback((text: string, kind: Toast['kind'] = 'ok') => {
    const id = Date.now() + Math.random(); setItems((x) => [...x, { id, text, kind }]);
    setTimeout(() => setItems((x) => x.filter((t) => t.id !== id)), 4500);
  }, []);
  return <ToastCtx.Provider value={push}>{children}
    <div className="pointer-events-none fixed bottom-4 right-4 z-[60] flex flex-col gap-2" aria-live="polite">
      {items.map((t) => <div key={t.id} className={cx('toast-in pointer-events-auto flex items-center gap-3 rounded-2xl px-4 py-3 text-sm shadow-[0_18px_40px_-12px_rgba(23,24,28,.6)]', t.kind === 'ok' ? 'bg-ink text-fr' : 'bg-rose text-danger')}>
        <span aria-hidden className={cx('grid size-6 shrink-0 place-items-center rounded-full text-[12px]', t.kind === 'ok' ? 'bg-green text-fr' : 'bg-danger text-white')}>{t.kind === 'ok' ? '✓' : '!'}</span>{t.text}</div>)}
    </div>
  </ToastCtx.Provider>;
}

/** Petit graphique en barres SVG, sans dépendance : barres lavande, la dernière en noir, qui poussent à l'affichage. */
export function Bars({ data, format = (n: number) => String(n), height = 160 }: { data: { label: string; value: number }[]; format?: (n: number) => string; height?: number }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  if (!data.length) return <p className="py-8 text-center text-sm text-muted">Aucune donnée sur la période.</p>;
  return (
    <div className="flex items-end gap-2" style={{ height }}>
      {data.map((d, i) => (
        <div key={d.label} className="group flex min-w-0 flex-1 flex-col items-center gap-1" title={`${d.label} : ${format(d.value)}`}>
          <span className="text-[11px] text-muted">{format(d.value)}</span>
          <div className={cx('grow w-full max-w-12 rounded-t-[8px] rounded-b-[3px] transition-colors', i === data.length - 1 ? 'bg-ink' : 'bg-lavande group-hover:bg-green')} style={{ height: `${Math.max(2, (d.value / max) * (height - 40))}px`, ['--d' as any]: i }} />
          <span className="w-full truncate text-center text-[11px] text-muted">{d.label}</span>
        </div>
      ))}
    </div>
  );
}
