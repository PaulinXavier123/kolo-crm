'use client';
import { useEffect, useState } from 'react';

// Confirmation après l'envoi d'un formulaire public (message défini dans le formulaire, affiché comme texte).
export default function Merci() {
  const [msg, setMsg] = useState('');
  useEffect(() => { setMsg(new URLSearchParams(location.search).get('m') ?? ''); }, []);
  return <main className="mx-auto max-w-lg px-6 py-20">
    <h1 className="text-3xl font-semibold">Merci !</h1>
    <p className="mt-3 text-lg">{msg || 'Votre demande a bien été envoyée. Nous revenons vers vous très vite.'}</p>
    <p className="mt-8 text-sm text-muted">Kolo Brand Studio</p>
  </main>;
}
