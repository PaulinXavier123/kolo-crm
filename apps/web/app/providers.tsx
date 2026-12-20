'use client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { BASE } from '@/lib/site';
import { ToastProvider } from '@/components/ui';

export default function Providers({ children }: { children: React.ReactNode }) {
  // Cache de requêtes partagé : une donnée = un appel, réutilisé par tous les composants (règle 3).
  const [client] = useState(() => new QueryClient({
    defaultOptions: { queries: { staleTime: 30_000, gcTime: 5 * 60_000, refetchOnWindowFocus: false, retry: (n, e: any) => n < 2 && !(e?.status >= 400 && e?.status < 500) } },
  }));
  // Application installable : enregistre le service worker (fichiers statiques en cache, pages hors connexion).
  useEffect(() => {
    if ('serviceWorker' in navigator && window.isSecureContext) navigator.serviceWorker.register(`${BASE}/sw.js`, { scope: `${BASE}/` }).catch(() => {});
  }, []);
  return <QueryClientProvider client={client}><ToastProvider>{children}</ToastProvider></QueryClientProvider>;
}
