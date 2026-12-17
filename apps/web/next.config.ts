import type { NextConfig } from 'next';

// L'API Fastify est servie derrière le même domaine (pas de CORS, cookies SameSite=Strict).
// En production, Nginx route /api, /public, /t, /u, /p directement vers l'API ; en développement, Next réécrit.
const API = process.env.API_INTERNAL_URL ?? 'http://localhost:4000';
if (process.env.NETLIFY && !process.env.API_INTERNAL_URL) {
  throw new Error('API_INTERNAL_URL manquante : indiquez l’URL publique de l’API (ex. https://kolo-api.onrender.com) dans les variables du site Netlify.');
}

const config: NextConfig = {
  // Docker : sortie autonome. Netlify (variable NETLIFY définie pendant le build) utilise son propre runtime Next.js.
  output: process.env.NETLIFY ? undefined : 'standalone',
  poweredByHeader: false,
  reactStrictMode: true,
  async rewrites() {
    return ['/api/:path*', '/public/:path*', '/t/:path*', '/u/:path*', '/p/:path*'].map((source) => ({
      source, destination: `${API}${source.replace('/:path*', '')}/:path*`,
    }));
  },
  async headers() {
    return [{
      source: '/:path*',
      headers: [
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'X-Frame-Options', value: 'DENY' },
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
      ],
    }];
  },
};
export default config;
