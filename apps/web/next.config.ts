import path from 'node:path';
import type { NextConfig } from 'next';

// Deux façons d'héberger KOLO CRM :
//  - Vercel (variable VERCEL définie pendant le build, ou KOLO_PLATFORM=vercel) : le moteur (apps/api) tourne dans
//    la fonction pages/api/[[...path]].ts, sur le même domaine que l'interface ;
//  - serveur (Docker, VPS) : l'API Fastify est un processus à part ; Next réécrit /api, /public, /t, /u, /p vers elle.
const onVercel = process.env.KOLO_PLATFORM ? process.env.KOLO_PLATFORM === 'vercel' : !!process.env.VERCEL;
//  - statique (KOLO_PLATFORM=static) : interface exportée en fichiers (GitHub Pages), API sur un autre domaine (Supabase),
//    voir NEXT_PUBLIC_API_BASE et NEXT_PUBLIC_BASE_PATH, et scripts/build-static.mjs.
const isStatic = process.env.KOLO_PLATFORM === 'static';
const API = process.env.API_INTERNAL_URL ?? 'http://localhost:4000';
const ROOT = path.join(__dirname, '..', '..');
const PUBLIC_PREFIXES = ['/public', '/t', '/u', '/p'];

// Modules du moteur exécutés tels quels par Node (modules natifs, chargements dynamiques) plutôt que regroupés.
const ENGINE_PACKAGES = [
  'fastify', '@fastify/cookie', '@fastify/helmet', '@fastify/rate-limit', '@fastify/compress', '@fastify/multipart',
  '@fastify/swagger', '@fastify/swagger-ui', 'pg', 'argon2', 'bullmq', 'ioredis', 'exceljs', 'nodemailer', '@anthropic-ai/sdk',
];

const staticConfig: NextConfig = {
  output: 'export',
  basePath: process.env.NEXT_PUBLIC_BASE_PATH || undefined,
  trailingSlash: true,
  poweredByHeader: false,
  reactStrictMode: true,
  images: { unoptimized: true },
  outputFileTracingRoot: ROOT,
  turbopack: { root: ROOT },
};

const config: NextConfig = isStatic ? staticConfig : {
  output: onVercel ? undefined : 'standalone',
  poweredByHeader: false,
  reactStrictMode: true,
  outputFileTracingRoot: ROOT,
  turbopack: { root: ROOT },
  // Le moteur (paquet de l'espace de travail @kolo/api, en TypeScript) est compilé avec l'interface.
  transpilePackages: ['@kolo/api'],
  serverExternalPackages: ENGINE_PACKAGES,
  // Le moteur écrit ses imports en « .js » (ESM Node) : webpack les relie aux fichiers « .ts ».
  webpack: (cfg) => {
    cfg.resolve.extensionAlias = { ...(cfg.resolve.extensionAlias ?? {}), '.js': ['.ts', '.tsx', '.js'] };
    return cfg;
  },
  async rewrites() {
    if (onVercel) {
      return [...PUBLIC_PREFIXES.map((p) => ({ source: `${p}/:path*`, destination: `/api/__kolo${p}/:path*` })),
        { source: '/health', destination: '/api/__kolo/health' }, { source: '/ready', destination: '/api/__kolo/ready' }];
    }
    // beforeFiles : l'API externe passe avant la passerelle pages/api (inutilisée hors Vercel).
    return { beforeFiles: ['/api', ...PUBLIC_PREFIXES].map((p) => ({ source: `${p}/:path*`, destination: `${API}${p}/:path*` })), afterFiles: [], fallback: [] };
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
