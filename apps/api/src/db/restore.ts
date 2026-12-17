// Restauration d'une sauvegarde chiffrée KOLO CRM.
//   npx tsx src/db/restore.ts <fichier.dump.enc> --verify            → déchiffre et vérifie (intégrité GCM + liste pg_restore)
//   npx tsx src/db/restore.ts <fichier.dump.enc> --target <url_pg>   → restaure dans la base indiquée (jamais implicitement)
// Format du fichier : IV (12 o) | données chiffrées AES-256-GCM | tag (16 o). Clé dérivée de ENCRYPTION_KEY.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { config } from '../lib/config.js';

const [file] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const verifyOnly = process.argv.includes('--verify');
const ti = process.argv.indexOf('--target'); const target = ti > 0 ? process.argv[ti + 1] : undefined;
if (!file || (!verifyOnly && !target)) { console.error('Usage : restore.ts <fichier.dump.enc> (--verify | --target <postgres://…>)'); process.exit(2); }

const blob = fs.readFileSync(file);
const key = crypto.createHash('sha256').update(config.ENCRYPTION_KEY + ':backup').digest();
const d = crypto.createDecipheriv('aes-256-gcm', key, blob.subarray(0, 12));
d.setAuthTag(blob.subarray(blob.length - 16));
let plain: Buffer;
try { plain = Buffer.concat([d.update(blob.subarray(12, blob.length - 16)), d.final()]); }
catch { console.error('✗ Déchiffrement impossible : mauvaise ENCRYPTION_KEY ou fichier altéré.'); process.exit(1); }
const tmp = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'kolo-restore-')), 'db.dump');
fs.writeFileSync(tmp, plain, { mode: 0o600 });
console.log(`✓ Déchiffré (${plain.length} octets, sha256 ${crypto.createHash('sha256').update(plain).digest('hex').slice(0, 16)}…)`);
try {
  const list = spawnSync('pg_restore', ['--list', tmp], { encoding: 'utf8' });
  if (list.status !== 0) { console.error('✗ Archive pg_dump invalide :', list.stderr); process.exit(1); }
  console.log(`✓ Archive valide : ${list.stdout.split('\n').filter((l) => l && !l.startsWith(';')).length} objets`);
  if (target) {
    const r = spawnSync('pg_restore', ['--clean', '--if-exists', '--no-owner', '--exit-on-error', '--single-transaction', '-d', target, tmp], { stdio: 'inherit' });
    if (r.status !== 0) { console.error('✗ Restauration échouée (transaction annulée, base cible inchangée).'); process.exit(1); }
    console.log('✓ Restauration terminée.');
  }
} finally { fs.rmSync(path.dirname(tmp), { recursive: true, force: true }); }
