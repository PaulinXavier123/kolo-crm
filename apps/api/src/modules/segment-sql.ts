import { z } from 'zod';

// Segments dynamiques : groupes ET/OU imbriqués, négation, opérateurs de comparaison, dates et comportement observé.
export const FIELDS: Record<string, string> = {
  first_name: 'c.first_name', last_name: 'c.last_name', email: 'c.email::text', phone: 'c.phone', job_title: 'c.job_title', city: 'c.city', country: 'c.country',
  source: 'c.source', status: 'c.status', score: 'c.score', created_at: 'c.created_at', last_interaction_at: 'c.last_interaction_at', birthday: 'c.birthday',
  owner_id: 'c.owner_id::text', company_id: 'c.company_id::text', email_consent: 'c.email_consent', sms_consent: 'c.sms_consent', whatsapp_consent: 'c.whatsapp_consent',
};
export const OPERATORS = ['eq', 'neq', 'gt', 'lt', 'contains', 'not_contains', 'empty', 'not_empty', 'before', 'after', 'has_tag', 'not_has_tag', 'in_list', 'did_event', 'not_did_event'] as const;

export type Rule = { field: string; operator: (typeof OPERATORS)[number]; value?: unknown; days?: number };
export type Group = { op: 'and' | 'or'; not?: boolean; rules: (Rule | Group)[] };

const RuleZ: z.ZodType<Rule> = z.object({ field: z.string().max(80), operator: z.enum(OPERATORS), value: z.any().optional(), days: z.number().int().positive().max(3650).optional() });
export const GroupZ: z.ZodType<Group> = z.lazy(() => z.object({ op: z.enum(['and', 'or']), not: z.boolean().optional(), rules: z.array(z.union([RuleZ, GroupZ])).max(50) }));

export function buildSegmentWhere(def: Group, params: unknown[], depth = 0): string {
  if (depth > 5) throw new Error('Segment trop imbriqué');
  const parts = def.rules.map((r) => ('rules' in r ? buildSegmentWhere(r, params, depth + 1) : ruleSql(r, params)));
  if (!parts.length) return 'true';
  const sql = `(${parts.join(def.op === 'or' ? ' or ' : ' and ')})`;
  return def.not ? `(not ${sql})` : sql;
}

function ruleSql(r: Rule, params: unknown[]): string {
  const p = (v: unknown) => { params.push(v); return `$${params.length}`; };
  if (r.operator === 'has_tag') return `${p(String(r.value))} = any(c.tags)`;
  if (r.operator === 'not_has_tag') return `not (${p(String(r.value))} = any(c.tags))`;
  if (r.operator === 'in_list') return `exists (select 1 from list_memberships lm where lm.contact_id=c.id and lm.list_id=${p(String(r.value))}::uuid and lm.status='subscribed')`;
  if (r.operator === 'did_event' || r.operator === 'not_did_event') {
    const s = `exists (select 1 from events e where e.contact_id=c.id and e.type=${p(String(r.value))} and e.created_at > now() - (${p(r.days ?? 30)} || ' days')::interval)`;
    return r.operator === 'did_event' ? s : `not ${s}`;
  }
  let col = FIELDS[r.field];
  if (!col && r.field.startsWith('attributes.')) {
    const key = r.field.slice(11);
    if (!/^[a-z0-9_]{1,60}$/i.test(key)) throw new Error('Attribut invalide');
    col = `(c.attributes->>${p(key)})`;
  }
  if (!col) throw new Error(`Champ inconnu : ${r.field}`);
  switch (r.operator) {
    case 'eq': return `${col}::text = ${p(String(r.value))}`;
    case 'neq': return `${col}::text is distinct from ${p(String(r.value))}`;
    case 'gt': return `(${col})::numeric > ${p(Number(r.value))}`;
    case 'lt': return `(${col})::numeric < ${p(Number(r.value))}`;
    case 'contains': return `${col}::text ilike ${p(`%${String(r.value)}%`)}`;
    case 'not_contains': return `coalesce(${col}::text,'') not ilike ${p(`%${String(r.value)}%`)}`;
    case 'empty': return `(${col} is null or ${col}::text = '')`;
    case 'not_empty': return `(${col} is not null and ${col}::text <> '')`;
    case 'before': return `(${col})::timestamptz < ${p(String(r.value))}::timestamptz`;
    case 'after': return `(${col})::timestamptz > ${p(String(r.value))}::timestamptz`;
  }
  throw new Error('Opérateur non géré');
}
