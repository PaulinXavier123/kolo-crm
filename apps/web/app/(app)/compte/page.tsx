'use client';
import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api, ApiError } from '@/lib/api';
import { useMe } from '@/lib/hooks';
import { dateTime } from '@/lib/format';
import { Badge, Button, Card, Input, Label, PageHeader, Skeleton, useToast } from '@/components/ui';

export default function Account() {
  const { data: me } = useMe(); const qc = useQueryClient(); const toast = useToast();
  const sessions = useQuery({ queryKey: ['sessions'], queryFn: () => api<any[]>('/auth/sessions') });
  const [mfa, setMfa] = useState<any>(null); const [code, setCode] = useState(''); const [pw, setPw] = useState({ current: '', password: '' });
  const run = (fn: () => Promise<void>) => fn().catch((e) => toast(e instanceof ApiError ? e.message : 'Erreur', 'error'));
  return <div className="max-w-3xl space-y-6">
    <PageHeader title="Mon compte et sécurité" subtitle={`${me?.name} · ${me?.email} · ${me?.role_name}`} />
    <Card title="Double authentification (MFA)" action={me?.mfa_enabled ? <Badge t="sauge">Activée</Badge> : <Badge t="rose">Désactivée</Badge>}>
      {me?.mfa_enabled ? <p className="text-sm text-muted">Un code de votre application d’authentification est demandé à chaque connexion.</p> : !mfa ?
        <Button onClick={() => run(async () => setMfa(await api('/auth/mfa/setup', { method: 'POST' })))}>Activer la double authentification</Button> :
        <div className="space-y-3 text-sm"><p>1. Dans Google Authenticator, Microsoft Authenticator ou 1Password, ajoutez un compte avec cette clé :</p><code className="block break-all rounded-xl bg-mist p-3">{mfa.secret}</code>
          <p className="text-xs text-muted">ou l’URI : <span className="break-all">{mfa.otpauth}</span></p><p>2. Saisissez le code à 6 chiffres affiché :</p>
          <div className="flex gap-2"><Input className="w-40" inputMode="numeric" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} /><Button onClick={() => run(async () => { await api('/auth/mfa/enable', { body: { code } }); qc.invalidateQueries({ queryKey: ['me'] }); setMfa(null); toast('Double authentification activée.'); })}>Confirmer</Button></div></div>}
      <p className="mt-4 text-xs text-muted">Passkeys (WebAuthn) : prévues dans la feuille de route, non activées dans cette version.</p>
    </Card>
    <Card title="Mot de passe"><div className="grid gap-3 sm:grid-cols-2"><label><Label>Actuel</Label><Input type="password" autoComplete="current-password" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} /></label>
      <label><Label hint="12 caractères min.">Nouveau</Label><Input type="password" autoComplete="new-password" value={pw.password} onChange={(e) => setPw({ ...pw, password: e.target.value })} /></label></div>
      <Button className="mt-3" onClick={() => run(async () => { await api('/auth/password/change', { body: pw }); setPw({ current: '', password: '' }); toast('Mot de passe modifié : vos autres sessions ont été déconnectées.'); qc.invalidateQueries({ queryKey: ['sessions'] }); })}>Modifier</Button></Card>
    <Card title="Sessions actives">{sessions.isLoading ? <Skeleton className="h-20" /> : <ul className="divide-y divide-line text-sm">{sessions.data!.map((s) => <li key={s.id} className="flex items-center justify-between gap-3 py-2.5">
      <span className="min-w-0"><span className="block truncate">{s.user_agent}</span><span className="text-xs text-muted">{s.ip} · active {dateTime(s.last_seen_at)} · expire {dateTime(s.expires_at)}</span></span>
      {s.current ? <Badge t="sauge">Cette session</Badge> : <Button size="sm" variant="danger" onClick={() => run(async () => { await api(`/auth/sessions/${s.id}`, { method: 'DELETE' }); qc.invalidateQueries({ queryKey: ['sessions'] }); toast('Session révoquée.'); })}>Révoquer</Button>}</li>)}</ul>}</Card>
  </div>;
}
