'use client';
import { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { api, ApiError, setCsrf } from '@/lib/api';
import { Button, Input, Label, WordReveal } from '@/components/ui';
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
    <div className="min-h-dvh p-0 md:p-4">
     <div className="kpage grid min-h-dvh overflow-clip md:min-h-[calc(100dvh-32px)] md:rounded-[30px] lg:grid-cols-[1.05fr_1fr]">
      <section className="relative flex flex-col justify-between overflow-hidden bg-[radial-gradient(70%_80%_at_80%_70%,#e4e8f6_0,transparent_78%)] p-8 md:p-14">
        <p className="fade-in flex items-center gap-2.5"><img src={appHref('/brand/kolo-logo.svg')} alt="" width={36} height={36} className="size-9" /><span className="text-[25px] font-semibold tracking-[-0.03em]">kolo</span><span className="text-[11px] font-medium uppercase tracking-[0.14em] text-green">CRM</span></p>
        <div className="relative z-10 py-10"><h1 className="max-w-xl text-[44px] leading-none md:text-[72px]"><WordReveal text="Toutes vos relations clients. Un seul espace." /></h1>
          <p className="fade-in mt-6 max-w-md text-[17px] text-muted [animation-delay:.5s]">Contacts, ventes, campagnes, automatisations, service client et analyses : l’espace de pilotage de Kolo Brand Studio.</p></div>
        <div aria-hidden className="pointer-events-none absolute inset-0">
          <div className="flo absolute z-10 hidden items-center gap-3 rounded-[18px] bg-fr py-2.5 pl-2.5 pr-4 text-[15px] font-medium shadow-[0_18px_36px_-14px_rgba(23,24,28,.4)] md:flex" style={{ left: '56%', top: '13%', ['--f' as any]: '6s', animationDelay: '0s' }}><i className="grid size-10 place-items-center rounded-xl bg-sauge"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M16 19v-1a4 4 0 0 0-8 0v1M12 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6" /></svg></i>Nouveau prospect</div>
          <div className="flo absolute z-10 hidden items-center gap-3 rounded-[18px] bg-fr py-2.5 pl-2.5 pr-4 text-[15px] font-medium shadow-[0_18px_36px_-14px_rgba(23,24,28,.4)] md:flex" style={{ left: '64%', top: '70%', ['--f' as any]: '7s', animationDelay: '-2s' }}><i className="grid size-10 place-items-center rounded-xl bg-lavande"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M22 3L2 11l7 3 3 7zM9 14l13-11" /></svg></i>Campagne envoyée</div>
          <div className="flo absolute z-10 hidden items-center gap-3 rounded-[18px] bg-fr py-2.5 pl-2.5 pr-4 text-[15px] font-medium shadow-[0_18px_36px_-14px_rgba(23,24,28,.4)] md:flex" style={{ left: '44%', top: '79%', ['--f' as any]: '5.5s', animationDelay: '-1s' }}><i className="grid size-10 place-items-center rounded-xl bg-rose"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M8 3v3M16 3v3M4 8h16M5 5h14v15H5z" /></svg></i>Rendez-vous confirmé</div>
        </div>
        <p className="fade-in relative text-sm text-muted [animation-delay:.7s]">Kolo Brand Studio · Votre marque, visible et rentable.</p>
      </section>
      <section className="flex items-center justify-center bg-lavande p-6 md:p-12">
        <form onSubmit={submit} className="pop-in w-full max-w-sm space-y-4 rounded-[28px] bg-fr p-7 shadow-[0_34px_80px_-30px_rgba(23,24,28,.35)] md:p-9 [animation-delay:.2s]" noValidate>
          <h2 className="text-[28px] font-extrabold tracking-[-0.03em]">{titles[step]}</h2>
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
    </div>
  );
}
export default function LoginPage() { return <Suspense><LoginForm /></Suspense>; }
