'use client';
import { useQueryClient } from '@tanstack/react-query';
import { api, ApiError } from '@/lib/api';
import { Badge, Button, Card, useToast } from '../ui';
import { apiUrl, appHref, CROSS_SITE } from '@/lib/site';

const pageHref = (slug: string) => (CROSS_SITE ? appHref(`/p/${slug}/`) : apiUrl(`/p/${slug}`));

export default function PagePanel({ id, row }: { id: string; row: any }) {
  const qc = useQueryClient(); const toast = useToast();
  const act = async (verb: 'publish' | 'unpublish') => {
    try { await api(`/pages/${id}/${verb}`, { method: 'POST' }); toast(verb === 'publish' ? 'Page publiée.' : 'Page dépubliée.'); qc.invalidateQueries({ queryKey: ['pages', id] }); }
    catch (e) { toast(e instanceof ApiError ? e.message : 'Erreur', 'error'); }
  };
  return <Card title="Publication" action={<Badge value={row.status} />}>
    <p className="mb-3 text-sm text-muted">Adresse publique : <a className="underline" href={pageHref(row.slug)} target="_blank" rel="noopener">/p/{row.slug}</a>{row.custom_domain && <> · domaine personnalisé : {row.custom_domain} (CNAME vers le serveur KOLO)</>}</p>
    <p className="mb-4 text-sm">{row.views ?? 0} vues · {row.conversions ?? 0} conversions</p>
    <div className="flex gap-2">{row.status === 'published' ? <Button variant="ghost" onClick={() => act('unpublish')}>Dépublier</Button> : <Button onClick={() => act('publish')}>Publier</Button>}
      <a href={pageHref(row.slug)} target="_blank" rel="noopener"><Button variant="ghost">Voir la page</Button></a></div>
    <p className="mt-4 text-xs text-muted">Blocs disponibles : hero, text, image, video, form, features, offers (tarifs), faq, links (liens), testimonial, cta. Modifiez-les dans « Paramètres avancés ».</p>
  </Card>;
}
