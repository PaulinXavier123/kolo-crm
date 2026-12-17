'use client';
import { Card } from '../ui';
import { appHref } from '@/lib/site';
export default function BookingPanel({ row }: { id: string; row: any }) {
  return <Card title="Lien de réservation public">
    <p className="text-sm">Partagez ce lien : <a className="underline" href={appHref(`/reserver/${row.slug}`)} target="_blank" rel="noopener">/reserver/{row.slug}</a></p>
    <p className="mt-2 text-xs text-muted">Les créneaux tiennent compte des rendez-vous déjà pris. La réservation crée le contact, le rendez-vous et déclenche l’événement meeting.booked (automatisations, webhooks). Synchronisation Google / Microsoft 365 : voir docs/INTEGRATIONS.md.</p>
  </Card>;
}
