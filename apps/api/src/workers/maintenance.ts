import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { q } from '../lib/db.js';
import { config } from '../lib/config.js';
import { emit } from '../lib/events.js';
import { notify } from '../modules/notify.js';

// Tâches périodiques : rappels, SLA, anniversaires, paniers abandonnés, nettoyage, sauvegardes.
export async function tick() {
  const reminders = await q<any>(`update tasks set reminder_at=null where reminder_at <= now() and status in ('todo','in_progress') returning workspace_id, assignee_id, title, id`);
  for (const t of reminders) if (t.assignee_id) await notify(t.workspace_id, t.assignee_id, 'Rappel de tâche', t.title, `/r/tasks/${t.id}/`);
  const breached = await q<any>(`select t.id, t.workspace_id, t.assignee_id, t.number, t.subject from tickets t where t.due_at < now() and t.due_at > now() - interval '5 minutes' and t.status in ('open','pending') and t.assignee_id is not null`);
  for (const t of breached) await notify(t.workspace_id, t.assignee_id, `SLA dépassé : ticket #${t.number}`, t.subject, `/r/tickets/${t.id}/`);
  const soon = await q<any>(`update meetings set reminder_sent_at=now() where status='confirmed' and reminder_sent_at is null and starts_at between now() and now() + interval '1 hour' returning id, workspace_id, owner_id, title`);
  for (const m of soon) if (m.owner_id) await notify(m.workspace_id, m.owner_id, 'Rendez-vous dans moins d\'une heure', m.title, `/r/meetings/${m.id}/`);
  // Paniers abandonnés : commandes « cart » sans mise à jour depuis 1 h.
  const carts = await q<any>(`update orders set status='abandoned' where status='cart' and updated_at < now() - interval '1 hour' returning workspace_id, id, contact_id, total`);
  for (const o of carts) await emit(o.workspace_id, 'cart.abandoned', { orderId: o.id, total: o.total }, { contactId: o.contact_id, idempotencyKey: `cart-${o.id}` });
  await q(`delete from sessions where expires_at < now() - interval '7 days'`);
  await q(`delete from idempotency_keys where created_at < now() - interval '2 days'`);
  await q(`delete from inbound_webhook_events where received_at < now() - interval '30 days'`);
  await q(`delete from web_vitals where created_at < now() - interval '90 days'`);
  // Publications validées du calendrier éditorial, à l'heure prévue.
  await import('../modules/social.js').then((m) => m.socialTick()).catch((e) => console.error('[social]', e.message));
  // Agent de prospection : recherches, lecture des sites, relances à valider.
  await import('../modules/prospection.js').then((m) => m.prospectionTick()).catch((e) => console.error('[prospection]', e.message));
}
export async function daily() {
  await import('../modules/prospection.js').then((m) => m.prospectionDaily()).catch((e) => console.error('[prospection]', e.message));
  const b = await q<any>(`select workspace_id, id from contacts where birthday is not null and to_char(birthday,'MM-DD') = to_char(now(),'MM-DD') and archived_at is null`);
  const day = new Date().toISOString().slice(0, 10);
  for (const c of b) await emit(c.workspace_id, 'date.birthday', {}, { contactId: c.id, idempotencyKey: `bday-${c.id}-${day}` });
  await q(`update quotes set status='expired' where status='sent' and valid_until < current_date`);
  // Fichiers supprimés : leur contenu stocké en base (Vercel) est retiré aussi.
  if (config.STORAGE_DRIVER === 'postgres') await q(`delete from file_blobs b where not exists (select 1 from files f where f.storage_key = b.storage_key)`);
  await q(`delete from kv_store where expires_at < now()`).catch(() => {});
  // Espace clients : rattrapage des clients sans espace, puis brouillons des rapports mensuels (du 1er au 5 du mois).
  const clients = await import('../modules/clients.js');
  await clients.backfillClients(undefined, 300).catch((e) => console.error('[clients] rattrapage', e.message));
  await clients.monthlyReports().catch((e) => console.error('[clients] rapports', e.message));
  await clients.metaAdsDaily().catch((e) => console.error('[clients] meta ads', e.message));
}

// Sauvegarde chiffrée : pg_dump compressé puis chiffré AES-256-GCM (clé dérivée de ENCRYPTION_KEY). Copie hors site : voir infra/backup.sh.
export async function backup() {
  if (config.SERVERLESS) return { skipped: 'Sauvegardes assurées par Neon (hébergement Vercel).' };
  const dir = path.resolve(config.STORAGE_DIR, '..', 'backups'); fs.mkdirSync(dir, { recursive: true });
  const name = `kolo-${new Date().toISOString().replace(/[:.]/g, '-')}.dump.enc`; const file = path.join(dir, name);
  const row = await q<any>(`insert into backups (file_name, status) values ($1,'running') returning id`, [name]);
  const key = crypto.createHash('sha256').update(config.ENCRYPTION_KEY + ':backup').digest(); const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv); const out = fs.createWriteStream(file); out.write(iv);
  const hash = crypto.createHash('sha256');
  await new Promise<void>((resolve, reject) => {
    const p = spawn('pg_dump', ['--format=custom', '--no-owner', config.DATABASE_URL]);
    p.stdout.on('data', (d) => hash.update(d)); p.stdout.pipe(cipher).pipe(out, { end: false });
    cipher.on('end', () => { out.end(cipher.getAuthTag()); });
    out.on('finish', resolve); p.on('error', reject);
    p.on('close', (code) => { if (code !== 0) reject(new Error(`pg_dump code ${code}`)); });
  }).then(async () => {
    await q(`update backups set status='ok', size=$2, sha256=$3 where id=$1`, [row[0].id, fs.statSync(file).size, hash.digest('hex')]);
  }).catch(async (e) => { await q(`update backups set status='failed' where id=$1`, [row[0].id]); throw e; });
  return { file: name };
}
