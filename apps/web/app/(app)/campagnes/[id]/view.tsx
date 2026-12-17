'use client';
import { useRouteParams } from '@/lib/route';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api, ApiError } from '@/lib/api';
import { dateTime, num, pct } from '@/lib/format';
import { valueLabel } from '@/lib/labels';
import { Badge, Button, Card, Input, Label, PageHeader, Select, Skeleton, Tabs, Textarea, cx, useToast } from '@/components/ui';
import AiBox from '@/components/panels/AiBox';

type Block = { type: string; [k: string]: any };
const BLOCKS: Record<string, { label: string; init: Block }> = {
  heading: { label: 'Titre', init: { type: 'heading', text: 'Votre titre' } }, text: { label: 'Texte', init: { type: 'text', text: 'Bonjour {{contact.first_name|}},\n\nVotre message.' } },
  image: { label: 'Image', init: { type: 'image', url: 'https://', alt: '' } }, button: { label: 'Bouton', init: { type: 'button', label: 'En savoir plus', href: 'https://' } },
  divider: { label: 'Séparateur', init: { type: 'divider' } }, video: { label: 'Vidéo (aperçu)', init: { type: 'video', url: 'https://', href: 'https://' } },
  columns: { label: '2 colonnes', init: { type: 'columns', columns: [[{ type: 'text', text: 'Colonne 1' }], [{ type: 'text', text: 'Colonne 2' }]] } },
  html: { label: 'HTML personnalisé', init: { type: 'html', html: '<p>HTML contrôlé (scripts et styles dangereux retirés)</p>' } },
};

function BlockEditor({ b, onChange }: { b: Block; onChange: (b: Block) => void }) {
  const f = (k: string, multi = false) => <label className="block"><Label>{({ text: 'Texte', url: 'Image (URL)', alt: 'Texte alternatif', label: 'Libellé', href: 'Lien', html: 'HTML', css: 'CSS (propriétés autorisées)' } as any)[k] ?? k}</Label>
    {multi ? <Textarea value={b[k] ?? ''} onChange={(e) => onChange({ ...b, [k]: e.target.value })} /> : <Input value={b[k] ?? ''} onChange={(e) => onChange({ ...b, [k]: e.target.value })} />}</label>;
  return <div className="space-y-2">
    {b.type === 'heading' && f('text')}{b.type === 'text' && f('text', true)}{b.type === 'image' && <>{f('url')}{f('alt')}</>}
    {b.type === 'button' && <>{f('label')}{f('href')}<label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={!!b.audit} onChange={(e) => onChange({ ...b, audit: e.target.checked || undefined })} /> Bouton vert : réservé à la demande d’audit gratuit</label></>}{b.type === 'video' && <>{f('url')}{f('href')}</>}{b.type === 'html' && f('html', true)}
    {b.type === 'columns' && <p className="text-xs text-muted">Colonnes : modifiez le contenu en JSON dans « Paramètres avancés » de la campagne.</p>}
    {b.type !== 'divider' && <details className="text-sm"><summary className="cursor-pointer text-muted">Style et contenu conditionnel</summary><div className="mt-2 space-y-2">{f('css')}
      <div className="grid grid-cols-2 gap-2"><label><Label>Afficher si le champ</Label><Input placeholder="contact.city" value={b.condition?.field ?? ''} onChange={(e) => onChange({ ...b, condition: e.target.value ? { field: e.target.value, equals: b.condition?.equals ?? '' } : undefined })} /></label>
      <label><Label>est égal à</Label><Input placeholder="Abidjan" value={b.condition?.equals ?? ''} onChange={(e) => onChange({ ...b, condition: { field: b.condition?.field ?? 'contact.city', equals: e.target.value } })} /></label></div></div></details>}
  </div>;
}

export default function CampaignEditor() {
  const { id } = useRouteParams<{ id: string }>('/campagnes/[id]'); const qc = useQueryClient(); const toast = useToast(); const router = useRouter();
  const { data: c, isLoading } = useQuery({ queryKey: ['campaigns', id], queryFn: () => api<any>(`/campaigns/${id}`) });
  const [draft, setDraft] = useState<any>(null); const [tab, setTab] = useState('content'); const [device, setDevice] = useState<'desktop' | 'mobile'>('desktop');
  const [preview, setPreview] = useState(''); const [testTo, setTestTo] = useState(''); const [when, setWhen] = useState('');
  useEffect(() => { if (c && !draft) setDraft({ ...c, blocks: c.blocks ?? [], audience: c.audience ?? {} }); }, [c, draft]);
  const lists = useQuery({ queryKey: ['lists', 'list', {}], queryFn: () => api<any>('/lists?pageSize=100') });
  const segs = useQuery({ queryKey: ['segments', 'list', {}], queryFn: () => api<any>('/segments?pageSize=100') });
  const count = useQuery({ queryKey: ['campaigns', id, 'audience', c?.updated_at], enabled: !!c, queryFn: () => api<any>(`/campaigns/${id}/audience-count`) });
  const sent = c && !['draft', 'scheduled'].includes(c.status);
  const stats = useQuery({ queryKey: ['campaigns', id, 'stats'], enabled: !!sent, queryFn: () => api<any>(`/campaigns/${id}/stats`), refetchInterval: c?.status === 'sending' ? 3000 : false });
  const wa = useQuery({ queryKey: ['wa-templates'], enabled: draft?.channel === 'whatsapp', queryFn: () => api<any>('/whatsapp/templates') });

  if (isLoading || !draft) return <div className="space-y-4"><Skeleton className="h-8 w-72" /><Skeleton className="h-96" /></div>;
  const editable = ['draft', 'scheduled'].includes(c.status);
  const set = (k: string, v: any) => setDraft((d: any) => ({ ...d, [k]: v }));
  const persist = async (quiet = false) => {
    const body: any = {}; for (const k of ['name', 'subject', 'subject_b', 'ab_split', 'sender_name', 'sender_email', 'blocks', 'body', 'whatsapp_template', 'audience']) body[k] = draft[k] ?? null;
    if (!body.sender_email) delete body.sender_email;
    await api(`/campaigns/${id}`, { method: 'PATCH', body });
    await qc.invalidateQueries({ queryKey: ['campaigns', id] }); if (!quiet) toast('Campagne enregistrée.');
  };
  const run = (fn: () => Promise<void>) => fn().catch((e) => toast(e instanceof ApiError ? e.message : 'Action impossible', 'error'));
  const loadPreview = () => run(async () => { if (editable) await persist(true); setPreview(await api<string>(`/campaigns/${id}/preview`, { method: 'POST' })); });
  const toggle = (k: 'list_ids' | 'segment_ids', v: string) => { const a = new Set(draft.audience[k] ?? []); a.has(v) ? a.delete(v) : a.add(v); set('audience', { ...draft.audience, [k]: [...a] }); };
  const send = () => run(async () => {
    await persist(true);
    if (!confirm(when ? `Programmer l’envoi le ${new Date(when).toLocaleString('fr-FR')} ?` : `Envoyer maintenant à ${count.data?.count ?? '?'} contacts consentants ? Cette action est irréversible.`)) return;
    await api(`/campaigns/${id}/send`, { body: when ? { scheduledAt: new Date(when).toISOString() } : {} }); toast(when ? 'Envoi programmé.' : 'Envoi lancé en arrière-plan.'); qc.invalidateQueries({ queryKey: ['campaigns'] });
  });
  const by = (arr: any[] = [], k: string, v: string) => arr.find((x) => x[k] === v)?.n ?? 0;

  return (
    <div>
      <p className="mb-2 text-sm"><Link href="/r/campaigns" className="text-muted hover:text-ink">← Campagnes</Link></p>
      <PageHeader title={draft.name} subtitle={`${valueLabel(c.channel)} · ${c.sent_at ? `envoyée ${dateTime(c.sent_at)}` : c.scheduled_at ? `programmée ${dateTime(c.scheduled_at)}` : 'brouillon'}`}
        actions={<>
          <Badge value={c.status} />
          <Button variant="ghost" onClick={() => run(async () => { const r = await api<any>(`/campaigns/${id}/duplicate`, { method: 'POST' }); router.push(`/campagnes/${r.id}`); })}>Dupliquer</Button>
          {c.status === 'scheduled' && <Button variant="danger" onClick={() => run(async () => { await api(`/campaigns/${id}/cancel`, { method: 'POST' }); qc.invalidateQueries({ queryKey: ['campaigns', id] }); toast('Envoi annulé.'); })}>Annuler l’envoi</Button>}
          {editable && <Button variant="ghost" onClick={() => run(() => persist())}>Enregistrer</Button>}
        </>} />
      <Tabs value={tab} onChange={setTab} tabs={[{ key: 'content', label: 'Contenu' }, { key: 'audience', label: `Destinataires (${count.data?.count ?? '…'})` }, { key: 'send', label: 'Test et envoi' }, ...(sent ? [{ key: 'stats', label: 'Statistiques' }] : [])]} />

      {tab === 'content' && <div className="grid gap-6 xl:grid-cols-2">
        <Card title="Message">
          <fieldset disabled={!editable} className="space-y-4">
            <label className="block"><Label>Nom interne</Label><Input value={draft.name ?? ''} onChange={(e) => set('name', e.target.value)} /></label>
            {c.channel === 'email' && <>
              <div className="grid gap-3 sm:grid-cols-2"><label><Label>Nom d’expéditeur</Label><Input value={draft.sender_name ?? ''} onChange={(e) => set('sender_name', e.target.value)} /></label>
                <label><Label>E-mail d’expédition</Label><Input type="email" value={draft.sender_email ?? ''} onChange={(e) => set('sender_email', e.target.value)} /></label></div>
              <label className="block"><Label>Objet (variante A)</Label><Input value={draft.subject ?? ''} onChange={(e) => set('subject', e.target.value)} /></label>
              <div className="grid gap-3 sm:grid-cols-[1fr_140px]"><label><Label hint="facultatif">Objet variante B (test A/B)</Label><Input value={draft.subject_b ?? ''} onChange={(e) => set('subject_b', e.target.value)} /></label>
                <label><Label>Part B (%)</Label><Input type="number" min={0} max={100} value={draft.ab_split ?? 0} onChange={(e) => set('ab_split', Number(e.target.value))} /></label></div>
              <div className="space-y-3">{draft.blocks.map((b: Block, i: number) => <div key={i} className="rounded-xl border border-line p-3">
                <div className="mb-2 flex items-center justify-between text-xs"><strong>{BLOCKS[b.type]?.label ?? b.type}</strong><span className="flex gap-2">
                  <button type="button" onClick={() => { const n = [...draft.blocks]; if (i > 0) [n[i - 1], n[i]] = [n[i], n[i - 1]]; set('blocks', n); }}>↑</button>
                  <button type="button" onClick={() => { const n = [...draft.blocks]; if (i < n.length - 1) [n[i + 1], n[i]] = [n[i], n[i + 1]]; set('blocks', n); }}>↓</button>
                  <button type="button" className="text-danger" onClick={() => set('blocks', draft.blocks.filter((_: any, j: number) => j !== i))}>Retirer</button></span></div>
                <BlockEditor b={b} onChange={(nb) => set('blocks', draft.blocks.map((x: Block, j: number) => (j === i ? nb : x)))} /></div>)}</div>
              <div className="flex flex-wrap gap-2">{Object.entries(BLOCKS).map(([k, v]) => <Button key={k} type="button" size="sm" variant="ghost" onClick={() => set('blocks', [...draft.blocks, { ...v.init }])}>+ {v.label}</Button>)}</div>
              <p className="text-xs text-muted">Variables : {'{{contact.first_name|valeur par défaut}}'}, {'{{contact.last_name}}'}, {'{{contact.company}}'}. Le lien de désinscription est ajouté automatiquement.</p>
            </>}
            {c.channel === 'sms' && <label className="block"><Label hint={`${(draft.body ?? '').length} caractères · ${Math.max(1, Math.ceil((draft.body ?? '').length / 160))} SMS`}>Texte du SMS</Label><Textarea value={draft.body ?? ''} onChange={(e) => set('body', e.target.value)} /></label>}
            {c.channel === 'whatsapp' && <label className="block"><Label hint="modèle approuvé par Meta, obligatoire hors fenêtre de 24 h">Modèle WhatsApp</Label>
              <Select value={draft.whatsapp_template ?? ''} onChange={(e) => set('whatsapp_template', e.target.value)}><option value="">—</option>{wa.data?.templates?.map((t: any) => <option key={t.name} value={t.name}>{t.name} · {t.category} · {t.status}</option>)}</Select></label>}
          </fieldset>
          {c.channel === 'email' && editable && <div className="mt-6 border-t border-line pt-4"><p className="mb-2 text-sm font-semibold">Suggestions d’objets</p><AiBox feature="subject_lines" prompt={`Campagne « ${draft.name} ». Objet actuel : ${draft.subject ?? 'aucun'}.`} label="Proposer 5 objets" /></div>}
        </Card>
        <Card title="Aperçu" action={<div className="flex gap-2"><Button size="sm" variant={device === 'desktop' ? 'primary' : 'ghost'} onClick={() => setDevice('desktop')}>Ordinateur</Button><Button size="sm" variant={device === 'mobile' ? 'primary' : 'ghost'} onClick={() => setDevice('mobile')}>Mobile</Button><Button size="sm" variant="soft" onClick={loadPreview}>Actualiser</Button></div>}>
          {preview ? <div className="flex justify-center rounded-xl bg-mist p-4"><iframe title="Aperçu de la campagne" sandbox="" srcDoc={preview} className={cx('rounded-lg border border-line bg-white', device === 'mobile' ? 'h-[640px] w-[375px]' : 'h-[640px] w-full')} /></div>
            : <p className="py-16 text-center text-sm text-muted">Cliquez sur « Actualiser » pour générer l’aperçu (personnalisé avec un contact fictif).</p>}
        </Card>
      </div>}

      {tab === 'audience' && <Card title="Choisissez les listes et segments">
        <p className="mb-4 text-sm text-muted">Seuls les contacts ayant donné leur consentement pour ce canal et absents de la liste de suppression recevront le message. Destinataires actuels : <strong className="text-ink">{num(count.data?.count)}</strong> (enregistrez pour recalculer).</p>
        <fieldset disabled={!editable} className="grid gap-6 md:grid-cols-2">
          <div><h3 className="mb-2 text-sm">Listes</h3>{lists.data?.data.map((l: any) => <label key={l.id} className="flex items-center gap-2 py-1 text-sm"><input type="checkbox" className="accent-ink" checked={(draft.audience.list_ids ?? []).includes(l.id)} onChange={() => toggle('list_ids', l.id)} />{l.name} <span className="text-muted">({l.subscribers})</span></label>)}</div>
          <div><h3 className="mb-2 text-sm">Segments dynamiques</h3>{segs.data?.data.map((s: any) => <label key={s.id} className="flex items-center gap-2 py-1 text-sm"><input type="checkbox" className="accent-ink" checked={(draft.audience.segment_ids ?? []).includes(s.id)} onChange={() => toggle('segment_ids', s.id)} />{s.name}</label>)}</div>
        </fieldset>
        {editable && <Button className="mt-4" onClick={() => run(() => persist())}>Enregistrer l’audience</Button>}
      </Card>}

      {tab === 'send' && <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Envoi de test"><div className="flex gap-2"><Input type="email" placeholder="adresse@exemple.ci" value={testTo} onChange={(e) => setTestTo(e.target.value)} /><Button variant="ghost" disabled={!testTo} onClick={() => run(async () => { await persist(true); await api(`/campaigns/${id}/test`, { body: { to: testTo } }); toast('Test envoyé.'); })}>Envoyer le test</Button></div></Card>
        <Card title="Envoi réel">{editable ? <div className="space-y-3">
          <label className="block"><Label hint="laisser vide pour un envoi immédiat">Programmer</Label><Input type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} /></label>
          <Button onClick={send} disabled={!count.data?.count}>{when ? 'Programmer l’envoi' : `Envoyer à ${num(count.data?.count)} contacts`}</Button>
          <p className="text-xs text-muted">L’envoi est traité en file d’attente (lots de 200), la page reste disponible.</p></div> : <p className="text-sm text-muted">Cette campagne a déjà été envoyée. Dupliquez-la pour la réutiliser.</p>}</Card>
      </div>}

      {tab === 'stats' && <Card title="Performance">{stats.isLoading ? <Skeleton className="h-40" /> : (() => {
        const s = stats.data; const total = s.byStatus.reduce((a: number, x: any) => a + x.n, 0);
        const clicks = s.byEvent.find((e: any) => e.type === 'clicked')?.uniq ?? 0;
        return <div className="space-y-6">
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            {[['Envoyés', total], ['Délivrés', by(s.byStatus, 'status', 'delivered') + by(s.byStatus, 'status', 'opened') + by(s.byStatus, 'status', 'clicked')], ['Clics uniques', clicks], ['Taux de clic', pct(total ? (clicks / total) * 100 : 0)],
              ['Ouvertures mesurées', s.byEvent.find((e: any) => e.type === 'opened')?.uniq ?? 0], ['Rebonds', by(s.byStatus, 'status', 'bounced')], ['Désinscriptions', s.byEvent.find((e: any) => e.type === 'unsubscribed')?.uniq ?? 0], ['Plaintes / erreurs', by(s.byStatus, 'status', 'complained') + by(s.byStatus, 'status', 'failed')]]
              .map(([l, v]) => <div key={l as string} className="rounded-xl border border-line p-4"><p className="text-xs text-muted">{l}</p><p className="text-xl font-semibold">{typeof v === 'number' ? num(v) : v}</p></div>)}
          </div>
          {s.byVariant.length > 1 && <div><h3 className="mb-2 text-sm">Test A/B</h3><table className="w-full text-sm"><thead className="text-left text-muted"><tr><th>Variante</th><th>Envoyés</th><th>Ouvertures</th><th>Clics</th></tr></thead><tbody>{s.byVariant.map((v: any) => <tr key={v.variant} className="border-t border-line"><td className="py-2 font-semibold">{v.variant}</td><td>{v.sent}</td><td>{v.opened}</td><td>{v.clicked}</td></tr>)}</tbody></table></div>}
          {s.links.length > 0 && <div><h3 className="mb-2 text-sm">Liens cliqués</h3><ul className="text-sm">{s.links.map((l: any) => <li key={l.url} className="flex justify-between gap-3 border-t border-line py-2"><span className="truncate">{l.url}</span><strong>{l.clicks}</strong></li>)}</ul></div>}
          <p className="text-xs text-muted">{s.note}</p>
        </div>;
      })()}</Card>}
    </div>
  );
}
