'use client';
import { useEffect, useState } from 'react';
import { useRouteParams } from '@/lib/route';
import { apiUrl } from '@/lib/site';

// Landing page publique : le HTML produit par l'API est affiché dans un cadre isolé (sans accès à la session du CRM).
// Les liens et l'envoi du formulaire ouvrent la page entière (base target="_top").
// Boutons « Je demande… » (liens #form) : défilement jusqu'au formulaire et curseur dans le premier champ.
// Sans ce script, un lien #form dans un cadre srcdoc renverrait vers l'adresse du CRM au lieu de descendre dans la page.
const SCROLL = `document.addEventListener('click',function(e){var a=e.target.closest&&e.target.closest('a[href^="#"]');if(!a)return;e.preventDefault();var t=document.getElementById(a.getAttribute('href').slice(1)||'form');if(!t)return;t.scrollIntoView({behavior:'smooth',block:'start'});var i=t.querySelector('input:not([tabindex="-1"]),select');if(i)setTimeout(function(){i.focus({preventScroll:true})},600)});`;

export default function PublicPage() {
  const { slug } = useRouteParams<{ slug: string }>('/p/[slug]');
  const [page, setPage] = useState<{ title: string; html: string } | null>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    if (!slug || slug === '_') return;
    // Provenance du lien (?utm_source=facebook ou ?src=facebook) : transmise au formulaire pour savoir quel réseau rapporte.
    const sp = new URLSearchParams(window.location.search); const src = sp.get('utm_source') ?? sp.get('src');
    fetch(apiUrl(`/public/pages/${encodeURIComponent(slug)}${src ? `?src=${encodeURIComponent(src)}` : ''}`))
      .then(async (r) => (r.ok ? setPage(await r.json()) : setErr('Cette page n’existe pas ou n’est plus publiée.')))
      .catch(() => setErr('Service momentanément indisponible. Réessayez dans un instant.'));
  }, [slug]);
  useEffect(() => { if (page?.title) document.title = page.title; }, [page]);
  if (err) return <main className="mx-auto max-w-lg p-10"><h1 className="text-2xl font-semibold">Page introuvable</h1><p className="mt-2 text-muted">{err}</p></main>;
  if (!page) return <main className="mx-auto max-w-5xl animate-pulse p-10"><div className="h-10 w-2/3 rounded-lg bg-mist" /><div className="mt-6 h-64 rounded-2xl bg-mist" /></main>;
  const html = page.html.replace(/<head>/i, `<head><base target="_top"><script>${SCROLL}</script>`);
  // allow-scripts sans allow-same-origin : le script reste isolé (origine opaque), sans accès à la session du CRM.
  return <iframe title={page.title} srcDoc={html} sandbox="allow-scripts allow-forms allow-popups allow-top-navigation-by-user-activation" className="fixed inset-0 h-full w-full border-0" />;
}
