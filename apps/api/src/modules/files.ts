import type { FastifyInstance } from 'fastify';
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { one, q } from '../lib/db.js';
import { config } from '../lib/config.js';
import { requirePerm, ctxOf } from '../lib/context.js';
import { badRequest, notFound } from '../lib/errors.js';
import { audit } from '../lib/audit.js';

// Validation des fichiers : liste blanche de types, vérification des « magic bytes », taille max 15 Mo, nom de stockage aléatoire.
export const ALLOWED: Record<string, (b: Buffer) => boolean> = {
  'application/pdf': (b) => b.subarray(0, 4).toString() === '%PDF',
  'image/png': (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
  'image/jpeg': (b) => b[0] === 0xff && b[1] === 0xd8,
  'image/webp': (b) => b.subarray(8, 12).toString() === 'WEBP',
  'text/csv': (b) => !b.includes(0),
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': (b) => b.subarray(0, 2).toString() === 'PK',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': (b) => b.subarray(0, 2).toString() === 'PK',
};
// Stockage : disque en mode serveur ; table file_blobs sur Vercel (pas de disque persistant).
async function writeBlob(key: string, buf: Buffer) {
  if (config.STORAGE_DRIVER === 'postgres') { await q(`insert into file_blobs (storage_key, data) values ($1,$2) on conflict (storage_key) do update set data=excluded.data`, [key, buf]); return; }
  const full = path.resolve(config.STORAGE_DIR, key);
  await fs.mkdir(path.dirname(full), { recursive: true }); await fs.writeFile(full, buf);
}
export async function readBlob(key: string): Promise<Buffer> {
  if (config.STORAGE_DRIVER === 'postgres') {
    const r = await one<{ data: Buffer }>(`select data from file_blobs where storage_key=$1`, [key]);
    if (!r) throw notFound('Fichier');
    return r.data;
  }
  return fs.readFile(path.resolve(config.STORAGE_DIR, key));
}

export async function storeFile(ws: string, userId: string | null, name: string, mime: string, buf: Buffer) {
  const id = crypto.randomUUID(); const key = `${ws}/${id}`;
  await writeBlob(key, buf);
  return one<any>(`insert into files (id, workspace_id, name, mime, size, storage_key, sha256, uploaded_by) values ($1,$2,$3,$4,$5,$6,$7,$8) returning id, name, mime, size`,
    [id, ws, name.replace(/[^\w.\- ()À-ÿ]/g, '_').slice(0, 200), mime, buf.length, key, crypto.createHash('sha256').update(buf).digest('hex'), userId]);
}

export async function fileRoutes(app: FastifyInstance) {
  app.post('/api/v1/files', { preHandler: requirePerm('sales', 'create') }, async (req) => {
    const ctx = ctxOf(req); const f = await (req as any).file(); if (!f) throw badRequest('Fichier manquant');
    const buf: Buffer = await f.toBuffer();
    const check = ALLOWED[f.mimetype]; if (!check || !check(buf)) throw badRequest('Type de fichier non autorisé (PDF, PNG, JPEG, WebP, CSV, XLSX, DOCX)');
    const row = await storeFile(ctx.workspaceId, ctx.userId, f.filename, f.mimetype, buf);
    await audit({ workspaceId: ctx.workspaceId, actorId: ctx.userId, action: 'file.upload', entity: 'files', entityId: row.id, ip: req.ip, metadata: { name: row.name, size: row.size } });
    return row;
  });
  app.get('/api/v1/files/:id', { preHandler: requirePerm('sales', 'read') }, async (req, rep) => {
    const ctx = ctxOf(req);
    const f = await one<any>(`select name, mime, storage_key from files where id=$1 and workspace_id=$2`, [(req.params as any).id, ctx.workspaceId]); if (!f) throw notFound('Fichier');
    const buf = await readBlob(f.storage_key);
    const inline = ['application/pdf', 'image/png', 'image/jpeg', 'image/webp'].includes(f.mime) && (req.query as any).download !== '1';
    if (f.storage_key.includes('/exports/')) await audit({ workspaceId: ctx.workspaceId, actorId: ctx.userId, action: 'export.download', entity: 'files', entityId: (req.params as any).id, ip: req.ip });
    rep.header('content-type', f.mime).header('content-disposition', `${inline ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(f.name)}`)
      .header('x-content-type-options', 'nosniff').header('content-security-policy', "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'").header('cache-control', 'private, max-age=300');
    return buf;
  });
}
