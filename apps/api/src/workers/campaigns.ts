import { q, one } from '../lib/db.js';
import { config } from '../lib/config.js';
import { audienceSql } from '../modules/audience.js';
import { renderBlocks, emailLayout, personalize } from '../modules/render.js';
import { signLink, unsubToken } from '../modules/marketing.js';
import { sendEmail } from '../providers/email.js';
import { sendSms } from '../providers/sms.js';
import { sendWhatsApp } from '../providers/whatsapp.js';
import { emit } from '../lib/events.js';
import { invalidatePrefix } from '../lib/redis.js';

const BATCH = 200, CONCURRENCY = 8;

// Ajoute suivi des clics (liens signés) à chaque lien http(s) du contenu.
export function trackLinks(html: string, mid: string) {
  return html.replace(/href="(https?:\/\/[^"]+)"/g, (_, url) => {
    const u = url.replace(/&amp;/g, '&');
    // Le lien de désinscription n'est jamais compté comme un clic (sinon : points d'intérêt et scénarios déclenchés à tort).
    if (u.startsWith(`${config.API_PUBLIC_URL}/u/`)) return `href="${url}"`;
    return `href="${config.API_PUBLIC_URL}/t/c/${mid}?u=${encodeURIComponent(u)}&s=${signLink(mid, u)}"`;
  });
}

export async function sendCampaign(campaignId: string) {
  const c = await one<any>(`select c.id, c.workspace_id, c.status, c.channel, c.subject, c.subject_b, c.ab_split, c.blocks, c.body, c.whatsapp_template, c.audience, c.sender_name, c.sender_email, w.name as ws_name
    from campaigns c join workspaces w on w.id=c.workspace_id where c.id=$1`, [campaignId]);
  if (!c || !['scheduled', 'sending'].includes(c.status)) return; // annulée entre-temps
  await q(`update campaigns set status='sending' where id=$1`, [c.id]);
  // 1. Matérialiser les destinataires (une ligne par contact, idempotent grâce à la contrainte unique campagne/contact).
  const { sql, params } = await audienceSql(c.workspace_id, c.channel, c.audience);
  const pIdx = params.length;
  await q(`insert into messages (workspace_id, campaign_id, contact_id, channel, to_address, subject, variant, status)
    select $${pIdx + 1}, $${pIdx + 2}, a.id, $${pIdx + 3}, a.address, null,
      case when $${pIdx + 4}::int > 0 and $${pIdx + 5}::text is not null then (case when abs(hashtext(a.id::text)) % 100 < $${pIdx + 4}::int then 'B' else 'A' end) else null end, 'queued'
    from (${sql}) a on conflict (campaign_id, contact_id) do nothing`, [...params, c.workspace_id, c.id, c.channel, c.ab_split ?? 0, c.subject_b ?? null]);
  // 2. Envoyer par lots avec une concurrence bornée.
  for (;;) {
    const fresh = await one<any>(`select status from campaigns where id=$1`, [c.id]); if (fresh?.status === 'cancelled') return;
    const batch = await q<any>(`select m.id, m.to_address, m.variant, m.contact_id, ct.first_name, ct.last_name, ct.email::text as email, co.name as company
      from messages m left join contacts ct on ct.id=m.contact_id left join companies co on co.id=ct.company_id where m.campaign_id=$1 and m.status='queued' limit ${BATCH}`, [c.id]);
    if (!batch.length) break;
    for (let i = 0; i < batch.length; i += CONCURRENCY) {
      await Promise.all(batch.slice(i, i + CONCURRENCY).map(async (m) => {
        const vars = { contact: { first_name: m.first_name, last_name: m.last_name, email: m.email, company: m.company } };
        try {
          let res;
          if (c.channel === 'email') {
            const subject = personalize(m.variant === 'B' ? c.subject_b : c.subject, vars);
            const unsub = `${config.API_PUBLIC_URL}/u/${unsubToken(m.id)}`;
            const html = trackLinks(emailLayout(renderBlocks(c.blocks ?? [], vars), { unsubscribeUrl: unsub, pixelUrl: `${config.API_PUBLIC_URL}/t/o/${m.id}`, company: c.ws_name }), m.id);
            res = await sendEmail(c.workspace_id, { to: m.to_address, subject, html, fromName: c.sender_name, fromEmail: c.sender_email, headers: { 'List-Unsubscribe': `<${unsub}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' } });
            await q(`update messages set subject=$2 where id=$1`, [m.id, subject]);
          } else if (c.channel === 'sms') {
            // Mention de désinscription obligatoire : lien personnel qui retire le consentement SMS.
            res = await sendSms(c.workspace_id, m.to_address, `${personalize(c.body ?? '', vars)}\nStop SMS : ${config.API_PUBLIC_URL}/u/${unsubToken(m.id)}`, 'marketing');
          } else if (c.channel === 'whatsapp') {
            res = await sendWhatsApp(c.workspace_id, m.to_address, { template: c.whatsapp_template, variables: [m.first_name ?? ''] });
          } else throw new Error('Canal push : utilisez le SDK push (voir docs)');
          await q(`update messages set status=$2, provider=$3, provider_message_id=$4, sent_at=now() where id=$1`, [m.id, res.provider === 'sandbox' ? 'delivered' : 'sent', res.provider, res.messageId]);
          if (res.provider === 'sandbox') await q(`insert into message_events (workspace_id, message_id, type) values ($1,$2,'delivered')`, [c.workspace_id, m.id]);
        } catch (e: any) {
          await q(`update messages set status='failed', error=$2 where id=$1`, [m.id, String(e.message).slice(0, 300)]);
        }
      }));
    }
  }
  // 3. Statistiques finales.
  const s = await one<any>(`select count(*)::int as sent, count(*) filter (where status in ('delivered','read'))::int as delivered, count(*) filter (where status='failed')::int as failed from messages where campaign_id=$1`, [c.id]);
  await q(`update campaigns set status='sent', sent_at=now(), stats=$2 where id=$1`, [c.id, s]);
  await q(`insert into activities (workspace_id, type, subject, contact_id) select workspace_id, 'campaign', $2, contact_id from messages where campaign_id=$1 and status <> 'failed' and contact_id is not null`, [c.id, `Campagne reçue : ${c.subject ?? c.channel}`]);
  await emit(c.workspace_id, 'campaign.sent', { campaignId: c.id, ...s });
  await invalidatePrefix(`dash:${c.workspace_id}`);
}
