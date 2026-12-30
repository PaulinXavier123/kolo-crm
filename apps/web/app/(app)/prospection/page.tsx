'use client';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api, ApiError } from '@/lib/api';
import { dateTime } from '@/lib/format';
import { Badge, Button, Card, CardsSkeleton, Drawer, Empty, Input, Label, PageHeader, Select, Skeleton, Stat, Tabs, Textarea, useToast } from '@/components/ui';

// Agent de prospection : il trouve des entreprises (80 % Côte d'Ivoire, 20 % Afrique francophone), lit leur présence en ligne,
// choisit l'offre Kolo adaptée et rédige les messages. Vous relisez, vous validez : rien ne part sans vous.

type Overview = {
  counts: Record<string, number>; zones: { ci: number; afrique: number }; sentToday: number; cap: number; drafts: number; sender: string;
  searches: any[]; sources: { google_places: boolean; apify: boolean; ai: boolean; ai_error: string | null; brevo: boolean };
  sectors: { key: string; label: string }[]; citiesCI: string[]; citiesAF: string[];
};
const STATUS: Record<string, { text: string; t: any }> = {
  new: { text: 'À qualifier', t: 'mist' }, qualified: { text: 'Qualifié', t: 'lavande' }, contacted: { text: 'Contacté', t: 'lavande' },
  replied: { text: 'A répondu', t: 'sauge' }, meeting: { text: 'Rendez-vous', t: 'sauge' }, won: { text: 'Gagné', t: 'sauge' },
  lost: { text: 'Perdu', t: 'rose' }, opted_out: { text: 'Opposé', t: 'rose' }, excluded: { text: 'Écarté', t: 'mist' },
};
const STEP: Record<string, string> = { premier_contact: 'Premier e-mail', relance_1: 'Relance 1', relance_2: 'Dernière relance', reponse: 'Réponse', linkedin: 'Message LinkedIn', whatsapp: 'Message WhatsApp' };
const SOURCE: Record<string, string> = { google_maps: 'Google Maps', apify_maps: 'Google Maps (Apify)', apify_google: 'LinkedIn et Facebook (Apify)', import: 'Liste importée', manual: 'Ajout manuel', website: 'Site web' };
const INTENT: Record<string, string> = { prix: 'Demande de prix', rdv: 'Veut un rendez-vous', interesse: 'Intéressé', pas_interesse: 'Pas intéressé', desinscription: 'Ne veut plus être contacté' };

export default function Prospection() {
  const [tab, setTab] = useState('bord'); const qc = useQueryClient(); const toast = useToast();
  const [open, setOpen] = useState<string | null>(null);
  const ov = useQuery({ queryKey: ['prosp-ov'], queryFn: () => api<Overview>('/prospection/overview'),
    refetchInterval: (q) => q.state.data?.searches.some((s) => ['queued', 'running'].includes(s.status)) ? 5_000 : 60_000 });
  const run = (fn: () => Promise<unknown>, ok?: string) => fn().then(() => { if (ok) toast(ok); qc.invalidateQueries({ queryKey: ['prosp-ov'] }); qc.invalidateQueries({ queryKey: ['prosp-list'] }); qc.invalidateQueries({ queryKey: ['prosp-queue'] }); qc.invalidateQueries({ queryKey: ['prosp-one'] }); })
    .catch((e) => toast(e instanceof ApiError ? e.message : 'Erreur', 'error'));
  const d = ov.data;
  return <div>
    <PageHeader title="Agent de prospection" subtitle="L'agent trouve les entreprises, lit leur présence en ligne, choisit l'offre Kolo adaptée et rédige les messages. Vous relisez et vous validez : rien ne part sans vous." />
    <Tabs value={tab} onChange={setTab} tabs={[{ key: 'bord', label: 'Tableau de bord' }, { key: 'valider', label: `À valider${d?.drafts ? ` (${d.drafts})` : ''}` }, { key: 'prospects', label: 'Prospects' }, { key: 'ajouter', label: 'Importer ou ajouter' }, { key: 'regles', label: 'Règles et conformité' }]} />
    {!d ? <CardsSkeleton /> : <>
      {tab === 'bord' && <Bord d={d} run={run} onOpen={setOpen} />}
      {tab === 'valider' && <Queue run={run} onOpen={setOpen} cap={d.cap} sent={d.sentToday} />}
      {tab === 'prospects' && <Liste onOpen={setOpen} />}
      {tab === 'ajouter' && <Ajouter d={d} run={run} />}
      {tab === 'regles' && <Regles d={d} />}
    </>}
    <Fiche id={open} onClose={() => setOpen(null)} run={run} />
  </div>;
}

function Sources({ s }: { s: Overview['sources'] }) {
  const row = (ok: boolean, label: string, help: string) => <li className="flex items-start justify-between gap-3 py-2">
    <div><p className="font-semibold">{label}</p><p className="text-xs text-muted">{help}</p></div><Badge t={ok ? 'sauge' : 'rose'}>{ok ? 'Prêt' : 'À configurer'}</Badge></li>;
  return <Card title="Ce dont l'agent a besoin" action={<Link className="text-sm underline" href="/integrations">Intégrations</Link>}>
    <ul className="divide-y divide-line text-sm">
      {row(s.brevo, 'Envoi des e-mails (Brevo)', 'Les e-mails partent de xavier.kadjo@kolobrandstudio.com, domaine authentifié.')}
      {row(s.google_places || s.apify, 'Recherche Google Maps', s.google_places ? 'Par la clé Google Maps (Places API).' : s.apify ? 'Par Apify, sans clé Google.' : 'Clé Google Maps ou jeton Apify : Intégrations.')}
      {row(s.apify, 'Recherches élargies (Apify)', 'Crédit gratuit chaque mois, sans carte : Google Maps détaillé, pages LinkedIn et Facebook d’entreprises.')}
      {row(s.ai, 'Rédaction par l’IA (Claude)', s.ai_error ? `Crédit IA épuisé : rechargez-le sur console.anthropic.com. En attendant, l'agent rédige avec ses modèles.` : 'Sans IA, l’agent rédige avec ses modèles personnalisés.')}
    </ul></Card>;
}

function Bord({ d, run, onOpen }: { d: Overview; run: (f: () => Promise<unknown>, ok?: string) => void; onOpen: (id: string) => void }) {
  const c = d.counts; const total = Object.values(c).reduce((a, b) => a + b, 0);
  const share = d.zones.ci + d.zones.afrique ? Math.round(100 * d.zones.ci / (d.zones.ci + d.zones.afrique)) : 0;
  const [f, setF] = useState({ source: !d.sources.google_places && d.sources.apify ? 'apify_maps' : 'google_maps', sector: d.sectors[0]?.label ?? '', query: '', place: d.citiesCI[0] });
  const [count, setCount] = useState(5);
  const places = [...d.citiesCI.map((c) => ({ v: c, l: `${c} (Côte d'Ivoire)` })), ...d.citiesAF.map((c) => ({ v: c, l: c }))];
  const lancer = () => { const [city, country] = f.place.includes(',') ? f.place.split(',').map((x) => x.trim()) : [f.place, "Côte d'Ivoire"];
    run(() => api('/prospection/search', { body: { source: f.source, query: f.query || f.sector, sector: f.sector, city, country } }), 'Recherche lancée'); };
  return <div className="space-y-6">
    <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
      <Stat label="Prospects" value={String(total)} hint={`${c.new ?? 0} à qualifier`} />
      <Stat label="Qualifiés" value={String(c.qualified ?? 0)} hint="prêts à contacter" />
      <Stat label="Contactés" value={String((c.contacted ?? 0) + (c.replied ?? 0) + (c.meeting ?? 0) + (c.won ?? 0) + (c.lost ?? 0))} hint={`${d.sentToday} / ${d.cap} e-mails aujourd'hui`} />
      <Stat label="Réponses" value={String((c.replied ?? 0) + (c.meeting ?? 0))} />
      <Stat label="Rendez-vous" value={String(c.meeting ?? 0)} />
      <Stat label="Clients gagnés" value={String(c.won ?? 0)} />
    </div>
    <div className="grid gap-6 lg:grid-cols-2">
      <Card title="Répartition des prospects">
        <p className="text-sm text-muted">Objectif : 80 % Côte d'Ivoire, 20 % reste de l'Afrique francophone. Le plan automatique rééquilibre tout seul.</p>
        <div className="mt-4 flex h-4 overflow-hidden rounded-full bg-lavande"><div className="grow h-full bg-green" style={{ width: `${share}%` }} /></div>
        <div className="mt-2 flex justify-between text-sm"><span><strong>{share} %</strong> Côte d'Ivoire ({d.zones.ci})</span><span>{100 - share} % Afrique francophone ({d.zones.afrique})</span></div>
        <div className="mt-6 rounded-2xl bg-lavande/60 p-4">
          <p className="font-semibold">Plan automatique 80 / 20</p>
          <p className="mt-1 text-sm text-muted">L'agent choisit les secteurs et les villes, lance les recherches, lit les sites, puis prépare les premiers e-mails des prospects qualifiés.</p>
          <div className="mt-3 flex flex-wrap items-center gap-2"><Select value={count} onChange={(e) => setCount(Number(e.target.value))} className="w-auto">{[3, 5, 10].map((n) => <option key={n} value={n}>{n} recherches (environ {n * 20} entreprises)</option>)}</Select>
            <Button disabled={!d.sources.google_places && !d.sources.apify} onClick={() => run(() => api('/prospection/plan', { body: { count, source: d.sources.google_places ? 'google_maps' : 'apify_maps' } }), 'Plan lancé : les résultats arrivent dans quelques minutes')}>Lancer le plan</Button></div>
          {!d.sources.google_places && !d.sources.apify && <p className="mt-2 text-xs text-muted">Ajoutez d'abord la clé Google Maps ou le jeton Apify dans Intégrations.</p>}
          {!d.sources.google_places && d.sources.apify && <p className="mt-2 text-xs text-muted">Recherches faites par Apify (Google Maps détaillé).</p>}
        </div>
      </Card>
      <Card title="Recherche ciblée">
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block"><Label>Source</Label><Select value={f.source} onChange={(e) => setF({ ...f, source: e.target.value })}>
            <option value="google_maps">Google Maps</option><option value="apify_maps">Google Maps détaillé (Apify)</option><option value="apify_google">Pages LinkedIn et Facebook d'entreprises (Apify)</option></Select></label>
          <label className="block"><Label>Secteur</Label><Select value={f.sector} onChange={(e) => setF({ ...f, sector: e.target.value })}>{d.sectors.map((s) => <option key={s.key}>{s.label}</option>)}</Select></label>
          <label className="block"><Label>Ville</Label><Select value={f.place} onChange={(e) => setF({ ...f, place: e.target.value })}>{places.map((p) => <option key={p.v} value={p.v}>{p.l}</option>)}</Select></label>
          <label className="block"><Label hint="facultatif">Mot-clé</Label><Input placeholder="ex. clinique dentaire" value={f.query} onChange={(e) => setF({ ...f, query: e.target.value })} /></label>
        </div>
        <Button className="mt-4" onClick={lancer}>Chercher des entreprises</Button>
      </Card>
    </div>
    <Sources s={d.sources} />
    <Card title="Dernières recherches">{!d.searches.length ? <Empty title="Aucune recherche pour l'instant" /> :
      <ul className="divide-y divide-line text-sm">{d.searches.map((s) => <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
        <span><strong>{s.query}</strong> · {s.city}, {s.country} <span className="text-xs text-muted">· {SOURCE[s.source]} · {dateTime(s.created_at)}</span>{s.error && <span className="block text-xs text-danger">{s.error}</span>}</span>
        <span className="flex items-center gap-2">{s.status === 'done' && <span className="text-xs text-muted">{s.found} trouvées, {s.added} nouvelles</span>}<Badge t={s.status === 'done' ? 'sauge' : s.status === 'failed' ? 'rose' : 'lavande'}>{{ queued: 'En attente', running: 'En cours', done: 'Terminée', failed: 'Échec' }[s.status as string]}</Badge></span></li>)}</ul>}</Card>
    <TopProspects onOpen={onOpen} />
  </div>;
}

function TopProspects({ onOpen }: { onOpen: (id: string) => void }) {
  const l = useQuery({ queryKey: ['prosp-list', 'replied,meeting'], queryFn: () => api<any>('/prospection/prospects?status=replied,meeting') });
  if (!l.data?.rows.length) return null;
  return <Card title="Conversations en cours">{<ul className="divide-y divide-line text-sm">{l.data.rows.map((p: any) => <li key={p.id} className="flex items-center justify-between gap-2 py-2">
    <button className="text-left font-semibold underline-offset-2 hover:underline" onClick={() => onOpen(p.id)}>{p.name}</button><Badge t={STATUS[p.status].t}>{STATUS[p.status].text}</Badge></li>)}</ul>}</Card>;
}

function Queue({ run, onOpen, cap, sent }: { run: (f: () => Promise<unknown>, ok?: string) => void; onOpen: (id: string) => void; cap: number; sent: number }) {
  const l = useQuery({ queryKey: ['prosp-queue'], queryFn: () => api<{ m: any; p: any }[]>('/prospection/queue') });
  if (l.isLoading) return <CardsSkeleton n={2} />;
  const items = l.data ?? [];
  if (!items.length) return <Empty title="Aucun message à valider" text="L'agent prépare les premiers e-mails des prospects qualifiés et les relances à J+4 et J+10. Ils apparaîtront ici." />;
  return <div className="space-y-4">
    <p className="text-sm text-muted">{sent} / {cap} e-mails envoyés aujourd'hui. Le plafond protège la réputation de votre domaine.</p>
    {items.map(({ p, m }: any) => <Brouillon key={m.id} p={p} m={m} run={run} onOpen={onOpen} />)}
  </div>;
}

function Brouillon({ p, m, run, onOpen }: { p: any; m: any; run: (f: () => Promise<unknown>, ok?: string) => void; onOpen: (id: string) => void }) {
  const [subject, setSubject] = useState(m.subject ?? ''); const [body, setBody] = useState(m.body); const toast = useToast();
  const changed = subject !== (m.subject ?? '') || body !== m.body;
  const save = () => api(`/prospection/messages/${m.id}`, { method: 'PATCH', body: { subject: m.channel === 'email' ? subject : undefined, body } });
  const link = m.channel === 'linkedin' ? p.links.linkedin_people : m.channel === 'whatsapp' ? (p.links.whatsapp ? `${p.links.whatsapp}?text=${encodeURIComponent(body)}` : null) : null;
  return <Card title={<span className="flex flex-wrap items-center gap-2"><button className="hover:underline" onClick={() => onOpen(p.id)}>{p.name}</button><Badge t="lavande">{STEP[m.step] ?? m.step}</Badge>{m.ai && <Badge t="sauge">Rédigé par l'IA</Badge>}{m.status === 'failed' && <Badge t="rose">Échec : {m.error}</Badge>}</span>}
    action={<span className="text-xs text-muted">{p.city} · {p.offer}</span>}>
    {m.channel === 'email' && <label className="block"><Label>Objet</Label><Input value={subject} onChange={(e) => setSubject(e.target.value)} /></label>}
    <label className="mt-3 block"><Label hint={m.channel === 'email' ? `à ${p.email}` : 'à copier et envoyer vous-même'}>Message</Label><Textarea rows={Math.min(18, body.split('\n').length + 2)} value={body} onChange={(e) => setBody(e.target.value)} /></label>
    {p.diagnosis?.points?.length > 0 && <p className="mt-2 text-xs text-muted">Constats de l'agent : {p.diagnosis.points.join(' · ')}</p>}
    <div className="mt-4 flex flex-wrap gap-2">
      {m.channel === 'email'
        ? <Button onClick={() => run(async () => { if (changed) await save(); await api(`/prospection/messages/${m.id}/send`, { body: {} }); }, `E-mail envoyé à ${p.name}`)}>Valider et envoyer</Button>
        : <><Button variant="soft" onClick={() => { navigator.clipboard.writeText(body); toast('Message copié'); }}>Copier</Button>
          {link && <a className="inline-flex items-center rounded-full px-4 py-2 text-sm font-semibold ring-1 ring-inset ring-ink" href={link} target="_blank" rel="noopener noreferrer">Ouvrir {m.channel === 'linkedin' ? 'LinkedIn' : 'WhatsApp'}</a>}
          <Button onClick={() => run(async () => { if (changed) await save(); await api(`/prospection/messages/${m.id}/done`, { body: {} }); }, 'Noté comme envoyé')}>J'ai envoyé ce message</Button></>}
      {changed && <Button variant="ghost" onClick={() => run(save, 'Modifications enregistrées')}>Enregistrer</Button>}
      <Button variant="ghost" onClick={() => run(() => api(`/prospection/prospects/${p.id}/draft`, { body: { step: m.step, intent: m.intent ?? undefined } }), 'Nouvelle version rédigée')}>Réécrire</Button>
      <Button variant="danger" onClick={() => run(() => api(`/prospection/messages/${m.id}/cancel`, { body: {} }), 'Message annulé')}>Annuler</Button>
    </div></Card>;
}

function Liste({ onOpen }: { onOpen: (id: string) => void }) {
  const [status, setStatus] = useState(''); const [zone, setZone] = useState(''); const [q, setQ] = useState(''); const [page, setPage] = useState(1);
  const [term, setTerm] = useState(''); useEffect(() => { const t = setTimeout(() => { setTerm(q); setPage(1); }, 300); return () => clearTimeout(t); }, [q]);
  const l = useQuery({ queryKey: ['prosp-list', status, zone, term, page], queryFn: () => api<any>(`/prospection/prospects?page=${page}${status ? `&status=${status}` : ''}${zone ? `&zone=${zone}` : ''}${term ? `&q=${encodeURIComponent(term)}` : ''}`), placeholderData: (p) => p });
  return <Card>
    <div className="mb-4 flex flex-wrap gap-2"><Input className="max-w-xs" placeholder="Rechercher une entreprise, une ville, un secteur" value={q} onChange={(e) => setQ(e.target.value)} />
      <Select className="w-auto" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}><option value="">Tous les statuts</option>{Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v.text}</option>)}</Select>
      <Select className="w-auto" value={zone} onChange={(e) => { setZone(e.target.value); setPage(1); }}><option value="">Toutes les zones</option><option value="ci">Côte d'Ivoire</option><option value="afrique">Afrique francophone</option></Select></div>
    {l.isLoading ? <Skeleton className="h-64" /> : !l.data?.rows.length ? <Empty title="Aucun prospect" text="Lancez une recherche ou importez une liste." /> : <>
      <div className="overflow-x-auto"><table className="w-full text-sm"><thead className="text-left text-xs text-muted"><tr><th className="py-2 pr-3">Entreprise</th><th className="pr-3">Lieu</th><th className="pr-3">Contact</th><th className="pr-3">Score</th><th className="pr-3">Offre conseillée</th><th>Statut</th></tr></thead>
        <tbody className="divide-y divide-line">{l.data.rows.map((p: any) => <tr key={p.id} className="cursor-pointer hover:bg-lavande/40" onClick={() => onOpen(p.id)}>
          <td className="py-2 pr-3"><strong>{p.name}</strong><span className="block text-xs text-muted">{p.sector}</span></td>
          <td className="pr-3">{p.city}<span className="block text-xs text-muted">{p.country}</span></td>
          <td className="pr-3 text-xs">{p.email ?? <span className="text-muted">pas d'e-mail</span>}<span className="block text-muted">{p.phone}</span></td>
          <td className="pr-3">{p.reading === 'pending' || p.reading === 'reading' ? <span className="text-xs text-muted">lecture du site…</span> : <strong>{p.score}</strong>}</td>
          <td className="pr-3 text-xs">{p.offer}</td>
          <td><Badge t={STATUS[p.status]?.t}>{STATUS[p.status]?.text ?? p.status}</Badge>{p.drafts > 0 && <span className="ml-1 text-xs text-muted">· à valider</span>}</td></tr>)}</tbody></table></div>
      <div className="mt-4 flex items-center justify-between text-sm"><span className="text-muted">{l.data.total} prospects</span><span className="flex gap-2">
        <Button size="sm" variant="ghost" disabled={page === 1} onClick={() => setPage(page - 1)}>Précédent</Button><Button size="sm" variant="ghost" disabled={page * 50 >= l.data.total} onClick={() => setPage(page + 1)}>Suivant</Button></span></div></>}
  </Card>;
}

function Fiche({ id, onClose, run }: { id: string | null; onClose: () => void; run: (f: () => Promise<unknown>, ok?: string) => void }) {
  const p = useQuery({ queryKey: ['prosp-one', id], enabled: !!id, queryFn: () => api<any>(`/prospection/prospects/${id}`) });
  const [reply, setReply] = useState(''); const [channel, setChannel] = useState('email'); const [res, setRes] = useState<any>(null);
  const [edit, setEdit] = useState<Record<string, string>>({});
  const x = p.data;
  return <Drawer open={!!id} onClose={() => { onClose(); setRes(null); setReply(''); setEdit({}); }} title={x?.name ?? 'Prospect'} wide>
    {!x ? <Skeleton className="h-64" /> : <div className="space-y-5 text-sm">
      <div className="flex flex-wrap items-center gap-2"><Badge t={STATUS[x.status]?.t}>{STATUS[x.status]?.text}</Badge><Badge t="mist">Score {x.score}</Badge><Badge t="lavande">{x.offer ?? 'offre à définir'}</Badge><span className="text-xs text-muted">{SOURCE[x.source] ?? x.source} · collecté le {dateTime(x.collected_at)}</span></div>
      <div className="grid gap-3 sm:grid-cols-2">
        {(['contact_name', 'contact_role', 'email', 'phone', 'website', 'city', 'country', 'sector'] as const).map((k) => <label key={k} className="block"><Label>{{ contact_name: 'Interlocuteur', contact_role: 'Fonction', email: 'E-mail', phone: 'Téléphone', website: 'Site web', city: 'Ville', country: 'Pays', sector: 'Secteur' }[k]}</Label>
          <Input value={edit[k] ?? x[k] ?? ''} onChange={(e) => setEdit({ ...edit, [k]: e.target.value })} /></label>)}
      </div>
      {Object.keys(edit).length > 0 && <Button size="sm" onClick={() => run(async () => { await api(`/prospection/prospects/${x.id}`, { method: 'PATCH', body: Object.fromEntries(Object.entries(edit).map(([k, v]) => [k, v || null])) }); setEdit({}); }, 'Fiche mise à jour')}>Enregistrer la fiche</Button>}
      <div className="rounded-2xl bg-lavande/60 p-4"><p className="font-semibold">Diagnostic de l'agent</p><p className="mt-1">{x.diagnosis.observation.charAt(0).toUpperCase() + x.diagnosis.observation.slice(1)}.</p>
        {x.diagnosis.points.length > 0 && <ul className="mt-2 list-disc pl-5 text-muted">{x.diagnosis.points.map((t: string) => <li key={t}>{t}</li>)}</ul>}
        {x.rating && <p className="mt-2 text-xs text-muted">Google : {x.rating}/5 sur {x.reviews} avis</p>}</div>
      <div><p className="mb-2 font-semibold">Trouver l'entreprise et le décideur</p><div className="flex flex-wrap gap-2 text-xs">
        {Object.entries({ linkedin_company: 'Page LinkedIn', linkedin_people: 'Décideurs sur LinkedIn', facebook: 'Facebook', instagram: 'Instagram', google: 'Google', whatsapp: 'WhatsApp' }).map(([k, l]) => x.links[k] && <a key={k} className="rounded-full bg-mist px-3 py-1.5 font-semibold hover:bg-lavande" href={x.links[k]} target="_blank" rel="noopener noreferrer">{l}</a>)}
        {x.website && <a className="rounded-full bg-mist px-3 py-1.5 font-semibold hover:bg-lavande" href={x.website} target="_blank" rel="noopener noreferrer">Site web</a>}</div>
        <p className="mt-2 text-xs text-muted">LinkedIn interdit l'envoi automatique : l'agent prépare le message, vous l'envoyez depuis votre compte.</p></div>
      {!['opted_out', 'excluded'].includes(x.status) && <div><p className="mb-2 font-semibold">Faire rédiger par l'agent</p><div className="flex flex-wrap gap-2">
        {(['premier_contact', 'relance_1', 'relance_2', 'linkedin', 'whatsapp'] as const).map((s) => <Button key={s} size="sm" variant="soft" disabled={s === 'premier_contact' ? false : s.startsWith('relance') && x.sequence_step < 1} onClick={() => run(() => api(`/prospection/prospects/${x.id}/draft`, { body: { step: s } }), `${STEP[s]} rédigé : à valider dans l'onglet « À valider »`)}>{STEP[s]}</Button>)}
        <Button size="sm" variant="ghost" onClick={() => run(() => api(`/prospection/prospects/${x.id}/enrich`, { body: {} }), 'Site relu')}>Relire le site</Button></div></div>}
      <div><p className="mb-2 font-semibold">Échanges</p>{!x.messages.length ? <p className="text-muted">Aucun message pour l'instant.</p> :
        <ul className="space-y-2">{x.messages.filter((m: any) => m.status !== 'cancelled').map((m: any) => <li key={m.id} className={`rounded-2xl p-3 ${m.direction === 'in' ? 'bg-sauge' : 'bg-mist'}`}>
          <p className="text-xs text-muted">{m.direction === 'in' ? 'Réponse du prospect' : STEP[m.step]} · {m.channel} · {m.status === 'draft' ? 'brouillon à valider' : m.status === 'sent' || m.status === 'done' ? `envoyé ${dateTime(m.sent_at)}` : m.status}{m.intent ? ` · ${INTENT[m.intent]}` : ''}</p>
          {m.subject && <p className="mt-1 font-semibold">{m.subject}</p>}<p className="mt-1 whitespace-pre-wrap">{m.body}</p></li>)}</ul>}</div>
      {!['opted_out', 'excluded'].includes(x.status) && <div className="rounded-2xl ring-1 ring-inset ring-line p-4"><p className="font-semibold">Le prospect a répondu ?</p>
        <p className="mt-1 text-xs text-muted">Collez sa réponse (e-mail, LinkedIn, WhatsApp). L'agent comprend sa demande, crée l'opportunité dans le pipeline et prépare la réponse jusqu'au rendez-vous.</p>
        <div className="mt-2 flex gap-2"><Select className="w-auto" value={channel} onChange={(e) => setChannel(e.target.value)}>{['email', 'linkedin', 'whatsapp', 'facebook', 'instagram', 'telephone'].map((c) => <option key={c}>{c}</option>)}</Select></div>
        <Textarea className="mt-2" rows={4} value={reply} onChange={(e) => setReply(e.target.value)} placeholder="Collez ici le message reçu" />
        <Button className="mt-2" disabled={reply.trim().length < 2} onClick={() => run(async () => { setRes(await api(`/prospection/prospects/${x.id}/reply`, { body: { body: reply, channel } })); setReply(''); })}>Analyser et préparer la réponse</Button>
        {res && <p className="mt-2 rounded-xl bg-lavande p-2 text-xs">Intention : <strong>{INTENT[res.intent]}</strong>{res.draft ? '. Réponse préparée : à valider dans « À valider ».' : '. Le prospect est retiré de toute prospection.'}{res.dealId ? ' Opportunité créée dans le pipeline.' : ''}</p>}</div>}
      <div className="flex flex-wrap gap-2 border-t border-line pt-4">
        {x.contact_id && <Link className="text-sm underline" href={`/r/contacts/${x.contact_id}/`}>Voir le contact dans le CRM</Link>}
        {x.deal_id && <Link className="text-sm underline" href="/ventes/pipeline">Voir l'opportunité</Link>}
        <Select className="w-auto" value="" onChange={(e) => e.target.value && run(() => api(`/prospection/prospects/${x.id}`, { method: 'PATCH', body: { status: e.target.value } }), 'Statut mis à jour')}>
          <option value="">Changer le statut</option>{Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v.text}</option>)}</Select>
        <a className="text-sm underline" href="#" onClick={async (e) => { e.preventDefault(); const j = await api(`/prospection/prospects/${x.id}/export`); const b = new Blob([JSON.stringify(j, null, 2)], { type: 'application/json' }); const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `prospect-${x.id}.json`; a.click(); }}>Exporter ses données</a>
        <Button size="sm" variant="danger" onClick={() => { if (!window.confirm('Supprimer définitivement ce prospect et ne plus jamais le contacter ?')) return; run(async () => { await api(`/prospection/prospects/${x.id}?block=1`, { method: 'DELETE' }); onClose(); }, 'Prospect supprimé'); }}>Supprimer et bloquer</Button>
      </div>
    </div>}
  </Drawer>;
}

function parseCsv(text: string): Record<string, string>[] {
  const lines = text.replace(/\r/g, '').split('\n').filter((l) => l.trim());
  if (lines.length < 2) return [];
  const sep = (lines[0].match(/;/g)?.length ?? 0) >= (lines[0].match(/,/g)?.length ?? 0) ? ';' : lines[0].includes('\t') ? '\t' : ',';
  const split = (l: string) => { const out: string[] = []; let cur = '', qt = false; for (const ch of l) { if (ch === '"') qt = !qt; else if (ch === sep && !qt) { out.push(cur); cur = ''; } else cur += ch; } out.push(cur); return out.map((s) => s.trim()); };
  const head = split(lines[0]);
  return lines.slice(1).map((l) => Object.fromEntries(split(l).map((v, i) => [head[i] ?? `col${i}`, v])));
}

function Ajouter({ d, run }: { d: Overview; run: (f: () => Promise<unknown>, ok?: string) => void }) {
  const [csv, setCsv] = useState(''); const [note, setNote] = useState(''); const [result, setResult] = useState<any>(null);
  const [m, setM] = useState<Record<string, string>>({ name: '', sector: d.sectors[0]?.label, city: 'Abidjan', country: "Côte d'Ivoire" });
  const rows = useMemo(() => parseCsv(csv), [csv]);
  return <div className="grid gap-6 lg:grid-cols-2">
    <Card title="Importer une liste d'entreprises">
      <p className="text-sm text-muted">Annuaire CCI, salon, liste de partenaires, fichier Excel enregistré en CSV. Colonnes reconnues : Entreprise, Secteur, Ville, Pays, E-mail, Téléphone, Site, LinkedIn, Facebook, Adresse.</p>
      <label className="mt-3 block"><Label>Fichier CSV</Label><input type="file" accept=".csv,text/csv,.txt" className="text-sm" onChange={async (e) => { const f = e.target.files?.[0]; if (f) setCsv(await f.text()); }} /></label>
      <label className="mt-3 block"><Label hint="ou collez le contenu">Contenu</Label><Textarea rows={6} value={csv} onChange={(e) => setCsv(e.target.value)} placeholder={'Entreprise;Ville;E-mail;Site\nClinique Les Palmiers;Abidjan;contact@exemple.ci;exemple.ci'} /></label>
      <label className="mt-3 block"><Label>Origine de la liste (obligatoire : elle justifie la prospection)</Label><Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="ex. Annuaire de la CCI Côte d'Ivoire 2026" /></label>
      <p className="mt-2 text-xs text-muted">{rows.length} ligne{rows.length > 1 ? 's' : ''} lue{rows.length > 1 ? 's' : ''}. Uniquement des entreprises et des adresses professionnelles.</p>
      <Button className="mt-3" disabled={!rows.length || note.trim().length < 3} onClick={() => run(async () => { setResult(await api('/prospection/import', { body: { rows, source_note: note } })); setCsv(''); }, 'Import terminé')}>Importer</Button>
      {result && <p className="mt-3 rounded-xl bg-sauge p-3 text-sm">{result.added} ajoutées, {result.duplicates} déjà présentes, {result.invalid} lignes sans nom d'entreprise. L'agent lit maintenant les sites.</p>}
    </Card>
    <Card title="Ajouter une entreprise">
      <div className="grid gap-3 sm:grid-cols-2">
        {[['name', 'Entreprise *'], ['contact_name', 'Interlocuteur'], ['contact_role', 'Fonction'], ['email', 'E-mail professionnel'], ['phone', 'Téléphone'], ['website', 'Site web'], ['city', 'Ville'], ['country', 'Pays'], ['linkedin_url', 'Page LinkedIn'], ['facebook_url', 'Page Facebook']].map(([k, l]) =>
          <label key={k} className="block"><Label>{l}</Label><Input value={m[k] ?? ''} onChange={(e) => setM({ ...m, [k]: e.target.value })} /></label>)}
        <label className="block"><Label>Secteur</Label><Select value={m.sector} onChange={(e) => setM({ ...m, sector: e.target.value })}>{d.sectors.map((s) => <option key={s.key}>{s.label}</option>)}</Select></label>
        <label className="block"><Label>Où l'avez-vous trouvée ?</Label><Input value={m.source_url ?? ''} onChange={(e) => setM({ ...m, source_url: e.target.value })} placeholder="lien ou « salon, carte de visite »" /></label>
      </div>
      <Button className="mt-4" disabled={m.name.trim().length < 2} onClick={() => run(async () => { await api('/prospection/prospects', { body: Object.fromEntries(Object.entries(m).filter(([, v]) => v)) }); setM({ name: '', sector: d.sectors[0]?.label, city: 'Abidjan', country: "Côte d'Ivoire" }); }, 'Entreprise ajoutée et analysée')}>Ajouter et analyser</Button>
    </Card>
  </div>;
}

function Regles({ d }: { d: Overview }) {
  const li = (t: string, s: string) => <li className="py-3"><p className="font-semibold">{t}</p><p className="text-muted">{s}</p></li>;
  return <div className="grid gap-6 lg:grid-cols-2">
    <Card title="Comment travaille l'agent"><ul className="divide-y divide-line text-sm">
      {li('1. Recherche', "Google Maps, sites web, pages LinkedIn et Facebook d'entreprises (via Apify) et vos listes. 80 % des recherches en Côte d'Ivoire, 20 % dans le reste de l'Afrique francophone.")}
      {li('2. Diagnostic', "Il lit le site de chaque entreprise : adapté au téléphone, à jour, sécurisé, réseaux sociaux reliés, bouton WhatsApp, avis Google. Il en déduit un score et l'offre Kolo la plus utile.")}
      {li('3. Rédaction', "Premier e-mail personnalisé, relance à J+4, dernière relance six jours plus tard, messages LinkedIn et WhatsApp, puis réponses selon ce que dit le prospect. Avec l'IA si son crédit est actif, sinon avec ses modèles.")}
      {li('4. Validation', `Rien ne part sans votre clic. Les e-mails partent de ${d.sender}, au maximum ${d.cap} par jour.`)}
      {li('5. Suivi', "Chaque prospect contacté entre dans Contacts et Entreprises, dans la liste « Prospects, offres Kolo ». Une réponse crée l'opportunité dans le pipeline et une tâche de suivi.")}
    </ul></Card>
    <Card title="Protection des données"><ul className="divide-y divide-line text-sm">
      {li('Entreprises uniquement', "Coordonnées professionnelles publiées par les entreprises elles-mêmes. Les profils personnels (LinkedIn /in/, comptes Facebook privés) sont écartés dès la collecte.")}
      {li('Base légale et provenance', "Intérêt légitime B2B. Pour chaque prospect, le CRM garde la source, le lien et la date de collecte, et le message dit d'où viennent ses coordonnées.")}
      {li('Opposition respectée', "Lien de désinscription dans chaque e-mail. Une désinscription, une plainte, une adresse invalide ou une réponse « ne plus me contacter » bloque l'adresse pour toujours.")}
      {li('Droits des personnes', "Export des données d'un prospect et suppression définitive en un clic (fiche du prospect).")}
      {li('Durée de conservation', "Prospects jamais contactés : supprimés après 12 mois. Prospects contactés sans suite : supprimés 3 ans après le dernier contact.")}
      {li('Réseaux sociaux', "Aucun envoi automatique sur LinkedIn, Facebook ou WhatsApp : leurs règles l'interdisent et votre compte serait bloqué. L'agent prépare, vous envoyez.")}
      {li('Côte d\'Ivoire', "La loi n° 2013-450 sur les données personnelles s'applique. Pensez à déclarer ce fichier de prospection à l'ARTCI (artci.ci), démarche à faire au nom de Kolo Brand Studio.")}
    </ul></Card>
  </div>;
}
