'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api, ApiError } from '@/lib/api';
import { dateTime, money } from '@/lib/format';
import { valueLabel } from '@/lib/labels';
import { Badge, Button, Card, Input, Skeleton, Tabs, useToast } from '../ui';
import AiBox from './AiBox';
import TaskCheck from '../TaskCheck';
import WhatsAppQuick from './WhatsAppQuick';
import LoyaltyBox from './LoyaltyBox';
import ManualPaymentBox from './ManualPaymentBox';

export default function ContactPanel({ id, row }: { id: string; row: any }) {
  const [tab, setTab] = useState('timeline'); const toast = useToast(); const qc = useQueryClient(); const router = useRouter();
  // Règle 16 : historique et score sont demandés en parallèle, pas l'un après l'autre.
  const tl = useQuery({ queryKey: ['contacts', id, 'timeline'], queryFn: () => api<any>(`/contacts/${id}/timeline`) });
  const score = useQuery({ queryKey: ['contacts', id, 'score'], queryFn: () => api<any>(`/contacts/${id}/score`) });
  const [dealName, setDealName] = useState(''); const [dealValue, setDealValue] = useState('');

  const items = tl.data ? [
    ...tl.data.activities.map((a: any) => ({ at: a.at, kind: valueLabel(a.type), title: a.subject, sub: a.user_name })),
    ...tl.data.messages.map((m: any) => ({ at: m.at, kind: valueLabel(m.channel), title: m.subject ?? m.campaign_name ?? 'Message', sub: valueLabel(m.status) })),
    ...tl.data.forms.map((f: any) => ({ at: f.at, kind: 'Formulaire', title: f.form_name })),
    ...tl.data.meetings.map((m: any) => ({ at: m.at, kind: 'Rendez-vous', title: m.title, sub: valueLabel(m.status) })),
    ...tl.data.deals.map((d: any) => ({ at: d.at, kind: 'Opportunité', title: `${d.name} — ${money(d.value, d.currency)}`, sub: d.stage_name })),
  ].sort((a, b) => +new Date(b.at) - +new Date(a.at)) : [];

  const consent = async (channel: string, granted: boolean) => {
    try { await api(`/contacts/${id}/consent`, { body: { channel, granted, source: 'manuel (interface)' } }); toast('Consentement enregistré et horodaté.'); qc.invalidateQueries({ queryKey: ['contacts', id] }); }
    catch (e) { toast(e instanceof ApiError ? e.message : 'Erreur', 'error'); }
  };
  const convert = async () => {
    try { const d = await api<any>(`/contacts/${id}/convert`, { body: { name: dealName || `Opportunité — ${row.first_name ?? ''} ${row.last_name ?? ''}`.trim(), value: Number(dealValue) || 0 } }); toast('Opportunité créée.'); router.push(`/r/deals/${d.id}`); }
    catch (e) { toast(e instanceof ApiError ? e.message : 'Erreur', 'error'); }
  };
  return (<>
    <WhatsAppQuick id={id} row={row} />
    <Card>
      <Tabs value={tab} onChange={setTab} tabs={[{ key: 'timeline', label: 'Historique' }, { key: 'score', label: `Score ${row.score ?? 0}` }, { key: 'consent', label: 'Consentements' }, { key: 'loyalty', label: 'Fidélité' }, { key: 'pay', label: 'Paiement reçu' }, { key: 'deal', label: 'Convertir' }, { key: 'ai', label: 'Synthèse IA' }]} />
      {tab === 'timeline' && (tl.isLoading ? <div className="space-y-3">{[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-12" />)}</div>
        : !items.length ? <p className="text-sm text-muted">Aucune interaction enregistrée.</p>
        : <ol className="relative space-y-4 border-l border-line pl-5">{items.slice(0, 60).map((it, i) => (
          <li key={i}><span className="absolute -left-[5px] mt-1.5 size-2.5 rounded-full bg-ink" /><p className="text-xs text-muted">{dateTime(it.at)} · {it.kind}</p><p className="text-sm font-semibold">{it.title}</p>{it.sub && <p className="text-xs text-muted">{it.sub}</p>}</li>
        ))}</ol>)}
      {tab === 'timeline' && tl.data?.tasks?.length > 0 && <div className="mt-6"><h3 className="mb-2 text-sm">Tâches</h3><ul className="space-y-1 text-sm">{tl.data.tasks.map((t: any) => <li key={t.id} className="flex justify-between gap-2"><TaskCheck task={t} /><Badge value={t.priority ?? t.status} /></li>)}</ul></div>}
      {tab === 'score' && (score.isLoading ? <Skeleton className="h-24" /> : <div>
        <p className="mb-3 text-sm text-muted">Le score est explicable : chaque point provient d’une règle de scoring déclenchée par un événement.</p>
        <table className="w-full text-sm"><thead className="text-left text-muted"><tr><th className="py-1">Événement</th><th>Occurrences</th><th className="text-right">Points</th></tr></thead>
          <tbody>{(score.data?.breakdown ?? []).map((b: any) => <tr key={b.event_type} className="border-t border-line"><td className="py-2">{b.event_type}</td><td>{b.occurrences}</td><td className="text-right font-semibold">{b.points > 0 ? '+' : ''}{b.points}</td></tr>)}</tbody></table>
      </div>)}
      {tab === 'consent' && <div className="space-y-3">
        {['email', 'sms', 'whatsapp'].map((c) => <div key={c} className="flex items-center justify-between rounded-xl border border-line px-4 py-3 text-sm">
          <span>{valueLabel(c)} : <strong>{row[`${c}_consent`] ? 'accordé' : 'non accordé'}</strong></span>
          <span className="flex gap-2"><Button size="sm" variant="ghost" onClick={() => consent(c, true)}>Accorder</Button><Button size="sm" variant="ghost" onClick={() => consent(c, false)}>Retirer</Button></span></div>)}
        <h3 className="pt-2 text-sm">Preuves enregistrées</h3>
        <ul className="space-y-1 text-xs text-muted">{(tl.data?.consents ?? []).map((c: any, i: number) => <li key={i}>{dateTime(c.at)} — {valueLabel(c.channel)} {c.granted ? 'accordé' : 'retiré'} ({c.source})</li>)}</ul>
      </div>}
      {tab === 'deal' && <div className="space-y-3"><p className="text-sm text-muted">Crée une opportunité dans le pipeline par défaut, liée à ce contact et à son entreprise.</p>
        <Input placeholder="Nom de l’opportunité" value={dealName} onChange={(e) => setDealName(e.target.value)} />
        <Input type="number" placeholder="Valeur estimée (XOF)" value={dealValue} onChange={(e) => setDealValue(e.target.value)} />
        <Button onClick={convert}>Convertir en opportunité</Button></div>}
      {tab === 'loyalty' && <LoyaltyBox contactId={id} />}
      {tab === 'pay' && <ManualPaymentBox description={`Paiement de ${row.first_name ?? ''} ${row.last_name ?? ''}`.trim()} contactId={id} />}
      {tab === 'ai' && <AiBox feature="summarize_contact" contactId={id} prompt="Synthétise cette fiche et propose la prochaine action commerciale." label="Résumer la fiche" />}
    </Card>
  </>);
}
