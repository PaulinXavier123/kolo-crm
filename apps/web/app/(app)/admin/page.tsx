'use client';
import WebVitalsReport from '@/components/WebVitalsReport';
import Link from 'next/link';
import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api, ApiError } from '@/lib/api';
import { useMe } from '@/lib/hooks';
import { dateTime, num } from '@/lib/format';
import { valueLabel } from '@/lib/labels';
import { Badge, Button, Card, Drawer, Input, Label, PageHeader, Select, Skeleton, Stat, Tabs, TableSkeleton, useToast } from '@/components/ui';

const MOD: Record<string, string> = { crm: 'CRM', sales: 'Ventes', marketing: 'Marketing', automation: 'Automatisations', conversations: 'Conversations', support: 'Service client', ecommerce: 'E-commerce', payments: 'Paiements', loyalty: 'Fidélisation', data: 'Données', analytics: 'Analytics', integrations: 'Intégrations', admin: 'Administration', ai: 'IA' };
const ACT: Record<string, string> = { read: 'Lire', create: 'Créer', update: 'Modifier', delete: 'Supprimer', export: 'Exporter' };

export default function Admin() {
  const [tab, setTab] = useState('users'); const qc = useQueryClient(); const toast = useToast(); const { data: me } = useMe();
  const users = useQuery({ queryKey: ['users'], enabled: tab === 'users', queryFn: () => api<any[]>('/users') });
  const roles = useQuery({ queryKey: ['roles'], queryFn: () => api<any>('/roles') });
  const [before, setBefore] = useState<number | undefined>(); const audit = useQuery({ queryKey: ['audit', before], enabled: tab === 'audit', queryFn: () => api<any[]>(`/audit-logs${before ? `?before=${before}` : ''}`) });
  const settings = useQuery({ queryKey: ['settings'], enabled: tab === 'settings', queryFn: () => api<any>('/settings') });
  const health = useQuery({ queryKey: ['health'], enabled: tab === 'health' || tab === 'backups', refetchInterval: 10_000, queryFn: () => api<any>('/system/health') });
  const deps = useQuery({ queryKey: ['deps'], enabled: tab === 'deps', queryFn: () => api<any>('/system/dependencies') });
  const [invite, setInvite] = useState<{ email: string; name: string; roleId: string } | null>(null); const [link, setLink] = useState<string | null>(null);
  const [role, setRole] = useState<{ id?: string; name: string; permissions: string[] } | null>(null); const [s, setS] = useState<any>(null);
  const run = (fn: () => Promise<void>) => fn().catch((e) => toast(e instanceof ApiError ? e.message : 'Erreur', 'error'));
  const roleIdOf = (key: string) => roles.data?.roles.find((r: any) => r.key === key)?.id;

  return <div>
    <PageHeader title="Administration" subtitle="Utilisateurs sans facturation par siège, rôles et permissions vérifiés côté serveur, journal d’audit inaltérable, supervision et sauvegardes." />
    <Tabs value={tab} onChange={setTab} tabs={[{ key: 'users', label: 'Utilisateurs' }, { key: 'roles', label: 'Rôles et permissions' }, { key: 'audit', label: 'Journal d’audit' }, { key: 'settings', label: 'Paramètres' }, { key: 'health', label: 'Supervision' }, { key: 'vitals', label: 'Vitesse réelle' }, { key: 'backups', label: 'Sauvegardes' }, { key: 'deps', label: 'Dépendances et coûts' }]} />

    {tab === 'users' && <Card title="Utilisateurs" action={<div className="flex gap-2"><Link href="/r/teams"><Button size="sm" variant="ghost">Équipes</Button></Link><Button size="sm" onClick={() => { setLink(null); setInvite({ email: '', name: '', roleId: roleIdOf('collaborator') ?? '' }); }}>Inviter</Button></div>}>
      {users.isLoading ? <TableSkeleton cols={5} /> : <div className="overflow-x-auto"><table className="w-full text-sm"><thead className="text-left text-xs uppercase text-muted"><tr><th className="py-2">Nom</th><th>Rôle</th><th>Statut</th><th>MFA</th><th>Dernière connexion</th><th /></tr></thead>
        <tbody>{users.data!.map((u) => <tr key={u.id} className="border-t border-line"><td className="py-2.5"><strong>{u.name}</strong><br /><span className="text-xs text-muted">{u.email}</span></td>
          <td><Select className="h-8 w-48 text-xs" value={roleIdOf(u.role) ?? ''} disabled={u.id === me?.id} onChange={(e) => run(async () => { await api(`/users/${u.id}`, { method: 'PATCH', body: { roleId: e.target.value } }); qc.invalidateQueries({ queryKey: ['users'] }); toast('Rôle modifié (journalisé).'); })}>{roles.data?.roles.map((r: any) => <option key={r.id} value={r.id}>{r.name}</option>)}</Select></td>
          <td><Badge value={u.status} /></td><td>{u.mfa_enabled ? <Badge t="sauge">Activée</Badge> : <Badge t="mist">Non</Badge>}</td><td className="text-muted">{dateTime(u.last_login_at)}</td>
          <td className="text-right">{u.id !== me?.id && <span className="flex justify-end gap-2">
            <Button size="sm" variant="ghost" onClick={() => run(async () => { await api(`/users/${u.id}`, { method: 'PATCH', body: { status: u.status === 'disabled' ? 'active' : 'disabled' } }); qc.invalidateQueries({ queryKey: ['users'] }); })}>{u.status === 'disabled' ? 'Réactiver' : 'Désactiver'}</Button>
            <Button size="sm" variant="danger" onClick={() => confirm(`Supprimer ${u.name} ? Le compte est anonymisé, l’historique métier est conservé.`) && run(async () => { await api(`/users/${u.id}`, { method: 'DELETE' }); qc.invalidateQueries({ queryKey: ['users'] }); })}>Supprimer</Button></span>}</td></tr>)}</tbody></table></div>}
    </Card>}

    {tab === 'roles' && <Card title="Rôles" action={<Button size="sm" onClick={() => setRole({ name: 'Nouveau rôle', permissions: ['crm:read'] })}>Créer un rôle</Button>}>
      {roles.isLoading ? <Skeleton className="h-40" /> : <ul className="divide-y divide-line text-sm">{roles.data.roles.map((r: any) => <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
        <span><strong>{r.name}</strong> {r.is_system && <Badge t="mist">Système</Badge>}<br /><span className="text-xs text-muted">{r.permissions.includes('*') ? 'Tous les droits' : `${r.permissions.length} permissions`} · {r.users} utilisateur(s)</span></span>
        {r.key !== 'owner' && <Button size="sm" variant="ghost" onClick={() => setRole({ id: r.id, name: r.name, permissions: r.permissions })}>Modifier les droits</Button>}</li>)}</ul>}
    </Card>}

    {tab === 'audit' && <Card title="Journal d’audit" action={<Button size="sm" variant="soft" onClick={() => run(async () => { const r = await api<any>('/audit-logs/verify'); toast(r.ok ? `Chaîne intègre : ${r.checked} entrées vérifiées.` : `ALTÉRATION détectée à l’entrée ${r.brokenAt}`, r.ok ? 'ok' : 'error'); })}>Vérifier l’intégrité</Button>}>
      <p className="mb-3 text-xs text-muted">Chaque entrée est chaînée à la précédente par empreinte SHA-256 ; la base refuse toute modification ou suppression.</p>
      {audit.isLoading ? <TableSkeleton cols={4} /> : <><table className="w-full text-sm"><tbody>{audit.data!.map((a) => <tr key={a.id} className="border-t border-line"><td className="py-2 text-muted">{dateTime(a.created_at)}</td><td className="font-semibold">{a.action}</td><td>{a.actor_name ?? a.actor_type}</td><td className="text-muted">{a.entity ?? ''}</td><td className="text-xs text-muted">{a.ip}</td></tr>)}</tbody></table>
        {audit.data!.length === 50 && <Button className="mt-3" size="sm" variant="ghost" onClick={() => setBefore(audit.data![audit.data!.length - 1].id)}>Plus ancien</Button>}</>}
    </Card>}

    {tab === 'settings' && (settings.isLoading ? <Skeleton className="h-64" /> : <Card title="Organisation">{(() => { const v = s ?? settings.data; return <div className="grid max-w-2xl gap-4 sm:grid-cols-2">
      {[['name', 'Nom'], ['legal_name', 'Raison sociale'], ['timezone', 'Fuseau horaire'], ['currency', 'Devise (ISO)'], ['locale', 'Langue']].map(([k, l]) => <label key={k}><Label>{l}</Label><Input value={v[k] ?? ''} onChange={(e) => setS({ ...v, [k]: e.target.value })} /></label>)}
      <label className="flex items-center gap-2 pt-6 text-sm"><input type="checkbox" className="accent-ink" checked={!!v.ai_enabled} onChange={(e) => setS({ ...v, ai_enabled: e.target.checked })} />Fonctions IA activées</label>
      <div className="sm:col-span-2"><Button onClick={() => run(async () => { const { name, legal_name, timezone, currency, locale, ai_enabled } = v; await api('/settings', { method: 'PATCH', body: { name, legal_name, timezone, currency, locale, ai_enabled } }); qc.invalidateQueries(); toast('Paramètres enregistrés.'); })}>Enregistrer</Button></div></div>; })()}</Card>)}

    {tab === 'vitals' && <WebVitalsReport />}
    {tab === 'health' && (health.isLoading ? <Skeleton className="h-64" /> : <div className="space-y-6"><div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
      <Stat label="Latence base" value={`${health.data.dbLatencyMs} ms`} hint={`Taille ${health.data.dbSize}`} /><Stat label="Redis" value={health.data.redis === 'PONG' ? 'Opérationnel' : health.data.redis === 'non utilisé' ? 'Non utilisé' : 'Erreur'} />
      <Stat label="Connexions (pool)" value={`${health.data.pool.total - health.data.pool.idle} / ${health.data.pool.total}`} hint={`${health.data.pool.waiting} en attente`} /><Stat label="Disque libre" value={`${health.data.disk?.freeGb ?? '—'} Go`} hint={`Mémoire API ${health.data.memoryMb} Mo · ${Math.round(health.data.uptimeSec / 60)} min`} /></div>
      <Card title="Files de tâches"><table className="w-full text-sm"><thead className="text-left text-muted"><tr><th className="py-1">File</th><th>En attente</th><th>Actives</th><th>Différées</th><th>Échecs</th><th>Terminées</th></tr></thead>
        <tbody>{Object.entries(health.data.queues).map(([k, v]: any) => <tr key={k} className="border-t border-line"><td className="py-2 font-semibold">{k}</td><td>{v.waiting}</td><td>{v.active}</td><td>{v.delayed}</td><td className={v.failed ? 'text-danger' : ''}>{v.failed}</td><td>{num(v.completed)}</td></tr>)}</tbody></table></Card></div>)}

    {tab === 'backups' && health.data?.platform === 'vercel' && <Card title="Sauvegardes">
      <p className="text-sm text-muted">Hébergement Vercel : la base PostgreSQL est chez Neon, qui conserve l’historique des modifications et permet de restaurer la base à une minute précise (durée de l’historique selon l’offre Neon). Restauration : console Neon → Restore. Copie hors site supplémentaire : voir docs/SAUVEGARDE.md.</p></Card>}
    {tab === 'backups' && health.data?.platform !== 'vercel' && <Card title="Sauvegardes chiffrées" action={<Button size="sm" onClick={() => run(async () => { await api('/system/backups', { method: 'POST' }); toast('Sauvegarde lancée en arrière-plan.'); setTimeout(() => qc.invalidateQueries({ queryKey: ['health'] }), 4000); })}>Sauvegarder maintenant</Button>}>
      <p className="mb-3 text-sm text-muted">Automatiques toutes les 15 minutes par défaut (réglable avec BACKUP_CRON), pg_dump chiffré AES-256-GCM. Copie hors site et restauration : voir docs/SAUVEGARDE.md.</p>
      {health.isLoading ? <Skeleton className="h-24" /> : !health.data.backups.length ? <p className="text-sm text-muted">Aucune sauvegarde pour l’instant.</p> :
        <table className="w-full text-sm"><tbody>{health.data.backups.map((b: any) => <tr key={b.file_name} className="border-t border-line"><td className="py-2 font-mono text-xs">{b.file_name}</td><td>{Math.round(Number(b.size) / 1024)} Ko</td><td><Badge value={b.status} /></td><td className="text-muted">{dateTime(b.created_at)}</td></tr>)}</tbody></table>}
    </Card>}

    {tab === 'deps' && (deps.isLoading ? <Skeleton className="h-64" /> : <div className="grid gap-6 lg:grid-cols-2">
      <Card title="Licence"><p className="text-sm">{deps.data.licence}</p></Card>
      <Card title="Infrastructure"><ul className="space-y-2 text-sm">{deps.data.infrastructure.map((i: any) => <li key={i.name} className="flex justify-between gap-3"><span>{i.name}</span><span className="text-muted">{i.cost}</span></li>)}</ul></Card>
      <Card title="Messages envoyés ce mois-ci"><ul className="space-y-2 text-sm">{deps.data.messagingThisMonth.map((m: any) => <li key={m.channel + m.provider} className="flex justify-between"><span>{valueLabel(m.channel)} via {m.provider}</span><strong>{num(m.n)}</strong></li>)}</ul></Card>
      <Card title="IA ce mois-ci"><p className="text-sm">{num(deps.data.aiThisMonth.calls)} appels · {num(deps.data.aiThisMonth.chars)} caractères transmis</p></Card></div>)}

    <Drawer open={!!invite} onClose={() => setInvite(null)} title="Inviter un collaborateur">{invite && <div className="space-y-4">
      <label className="block"><Label>Nom</Label><Input value={invite.name} onChange={(e) => setInvite({ ...invite, name: e.target.value })} /></label>
      <label className="block"><Label>E-mail professionnel</Label><Input type="email" value={invite.email} onChange={(e) => setInvite({ ...invite, email: e.target.value })} /></label>
      <label className="block"><Label>Rôle</Label><Select value={invite.roleId} onChange={(e) => setInvite({ ...invite, roleId: e.target.value })}>{roles.data?.roles.map((r: any) => <option key={r.id} value={r.id}>{r.name}</option>)}</Select></label>
      <Button onClick={() => run(async () => { const r = await api<any>('/users/invite', { body: invite }); setLink(r.inviteLink ?? null); qc.invalidateQueries({ queryKey: ['users'] }); toast(r.emailSent ? 'Invitation envoyée par e-mail (lien valable 7 jours).' : `E-mail non envoyé (${r.emailError}). Copiez le lien ci-dessous et envoyez-le vous-même.`, r.emailSent ? 'ok' : 'error'); })}>Envoyer l’invitation</Button>
      {link && <div className="rounded-xl bg-lavande p-3 text-xs"><p className="font-semibold">Lien d’activation personnel (valable 7 jours, à ne transmettre qu’à cette personne)</p><code className="mt-1 block break-all">{link}</code>
        <div className="mt-2 flex flex-wrap gap-2"><Button size="sm" variant="ghost" onClick={() => navigator.clipboard.writeText(link).then(() => toast('Copié.'))}>Copier</Button>
          <a className="inline-flex h-8 items-center rounded-full border border-line bg-white px-3 text-sm" target="_blank" rel="noopener" href={`https://wa.me/?text=${encodeURIComponent(`Bonjour, voici votre lien pour activer votre compte KOLO CRM (valable 7 jours) : ${link}`)}`}>Envoyer par WhatsApp</a></div></div>}</div>}</Drawer>

    <Drawer wide open={!!role} onClose={() => setRole(null)} title={role?.id ? 'Modifier le rôle' : 'Nouveau rôle'}>{role && roles.data && <div className="space-y-4">
      <label className="block"><Label>Nom</Label><Input value={role.name} onChange={(e) => setRole({ ...role, name: e.target.value })} /></label>
      <div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr><th className="py-1 text-left">Module</th>{roles.data.actions.map((a: string) => <th key={a} className="px-2 text-center text-xs">{ACT[a] ?? a}</th>)}</tr></thead>
        <tbody>{roles.data.modules.map((m: string) => <tr key={m} className="border-t border-line"><td className="py-2">{MOD[m] ?? m}</td>{roles.data.actions.map((a: string) => { const p = `${m}:${a}`; return <td key={a} className="text-center"><input type="checkbox" className="accent-ink" aria-label={`${MOD[m]} ${ACT[a]}`} checked={role.permissions.includes(p)} onChange={(e) => setRole({ ...role, permissions: e.target.checked ? [...role.permissions, p] : role.permissions.filter((x) => x !== p) })} /></td>; })}</tr>)}</tbody></table></div>
      <Button onClick={() => run(async () => { if (role.id) await api(`/roles/${role.id}`, { method: 'PATCH', body: { name: role.name, permissions: role.permissions } }); else await api('/roles', { body: role }); qc.invalidateQueries({ queryKey: ['roles'] }); setRole(null); toast('Rôle enregistré (journalisé).'); })}>Enregistrer</Button></div>}</Drawer>
  </div>;
}
