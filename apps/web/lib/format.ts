const nf = new Intl.NumberFormat('fr-FR');
export const num = (n: unknown) => (n === null || n === undefined || n === '' ? '—' : nf.format(Number(n)));
export const money = (n: unknown, cur = 'XOF') => {
  if (n === null || n === undefined || n === '') return '—';
  try { return new Intl.NumberFormat('fr-FR', { style: 'currency', currency: cur || 'XOF', maximumFractionDigits: cur === 'XOF' ? 0 : 2 }).format(Number(n)); }
  catch { return `${nf.format(Number(n))} ${cur}`; }
};
export const date = (d: unknown) => (d ? new Date(String(d)).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' }) : '—');
export const dateTime = (d: unknown) => (d ? new Date(String(d)).toLocaleString('fr-FR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—');
export const pct = (n: unknown) => (n === null || n === undefined ? '—' : `${Math.round(Number(n) * 10) / 10} %`);
export const initials = (s?: string | null) => (s ?? '?').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join('');
export const labelOf = (r: any): string =>
  r?.name ?? r?.title ?? r?.number ?? r?.code ?? ([r?.first_name, r?.last_name].filter(Boolean).join(' ') || r?.email || r?.subject || r?.label || (r?.id ? String(r.id).slice(0, 8) : '—'));
