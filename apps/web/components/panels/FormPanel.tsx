'use client';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { dateTime } from '@/lib/format';
import { Card, Skeleton } from '../ui';

export default function FormPanel({ id, row }: { id: string; row: any }) {
  const subs = useQuery({ queryKey: ['forms', id, 'subs'], queryFn: () => api<any[]>(`/forms/${id}/submissions`) });
  const origin = typeof window !== 'undefined' ? location.origin : '';
  const embed = `<form method="post" action="${origin}/public/forms/${row.slug}">\n  <input name="email" type="email" required>\n  <input name="first_name">\n  <label><input type="checkbox" name="consent" value="true"> J'accepte d'être contacté(e)</label>\n  <input name="website_url_hp" style="display:none" tabindex="-1" autocomplete="off">\n  <button>Envoyer</button>\n</form>`;
  const rate = row.views ? Math.round((row.submissions_count / row.views) * 1000) / 10 : 0;
  return <>
    <Card title="Statistiques"><p className="text-sm">{row.views ?? 0} vues · {row.submissions_count ?? 0} réponses · taux de conversion {rate} %</p></Card>
    <Card title="Intégration sur votre site"><p className="mb-2 text-sm text-muted">Champ piège anti-spam inclus ; limitation à 10 envois par minute et par IP côté serveur.</p>
      <pre className="overflow-x-auto rounded-xl bg-mist p-3 text-xs">{embed}</pre></Card>
    <Card title="Dernières réponses">{subs.isLoading ? <Skeleton className="h-24" /> : !subs.data!.length ? <p className="text-sm text-muted">Aucune réponse.</p> :
      <ul className="divide-y divide-line text-sm">{subs.data!.map((s) => <li key={s.id} className="py-2"><p className="text-xs text-muted">{dateTime(s.created_at)}</p><p className="truncate">{Object.entries(s.data ?? {}).map(([k, v]) => `${k}: ${v}`).join(' · ')}</p></li>)}</ul>}</Card>
  </>;
}
