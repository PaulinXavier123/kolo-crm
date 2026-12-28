'use client';
import { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { api, ApiError, setCsrf } from '@/lib/api';
import { Button, Input, Label } from '@/components/ui';
import { appHref } from '@/lib/site';

type Step = 'password' | 'mfa' | 'otp-request' | 'otp-verify' | 'forgot' | 'reset';

function LoginForm() {
  const sp = useSearchParams()!; const next = sp.get('next') || '/';
  const [step, setStep] = useState<Step>('password');
  const [email, setEmail] = useState(''); const [password, setPassword] = useState(''); const [code, setCode] = useState('');
  const [msg, setMsg] = useState<string | null>(null); const [err, setErr] = useState<string | null>(null); const [busy, setBusy] = useState(false);

  const done = (csrf: string) => { setCsrf(csrf); location.href = appHref(next.startsWith('/') && !next.startsWith('//') ? next : '/'); };
  const run = async (fn: () => Promise<void>) => { setBusy(true); setErr(null); try { await fn(); } catch (e) { setErr(e instanceof ApiError ? e.message : 'Connexion impossible'); } finally { setBusy(false); } };

  const submit = (e: React.FormEvent) => { e.preventDefault(); run(async () => {
    if (step === 'password') { const r = await api<any>('/auth/login', { body: { email, password } }); if (r.mfaRequired) { setStep('mfa'); setCode(''); } else done(r.csrfToken); }
    else if (step === 'mfa') { const r = await api<any>('/auth/mfa/verify', { body: { code } }); done(r.csrfToken); }
    else if (step === 'otp-request') { await api('/auth/otp/request', { body: { email } }); setStep('otp-verify'); setMsg('Si ce compte existe, un code à 6 chiffres vient d’être envoyé par e-mail.'); }
    else if (step === 'otp-verify') { const r = await api<any>('/auth/otp/verify', { body: { email, code } }); if (r.mfaRequired) { setStep('mfa'); setCode(''); } else done(r.csrfToken); }
    else if (step === 'forgot') { await api('/auth/password/forgot', { body: { email } }); setStep('reset'); setMsg('Si ce compte existe, un code de réinitialisation à 8 chiffres a été envoyé.'); }
    else if (step === 'reset') { await api('/auth/password/reset', { body: { email, code, password } }); setStep('password'); setPassword(''); setMsg('Mot de passe modifié. Connectez-vous.'); }
  }); };

  const titles: Record<Step, string> = { password: 'Connexion', mfa: 'Vérification en deux étapes', 'otp-request': 'Recevoir un code', 'otp-verify': 'Saisir le code', forgot: 'Mot de passe oublié', reset: 'Nouveau mot de passe' };
  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      <section className="relative flex flex-col justify-between overflow-hidden bg-ink p-8 text-white md:p-12">
        <div aria-hidden className="pointer-events-none absolute -right-24 -top-24 size-96 rounded-full bg-clay/40 blur-3xl" />
        <div aria-hidden className="pointer-events-none absolute -bottom-32 -left-16 size-80 rounded-full bg-sky/20 blur-3xl" />
        <p className="relative flex items-center gap-3 text-lg font-semibold"><span className="grid size-10 place-items-center rounded-xl bg-white"><img src={appHref('/brand/kolo-logo.svg')} alt="" width={30} height={30} className="size-7" /></span>KOLO <span className="-ml-2 text-clay">CRM</span></p>
        <div className="relative"><h1 className="max-w-md text-3xl leading-tight md:text-4xl">Toutes vos relations clients. Un seul espace.</h1>
          <p className="mt-4 max-w-md text-white/70">Contacts, ventes, campagnes, automatisations, service client et analyses : l’espace de pilotage de Kolo Brand Studio.</p></div>
        <p className="relative text-sm text-white/50">Kolo Brand Studio — Votre marque, visible et rentable.</p>
      </section>
      <section className="app-bg flex items-center justify-center p-6 md:p-12">
        <form onSubmit={submit} className="card-shadow w-full max-w-sm space-y-4 rounded-[20px] border border-line bg-white p-6 md:p-8" noValidate>
          <h2 className="text-2xl">{titles[step]}</h2>
          {msg && <p className="rounded-xl bg-sauge px-4 py-3 text-sm">{msg}</p>}
          {err && <p role="alert" className="rounded-xl bg-rose px-4 py-3 text-sm text-danger">{err}</p>}
          {step !== 'mfa' && <label className="block"><Label>Adresse e-mail</Label><Input type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>}
          {(step === 'password' || step === 'reset') && <label className="block"><Label hint={step === 'reset' ? '12 caractères min., majuscule, minuscule, chiffre' : undefined}>Mot de passe</Label><Input type="password" autoComplete={step === 'reset' ? 'new-password' : 'current-password'} required value={password} onChange={(e) => setPassword(e.target.value)} /></label>}
          {(step === 'mfa' || step === 'otp-verify' || step === 'reset') && <label className="block"><Label>{step === 'mfa' ? 'Code de votre application d’authentification' : 'Code reçu par e-mail'}</Label><Input inputMode="numeric" autoComplete="one-time-code" maxLength={step === 'reset' ? 8 : 6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} /></label>}
          <Button disabled={busy} className="w-full">{busy ? 'Vérification…' : step === 'otp-request' || step === 'forgot' ? 'Envoyer le code' : 'Continuer'}</Button>
          <div className="flex flex-col gap-2 pt-2 text-sm">
            {step === 'password' && <><button type="button" className="text-left underline underline-offset-4" onClick={() => { setStep('otp-request'); setMsg(null); }}>Se connecter avec un code par e-mail</button>
              <button type="button" className="text-left text-muted underline underline-offset-4" onClick={() => { setStep('forgot'); setMsg(null); }}>Mot de passe oublié ?</button></>}
            {step !== 'password' && <button type="button" className="text-left text-muted underline underline-offset-4" onClick={() => { setStep('password'); setMsg(null); setErr(null); }}>Revenir à la connexion par mot de passe</button>}
          </div>
          <p className="pt-4 text-xs text-muted">Accès réservé aux collaborateurs de Kolo Brand Studio. Les tentatives répétées sont bloquées 15 minutes.</p>
        </form>
      </section>
    </div>
  );
}
export default function LoginPage() { return <Suspense><LoginForm /></Suspense>; }
