// Construit dist-edge/kolo-api.js : le moteur KOLO CRM pour Supabase Edge Functions (Deno).
// Notre code est regroupé dans un seul fichier ; les dépendances npm restent des imports « npm:paquet@version »
// que Supabase installe au déploiement. Usage : node scripts/build-edge.mjs
import { build } from 'esbuild';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const require = createRequire(path.join(root, 'package.json'));
const PINNED = { 'hash-wasm': '4.12.0' };
const STUBS = { ioredis: 'src/edge/shims/redis-stub.ts', bullmq: 'src/edge/shims/redis-stub.ts', argon2: 'src/edge/shims/argon2.ts' };
const pkgName = (spec) => (spec.startsWith('@') ? spec.split('/').slice(0, 2).join('/') : spec.split('/')[0]);
function versionOf(name) {
  if (PINNED[name]) return PINNED[name];
  let dir = path.dirname(require.resolve(name));
  for (;;) {
    const f = path.join(dir, 'package.json');
    if (fs.existsSync(f)) { const j = JSON.parse(fs.readFileSync(f, 'utf8')); if (j.name === name) return j.version; }
    const up = path.dirname(dir); if (up === dir) throw new Error(`version introuvable : ${name}`); dir = up;
  }
}
const npmPlugin = {
  name: 'npm-specifiers',
  setup(b) {
    b.onResolve({ filter: /^[^./]/ }, (args) => {
      if (args.path.startsWith('node:') || args.path.startsWith('npm:')) return { path: args.path, external: true };
      const name = pkgName(args.path);
      if (STUBS[name]) return { path: path.join(root, STUBS[name]) };
      const sub = args.path.slice(name.length);
      return { path: `npm:${name}@${versionOf(name)}${sub}`, external: true };
    });
  },
};
fs.mkdirSync(path.join(root, 'dist-edge'), { recursive: true });
const r = await build({
  entryPoints: [path.join(root, 'src/edge/supabase.ts')], outfile: path.join(root, 'dist-edge/kolo-api.js'),
  bundle: true, format: 'esm', platform: 'neutral', target: 'es2022', minify: true, legalComments: 'none',
  loader: { '.sql': 'text' }, plugins: [npmPlugin], metafile: true,
  banner: { js: "import { Buffer as __B } from 'node:buffer'; import __P from 'node:process'; globalThis.Buffer ??= __B; globalThis.process ??= __P;" },
});
const out = Object.values(r.metafile.outputs)[0];
console.log(`dist-edge/kolo-api.js : ${(out.bytes / 1024).toFixed(0)} Ko`);
