import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import ExcelJS from 'exceljs';
import { q, one, tx } from '../lib/db.js';
import { requirePerm, ctxOf } from '../lib/context.js';
import { badRequest, notFound } from '../lib/errors.js';
import { audit } from '../lib/audit.js';
import { emit } from '../lib/events.js';
import { enqueue } from '../lib/queue.js';
import { GroupZ, buildSegmentWhere } from './segment-sql.js';
import { parseCsv } from './csv.js';
import { redis } from '../lib/redis.js';
import { randomToken } from '../lib/crypto.js';

const ImportCols = ['first_name', 'last_name', 'email', 'phone', 'job_title', 'city', 'country', 'source', 'status', 'website', 'tags', 'company'] as const;

export async function crmRoutes(app: FastifyInstance) {
  // Historique unifié d'un contact : activités, messages, conversations, formulaires, rendez-vous… en requêtes parallèles (règle 16).
  app.get('/api/v1/contacts/:id/timeline', { preHandler: requirePerm('crm', 'read') }, async (req) => {
    const ws = ctxOf(req).workspaceId, id = (req.params as any).id;
    const exists = await one('select 1 from contacts where id=$1 and workspace_id=$2', [id, ws]); if (!exists) throw notFound('Contact');
    const [acts, msgs, forms, meetings, deals, tasks, score, consents] = await Promise.all([
      q(`select a.id, a.type, a.subject, a.body, a.occurred_at as at, u.name as user_name from activities a left join users u on u.id=a.user_id where a.contact_id=$1 and a.workspace_id=$2 order by a.occurred_at desc limit 100`, [id, ws]),
      q(`select m.id, m.channel, m.subject, m.status, m.created_at as at, c.name as campaign_name from messages m left join campaigns c on c.id=m.campaign_id where m.contact_id=$1 and m.workspace_id=$2 order by m.created_at desc limit 50`, [id, ws]),
      q(`select fs.id, f.name as form_name, fs.created_at as at from form_submissions fs join forms f on f.id=fs.form_id where fs.contact_id=$1 and fs.workspace_id=$2 order by fs.created_at desc limit 20`, [id, ws]),
      q(`select id, title, starts_at as at, status from meetings where contact_id=$1 and workspace_id=$2 order by starts_at desc limit 20`, [id, ws]),
      q(`select d.id, d.name, d.value, d.currency, d.status, s.name as stage_name, d.created_at as at from deals d join deal_contacts dc on dc.deal_id=d.id join pipeline_stages s on s.id=d.stage_id where dc.contact_id=$1 and d.workspace_id=$2 order by d.created_at desc`, [id, ws]),
      q(`select id, title, type, status, due_at, priority from tasks where contact_id=$1 and workspace_id=$2 order by due_at asc nulls last limit 30`, [id, ws]),
      q(`select se.event_type, se.points, se.created_at as at, sr.description from score_events se left join scoring_rules sr on sr.id=se.rule_id where se.contact_id=$1 order by se.created_at desc limit 30`, [id]),
      q(`select channel, granted, source, proof, created_at as at from consent_records where contact_id=$1 order by created_at desc limit 30`, [id]),
    ]);
    return { activities: acts, messages: msgs, forms, meetings, deals, tasks, score, consents };
  });

  app.post('/api/v1/contacts/:id/consent', { preHandler: requirePerm('crm', 'update') }, async (req) => {
    const ctx = ctxOf(req), id = (req.params as any).id;
    const b = z.object({ channel: z.enum(['email', 'sms', 'whatsapp']), granted: z.boolean(), source: z.string().max(80).default('manuel'), proof: z.string().max(1000).optional() }).parse(req.body);
    await tx(async (c) => {
      const r = await one(`update contacts set ${b.channel}_consent=$3 where id=$1 and workspace_id=$2 returning id`, [id, ctx.workspaceId, b.granted], c);
      if (!r) throw notFound('Contact');
      await q(`insert into consent_records (workspace_id, contact_id, channel, granted, source, proof, ip) values ($1,$2,$3,$4,$5,$6,$7)`, [ctx.workspaceId, id, b.channel, b.granted, b.source, b.proof ?? null, req.ip], c);
      await audit({ workspaceId: ctx.workspaceId, actorId: ctx.userId, action: 'consent.change', entity: 'contacts', entityId: id, ip: req.ip, metadata: b }, c);
    });
    return { ok: true };
  });

  // Doublons : même e-mail, même téléphone ou nom très proche (pg_trgm).
  app.get('/api/v1/contacts/duplicates', { preHandler: requirePerm('crm', 'read') }, async (req) => {
    const ws = ctxOf(req).workspaceId;
    return q(`select a.id as a_id, b.id as b_id, coalesce(a.first_name,'')||' '||coalesce(a.last_name,'') as a_name, coalesce(b.first_name,'')||' '||coalesce(b.last_name,'') as b_name,
        a.email as a_email, b.email as b_email, a.phone as a_phone, b.phone as b_phone,
        case when a.email is not null and a.email=b.email then 'email' when a.phone is not null and a.phone=b.phone then 'téléphone' else 'nom similaire' end as reason
      from contacts a join contacts b on a.workspace_id=b.workspace_id and a.id < b.id and b.archived_at is null
      where a.workspace_id=$1 and a.archived_at is null and (
        (a.email is not null and a.email=b.email) or (a.phone is not null and a.phone=b.phone)
        or (coalesce(a.first_name,'')||' '||coalesce(a.last_name,'')) % (coalesce(b.first_name,'')||' '||coalesce(b.last_name,'')) and similarity(coalesce(a.first_name,'')||' '||coalesce(a.last_name,''), coalesce(b.first_name,'')||' '||coalesce(b.last_name,'')) > 0.75)
      limit 100`, [ws]);
  });

  // Fusion : le contact « source » est rattaché au contact « cible » (historique, opportunités, listes) puis archivé.
  app.post('/api/v1/contacts/merge', { preHandler: requirePerm('crm', 'update') }, async (req) => {
    const ctx = ctxOf(req);
    const { targetId, sourceId } = z.object({ targetId: z.string().uuid(), sourceId: z.string().uuid() }).parse(req.body);
    if (targetId === sourceId) throw badRequest('Choisissez deux contacts différents');
    await tx(async (c) => {
      const rows = await q<any>('select id, first_name, last_name, email, phone, company_id, job_title, city, country, tags, attributes, score from contacts where id = any($1) and workspace_id=$2 for update', [[targetId, sourceId], ctx.workspaceId], c);
      const t = rows.find((r) => r.id === targetId), s = rows.find((r) => r.id === sourceId);
      if (!t || !s) throw notFound('Contact');
      const fill = (k: string) => t[k] ?? s[k];
      await q(`update contacts set first_name=$2, last_name=$3, email=$4, phone=$5, company_id=$6, job_title=$7, city=$8, country=$9, tags=$10, attributes=$11, score=$12 where id=$1`,
        [targetId, fill('first_name'), fill('last_name'), fill('email'), fill('phone'), fill('company_id'), fill('job_title'), fill('city'), fill('country'),
          [...new Set([...t.tags, ...s.tags])], { ...s.attributes, ...t.attributes }, Math.max(t.score, s.score)], c);
      for (const table of ['activities', 'notes', 'tasks', 'meetings', 'messages', 'conversations', 'tickets', 'form_submissions', 'orders', 'payments', 'calls', 'consent_records', 'score_events', 'loyalty_transactions', 'events'])
        await q(`update ${table} set contact_id=$1 where contact_id=$2`, [targetId, sourceId], c);
      await q(`insert into deal_contacts (deal_id, contact_id) select deal_id, $1 from deal_contacts where contact_id=$2 on conflict do nothing`, [targetId, sourceId], c);
      await q(`insert into list_memberships (list_id, contact_id, status) select list_id, $1, status from list_memberships where contact_id=$2 on conflict do nothing`, [targetId, sourceId], c);
      await q(`update contacts set archived_at=now(), merged_into=$1, email=null where id=$2`, [targetId, sourceId], c);
      await audit({ workspaceId: ctx.workspaceId, actorId: ctx.userId, action: 'contact.merge', entity: 'contacts', entityId: targetId, ip: req.ip, metadata: { sourceId } }, c);
    });
    return { ok: true, id: targetId };
  });

  // ——— Import : aperçu (validation, doublons, erreurs) puis validation ———
  app.post('/api/v1/contacts/import/preview', { preHandler: requirePerm('crm', 'create') }, async (req) => {
    const ws = ctxOf(req).workspaceId;
    const file = await (req as any).file();
    if (!file) throw badRequest('Fichier manquant');
    const buf: Buffer = await file.toBuffer();
    const name: string = file.filename.toLowerCase();
    let rows: Record<string, string>[];
    if (name.endsWith('.json')) rows = JSON.parse(buf.toString('utf8'));
    else if (name.endsWith('.xlsx')) {
      const wb = new ExcelJS.Workbook(); await wb.xlsx.load(buf as any);
      const sh = wb.worksheets[0]; const header = (sh.getRow(1).values as any[]).slice(1).map((v) => String(v ?? '').trim());
      rows = [];
      sh.eachRow((r, i) => { if (i === 1) return; const vals = (r.values as any[]).slice(1); rows.push(Object.fromEntries(header.map((h, j) => [h, vals[j] == null ? '' : String((vals[j] as any).text ?? vals[j])]))); });
    } else if (name.endsWith('.csv')) rows = parseCsv(buf.toString('utf8'));
    else throw badRequest('Formats acceptés : CSV, XLSX, JSON');
    if (!Array.isArray(rows)) throw badRequest('Le fichier doit contenir une liste de lignes');
    if (rows.length > 50_000) throw badRequest('50 000 lignes maximum par import');
    const headers = Object.keys(rows[0] ?? {});
    const mapping = Object.fromEntries(headers.map((h) => [h, guessColumn(h)]));
    const emails = rows.map((r) => String(r[headers.find((h) => mapping[h] === 'email') ?? ''] ?? '').toLowerCase().trim()).filter(Boolean);
    const existing = new Set((await q<{ email: string }>('select lower(email::text) as email from contacts where workspace_id=$1 and email = any($2::citext[])', [ws, emails])).map((r) => r.email));
    const errors: { row: number; message: string }[] = []; let duplicates = 0;
    rows.forEach((r, i) => {
      const e = String(r[headers.find((h) => mapping[h] === 'email') ?? ''] ?? '').trim();
      if (e && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)) errors.push({ row: i + 2, message: `E-mail invalide : ${e}` });
      if (!e && !r[headers.find((h) => mapping[h] === 'phone') ?? '']) errors.push({ row: i + 2, message: 'E-mail ou téléphone obligatoire' });
      if (e && existing.has(e.toLowerCase())) duplicates++;
    });
    const token = randomToken(16);
    await redis.set(`import:${token}`, JSON.stringify({ ws, rows }), 'EX', 3600); // fichier en attente de validation 1 h max
    return { token, total: rows.length, headers, mapping, sample: rows.slice(0, 10), errors: errors.slice(0, 200), errorCount: errors.length, duplicates, targetColumns: ImportCols };
  });
  app.post('/api/v1/contacts/import/commit', { preHandler: requirePerm('crm', 'create') }, async (req) => {
    const ctx = ctxOf(req);
    const b = z.object({ token: z.string(), mapping: z.record(z.string(), z.string()), onDuplicate: z.enum(['skip', 'update']).default('skip'), listId: z.string().uuid().optional(), consent: z.boolean().default(false) }).parse(req.body);
    const job = await enqueue('exports', 'import-commit', { ws: ctx.workspaceId, userId: ctx.userId, ...b });
    await audit({ workspaceId: ctx.workspaceId, actorId: ctx.userId, action: 'import.start', entity: 'contacts', ip: req.ip, metadata: { token: b.token, onDuplicate: b.onDuplicate } });
    return { jobId: job.id, status: 'queued' };
  });

  // ——— Exports en tâche de fond (règle 7) ———
  app.post('/api/v1/exports', { preHandler: requirePerm('crm', 'export') }, async (req) => {
    const ctx = ctxOf(req);
    const b = z.object({ type: z.enum(['contacts', 'companies', 'deals', 'form_submissions', 'orders']), format: z.enum(['csv', 'xlsx', 'json']), params: z.record(z.string(), z.any()).default({}) }).parse(req.body);
    const job = await one<any>('insert into export_jobs (workspace_id, user_id, type, format, params) values ($1,$2,$3,$4,$5) returning id, status', [ctx.workspaceId, ctx.userId, b.type, b.format, b.params]);
    await enqueue('exports', 'export', { exportId: job.id });
    await audit({ workspaceId: ctx.workspaceId, actorId: ctx.userId, action: 'export.request', entity: b.type, ip: req.ip, metadata: { format: b.format } });
    return job;
  });
  app.get('/api/v1/exports', { preHandler: requirePerm('crm', 'export') }, async (req) =>
    q('select id, type, format, status, rows, file_id, error, created_at from export_jobs where workspace_id=$1 and user_id=$2 order by created_at desc limit 20', [ctxOf(req).workspaceId, ctxOf(req).userId]));

  // ——— Listes ———
  app.get('/api/v1/lists/:id/members', { preHandler: requirePerm('crm', 'read') }, async (req) => {
    const ws = ctxOf(req).workspaceId; const { page = 1 } = req.query as any;
    return q(`select c.id, c.first_name, c.last_name, c.email, m.status, m.created_at from list_memberships m join contacts c on c.id=m.contact_id join lists l on l.id=m.list_id
      where m.list_id=$1 and l.workspace_id=$2 order by m.created_at desc limit 50 offset $3`, [(req.params as any).id, ws, (Number(page) - 1) * 50]);
  });
  app.post('/api/v1/lists/:id/members', { preHandler: requirePerm('crm', 'update') }, async (req) => {
    const ctx = ctxOf(req); const listId = (req.params as any).id;
    const b = z.object({ contactIds: z.array(z.string().uuid()).max(5000), action: z.enum(['add', 'remove', 'unsubscribe']).default('add') }).parse(req.body);
    const l = await one('select 1 from lists where id=$1 and workspace_id=$2', [listId, ctx.workspaceId]); if (!l) throw notFound('Liste');
    if (b.action === 'remove') await q('delete from list_memberships where list_id=$1 and contact_id = any($2)', [listId, b.contactIds]);
    else await q(`insert into list_memberships (list_id, contact_id, status) select $1, id, $3 from contacts where id = any($2) and workspace_id=$4
      on conflict (list_id, contact_id) do update set status=excluded.status`, [listId, b.contactIds, b.action === 'add' ? 'subscribed' : 'unsubscribed', ctx.workspaceId]);
    await audit({ workspaceId: ctx.workspaceId, actorId: ctx.userId, action: `list.${b.action}`, entity: 'lists', entityId: listId, ip: req.ip, metadata: { count: b.contactIds.length } });
    return { ok: true };
  });

  // ——— Segments : aperçu et comptage ———
  app.post('/api/v1/segments/preview', { preHandler: requirePerm('crm', 'read') }, async (req) => {
    const ws = ctxOf(req).workspaceId;
    const def = GroupZ.parse((req.body as any)?.definition);
    const params: unknown[] = [ws];
    const where = buildSegmentWhere(def, params);
    const [count, sample] = await Promise.all([
      one<{ n: number }>(`select count(*)::int as n from contacts c where c.workspace_id=$1 and c.archived_at is null and ${where}`, params),
      q(`select c.id, c.first_name, c.last_name, c.email, c.score, c.status from contacts c where c.workspace_id=$1 and c.archived_at is null and ${where} order by c.score desc limit 20`, params),
    ]);
    return { count: count?.n ?? 0, sample };
  });

  // Explication du score d'un contact.
  app.get('/api/v1/contacts/:id/score', { preHandler: requirePerm('crm', 'read') }, async (req) => {
    const ws = ctxOf(req).workspaceId, id = (req.params as any).id;
    const [c, breakdown] = await Promise.all([
      one<any>('select score from contacts where id=$1 and workspace_id=$2', [id, ws]),
      q(`select event_type, sum(points)::int as points, count(*)::int as occurrences from score_events where contact_id=$1 group by event_type order by points desc`, [id]),
    ]);
    if (!c) throw notFound('Contact');
    return { score: c.score, breakdown };
  });

  // Conversion d'un prospect en opportunité.
  app.post('/api/v1/contacts/:id/convert', { preHandler: requirePerm('sales', 'create') }, async (req) => {
    const ctx = ctxOf(req), id = (req.params as any).id;
    const b = z.object({ name: z.string().min(1), value: z.number().min(0).default(0), pipelineId: z.string().uuid().optional() }).parse(req.body);
    const deal = await tx(async (c) => {
      const ct = await one<any>('select id, company_id, owner_id from contacts where id=$1 and workspace_id=$2', [id, ctx.workspaceId], c); if (!ct) throw notFound('Contact');
      const pl = await one<any>(`select p.id, (select id from pipeline_stages s where s.pipeline_id=p.id order by position limit 1) as stage_id from pipelines p where p.workspace_id=$1 and ($2::uuid is null or p.id=$2) order by p.is_default desc limit 1`, [ctx.workspaceId, b.pipelineId ?? null], c);
      if (!pl) throw badRequest('Aucun pipeline');
      const d = await one<any>(`insert into deals (workspace_id, name, pipeline_id, stage_id, company_id, value, owner_id) values ($1,$2,$3,$4,$5,$6,$7) returning id, name, value`, [ctx.workspaceId, b.name, pl.id, pl.stage_id, ct.company_id, b.value, ct.owner_id ?? ctx.userId], c);
      await q('insert into deal_contacts (deal_id, contact_id) values ($1,$2)', [d.id, id], c);
      await q(`update contacts set status='qualified' where id=$1 and status='lead'`, [id], c);
      await q(`insert into activities (workspace_id,type,subject,contact_id,deal_id,user_id) values ($1,'deal','Converti en opportunité : '||$2,$3,$4,$5)`, [ctx.workspaceId, b.name, id, d.id, ctx.userId], c);
      return d;
    });
    await emit(ctx.workspaceId, 'deal.created', { id: deal.id, deal }, { contactId: id });
    return deal;
  });
}

function guessColumn(h: string) {
  const k = h.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z]/g, '');
  const map: Record<string, string> = { prenom: 'first_name', firstname: 'first_name', nom: 'last_name', lastname: 'last_name', email: 'email', mail: 'email', courriel: 'email', adresseemail: 'email',
    telephone: 'phone', phone: 'phone', tel: 'phone', mobile: 'phone', fonction: 'job_title', poste: 'job_title', jobtitle: 'job_title', ville: 'city', city: 'city', pays: 'country', country: 'country',
    source: 'source', statut: 'status', status: 'status', siteweb: 'website', website: 'website', tags: 'tags', entreprise: 'company', societe: 'company', company: 'company' };
  return map[k] ?? '';
}
