import ExcelJS from 'exceljs';
import { q, one, tx } from '../lib/db.js';
import { redis } from '../lib/redis.js';
import { toCsv } from '../modules/csv.js';
import { storeFile } from '../modules/files.js';
import { audit } from '../lib/audit.js';
import { notify } from '../modules/notify.js';

const EXPORTS: Record<string, string> = {
  contacts: `select c.id, c.first_name, c.last_name, c.email::text as email, c.phone, c.job_title, co.name as company, c.city, c.country, c.status, c.source, c.score, c.tags, c.email_consent, c.sms_consent, c.whatsapp_consent, c.created_at from contacts c left join companies co on co.id=c.company_id where c.workspace_id=$1 and c.archived_at is null order by c.created_at`,
  companies: `select id, name, legal_name, industry, size, city, country, website, phone, email, status, created_at from companies where workspace_id=$1 and archived_at is null order by name`,
  deals: `select d.id, d.name, s.name as stage, d.status, d.value, d.currency, d.expected_close_date, u.name as owner, co.name as company, d.created_at, d.closed_at from deals d join pipeline_stages s on s.id=d.stage_id left join users u on u.id=d.owner_id left join companies co on co.id=d.company_id where d.workspace_id=$1 order by d.created_at`,
  form_submissions: `select fs.id, f.name as form, fs.data, fs.created_at from form_submissions fs join forms f on f.id=fs.form_id where fs.workspace_id=$1 order by fs.created_at`,
  orders: `select number, status, total, currency, source, created_at from orders where workspace_id=$1 order by created_at`,
};

export async function runExport(exportId: string) {
  const job = await one<any>(`update export_jobs set status='running' where id=$1 returning id, workspace_id, user_id, type, format`, [exportId]);
  if (!job) return;
  try {
    const rows = await q<any>(EXPORTS[job.type], [job.workspace_id]);
    let buf: Buffer, mime: string;
    if (job.format === 'json') { buf = Buffer.from(JSON.stringify(rows, null, 2)); mime = 'application/json'; }
    else if (job.format === 'csv') { buf = Buffer.from(toCsv(rows)); mime = 'text/csv'; }
    else {
      const wb = new ExcelJS.Workbook(); const sh = wb.addWorksheet(job.type);
      const cols = Object.keys(rows[0] ?? { vide: '' }); sh.columns = cols.map((k) => ({ header: k, key: k, width: 20 }));
      rows.forEach((r) => sh.addRow(Object.fromEntries(cols.map((k) => [k, Array.isArray(r[k]) ? r[k].join('|') : r[k] instanceof Date ? r[k] : typeof r[k] === 'object' && r[k] ? JSON.stringify(r[k]) : r[k]]))));
      sh.getRow(1).font = { bold: true };
      buf = Buffer.from(await wb.xlsx.writeBuffer()); mime = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
    }
    const f = await storeFile(job.workspace_id, job.user_id, `export-${job.type}-${new Date().toISOString().slice(0, 10)}.${job.format}`, mime, buf);
    await q(`update export_jobs set status='done', file_id=$2, rows=$3 where id=$1`, [job.id, f.id, rows.length]);
    if (job.user_id) await notify(job.workspace_id, job.user_id, 'Export prêt', `${rows.length} lignes (${job.type}, ${job.format.toUpperCase()})`, `/api/v1/files/${f.id}?download=1`);
    await audit({ workspaceId: job.workspace_id, actorId: job.user_id, action: 'export.done', entity: job.type, metadata: { rows: rows.length, format: job.format } });
  } catch (e: any) {
    await q(`update export_jobs set status='failed', error=$2 where id=$1`, [job.id, String(e.message).slice(0, 300)]);
    throw e;
  }
}

export async function commitImport(d: { ws: string; userId: string; token: string; mapping: Record<string, string>; onDuplicate: 'skip' | 'update'; listId?: string; consent: boolean }) {
  const raw = await redis.get(`import:${d.token}`); if (!raw) throw new Error('Import expiré : recommencez l\'aperçu');
  const { ws, rows } = JSON.parse(raw) as { ws: string; rows: Record<string, string>[] };
  if (ws !== d.ws) throw new Error('Espace de travail incohérent');
  let created = 0, updated = 0, skipped = 0;
  const field = (r: Record<string, string>, target: string) => { const src = Object.keys(d.mapping).find((k) => d.mapping[k] === target); return src ? String(r[src] ?? '').trim() || null : null; };
  // Par paquets de 500 dans des transactions courtes.
  for (let i = 0; i < rows.length; i += 500) {
    await tx(async (c) => {
      for (const r of rows.slice(i, i + 500)) {
        const email = field(r, 'email')?.toLowerCase() ?? null; const phone = field(r, 'phone');
        if (!email && !phone) { skipped++; continue; }
        if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { skipped++; continue; }
        let companyId: string | null = null; const company = field(r, 'company');
        if (company) companyId = (await one<any>(`select id from companies where workspace_id=$1 and lower(name)=lower($2) limit 1`, [ws, company], c))?.id
          ?? (await one<any>(`insert into companies (workspace_id, name, source) values ($1,$2,'import') returning id`, [ws, company], c)).id;
        const vals = { first_name: field(r, 'first_name'), last_name: field(r, 'last_name'), phone, job_title: field(r, 'job_title'), city: field(r, 'city'), country: field(r, 'country'), website: field(r, 'website'),
          source: field(r, 'source') ?? 'import', status: ['lead', 'qualified', 'customer', 'inactive', 'lost'].includes(field(r, 'status') ?? '') ? field(r, 'status') : 'lead',
          tags: (field(r, 'tags') ?? '').split(/[|,;]/).map((t) => t.trim()).filter(Boolean) };
        const existing = email ? await one<any>(`select id from contacts where workspace_id=$1 and email=$2 and archived_at is null limit 1`, [ws, email], c) : null;
        let id: string;
        if (existing) {
          if (d.onDuplicate === 'skip') { skipped++; continue; }
          await q(`update contacts set first_name=coalesce($2,first_name), last_name=coalesce($3,last_name), phone=coalesce($4,phone), job_title=coalesce($5,job_title), city=coalesce($6,city), country=coalesce($7,country),
            website=coalesce($8,website), tags=array(select distinct unnest(tags || $9::text[])), company_id=coalesce($10,company_id) where id=$1`,
            [existing.id, vals.first_name, vals.last_name, vals.phone, vals.job_title, vals.city, vals.country, vals.website, vals.tags, companyId], c);
          id = existing.id; updated++;
        } else {
          id = (await one<any>(`insert into contacts (workspace_id, email, first_name, last_name, phone, job_title, city, country, website, source, status, tags, company_id, email_consent)
            values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14) returning id`, [ws, email, vals.first_name, vals.last_name, vals.phone, vals.job_title, vals.city, vals.country, vals.website, vals.source, vals.status, vals.tags, companyId, d.consent], c)).id;
          created++;
          if (d.consent) await q(`insert into consent_records (workspace_id, contact_id, channel, granted, source, proof) values ($1,$2,'email',true,'import','Consentement déclaré lors de l''import')`, [ws, id], c);
        }
        if (d.listId) await q(`insert into list_memberships (list_id, contact_id) select $1,$2 where exists (select 1 from lists where id=$1 and workspace_id=$3) on conflict do nothing`, [d.listId, id, ws], c);
      }
    });
  }
  await redis.del(`import:${d.token}`);
  await audit({ workspaceId: ws, actorId: d.userId, action: 'import.done', entity: 'contacts', metadata: { created, updated, skipped } });
  await notify(ws, d.userId, 'Import terminé', `${created} créés, ${updated} mis à jour, ${skipped} ignorés`, '/crm/contacts');
  return { created, updated, skipped };
}
