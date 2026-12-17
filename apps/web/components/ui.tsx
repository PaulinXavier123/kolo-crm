'use client';
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { tone, valueLabel } from '@/lib/labels';

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');

export function Button({ variant = 'primary', size = 'md', className, ...p }: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'ghost' | 'soft' | 'danger'; size?: 'sm' | 'md' }) {
  return <button {...p} className={cx(
    'inline-flex items-center justify-center gap-2 rounded-full font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap',
    size === 'sm' ? 'h-8 px-3 text-[13px]' : 'h-10 px-5 text-sm',
    variant === 'primary' && 'bg-ink text-white hover:bg-black/80',
    variant === 'ghost' && 'border border-line bg-white text-ink hover:bg-mist',
    variant === 'soft' && 'bg-lavande text-ink hover:bg-[#d6dcf1]',
    variant === 'danger' && 'border border-[#f3c9c5] bg-white text-danger hover:bg-rose',
    className)} />;
}

const field = 'w-full rounded-xl border border-line bg-white px-3 text-sm placeholder:text-muted/70 focus:border-ink focus:outline-none';
export function Input({ className, ...p }: React.InputHTMLAttributes<HTMLInputElement>) { return <input {...p} className={cx(field, 'h-10', className)} />; }
export function Textarea({ className, ...p }: React.TextareaHTMLAttributes<HTMLTextAreaElement>) { return <textarea {...p} className={cx(field, 'py-2 min-h-24', className)} />; }
export function Select({ className, children, ...p }: React.SelectHTMLAttributes<HTMLSelectElement>) { return <select {...p} className={cx(field, 'h-10 pr-8', className)}>{children}</select>; }
export function Label({ children, hint }: { children: React.ReactNode; hint?: string }) {
  return <span className="mb-1 block text-[13px] font-semibold text-ink">{children}{hint && <span className="ml-1 font-normal text-muted">{hint}</span>}</span>;
}

export function Badge({ value, children, t }: { value?: unknown; children?: React.ReactNode; t?: ReturnType<typeof tone> }) {
  const c = t ?? tone(value);
  const bg = { sauge: 'bg-sauge', rose: 'bg-rose', lavande: 'bg-lavande', mist: 'bg-mist', ink: 'bg-ink text-white' }[c];
  return <span className={cx('inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold', bg)}>{children ?? valueLabel(value)}</span>;
}

export function Card({ title, action, children, className }: { title?: React.ReactNode; action?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={cx('rounded-[var(--radius-card)] border border-line bg-white p-5', className)}>
      {(title || action) && <header className="mb-4 flex items-center justify-between gap-3"><h2 className="text-[15px]">{title}</h2>{action}</header>}
      {children}
    </section>
  );
}

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div><h1 className="text-2xl tracking-tight md:text-[28px]">{title}</h1>{subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}</div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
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
  return <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">{Array.from({ length: n }).map((_, i) => <div key={i} className="rounded-[14px] border border-line p-5"><Skeleton className="mb-3 h-3 w-1/2" /><Skeleton className="h-7 w-2/3" /></div>)}</div>;
}

export function Empty({ title, text, action }: { title: string; text?: string; action?: React.ReactNode }) {
  return <div className="flex flex-col items-center justify-center gap-2 px-6 py-14 text-center"><p className="font-semibold">{title}</p>{text && <p className="max-w-md text-sm text-muted">{text}</p>}{action}</div>;
}

export function Drawer({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: React.ReactNode; wide?: boolean }) {
  useEffect(() => {
    if (!open) return; const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label={title}>
      <button aria-label="Fermer" className="absolute inset-0 bg-ink/20" onClick={onClose} />
      <div className={cx('relative flex h-full w-full flex-col bg-white shadow-xl', wide ? 'max-w-3xl' : 'max-w-xl')}>
        <header className="flex items-center justify-between border-b border-line px-6 py-4"><h2 className="text-lg">{title}</h2><button onClick={onClose} className="rounded-full px-3 py-1 text-sm hover:bg-mist">Fermer</button></header>
        <div className="flex-1 overflow-y-auto px-6 py-5 scroll-thin">{children}</div>
      </div>
    </div>
  );
}

export function Tabs({ tabs, value, onChange }: { tabs: { key: string; label: string }[]; value: string; onChange: (k: string) => void }) {
  return <div className="mb-5 flex gap-1 overflow-x-auto border-b border-line scroll-thin">{tabs.map((t) => (
    <button key={t.key} onClick={() => onChange(t.key)} className={cx('-mb-px whitespace-nowrap border-b-2 px-3 py-2 text-sm', value === t.key ? 'border-ink font-semibold' : 'border-transparent text-muted hover:text-ink')}>{t.label}</button>
  ))}</div>;
}

export function Stat({ label, value, hint }: { label: string; value: React.ReactNode; hint?: React.ReactNode }) {
  return <div className="rounded-[14px] border border-line bg-white p-5"><p className="text-[13px] text-muted">{label}</p><p className="mt-1 text-2xl font-semibold tracking-tight">{value}</p>{hint && <p className="mt-1 text-xs text-muted">{hint}</p>}</div>;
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
      {items.map((t) => <div key={t.id} className={cx('pointer-events-auto rounded-xl px-4 py-3 text-sm shadow-lg', t.kind === 'ok' ? 'bg-ink text-white' : 'bg-rose text-danger')}>{t.text}</div>)}
    </div>
  </ToastCtx.Provider>;
}

/** Petit graphique en barres SVG, sans dépendance (pas de bibliothèque de graphiques à télécharger). */
export function Bars({ data, format = (n: number) => String(n), height = 160 }: { data: { label: string; value: number }[]; format?: (n: number) => string; height?: number }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  if (!data.length) return <p className="py-8 text-center text-sm text-muted">Aucune donnée sur la période.</p>;
  return (
    <div className="flex items-end gap-2" style={{ height }}>
      {data.map((d) => (
        <div key={d.label} className="flex min-w-0 flex-1 flex-col items-center gap-1" title={`${d.label} : ${format(d.value)}`}>
          <span className="text-[11px] text-muted">{format(d.value)}</span>
          <div className="w-full max-w-12 rounded-t-md bg-ink" style={{ height: `${Math.max(2, (d.value / max) * (height - 40))}px` }} />
          <span className="w-full truncate text-center text-[11px] text-muted">{d.label}</span>
        </div>
      ))}
    </div>
  );
}
