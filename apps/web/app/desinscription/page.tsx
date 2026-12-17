'use client';
import { useEffect, useState } from 'react';

// Confirmation de désinscription (le lien de l'e-mail est traité par l'API, qui redirige ici).
export default function Desinscription() {
  const [ok, setOk] = useState<boolean | null>(null);
  useEffect(() => { setOk(new URLSearchParams(location.search).get('ok') === '1'); }, []);
  return <main className="mx-auto max-w-lg px-6 py-20">
    {ok === null ? null : ok ? <>
      <h1 className="text-3xl font-semibold">Désinscription confirmée</h1>
      <p className="mt-3 text-lg">Vous ne recevrez plus nos communications sur ce canal.</p>
    </> : <>
      <h1 className="text-3xl font-semibold">Lien invalide</h1>
      <p className="mt-3 text-lg">Ce lien de désinscription n’est pas valable. Répondez simplement à notre message pour être retiré(e) de nos envois.</p>
    </>}
    <p className="mt-8 text-sm text-muted">Kolo Brand Studio</p>
  </main>;
}
