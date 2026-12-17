'use client';
import { useRouteParams } from '@/lib/route';

import { useEffect, useMemo, useState } from 'react';
import { Button, Input, Label, Skeleton, cx } from '@/components/ui';
import { apiUrl } from '@/lib/site';

// Page publique de prise de rendez-vous (aucune session requise, limitée à 5 réservations / minute / IP côté API).
export default function Booking() {
  const { slug } = useRouteParams<{ slug: string }>('/reserver/[slug]');
  const [b, setB] = useState<any>(null); const [err, setErr] = useState<string | null>(null); const [slot, setSlot] = useState<string | null>(null);
  const [f, setF] = useState({ name: '', email: '', phone: '', note: '' }); const [done, setDone] = useState(false); const [busy, setBusy] = useState(false);
  useEffect(() => { fetch(apiUrl(`/public/booking/${slug}`)).then(async (r) => (r.ok ? setB(await r.json()) : setErr('Page de réservation introuvable.'))).catch(() => setErr('Service indisponible.')); }, [slug]);
  const days = useMemo(() => { const m = new Map<string, string[]>(); for (const s of b?.slots ?? []) { const k = s.slice(0, 10); m.set(k, [...(m.get(k) ?? []), s]); } return [...m.entries()]; }, [b]);
  const [day, setDay] = useState<string | null>(null);
  const book = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setErr(null);
    const r = await fetch(apiUrl(`/public/booking/${slug}`), { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ start: slot, ...f, phone: f.phone || undefined, note: f.note || undefined }) });
    setBusy(false); if (r.ok) setDone(true); else setErr((await r.json().catch(() => ({}))).message ?? 'Réservation impossible');
  };
  return <main className="mx-auto max-w-3xl px-5 py-12">
    <p className="text-sm font-semibold">Kolo Brand Studio</p>
    {err && !b ? <p className="mt-6">{err}</p> : !b ? <Skeleton className="mt-6 h-64" /> : done ? <div className="mt-8 rounded-2xl bg-sauge p-6"><h1 className="text-2xl">C’est réservé.</h1><p className="mt-2">Vous recevrez une confirmation par e-mail pour le {new Date(slot!).toLocaleString('fr-FR', { dateStyle: 'full', timeStyle: 'short' })}.</p></div> : <>
      <h1 className="mt-2 text-3xl">{b.title}</h1><p className="mt-1 text-muted">Avec {b.owner} · {b.duration} minutes · heure d’Abidjan (GMT)</p>
      <div className="mt-8 flex gap-2 overflow-x-auto pb-2">{days.map(([d]) => <button key={d} onClick={() => { setDay(d); setSlot(null); }} className={cx('shrink-0 rounded-xl border px-4 py-2 text-sm', day === d ? 'border-ink bg-ink text-white' : 'border-line')}>{new Date(d).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' })}</button>)}</div>
      {day && <div className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-5">{days.find(([d]) => d === day)![1].map((s) => <button key={s} onClick={() => setSlot(s)} className={cx('rounded-lg border py-2 text-sm', slot === s ? 'border-ink bg-lavande font-semibold' : 'border-line')}>{new Date(s).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone: 'UTC' })}</button>)}</div>}
      {slot && <form onSubmit={book} className="mt-8 grid gap-4 sm:grid-cols-2">
        <label><Label>Nom complet</Label><Input required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></label>
        <label><Label>E-mail professionnel</Label><Input type="email" required value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></label>
        <label><Label>Téléphone</Label><Input value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></label>
        <label><Label>Objet</Label><Input value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} /></label>
        {err && <p className="text-sm text-danger sm:col-span-2">{err}</p>}
        <div className="sm:col-span-2"><Button disabled={busy}>{busy ? 'Réservation…' : 'Confirmer le rendez-vous'}</Button></div></form>}
    </>}
  </main>;
}
