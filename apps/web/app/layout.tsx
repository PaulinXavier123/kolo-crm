import type { Metadata, Viewport } from 'next';
// Règle 29 : police Outfit auto-hébergée (paquet @fontsource), fichiers WOFF2 : 400 texte, 600 libellés, 800 grands titres.
import '@fontsource/outfit/latin-400.css';
import '@fontsource/outfit/latin-600.css';
import '@fontsource/outfit/latin-800.css'; // grands titres et chiffres, comme sur kolobrandstudio.com
import './globals.css';
import Providers from './providers';
import { BASE } from '@/lib/site';

export const metadata: Metadata = {
  title: { default: 'KOLO CRM', template: '%s · KOLO CRM' },
  description: 'KOLO CRM — Toutes vos relations clients. Un seul espace.',
  robots: { index: false, follow: false },
  // Application installable (Android, ordinateur) : manifeste, icônes, mode plein écran.
  manifest: `${BASE}/manifest.webmanifest`,
  icons: { icon: [{ url: `${BASE}/icons/favicon-32.png`, sizes: '32x32' }, { url: `${BASE}/icons/icon-192.png`, sizes: '192x192' }], apple: `${BASE}/icons/apple-touch-icon.png` },
  appleWebApp: { capable: true, title: 'Kolo CRM', statusBarStyle: 'black' },
  applicationName: 'Kolo CRM',
};
export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#E4E8F6' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <body className="min-h-dvh antialiased"><Providers>{children}</Providers></body>
    </html>
  );
}
