'use client';
import { useEffect, useState } from 'react';
import { api, ApiError, setCsrf } from '@/lib/api';
import { Button, Input, Label } from '@/components/ui';
import { appHref } from '@/lib/site';

// Activation du compte d'un collaborateur invité (lien valable 7 jours, à usage unique).
export default function Invitation() {
  const [token, setToken] = useState(''); const [name, setName] = useState(''); const [password, setPassword] = useState(''); const [confirm, setConfirm] = useState('');
  const [err, setErr] = useState<string | null>(null); const [busy, setBusy] = useState(false);
  useEffect(() => { setToken(new URLSearchParams(location.search).get('token') ?? ''); }, []);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setErr(null);
    if (password !== confirm) { setErr('Les deux mots de passe ne sont pas identiques.'); return; }
    setBusy(true);
    try { const r = await api<any>('/auth/invite/accept', { body: { token, name, password } }); setCsrf(r.csrfToken); location.href = appHref('/'); }
    catch (e2) { setErr(e2 instanceof ApiError ? e2.message : 'Activation impossible'); } finally { setBusy(false); }
  };
  return <main className="flex min-h-dvh items-center justify-center p-6">
    <form onSubmit={submit} className="w-full max-w-sm space-y-4" noValidate>
      <p className="text-sm font-semibold">KOLO CRM</p>
      <h1 className="text-2xl">Activer mon compte</h1>
      <p className="text-sm text-muted">Vous avez été invité(e) à rejoindre l’espace de Kolo Brand Studio. Choisissez votre nom affiché et votre mot de passe.</p>
      {!token && <p className="rounded-xl bg-rose px-4 py-3 text-sm">Lien incomplet : ouvrez le lien reçu par e-mail en entier.</p>}
      {err && <p role="alert" className="rounded-xl bg-rose px-4 py-3 text-sm text-danger">{err}</p>}
      <label className="block"><Label>Nom et prénom</Label><Input autoComplete="name" required value={name} onChange={(e) => setName(e.target.value)} /></label>
      <label className="block"><Label hint="12 caractères min., majuscule, minuscule, chiffre">Mot de passe</Label><Input type="password" autoComplete="new-password" required value={password} onChange={(e) => setPassword(e.target.value)} /></label>
      <label className="block"><Label>Confirmer le mot de passe</Label><Input type="password" autoComplete="new-password" required value={confirm} onChange={(e) => setConfirm(e.target.value)} /></label>
      <Button disabled={busy || !token} className="w-full">{busy ? 'Activation…' : 'Activer mon compte'}</Button>
    </form>
  </main>;
}
