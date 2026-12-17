import type { Metadata, Viewport } from 'next';
// Règle 29 : police Outfit auto-hébergée (paquet @fontsource), deux graisses seulement, fichiers WOFF2.
import '@fontsource/outfit/latin-400.css';
import '@fontsource/outfit/latin-600.css';
import './globals.css';
import Providers from './providers';

export const metadata: Metadata = {
  title: { default: 'KOLO CRM', template: '%s · KOLO CRM' },
  description: 'KOLO CRM — Toutes vos relations clients. Un seul espace.',
  robots: { index: false, follow: false },
};
export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#0A0A0A' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <body className="min-h-dvh antialiased"><Providers>{children}</Providers></body>
    </html>
  );
}
