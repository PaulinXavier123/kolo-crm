import { q } from '../lib/db.js';
import { buildSegmentWhere, GroupZ } from './segment-sql.js';

// Destinataires d'une campagne : listes + segments, consentement du canal obligatoire, liste de suppression exclue.
export async function audienceSql(ws: string, channel: string, audience: { list_ids?: string[]; segment_ids?: string[] }) {
  const params: unknown[] = [ws];
  const ors: string[] = [];
  if (audience.list_ids?.length) { params.push(audience.list_ids); ors.push(`exists (select 1 from list_memberships lm where lm.contact_id=c.id and lm.list_id = any($${params.length}::uuid[]) and lm.status='subscribed')`); }
  if (audience.segment_ids?.length) {
    const segs = await q<any>('select definition from segments where id = any($1) and workspace_id=$2', [audience.segment_ids, ws]);
    for (const s of segs) ors.push(buildSegmentWhere(GroupZ.parse(s.definition), params));
  }
  const consent = channel === 'sms' ? 'c.sms_consent' : channel === 'whatsapp' ? 'c.whatsapp_consent' : 'c.email_consent';
  const addr = channel === 'email' ? 'c.email::text' : 'c.phone';
  const supChannel = channel === 'push' ? 'email' : channel;
  return {
    sql: `select c.id, c.first_name, c.last_name, c.email::text as email, c.phone, ${addr} as address from contacts c
      where c.workspace_id=$1 and c.archived_at is null and ${addr} is not null and ${consent} and (${ors.length ? ors.join(' or ') : 'false'})
      and not exists (select 1 from suppression_lists s where s.workspace_id=c.workspace_id and s.channel='${supChannel}' and s.value=${addr})`,
    params,
  };
}
