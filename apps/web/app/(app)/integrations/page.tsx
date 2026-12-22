'use client';
import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api, ApiError } from '@/lib/api';
import { dateTime } from '@/lib/format';
import { Badge, Button, Card, Drawer, Input, Label, PageHeader, Skeleton, Tabs, useToast } from '@/components/ui';
import { apiUrl, CROSS_SITE } from '@/lib/site';

const TESTABLE = ['brevo', 'smtp', 'brevo_sms', 'orange_sms', 'twilio', 'whatsapp', 'anthropic', 'stripe', 'paypal'];

export default function Integrations() {
  const [tab, setTab] = useState('connectors'); const qc = useQueryClient(); const toast = useToast();
  const integ = useQuery({ queryKey: ['integrations'], queryFn: () => api<any[]>('/integrations') });
  const keys = useQuery({ queryKey: ['api-keys'], enabled: tab === 'keys', queryFn: () => api<any[]>('/api-keys') });
  const hooks = useQuery({ queryKey: ['webhooks'], enabled: tab === 'webhooks', queryFn: () => api<any>('/webhooks') });
  const [edit, setEdit] = useState<any>(null); const [cfg, setCfg] = useState<Record<string, string>>({}); const [cost, setCost] = useState('');
  const [newKey, setNewKey] = useState<string | null>(null); const [keyName, setKeyName] = useState(''); const [scopes, setScopes] = useState('crm:read,crm:create');
  const [hookUrl, setHookUrl] = useState(''); const [hookEvents, setHookEvents] = useState<string[]>(['contact.created']); const [secret, setSecret] = useState<string | null>(null);
  const [deliv, setDeliv] = useState<string | null>(null);
  const deliveries = useQuery({ queryKey: ['webhook-deliveries', deliv], enabled: !!deliv, queryFn: () => api<any[]>(`/webhooks/${deliv}/deliveries`) });
  const run = (fn: () => Promise<void>) => fn().catch((e) => toast(e instanceof ApiError ? e.message : 'Erreur', 'error'));
  const groups = (integ.data ?? []).reduce((m: Record<string, any[]>, i) => ((m[i.category] ??= []).push(i), m), {});
  return <div>
    <PageHeader title="Intégrations" subtitle="Chaque connecteur est configurable, testable et remplaçable. Les secrets sont chiffrés (AES-256-GCM) et jamais réaffichés." />
    <Tabs value={tab} onChange={setTab} tabs={[{ key: 'connectors', label: 'Connecteurs' }, { key: 'keys', label: 'Clés API' }, { key: 'webhooks', label: 'Webhooks' }, { key: 'docs', label: 'API REST' }]} />
    {tab === 'connectors' && (integ.isLoading ? <Skeleton className="h-64" /> : <div className="space-y-6">{Object.entries(groups).map(([cat, items]) => <Card key={cat} title={cat}>
      <ul className="divide-y divide-line">{items.map((i) => <li key={i.provider} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
        <div className="min-w-0"><p className="font-semibold">{i.label}</p>{i.blocked && <p className="mt-1 rounded-lg bg-rose px-2 py-1 text-xs">{i.blocked}</p>}<p className="text-xs text-muted">Coût : {i.cost}{i.lastCheckAt ? ` · dernier test ${dateTime(i.lastCheckAt)}` : ''}{i.lastError ? ` · erreur : ${i.lastError}` : ''}</p></div>
        <div className="flex items-center gap-2"><Badge value={i.status} />{(i.fields.length > 0 || i.info || i.help) && <Button size="sm" variant="ghost" onClick={() => { setEdit(i); setCfg({}); setCost(i.costEstimate ?? ''); }}>{i.fields.length ? 'Configurer' : 'Voir'}</Button>}
          {i.configured && TESTABLE.includes(i.provider) && <Button size="sm" variant="soft" onClick={() => run(async () => { let to: string | null = null; if (i.category === 'E-mail') { to = window.prompt('Adresse e-mail qui recevra le message de test :'); if (!to) return; } if (i.provider === 'whatsapp' || i.category.startsWith('SMS')) { to = window.prompt(i.provider === 'whatsapp' ? 'Numéro WhatsApp qui recevra le message de test (ex. : 07 00 00 00 00 ou +225 07 00 00 00 00) :' : 'Numéro qui recevra le SMS de test (ex. : 07 00 00 00 00 ou +225 07 00 00 00 00) :'); if (!to) return; } const r = await api<any>(`/integrations/${i.provider}/test`, { method: 'POST', body: to ? { to: to.trim() } : {} }); toast(r.ok ? (r.warning ?? (to ? `Connexion vérifiée : e-mail de test envoyé à ${to.trim()}.` : 'Connexion vérifiée.')) : `Échec : ${r.error}`, r.ok ? 'ok' : 'error'); qc.invalidateQueries({ queryKey: ['integrations'] }); })}>Tester</Button>}</div></li>)}</ul></Card>)}</div>)}
    {tab === 'keys' && <div className="grid gap-6 lg:grid-cols-2">
      <Card title="Nouvelle clé"><div className="space-y-3"><Input placeholder="Nom (ex. Site WooCommerce)" value={keyName} onChange={(e) => setKeyName(e.target.value)} />
        <label className="block"><Label hint="module:action séparés par des virgules">Portée</Label><Input value={scopes} onChange={(e) => setScopes(e.target.value)} /></label>
        <Button disabled={!keyName} onClick={() => run(async () => { const r = await api<any>('/api-keys', { body: { name: keyName, scopes: scopes.split(',').map((s) => s.trim()).filter(Boolean) } }); setNewKey(r.key); setKeyName(''); qc.invalidateQueries({ queryKey: ['api-keys'] }); })}>Créer la clé</Button>
        {newKey && <div className="rounded-xl bg-sauge p-3 text-sm"><p className="font-semibold">Copiez cette clé maintenant : elle ne sera plus jamais affichée.</p><code className="mt-2 block break-all">{newKey}</code></div>}</div></Card>
      <Card title="Clés actives">{keys.isLoading ? <Skeleton className="h-24" /> : <ul className="divide-y divide-line text-sm">{keys.data!.map((k) => <li key={k.id} className="flex items-center justify-between gap-2 py-2"><span><strong>{k.name}</strong> <span className="font-mono text-xs text-muted">{k.prefix}…</span><br /><span className="text-xs text-muted">{(k.scopes ?? []).join(', ')} · utilisée {dateTime(k.last_used_at)}</span></span>
        {k.revoked_at ? <Badge t="rose">Révoquée</Badge> : <Button size="sm" variant="danger" onClick={() => run(async () => { await api(`/api-keys/${k.id}/revoke`, { method: 'POST' }); qc.invalidateQueries({ queryKey: ['api-keys'] }); })}>Révoquer</Button>}</li>)}</ul>}</Card></div>}
    {tab === 'webhooks' && <div className="grid gap-6 lg:grid-cols-2">
      <Card title="Nouveau webhook"><div className="space-y-3"><Input placeholder="https://votre-outil.com/hook" value={hookUrl} onChange={(e) => setHookUrl(e.target.value)} />
        <div className="flex flex-wrap gap-2">{hooks.data?.events?.map((ev: string) => <label key={ev} className="flex items-center gap-1 rounded-full border border-line px-2 py-1 text-xs"><input type="checkbox" className="accent-ink" checked={hookEvents.includes(ev)} onChange={(e) => setHookEvents(e.target.checked ? [...hookEvents, ev] : hookEvents.filter((x) => x !== ev))} />{ev}</label>)}</div>
        <Button disabled={!hookUrl} onClick={() => run(async () => { const r = await api<any>('/webhooks', { body: { url: hookUrl, events: hookEvents } }); setSecret(r.secret); setHookUrl(''); qc.invalidateQueries({ queryKey: ['webhooks'] }); })}>Créer</Button>
        {secret && <div className="rounded-xl bg-sauge p-3 text-sm"><p className="font-semibold">Secret de signature (affiché une seule fois)</p><code className="block break-all">{secret}</code><p className="mt-1 text-xs">Vérifiez l’en-tête x-kolo-signature : t=horodatage,v1=HMAC-SHA256(t.corps).</p></div>}</div></Card>
      <Card title="Webhooks">{hooks.isLoading ? <Skeleton className="h-24" /> : <ul className="divide-y divide-line text-sm">{hooks.data.webhooks.map((w: any) => <li key={w.id} className="py-2"><div className="flex items-center justify-between gap-2"><span className="truncate font-semibold">{w.url}</span><Button size="sm" variant="ghost" onClick={() => setDeliv(w.id)}>Livraisons</Button></div><p className="text-xs text-muted">{w.events.join(', ')}</p></li>)}</ul>}
        {deliv && <div className="mt-4 border-t border-line pt-3"><h3 className="mb-2 text-sm">Dernières livraisons</h3>{deliveries.isLoading ? <Skeleton className="h-16" /> : <ul className="space-y-1 text-xs">{deliveries.data!.map((d) => <li key={d.id} className="flex items-center justify-between gap-2"><span>{d.event} · {dateTime(d.created_at)} · HTTP {d.response_code ?? '—'} · {d.attempts} essai(s){d.last_error ? ` · ${d.last_error}` : ''}</span><span className="flex gap-2"><Badge value={d.status} /><button className="underline" onClick={() => run(async () => { await api(`/webhook-deliveries/${d.id}/replay`, { method: 'POST' }); toast('Rejeu programmé.'); })}>Rejouer</button></span></li>)}</ul>}</div>}</Card></div>}
    {tab === 'docs' && <Card title="API REST /api/v1"><p className="text-sm">Documentation OpenAPI interactive : <a className="underline" href={apiUrl(CROSS_SITE ? '/api/docs/json' : '/api/docs')} target="_blank" rel="noopener">{CROSS_SITE ? 'spécification OpenAPI (JSON)' : '/api/docs'}</a>. Authentification par en-tête <code>Authorization: Bearer kolo_…</code>. Pagination <code>?page=&amp;pageSize=</code> (100 max), filtres <code>filter[champ]=</code>, tri <code>sort=champ:asc</code>, idempotence <code>Idempotency-Key</code>.</p>
      <pre className="mt-4 overflow-x-auto rounded-xl bg-mist p-3 text-xs">{`curl -H "Authorization: Bearer kolo_xxx" "https://crm.kolo.ci/api/v1/contacts?pageSize=20&filter[status]=lead"\n\ncurl -X POST -H "Authorization: Bearer kolo_xxx" -H "Content-Type: application/json" \\\n  -d '{"type":"order.completed","email":"client@exemple.ci","properties":{"total":45000}}' \\\n  https://crm.kolo.ci/api/v1/track`}</pre></Card>}
    <Drawer open={!!edit} onClose={() => setEdit(null)} title={`Configurer : ${edit?.label ?? ''}`}>{edit && <div className="space-y-4">
      {edit.fields.length > 0 && <p className="text-sm text-muted">Laissez un champ vide pour conserver la valeur actuelle. Les valeurs sont chiffrées en base.</p>}
      {edit.help && <p className="rounded-xl bg-lavande p-3 text-sm">{edit.help}</p>}
      {edit.info?.map((x: any) => <div key={x.label} className="rounded-xl bg-mist p-3 text-sm"><p className="font-semibold">{x.label}</p><div className="mt-1 flex items-center gap-2"><code className="min-w-0 flex-1 break-all">{x.value}</code><Button size="sm" variant="ghost" onClick={() => navigator.clipboard.writeText(x.value).then(() => toast('Copié.'))}>Copier</Button></div></div>)}
      {edit.fields.map((f: string) => <label key={f} className="block"><Label>{edit.labels?.[f] ?? f}</Label><Input type={/secret|api_key|token|password|url/.test(f) ? 'password' : f.includes('email') ? 'email' : 'text'} autoComplete="off" value={cfg[f] ?? ''} onChange={(e) => setCfg({ ...cfg, [f]: e.target.value })} /></label>)}
      {edit.fields.length > 0 && <><label className="block"><Label>Coût mensuel estimé (affiché dans « Dépendances »)</Label><Input value={cost} onChange={(e) => setCost(e.target.value)} /></label>
      <div className="flex gap-2"><Button onClick={() => run(async () => { await api(`/integrations/${edit.provider}`, { method: 'PUT', body: { config: Object.fromEntries(Object.entries(cfg).filter(([, v]) => v)), monthly_cost_estimate: cost || undefined } }); setEdit(null); qc.invalidateQueries({ queryKey: ['integrations'] }); toast('Connecteur enregistré.'); })}>Enregistrer</Button>
        {edit.configured && <Button variant="danger" onClick={() => run(async () => { await api(`/integrations/${edit.provider}`, { method: 'PUT', body: { config: {}, status: 'disabled' } }); setEdit(null); qc.invalidateQueries({ queryKey: ['integrations'] }); })}>Désactiver</Button>}</div></>}
    </div>}</Drawer>
  </div>;
}
