// Export statique de l'interface pour GitHub Pages (API sur Supabase).
// Usage : node scripts/build-static.mjs   → dossier out/ prêt à publier.
// La passerelle pages/api (hébergement Vercel) est mise de côté pendant l'export, puis remise en place.
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const web = path.resolve(import.meta.dirname, '..');
const env = {
  ...process.env,
  KOLO_PLATFORM: 'static',
  NEXT_PUBLIC_BASE_PATH: process.env.NEXT_PUBLIC_BASE_PATH ?? '/kolo-crm',
  NEXT_PUBLIC_API_BASE: process.env.NEXT_PUBLIC_API_BASE ?? 'https://mhucajlqxtjscztbzfuq.supabase.co/functions/v1/kolo',
};
const pages = path.join(web, 'pages'), aside = path.join(web, '.pages-vercel');
fs.renameSync(pages, aside);
try {
  fs.rmSync(path.join(web, 'out'), { recursive: true, force: true });
  execSync('npx next build --webpack', { cwd: web, env, stdio: 'inherit' });
} finally { fs.renameSync(aside, pages); }
const { finish } = await import('./static-fallback.mjs');
finish(path.join(web, 'out'), env.NEXT_PUBLIC_BASE_PATH);
