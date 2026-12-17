import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { q, one, pool } from './db.js';
import { badRequest, notFound } from './errors.js';
import { requirePerm, ctxOf, Ctx } from './context.js';
import { audit } from './audit.js';
import { emit } from './events.js';

export type FieldType = 'text' | 'int' | 'num' | 'bool' | 'date' | 'ts' | 'uuid' | 'json' | 'textarr' | 'enum' | 'email' | 'url';
export type Field = { name: string; type: FieldType; values?: readonly string[]; required?: boolean; max?: number; ref?: string };
export type Join = { sql: string; select: string[] };
export type ResourceDef = {
  name: string; table: string; module: string; label: string;
  fields: Field[]; list: string[]; detail?: string[]; joins?: Join[];
  search?: string[]; filters?: string[]; sorts?: string[]; defaultSort?: string;
  softDelete?: boolean; events?: { created?: string; updated?: string }; webhookContactField?: string;
  beforeWrite?: (data: Record<string, unknown>, ctx: Ctx, id?: string) => Promise<Record<string, unknown>> | Record<string, unknown>;
  afterWrite?: (row: any, ctx: Ctx, kind: 'create' | 'update') => Promise<void>;
};

const IDENT = /^[a-z_][a-z0-9_]*$/;
const ident = (s: string) => { if (!IDENT.test(s)) throw new Error(`Identifiant invalide ${s}`); return s; };

function zodFor(f: Field) {
  let s: z.ZodTypeAny;
  switch (f.type) {
    case 'int': s = z.coerce.number().int(); break;
    case 'num': s = z.coerce.number(); break;
    case 'bool': s = z.coerce.boolean(); break;
    case 'date': s = z.string().regex(/^\d{4}-\d{2}-\d{2}$/); break;
    case 'ts': s = z.string().datetime({ offset: true }).or(z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/)); break;
    case 'uuid': s = z.string().uuid(); break;
    case 'json': s = z.any(); break;
    case 'textarr': s = z.array(z.string().max(80)).max(100); break;
    case 'enum': s = z.enum(f.values as [string, ...string[]]); break;
    case 'email': s = z.string().email().max(254); break;
    case 'url': s = z.string().url().max(2048); break;
    default: s = z.string().max(f.max ?? 5000);
  }
  return f.required ? s : s.nullable().optional();
}

export function schemaOf(def: ResourceDef, partial = false) {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const f of def.fields) shape[f.name] = partial ? zodFor({ ...f, required: false }) : zodFor(f);
  return z.object(shape).strict();
}

export const PageQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25), // Règle 5 : jamais toute la table, 100 lignes max.
  q: z.string().max(200).optional(), sort: z.string().max(60).optional(), archived: z.enum(['true', 'false']).optional(),
}).passthrough();

// Vérifie que les références (company_id, owner_id…) appartiennent au même espace de travail : isolation des données.
async function checkRefs(def: ResourceDef, ws: string, data: Record<string, unknown>) {
  await Promise.all(def.fields.filter((f) => f.ref && data[f.name]).map(async (f) => {
    const ok = await one(`select 1 from ${ident(f.ref!)} where id=$1 and workspace_id=$2`, [data[f.name], ws]);
    if (!ok) throw badRequest(`Référence invalide pour ${f.name}`);
  }));
}

export function listSql(def: ResourceDef) {
  const cols = def.list.map((c) => (c.includes('.') || c.includes(' ') ? c : `t.${ident(c)}`));
  const joinSel = (def.joins ?? []).flatMap((j) => j.select);
  return { select: [...cols, ...joinSel].join(', '), joins: (def.joins ?? []).map((j) => j.sql).join(' ') };
}

export async function listResource(def: ResourceDef, ws: string, query: Record<string, any>, extraWhere: string[] = [], extraParams: unknown[] = []) {
  const p = PageQuery.parse(query);
  const where = ['t.workspace_id = $1', ...extraWhere];
  const params: unknown[] = [ws, ...extraParams];
  if (def.softDelete) where.push(p.archived === 'true' ? 't.archived_at is not null' : 't.archived_at is null');
  if (p.q && def.search?.length) {
    params.push(`%${p.q.replace(/[%_\\]/g, (m) => '\\' + m)}%`);
    where.push(`(${def.search.map((c) => `${c.includes('.') ? c : 't.' + ident(c)}::text ilike $${params.length}`).join(' or ')})`);
  }
  for (const f of def.filters ?? []) {
    const v = query[`filter[${f}]`] ?? query[f];
    if (v === undefined || v === '') continue;
    if (v === 'null') { where.push(`t.${ident(f)} is null`); continue; }
    params.push(v); where.push(`t.${ident(f)}::text = $${params.length}`);
  }
  let order = def.defaultSort ?? 't.created_at desc';
  if (p.sort) {
    const [col, dir] = p.sort.split(':');
    if (!(def.sorts ?? []).includes(col)) throw badRequest(`Tri non autorisé : ${col}`);
    order = `t.${ident(col)} ${dir === 'asc' ? 'asc' : 'desc'} nulls last, t.id`;
  }
  const { select, joins } = listSql(def);
  params.push(p.pageSize, (p.page - 1) * p.pageSize);
  // Règle 24 : colonnes explicites, jamais de SELECT *. Règle 8 : jointures dans la même requête, pas une requête par ligne.
  const rows = await q<any>(`select ${select}, count(*) over() as _total from ${ident(def.table)} t ${joins}
    where ${where.join(' and ')} order by ${order} limit $${params.length - 1} offset $${params.length}`, params);
  const total = rows[0]?._total ?? (p.page === 1 ? 0 : (await one<any>(`select count(*)::int as n from ${ident(def.table)} t where ${where.join(' and ')}`, params.slice(0, -2)))?.n ?? 0);
  for (const r of rows) delete r._total;
  return { data: rows, page: p.page, pageSize: p.pageSize, total };
}

export async function getResource(def: ResourceDef, ws: string, id: string) {
  // Sans liste « detail » : champs modifiables + colonnes affichées en liste (numéro, total… calculés par la base), sans doublon.
  const cols = (def.detail ?? [...new Set(['id', 'created_at', 'updated_at', ...def.fields.map((f) => f.name), ...(def.list ?? []), ...(def.softDelete ? ['archived_at'] : [])])]).map((c) => `t.${ident(c)}`);
  const joinSel = (def.joins ?? []).flatMap((j) => j.select);
  const row = await one(`select ${[...cols, ...joinSel].join(', ')} from ${ident(def.table)} t ${(def.joins ?? []).map((j) => j.sql).join(' ')} where t.id=$1 and t.workspace_id=$2`, [id, ws]);
  if (!row) throw notFound(def.label);
  return row;
}

export async function createResource(def: ResourceDef, ctx: Ctx, body: unknown, ip?: string) {
  let data = schemaOf(def).parse(body) as Record<string, unknown>;
  if (def.beforeWrite) data = await def.beforeWrite(data, ctx);
  await checkRefs(def, ctx.workspaceId, data);
  const keys = Object.keys(data).filter((k) => data[k] !== undefined).map(ident);
  const vals = keys.map((k) => data[k]);
  const row = await one<any>(`insert into ${ident(def.table)} (workspace_id${keys.map((k) => ', ' + k).join('')}) values ($1${keys.map((_, i) => `, $${i + 2}`).join('')}) returning id`, [ctx.workspaceId, ...vals]);
  await audit({ workspaceId: ctx.workspaceId, actorId: ctx.userId, action: 'create', entity: def.table, entityId: row.id, ip, metadata: { fields: keys } });
  const full = await getResource(def, ctx.workspaceId, row.id);
  if (def.events?.created) await emit(ctx.workspaceId, def.events.created, { id: row.id, [def.name]: full }, { contactId: def.webhookContactField ? (full as any)[def.webhookContactField] : null });
  if (def.afterWrite) await def.afterWrite(full, ctx, 'create');
  return full;
}

export async function updateResource(def: ResourceDef, ctx: Ctx, id: string, body: unknown, ip?: string) {
  let data = schemaOf(def, true).parse(body) as Record<string, unknown>;
  if (def.beforeWrite) data = await def.beforeWrite(data, ctx, id);
  await checkRefs(def, ctx.workspaceId, data);
  const keys = Object.keys(data).filter((k) => data[k] !== undefined).map(ident);
  if (!keys.length) return getResource(def, ctx.workspaceId, id);
  const row = await one(`update ${ident(def.table)} set ${keys.map((k, i) => `${k} = $${i + 3}`).join(', ')} where id=$1 and workspace_id=$2 returning id`, [id, ctx.workspaceId, ...keys.map((k) => data[k])]);
  if (!row) throw notFound(def.label);
  await audit({ workspaceId: ctx.workspaceId, actorId: ctx.userId, action: 'update', entity: def.table, entityId: id, ip, metadata: { fields: keys } });
  const full = await getResource(def, ctx.workspaceId, id);
  if (def.events?.updated) await emit(ctx.workspaceId, def.events.updated, { id, changed: keys, [def.name]: full }, { contactId: def.webhookContactField ? (full as any)[def.webhookContactField] : null });
  if (def.afterWrite) await def.afterWrite(full, ctx, 'update');
  return full;
}

export async function deleteResource(def: ResourceDef, ctx: Ctx, id: string, ip?: string) {
  const row = await one(`delete from ${ident(def.table)} where id=$1 and workspace_id=$2 returning id`, [id, ctx.workspaceId]);
  if (!row) throw notFound(def.label);
  await audit({ workspaceId: ctx.workspaceId, actorId: ctx.userId, action: 'delete', entity: def.table, entityId: id, ip });
}

// Routes REST génériques : GET liste paginée, GET détail, POST, PUT, PATCH, DELETE, archivage/restauration.
export function registerResource(app: FastifyInstance, def: ResourceDef, opts: { skip?: ('list' | 'get' | 'create' | 'update' | 'delete')[] } = {}) {
  const base = `/api/v1/${def.name}`;
  const skip = new Set(opts.skip ?? []);
  const tags = [def.module];
  if (!skip.has('list')) app.get(base, { preHandler: requirePerm(def.module, 'read'), schema: { tags, summary: `Lister ${def.label}` } }, async (req) => listResource(def, ctxOf(req).workspaceId, req.query as any));
  if (!skip.has('get')) app.get(`${base}/:id`, { preHandler: requirePerm(def.module, 'read'), schema: { tags } }, async (req) => getResource(def, ctxOf(req).workspaceId, (req.params as any).id));
  if (!skip.has('create')) app.post(base, { preHandler: requirePerm(def.module, 'create'), schema: { tags } }, async (req, rep) => { rep.code(201); return createResource(def, ctxOf(req), req.body, req.ip); });
  if (!skip.has('update')) {
    const h = async (req: any) => updateResource(def, ctxOf(req), req.params.id, req.body, req.ip);
    app.patch(`${base}/:id`, { preHandler: requirePerm(def.module, 'update'), schema: { tags } }, h);
    app.put(`${base}/:id`, { preHandler: requirePerm(def.module, 'update'), schema: { tags } }, h);
  }
  if (!skip.has('delete')) app.delete(`${base}/:id`, { preHandler: requirePerm(def.module, 'delete'), schema: { tags } }, async (req, rep) => { await deleteResource(def, ctxOf(req), (req.params as any).id, req.ip); rep.code(204); });
  if (def.softDelete) {
    for (const [verb, val] of [['archive', 'now()'], ['restore', 'null']] as const) {
      app.post(`${base}/:id/${verb}`, { preHandler: requirePerm(def.module, 'update'), schema: { tags } }, async (req) => {
        const ctx = ctxOf(req); const id = (req.params as any).id;
        const r = await one(`update ${ident(def.table)} set archived_at = ${val} where id=$1 and workspace_id=$2 returning id`, [id, ctx.workspaceId]);
        if (!r) throw notFound(def.label);
        await audit({ workspaceId: ctx.workspaceId, actorId: ctx.userId, action: verb, entity: def.table, entityId: id, ip: req.ip });
        return { ok: true };
      });
    }
  }
}
export { pool };
