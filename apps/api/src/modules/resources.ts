import { ResourceDef } from '../lib/resource.js';
import { one, q } from '../lib/db.js';
import { badRequest } from '../lib/errors.js';
import { computeQuote } from './quote-math.js';
import { announce } from '../lib/loyalty.js';

const owner = { sql: 'left join users ow on ow.id = t.owner_id', select: ['ow.name as owner_name'] };
const company = { sql: 'left join companies co on co.id = t.company_id', select: ['co.name as company_name'] };
const contactJ = { sql: 'left join contacts ct on ct.id = t.contact_id', select: ["nullif(trim(coalesce(ct.first_name,'')||' '||coalesce(ct.last_name,'')),'') as contact_name", 'ct.email as contact_email'] };
const assignee = { sql: 'left join users au on au.id = t.assignee_id', select: ['au.name as assignee_name'] };

export const contacts: ResourceDef = {
  name: 'contacts', table: 'contacts', module: 'crm', label: 'Contact', softDelete: true,
  fields: [
    { name: 'first_name', type: 'text', max: 120 }, { name: 'last_name', type: 'text', max: 120 }, { name: 'email', type: 'email' },
    { name: 'phone', type: 'text', max: 40 }, { name: 'company_id', type: 'uuid', ref: 'companies' }, { name: 'job_title', type: 'text', max: 160 },
    { name: 'address', type: 'text' }, { name: 'city', type: 'text', max: 120 }, { name: 'country', type: 'text', max: 80 }, { name: 'website', type: 'text', max: 300 },
    { name: 'source', type: 'text', max: 80 }, { name: 'status', type: 'enum', values: ['lead', 'qualified', 'customer', 'inactive', 'lost'] },
    { name: 'owner_id', type: 'uuid', ref: 'users' }, { name: 'tags', type: 'textarr' }, { name: 'attributes', type: 'json' }, { name: 'birthday', type: 'date' },
    { name: 'email_consent', type: 'bool' }, { name: 'sms_consent', type: 'bool' }, { name: 'whatsapp_consent', type: 'bool' },
  ],
  list: ['id', 'first_name', 'last_name', 'email', 'phone', 'job_title', 'city', 'status', 'score', 'tags', 'source', 'company_id', 'owner_id', 'last_interaction_at', 'created_at'],
  detail: ['id', 'first_name', 'last_name', 'email', 'phone', 'company_id', 'job_title', 'address', 'city', 'country', 'website', 'source', 'status', 'owner_id', 'tags', 'attributes', 'score', 'birthday', 'last_interaction_at', 'email_consent', 'sms_consent', 'whatsapp_consent', 'archived_at', 'created_at', 'updated_at'],
  joins: [company, owner],
  search: ['first_name', 'last_name', 'email', 'phone', 'job_title'], filters: ['status', 'owner_id', 'company_id', 'source', 'city', 'country'],
  sorts: ['created_at', 'last_name', 'score', 'last_interaction_at', 'email'], events: { created: 'contact.created', updated: 'contact.updated' }, webhookContactField: 'id',
};

export const companies: ResourceDef = {
  name: 'companies', table: 'companies', module: 'crm', label: 'Entreprise', softDelete: true,
  fields: [
    { name: 'name', type: 'text', required: true, max: 200 }, { name: 'legal_name', type: 'text' }, { name: 'industry', type: 'text', max: 120 },
    { name: 'size', type: 'enum', values: ['1-10', '11-50', '51-200', '201-1000', '1000+'] }, { name: 'address', type: 'text' }, { name: 'city', type: 'text' },
    { name: 'country', type: 'text' }, { name: 'website', type: 'text' }, { name: 'phone', type: 'text' }, { name: 'email', type: 'email' },
    { name: 'owner_id', type: 'uuid', ref: 'users' }, { name: 'source', type: 'text' }, { name: 'status', type: 'enum', values: ['prospect', 'active', 'partner', 'inactive'] }, { name: 'attributes', type: 'json' },
  ],
  list: ['id', 'name', 'industry', 'size', 'city', 'country', 'status', 'website', 'owner_id', 'created_at'],
  joins: [owner, { sql: 'left join lateral (select count(*)::int n from contacts c where c.company_id=t.id and c.archived_at is null) cc on true', select: ['cc.n as contacts_count'] }],
  search: ['name', 'legal_name', 'industry', 'city'], filters: ['status', 'industry', 'owner_id', 'country'], sorts: ['name', 'created_at'], events: { created: 'company.created' },
};

export const lists: ResourceDef = {
  name: 'lists', table: 'lists', module: 'crm', label: 'Liste',
  fields: [{ name: 'name', type: 'text', required: true, max: 160 }, { name: 'description', type: 'text' }],
  list: ['id', 'name', 'description', 'created_at'],
  joins: [{ sql: "left join lateral (select count(*) filter (where status='subscribed')::int n from list_memberships m where m.list_id=t.id) lm on true", select: ['lm.n as subscribers'] }],
  search: ['name'], sorts: ['name', 'created_at'],
};
export const segments: ResourceDef = {
  name: 'segments', table: 'segments', module: 'crm', label: 'Segment',
  fields: [{ name: 'name', type: 'text', required: true }, { name: 'definition', type: 'json', required: true }], list: ['id', 'name', 'definition', 'created_at'], search: ['name'],
};
export const tags: ResourceDef = { name: 'tags', table: 'tags', module: 'crm', label: 'Tag', fields: [{ name: 'name', type: 'text', required: true, max: 60 }, { name: 'color', type: 'text', max: 20 }], list: ['id', 'name', 'color'], defaultSort: 't.name' };
export const customFields: ResourceDef = {
  name: 'custom-fields', table: 'custom_fields', module: 'data', label: 'Champ personnalisé',
  fields: [{ name: 'entity', type: 'enum', values: ['contacts', 'companies', 'deals'], required: true }, { name: 'key', type: 'text', required: true, max: 60 }, { name: 'label', type: 'text', required: true },
    { name: 'type', type: 'enum', values: ['text', 'number', 'date', 'boolean', 'select'] }, { name: 'options', type: 'json' }, { name: 'required', type: 'bool' }],
  list: ['id', 'entity', 'key', 'label', 'type', 'required'], filters: ['entity'],
  beforeWrite: (d) => { if (d.key && !/^[a-z][a-z0-9_]*$/.test(String(d.key))) throw badRequest('Clé : minuscules, chiffres et _'); return d; },
};
export const scoringRules: ResourceDef = {
  name: 'scoring-rules', table: 'scoring_rules', module: 'crm', label: 'Règle de score',
  fields: [{ name: 'event_type', type: 'text', required: true }, { name: 'points', type: 'int', required: true }, { name: 'description', type: 'text' }, { name: 'active', type: 'bool' }],
  list: ['id', 'event_type', 'points', 'description', 'active', 'created_at'],
};
export const notes: ResourceDef = {
  name: 'notes', table: 'notes', module: 'crm', label: 'Note',
  fields: [{ name: 'body', type: 'text', required: true, max: 20000 }, { name: 'contact_id', type: 'uuid', ref: 'contacts' }, { name: 'company_id', type: 'uuid', ref: 'companies' }, { name: 'deal_id', type: 'uuid', ref: 'deals' }],
  list: ['id', 'body', 'contact_id', 'company_id', 'deal_id', 'author_id', 'created_at'], joins: [{ sql: 'left join users au on au.id=t.author_id', select: ['au.name as author_name'] }],
  filters: ['contact_id', 'company_id', 'deal_id'],
  beforeWrite: (d, ctx, id) => (id ? d : { ...d, author_id: ctx.userId }),
  afterWrite: async (row, ctx, kind) => { if (kind === 'create') await q(`insert into activities (workspace_id,type,subject,body,contact_id,company_id,deal_id,user_id) values ($1,'note','Note ajoutée',$2,$3,$4,$5,$6)`, [ctx.workspaceId, row.body.slice(0, 500), row.contact_id, row.company_id, row.deal_id, ctx.userId]); },
};
export const activities: ResourceDef = {
  name: 'activities', table: 'activities', module: 'crm', label: 'Activité',
  fields: [{ name: 'type', type: 'text', required: true }, { name: 'subject', type: 'text', required: true }, { name: 'body', type: 'text' }, { name: 'contact_id', type: 'uuid', ref: 'contacts' },
    { name: 'company_id', type: 'uuid', ref: 'companies' }, { name: 'deal_id', type: 'uuid', ref: 'deals' }, { name: 'metadata', type: 'json' }, { name: 'occurred_at', type: 'ts' }],
  list: ['id', 'type', 'subject', 'body', 'contact_id', 'company_id', 'deal_id', 'user_id', 'occurred_at'], joins: [{ sql: 'left join users au on au.id=t.user_id', select: ['au.name as user_name'] }],
  filters: ['type', 'contact_id', 'company_id', 'deal_id'], defaultSort: 't.occurred_at desc',
  beforeWrite: (d, ctx, id) => (id ? d : { ...d, user_id: ctx.userId }),
};

// ——— Ventes ———
export const pipelines: ResourceDef = { name: 'pipelines', table: 'pipelines', module: 'sales', label: 'Pipeline', fields: [{ name: 'name', type: 'text', required: true }, { name: 'is_default', type: 'bool' }], list: ['id', 'name', 'is_default', 'created_at'], defaultSort: 't.created_at' };
export const stages: ResourceDef = {
  name: 'pipeline-stages', table: 'pipeline_stages', module: 'sales', label: 'Étape',
  fields: [{ name: 'pipeline_id', type: 'uuid', required: true, ref: 'pipelines' }, { name: 'name', type: 'text', required: true }, { name: 'position', type: 'int', required: true },
    { name: 'probability', type: 'int' }, { name: 'kind', type: 'enum', values: ['open', 'won', 'lost'] }],
  list: ['id', 'pipeline_id', 'name', 'position', 'probability', 'kind'], filters: ['pipeline_id'], defaultSort: 't.position',
};
export const deals: ResourceDef = {
  name: 'deals', table: 'deals', module: 'sales', label: 'Opportunité', softDelete: true,
  fields: [
    { name: 'name', type: 'text', required: true }, { name: 'pipeline_id', type: 'uuid', required: true, ref: 'pipelines' }, { name: 'stage_id', type: 'uuid', required: true, ref: 'pipeline_stages' },
    { name: 'company_id', type: 'uuid', ref: 'companies' }, { name: 'value', type: 'num' }, { name: 'currency', type: 'text', max: 3 }, { name: 'probability', type: 'int' },
    { name: 'owner_id', type: 'uuid', ref: 'users' }, { name: 'expected_close_date', type: 'date' }, { name: 'lost_reason', type: 'text' }, { name: 'source', type: 'text' },
    { name: 'service', type: 'text' }, { name: 'position', type: 'num' },
  ],
  list: ['id', 'name', 'pipeline_id', 'stage_id', 'company_id', 'value', 'currency', 'probability', 'owner_id', 'expected_close_date', 'status', 'position', 'service', 'created_at'],
  detail: ['id', 'name', 'pipeline_id', 'stage_id', 'company_id', 'value', 'currency', 'probability', 'owner_id', 'expected_close_date', 'lost_reason', 'status', 'closed_at', 'source', 'service', 'position', 'archived_at', 'created_at', 'updated_at'],
  joins: [company, owner, { sql: 'left join pipeline_stages st on st.id = t.stage_id', select: ['st.name as stage_name', 'st.probability as stage_probability'] }],
  search: ['name'], filters: ['pipeline_id', 'stage_id', 'owner_id', 'status', 'company_id'], sorts: ['value', 'expected_close_date', 'created_at', 'position'],
  events: { created: 'deal.created', updated: 'deal.updated' },
};
export const tasks: ResourceDef = {
  name: 'tasks', table: 'tasks', module: 'sales', label: 'Tâche',
  fields: [
    { name: 'title', type: 'text', required: true }, { name: 'type', type: 'enum', values: ['call', 'email', 'meeting', 'follow_up', 'quote', 'tracking', 'custom'] },
    { name: 'description', type: 'text' }, { name: 'due_at', type: 'ts' }, { name: 'reminder_at', type: 'ts' }, { name: 'priority', type: 'enum', values: ['low', 'normal', 'high', 'urgent'] },
    { name: 'status', type: 'enum', values: ['todo', 'in_progress', 'done', 'cancelled'] }, { name: 'assignee_id', type: 'uuid', ref: 'users' },
    { name: 'contact_id', type: 'uuid', ref: 'contacts' }, { name: 'company_id', type: 'uuid', ref: 'companies' }, { name: 'deal_id', type: 'uuid', ref: 'deals' },
  ],
  list: ['id', 'title', 'type', 'due_at', 'priority', 'status', 'assignee_id', 'contact_id', 'deal_id', 'completed_at', 'created_at'],
  joins: [assignee, contactJ], search: ['title'], filters: ['status', 'assignee_id', 'type', 'priority', 'contact_id', 'deal_id', 'company_id'], sorts: ['due_at', 'priority', 'created_at'],
  defaultSort: 't.due_at asc nulls last',
  beforeWrite: (d) => (d.status === 'done' ? { ...d, completed_at: new Date().toISOString() } : d),
};
export const quotes: ResourceDef = {
  name: 'quotes', table: 'quotes', module: 'sales', label: 'Devis',
  fields: [
    { name: 'title', type: 'text' }, { name: 'contact_id', type: 'uuid', ref: 'contacts' }, { name: 'company_id', type: 'uuid', ref: 'companies' }, { name: 'deal_id', type: 'uuid', ref: 'deals' },
    { name: 'status', type: 'enum', values: ['draft', 'sent', 'accepted', 'refused', 'expired'] }, { name: 'currency', type: 'text', max: 3 }, { name: 'valid_until', type: 'date' },
    { name: 'terms', type: 'text' }, { name: 'items', type: 'json' }, { name: 'global_discount', type: 'num' },
  ],
  list: ['id', 'number', 'title', 'status', 'currency', 'total', 'valid_until', 'contact_id', 'company_id', 'created_at'], joins: [company, contactJ],
  detail: ['id', 'number', 'title', 'contact_id', 'company_id', 'deal_id', 'status', 'currency', 'valid_until', 'terms', 'items', 'global_discount', 'subtotal', 'discount_total', 'tax_total', 'total', 'created_at', 'updated_at'],
  search: ['number', 'title'], filters: ['status', 'company_id', 'deal_id'], sorts: ['total', 'created_at'],
  beforeWrite: async (d, ctx, id) => {
    const out: Record<string, unknown> = { ...d };
    if (d.items !== undefined || d.global_discount !== undefined) {
      const cur = id ? await one<any>('select items, global_discount from quotes where id=$1 and workspace_id=$2', [id, ctx.workspaceId]) : null;
      const t = computeQuote((d.items ?? cur?.items ?? []) as any, Number(d.global_discount ?? cur?.global_discount ?? 0));
      Object.assign(out, { items: JSON.stringify(t.items), subtotal: t.subtotal, discount_total: t.discountTotal, tax_total: t.taxTotal, total: t.total });
    }
    if (!id) {
      const year = new Date().getFullYear();
      const n = await one<{ n: number }>(`select count(*)::int + 1 as n from quotes where workspace_id=$1 and number like $2`, [ctx.workspaceId, `DEV-${year}-%`]);
      Object.assign(out, { number: `DEV-${year}-${String(n!.n).padStart(4, '0')}`, created_by: ctx.userId });
    }
    return out;
  },
};
export const meetings: ResourceDef = {
  name: 'meetings', table: 'meetings', module: 'sales', label: 'Rendez-vous',
  fields: [{ name: 'title', type: 'text', required: true }, { name: 'starts_at', type: 'ts', required: true }, { name: 'ends_at', type: 'ts', required: true }, { name: 'location', type: 'text' },
    { name: 'description', type: 'text' }, { name: 'status', type: 'enum', values: ['confirmed', 'cancelled', 'done', 'tentative'] }, { name: 'owner_id', type: 'uuid', ref: 'users' },
    { name: 'contact_id', type: 'uuid', ref: 'contacts' }, { name: 'deal_id', type: 'uuid', ref: 'deals' }],
  list: ['id', 'title', 'starts_at', 'ends_at', 'location', 'status', 'owner_id', 'contact_id'], joins: [owner, contactJ],
  filters: ['status', 'owner_id', 'contact_id'], sorts: ['starts_at'], defaultSort: 't.starts_at asc', events: { created: 'meeting.booked' }, webhookContactField: 'contact_id',
  beforeWrite: (d) => { if (d.starts_at && d.ends_at && new Date(String(d.ends_at)) <= new Date(String(d.starts_at))) throw badRequest('La fin doit suivre le début'); return d; },
};
export const bookingPages: ResourceDef = {
  name: 'booking-pages', table: 'booking_pages', module: 'sales', label: 'Page de réservation',
  fields: [{ name: 'slug', type: 'text', required: true, max: 80 }, { name: 'title', type: 'text', required: true }, { name: 'owner_id', type: 'uuid', required: true, ref: 'users' },
    { name: 'duration_min', type: 'int' }, { name: 'availability', type: 'json' }, { name: 'active', type: 'bool' }],
  list: ['id', 'slug', 'title', 'owner_id', 'duration_min', 'active'], joins: [owner],
};
export const calls: ResourceDef = {
  name: 'calls', table: 'calls', module: 'sales', label: 'Appel',
  fields: [{ name: 'direction', type: 'enum', values: ['inbound', 'outbound'], required: true }, { name: 'from_number', type: 'text' }, { name: 'to_number', type: 'text' },
    { name: 'duration_sec', type: 'int' }, { name: 'status', type: 'text' }, { name: 'contact_id', type: 'uuid', ref: 'contacts' }, { name: 'recording_consent', type: 'bool' },
    { name: 'notes', type: 'text' }, { name: 'summary', type: 'text' }, { name: 'occurred_at', type: 'ts' }],
  list: ['id', 'direction', 'from_number', 'to_number', 'duration_sec', 'status', 'contact_id', 'user_id', 'occurred_at'], joins: [contactJ, { sql: 'left join users au on au.id=t.user_id', select: ['au.name as user_name'] }],
  filters: ['direction', 'contact_id', 'user_id'], defaultSort: 't.occurred_at desc',
  beforeWrite: (d, ctx, id) => (id ? d : { ...d, user_id: ctx.userId }),
};
export const documents: ResourceDef = {
  name: 'documents', table: 'documents', module: 'sales', label: 'Document',
  fields: [{ name: 'title', type: 'text', required: true }, { name: 'category', type: 'text' }, { name: 'file_id', type: 'uuid', ref: 'files' }, { name: 'contact_id', type: 'uuid', ref: 'contacts' },
    { name: 'company_id', type: 'uuid', ref: 'companies' }, { name: 'deal_id', type: 'uuid', ref: 'deals' }],
  list: ['id', 'title', 'category', 'file_id', 'signature_status', 'contact_id', 'company_id', 'deal_id', 'created_at'], joins: [company, contactJ,
    { sql: 'left join files fi on fi.id = t.file_id', select: ['fi.name as file_name', 'fi.mime as file_mime', 'fi.size as file_size'] }],
  search: ['title', 'category'], filters: ['category', 'contact_id', 'company_id', 'deal_id'],
};

// ——— Marketing ———
export const templates: ResourceDef = {
  name: 'templates', table: 'email_templates', module: 'marketing', label: 'Modèle',
  fields: [{ name: 'name', type: 'text', required: true }, { name: 'channel', type: 'enum', values: ['email', 'sms', 'whatsapp'] }, { name: 'category', type: 'text' },
    { name: 'subject', type: 'text' }, { name: 'blocks', type: 'json' }, { name: 'body', type: 'text', max: 200000 }, { name: 'transactional', type: 'bool' }],
  list: ['id', 'name', 'channel', 'category', 'subject', 'transactional', 'updated_at'], search: ['name', 'subject'], filters: ['channel', 'category', 'transactional'],
};
export const campaigns: ResourceDef = {
  name: 'campaigns', table: 'campaigns', module: 'marketing', label: 'Campagne',
  fields: [{ name: 'name', type: 'text', required: true }, { name: 'channel', type: 'enum', values: ['email', 'sms', 'whatsapp', 'push'], required: true },
    { name: 'subject', type: 'text', max: 300 }, { name: 'subject_b', type: 'text', max: 300 }, { name: 'ab_split', type: 'int' }, { name: 'sender_name', type: 'text' },
    { name: 'sender_email', type: 'email' }, { name: 'template_id', type: 'uuid', ref: 'email_templates' }, { name: 'blocks', type: 'json' }, { name: 'body', type: 'text', max: 200000 },
    { name: 'whatsapp_template', type: 'text' }, { name: 'audience', type: 'json' }],
  list: ['id', 'name', 'channel', 'status', 'subject', 'scheduled_at', 'sent_at', 'stats', 'created_at'], search: ['name', 'subject'], filters: ['channel', 'status'], sorts: ['created_at', 'sent_at'],
  beforeWrite: async (d, ctx, id) => {
    if (id) { const c = await one<any>('select status from campaigns where id=$1 and workspace_id=$2', [id, ctx.workspaceId]); if (c && !['draft', 'scheduled'].includes(c.status)) throw badRequest('Une campagne envoyée ne peut plus être modifiée (dupliquez-la).'); }
    return id ? d : { ...d, created_by: ctx.userId };
  },
};
export const forms: ResourceDef = {
  name: 'forms', table: 'forms', module: 'marketing', label: 'Formulaire',
  fields: [{ name: 'name', type: 'text', required: true }, { name: 'slug', type: 'text', required: true, max: 80 }, { name: 'fields', type: 'json' }, { name: 'list_id', type: 'uuid', ref: 'lists' },
    { name: 'consent_text', type: 'text' }, { name: 'success_message', type: 'text' }, { name: 'redirect_url', type: 'url' }, { name: 'status', type: 'enum', values: ['active', 'inactive'] }],
  list: ['id', 'name', 'slug', 'status', 'views', 'submissions_count', 'list_id', 'created_at'], search: ['name'],
  beforeWrite: (d) => { if (d.slug && !/^[a-z0-9-]+$/.test(String(d.slug))) throw badRequest('Slug : minuscules, chiffres et tirets'); return d; },
};
export const pages: ResourceDef = {
  name: 'pages', table: 'landing_pages', module: 'marketing', label: 'Landing page',
  fields: [{ name: 'title', type: 'text', required: true }, { name: 'slug', type: 'text', required: true, max: 80 }, { name: 'blocks', type: 'json' }, { name: 'seo', type: 'json' }, { name: 'custom_domain', type: 'text' }],
  list: ['id', 'title', 'slug', 'status', 'published_at', 'views', 'conversions', 'updated_at'], search: ['title', 'slug'], filters: ['status'],
  beforeWrite: forms.beforeWrite,
};
export const popups: ResourceDef = {
  name: 'popups', table: 'popups', module: 'marketing', label: 'Pop-up',
  fields: [{ name: 'name', type: 'text', required: true }, { name: 'trigger', type: 'json' }, { name: 'content', type: 'json' }, { name: 'form_id', type: 'uuid', ref: 'forms' }, { name: 'status', type: 'enum', values: ['draft', 'active', 'paused'] }],
  list: ['id', 'name', 'status', 'trigger', 'views', 'conversions', 'updated_at'],
};
export const suppressions: ResourceDef = {
  name: 'suppressions', table: 'suppression_lists', module: 'marketing', label: 'Suppression',
  fields: [{ name: 'channel', type: 'enum', values: ['email', 'sms', 'whatsapp'], required: true }, { name: 'value', type: 'text', required: true }, { name: 'reason', type: 'text', required: true }],
  list: ['id', 'channel', 'value', 'reason', 'created_at'], search: ['value'], filters: ['channel', 'reason'],
};
export const pushSubscriptions: ResourceDef = {
  name: 'push-subscriptions', table: 'push_subscriptions', module: 'marketing', label: 'Abonnement push',
  fields: [{ name: 'contact_id', type: 'uuid', ref: 'contacts' }, { name: 'platform', type: 'enum', values: ['web', 'ios', 'android'] }, { name: 'endpoint', type: 'text', required: true }, { name: 'keys', type: 'json' }, { name: 'consent', type: 'bool' }],
  list: ['id', 'contact_id', 'platform', 'consent', 'created_at'], joins: [contactJ], filters: ['platform'],
};

// ——— Conversations & service client ———
export const conversations: ResourceDef = {
  name: 'conversations', table: 'conversations', module: 'conversations', label: 'Conversation',
  fields: [{ name: 'channel', type: 'enum', values: ['email', 'chat', 'whatsapp', 'messenger', 'instagram', 'sms'], required: true }, { name: 'contact_id', type: 'uuid', ref: 'contacts' },
    { name: 'subject', type: 'text' }, { name: 'status', type: 'enum', values: ['open', 'pending', 'closed'] }, { name: 'priority', type: 'enum', values: ['low', 'normal', 'high', 'urgent'] },
    { name: 'assignee_id', type: 'uuid', ref: 'users' }, { name: 'labels', type: 'textarr' }],
  list: ['id', 'channel', 'subject', 'status', 'priority', 'assignee_id', 'contact_id', 'labels', 'last_message_at', 'unread'], joins: [contactJ, assignee,
    { sql: 'left join lateral (select body from conversation_messages m where m.conversation_id=t.id order by created_at desc limit 1) lm on true', select: ['lm.body as last_message'] }],
  search: ['subject'], filters: ['status', 'channel', 'assignee_id', 'priority', 'contact_id'], sorts: ['last_message_at', 'created_at', 'priority'], defaultSort: 't.last_message_at desc nulls last',
};
export const replyTemplates: ResourceDef = { name: 'reply-templates', table: 'reply_templates', module: 'conversations', label: 'Réponse type', fields: [{ name: 'name', type: 'text', required: true }, { name: 'body', type: 'text', required: true }], list: ['id', 'name', 'body'], search: ['name', 'body'] };
export const tickets: ResourceDef = {
  name: 'tickets', table: 'tickets', module: 'support', label: 'Ticket',
  fields: [{ name: 'subject', type: 'text', required: true }, { name: 'description', type: 'text' }, { name: 'category', type: 'text' }, { name: 'priority', type: 'enum', values: ['low', 'normal', 'high', 'urgent'] },
    { name: 'status', type: 'enum', values: ['open', 'pending', 'resolved', 'closed'] }, { name: 'contact_id', type: 'uuid', ref: 'contacts' }, { name: 'assignee_id', type: 'uuid', ref: 'users' }, { name: 'due_at', type: 'ts' }],
  list: ['id', 'number', 'subject', 'category', 'priority', 'status', 'contact_id', 'assignee_id', 'due_at', 'first_response_at', 'created_at'], joins: [contactJ, assignee],
  search: ['subject', 'category'], filters: ['status', 'priority', 'category', 'assignee_id', 'contact_id'], sorts: ['due_at', 'created_at', 'number'], events: { created: 'ticket.created' }, webhookContactField: 'contact_id',
  beforeWrite: async (d, ctx, id) => {
    const out = { ...d };
    if (d.status === 'resolved') (out as any).resolved_at = new Date().toISOString();
    if (id) return out;
    const n = await one<{ n: number }>('select coalesce(max(number),1000)+1 as n from tickets where workspace_id=$1', [ctx.workspaceId]);
    (out as any).number = n!.n;
    const pr = String(d.priority ?? 'normal');
    const sla = await one<any>('select resolution_hours from sla_policies where workspace_id=$1 and priority=$2', [ctx.workspaceId, pr]);
    if (sla && !d.due_at) (out as any).due_at = new Date(Date.now() + sla.resolution_hours * 3600_000).toISOString();
    if (!d.assignee_id) {
      const rule = await one<any>(`select assignee_id from routing_rules where workspace_id=$1 and active and (match_category is null or match_category=$2) and (match_priority is null or match_priority=$3) order by created_at limit 1`, [ctx.workspaceId, d.category ?? null, pr]);
      if (rule) (out as any).assignee_id = rule.assignee_id;
    }
    return out;
  },
};
export const kb: ResourceDef = {
  name: 'kb-articles', table: 'kb_articles', module: 'support', label: 'Article',
  fields: [{ name: 'title', type: 'text', required: true }, { name: 'slug', type: 'text', required: true }, { name: 'category', type: 'text' }, { name: 'body', type: 'text', max: 100000 }, { name: 'status', type: 'enum', values: ['draft', 'published'] }],
  list: ['id', 'title', 'slug', 'category', 'status', 'updated_at'], search: ['title', 'body'], filters: ['status', 'category'],
};
export const sla: ResourceDef = { name: 'sla-policies', table: 'sla_policies', module: 'support', label: 'SLA', fields: [{ name: 'priority', type: 'enum', values: ['low', 'normal', 'high', 'urgent'], required: true }, { name: 'first_response_hours', type: 'int', required: true }, { name: 'resolution_hours', type: 'int', required: true }], list: ['id', 'priority', 'first_response_hours', 'resolution_hours'] };
export const routing: ResourceDef = { name: 'routing-rules', table: 'routing_rules', module: 'support', label: 'Règle de routage', fields: [{ name: 'name', type: 'text', required: true }, { name: 'match_category', type: 'text' }, { name: 'match_priority', type: 'text' }, { name: 'assignee_id', type: 'uuid', ref: 'users' }, { name: 'active', type: 'bool' }], list: ['id', 'name', 'match_category', 'match_priority', 'assignee_id', 'active'], joins: [assignee] };

// ——— E-commerce, paiements, fidélité ———
export const products: ResourceDef = {
  name: 'products', table: 'products', module: 'ecommerce', label: 'Produit',
  fields: [{ name: 'name', type: 'text', required: true }, { name: 'sku', type: 'text' }, { name: 'category', type: 'text' }, { name: 'description', type: 'text' }, { name: 'price', type: 'num', required: true },
    { name: 'currency', type: 'text' }, { name: 'stock', type: 'int' }, { name: 'image_url', type: 'url' }, { name: 'variants', type: 'json' }, { name: 'active', type: 'bool' }],
  list: ['id', 'name', 'sku', 'category', 'price', 'currency', 'stock', 'image_url', 'active'], search: ['name', 'sku', 'category'], filters: ['category', 'active'], sorts: ['name', 'price', 'created_at'],
};
export const orders: ResourceDef = {
  name: 'orders', table: 'orders', module: 'ecommerce', label: 'Commande',
  fields: [{ name: 'contact_id', type: 'uuid', ref: 'contacts' }, { name: 'status', type: 'enum', values: ['cart', 'pending', 'paid', 'shipped', 'completed', 'cancelled', 'refunded', 'abandoned'] },
    { name: 'currency', type: 'text' }, { name: 'source', type: 'text' }],
  list: ['id', 'number', 'contact_id', 'status', 'currency', 'total', 'source', 'created_at'],
  detail: ['id', 'number', 'contact_id', 'status', 'currency', 'total', 'source', 'external_id', 'created_at', 'updated_at'], joins: [contactJ], search: ['number'], filters: ['status', 'contact_id', 'source'], sorts: ['total', 'created_at'],
};
export const payments: ResourceDef = {
  name: 'payments', table: 'payments', module: 'payments', label: 'Paiement',
  fields: [{ name: 'reconciled', type: 'bool' }],
  list: ['id', 'provider', 'provider_ref', 'amount', 'currency', 'status', 'payment_url', 'reconciled', 'contact_id', 'order_id', 'quote_id', 'created_at'], joins: [contactJ],
  filters: ['status', 'provider', 'reconciled'], sorts: ['amount', 'created_at'],
};
export const loyaltyPrograms: ResourceDef = {
  name: 'loyalty-programs', table: 'loyalty_programs', module: 'loyalty', label: 'Programme',
  fields: [{ name: 'name', type: 'text', required: true }, { name: 'points_per_unit', type: 'num' }, { name: 'tiers', type: 'json' }, { name: 'rewards', type: 'json' }, { name: 'expiry_days', type: 'int' }, { name: 'terms', type: 'text' }, { name: 'active', type: 'bool' }],
  list: ['id', 'name', 'points_per_unit', 'tiers', 'rewards', 'expiry_days', 'active'],
};
export const loyaltyTx: ResourceDef = {
  name: 'loyalty-transactions', table: 'loyalty_transactions', module: 'loyalty', label: 'Mouvement de points',
  fields: [{ name: 'program_id', type: 'uuid', required: true, ref: 'loyalty_programs' }, { name: 'contact_id', type: 'uuid', required: true, ref: 'contacts' }, { name: 'points', type: 'int', required: true }, { name: 'reason', type: 'text', required: true }],
  list: ['id', 'program_id', 'contact_id', 'points', 'reason', 'expires_at', 'created_at'], joins: [contactJ], filters: ['program_id', 'contact_id'],
  beforeWrite: async (d, ctx, id) => {
    if (id) return d;
    const p = await one<any>('select expiry_days from loyalty_programs where id=$1 and workspace_id=$2', [d.program_id, ctx.workspaceId]);
    return p?.expiry_days ? { ...d, expires_at: new Date(Date.now() + p.expiry_days * 86400_000).toISOString() } : d;
  },
  // Un ajout de points à la main déclenche les mêmes scénarios qu'un ajout automatique (e-mail, palier atteint).
  afterWrite: async (row, ctx, kind) => {
    if (kind !== 'create' || row.points <= 0) return;
    const p = await one<any>('select id, name, tiers from loyalty_programs where id=$1 and workspace_id=$2', [row.program_id, ctx.workspaceId]);
    if (p) await announce(ctx.workspaceId, p, row.contact_id, row.points, row.reason, row.id);
  },
};
export const coupons: ResourceDef = {
  name: 'coupons', table: 'coupons', module: 'loyalty', label: 'Coupon',
  fields: [{ name: 'code', type: 'text', required: true, max: 40 }, { name: 'program_id', type: 'uuid', ref: 'loyalty_programs' }, { name: 'contact_id', type: 'uuid', ref: 'contacts' },
    { name: 'kind', type: 'enum', values: ['percent', 'amount'] }, { name: 'value', type: 'num', required: true }, { name: 'wallet_pass', type: 'bool' }, { name: 'expires_at', type: 'ts' }],
  list: ['id', 'code', 'kind', 'value', 'contact_id', 'wallet_pass', 'expires_at', 'used_at'], joins: [contactJ], search: ['code'],
};

// ——— Données & analytics ———
export const customObjects: ResourceDef = {
  name: 'custom-objects', table: 'custom_objects', module: 'data', label: 'Objet personnalisé',
  fields: [{ name: 'key', type: 'text', required: true, max: 60 }, { name: 'name', type: 'text', required: true }, { name: 'schema', type: 'json' }], list: ['id', 'key', 'name', 'schema', 'created_at'],
  beforeWrite: customFields.beforeWrite,
};
export const customRecords: ResourceDef = {
  name: 'custom-records', table: 'custom_records', module: 'data', label: 'Enregistrement',
  fields: [{ name: 'object_id', type: 'uuid', required: true, ref: 'custom_objects' }, { name: 'contact_id', type: 'uuid', ref: 'contacts' }, { name: 'data', type: 'json', required: true }, { name: 'source', type: 'text' }],
  list: ['id', 'object_id', 'contact_id', 'data', 'source', 'updated_at'], filters: ['object_id', 'contact_id'],
};
export const events: ResourceDef = { name: 'events', table: 'events', module: 'data', label: 'Événement', fields: [], list: ['id', 'type', 'contact_id', 'payload', 'source', 'created_at'], filters: ['type', 'contact_id', 'source'] };
export const reports: ResourceDef = {
  name: 'reports', table: 'reports', module: 'analytics', label: 'Rapport', fields: [{ name: 'name', type: 'text', required: true }, { name: 'definition', type: 'json', required: true }],
  list: ['id', 'name', 'definition', 'created_at'], beforeWrite: (d, ctx, id) => (id ? d : { ...d, created_by: ctx.userId }),
};
export const teams: ResourceDef = { name: 'teams', table: 'teams', module: 'admin', label: 'Équipe', fields: [{ name: 'name', type: 'text', required: true }], list: ['id', 'name', 'created_at'] };

export const ALL = [contacts, companies, lists, segments, tags, customFields, scoringRules, notes, activities, pipelines, stages, deals, tasks, quotes, meetings, bookingPages, calls, documents,
  templates, campaigns, forms, pages, popups, suppressions, pushSubscriptions, conversations, replyTemplates, tickets, kb, sla, routing, products, orders, payments, loyaltyPrograms, loyaltyTx, coupons,
  customObjects, customRecords, events, reports, teams];
