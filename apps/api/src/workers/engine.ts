import { q, one, tx } from '../lib/db.js';
import { enqueue } from '../lib/queue.js';
import { hmac, decrypt } from '../lib/crypto.js';
import { assertPublicUrl, fetchWithTimeout } from '../lib/http.js';
import { sendEmail } from '../providers/email.js';
import { sendSms } from '../providers/sms.js';
import { sendWhatsApp } from '../providers/whatsapp.js';
import { renderBlocks, emailLayout, personalize } from '../modules/render.js';
import { notify } from '../modules/notify.js';
import { emit } from '../lib/events.js';
import { config } from '../lib/config.js';
import { unsubToken } from '../modules/marketing.js';
import { trackLinks } from './campaigns.js';
import { awardPoints } from '../lib/loyalty.js';
import crypto from 'node:crypto';

const MAX_STEPS_PER_RUN = 50; // garde-fou anti-boucle

// ——— Diffusion d'un événement : webhooks, scénarios, scoring, dernière interaction ———
export async function dispatchEvent(eventId: string) {
  const ev = await one<any>('select id, workspace_id, type, contact_id, payload, created_at from events where id=$1', [eventId]);
  if (!ev) return;
  const [hooks, flows, rules] = await Promise.all([
    q<any>(`select id from webhooks where workspace_id=$1 and active and $2 = any(events)`, [ev.workspace_id, ev.type]),
    q<any>(`select id, trigger, allow_reentry from workflows where workspace_id=$1 and status='active' and trigger->>'type' = $2`, [ev.workspace_id, ev.type === 'page.viewed' ? '_' : ev.type]),
    ev.contact_id ? q<any>(`select id, points from scoring_rules where workspace_id=$1 and active and event_type=$2`, [ev.workspace_id, ev.type]) : Promise.resolve([]),
  ]);
  for (const h of hooks) {
    const d = await one<any>(`insert into webhook_deliveries (workspace_id, webhook_id, event_id, event, payload) values ($1,$2,$3,$4,$5) on conflict do nothing returning id`,
      [ev.workspace_id, h.id, ev.id, ev.type, { id: ev.id, type: ev.type, created_at: ev.created_at, contact_id: ev.contact_id, data: ev.payload }]);
    if (d) await enqueue('webhooks', 'deliver', { deliveryId: d.id }, { attempts: 8, backoff: { type: 'exponential', delay: 10_000 } });
  }
  if (ev.contact_id) {
    // Espace clients : un client engagé (vente gagnée, paiement confirmé, statut « client ») reçoit son tableau de bord.
    if (['deal.won', 'payment.succeeded', 'contact.updated'].includes(ev.type)) await import('../modules/clients.js').then((m) => m.syncFromEvent(ev)).catch((e) => console.error('[clients] synchronisation', e.message));
    for (const f of flows) {
      if (!matchesFilter(f.trigger.filter, ev.payload)) continue;
      // Contrôle de doublons : un contact n'entre qu'une fois dans un scénario (sauf ré-entrée autorisée).
      const dedupe = f.allow_reentry ? `${ev.contact_id}:${ev.id}` : ev.contact_id;
      const exec = await one<any>(`insert into workflow_executions (workspace_id, workflow_id, contact_id, dedupe_key, context, current_step, status)
        values ($1,$2,$3,$4,$5,(select key from workflow_steps where workflow_id=$2 order by position limit 1),'waiting') on conflict (workflow_id, dedupe_key) do nothing returning id`,
        [ev.workspace_id, f.id, ev.contact_id, dedupe, { event: ev.type, payload: ev.payload }]);
      if (exec) await enqueue('automation', 'run', { executionId: exec.id }, { jobId: `exec-${exec.id}-0` });
    }
    if (rules.length) await tx(async (c) => {
      for (const r of rules) await q(`insert into score_events (workspace_id, contact_id, rule_id, event_type, points) values ($1,$2,$3,$4,$5)`, [ev.workspace_id, ev.contact_id, r.id, ev.type, r.points], c);
      await q(`update contacts set score = greatest(0, score + $2) where id=$1`, [ev.contact_id, rules.reduce((s, r) => s + r.points, 0)], c);
    });
    if (!['contact.updated', 'contact.created'].includes(ev.type)) await q(`update contacts set last_interaction_at = greatest(coalesce(last_interaction_at, $2), $2) where id=$1`, [ev.contact_id, ev.created_at]);
  }
}
function matchesFilter(filter: Record<string, any> | undefined, payload: any) {
  if (!filter) return true;
  return Object.entries(filter).every(([k, v]) => String(k.split('.').reduce((o: any, p) => o?.[p], payload) ?? '') === String(v));
}

// ——— Livraison d'un webhook (signature HMAC-SHA256 horodatée) ———
export async function deliverWebhook(deliveryId: string, attempt: number) {
  const d = await one<any>(`select d.id, d.payload, d.event, d.event_id, w.url, w.secret_encrypted, w.active from webhook_deliveries d join webhooks w on w.id=d.webhook_id where d.id=$1`, [deliveryId]);
  if (!d || !d.active) return;
  const body = JSON.stringify(d.payload); const ts = Math.floor(Date.now() / 1000);
  const sig = hmac(decrypt(d.secret_encrypted), `${ts}.${body}`);
  try {
    await assertPublicUrl(d.url);
    const res = await fetchWithTimeout(d.url, { method: 'POST', redirect: 'manual', headers: { 'content-type': 'application/json', 'user-agent': 'KOLO-CRM-Webhooks/1.0', 'x-kolo-event': d.event, 'x-kolo-delivery': d.event_id, 'x-kolo-signature': `t=${ts},v1=${sig}` }, body }, 10_000);
    await q(`update webhook_deliveries set status=$2, response_code=$3, attempts=$4, last_error=null where id=$1`, [d.id, res.ok ? 'delivered' : 'failed', res.status, attempt]);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
  } catch (e: any) {
    await q(`update webhook_deliveries set status='failed', attempts=$2, last_error=$3 where id=$1`, [d.id, attempt, String(e.message).slice(0, 300)]);
    throw e; // BullMQ retentera avec back-off exponentiel
  }
}

// ——— Moteur d'exécution des scénarios ———
export async function runExecution(executionId: string) {
  for (let i = 0; i < MAX_STEPS_PER_RUN; i++) {
    const ex = await one<any>(`select e.id, e.workspace_id, e.workflow_id, e.contact_id, e.current_step, e.context, e.status, e.steps_run, w.status as wf_status
      from workflow_executions e join workflows w on w.id=e.workflow_id where e.id=$1`, [executionId]);
    if (!ex || !['running', 'waiting'].includes(ex.status)) return;
    if (ex.wf_status === 'paused') { await q(`update workflow_executions set status='paused' where id=$1`, [ex.id]); return; }
    if (ex.steps_run > 500) return fail(ex.id, null, 'Nombre maximal d\'étapes atteint (boucle probable)');
    if (!ex.current_step) { await q(`update workflow_executions set status='completed', current_step=null where id=$1`, [ex.id]); return; }
    const step = await one<any>(`select key, type, config, next_key, else_key from workflow_steps where workflow_id=$1 and key=$2`, [ex.workflow_id, ex.current_step]);
    if (!step) return fail(ex.id, ex.current_step, 'Étape introuvable');
    const contact = await one<any>(`select c.id, c.first_name, c.last_name, c.email::text as email, c.phone, c.tags, c.score, c.status, c.attributes, c.email_consent, c.sms_consent, c.whatsapp_consent, c.owner_id, co.name as company
      from contacts c left join companies co on co.id=c.company_id where c.id=$1`, [ex.contact_id]);
    if (!contact) return fail(ex.id, step.key, 'Contact supprimé');
    try {
      const r = await runStep(ex, step, contact);
      if (r.wait) {
        await q(`update workflow_executions set status='waiting', current_step=$2, next_run_at=$3, steps_run=steps_run+1 where id=$1`, [ex.id, step.next_key, r.wait]);
        await log(ex.id, step.key, 'ok', `Attente jusqu'au ${r.wait.toISOString()}`);
        await enqueue('automation', 'run', { executionId: ex.id }, { delay: r.wait.getTime() - Date.now(), jobId: `exec-${ex.id}-${ex.steps_run + 1}` });
        return;
      }
      await log(ex.id, step.key, 'ok', r.message ?? step.type);
      const next = r.branch === 'else' ? step.else_key : step.next_key;
      await q(`update workflow_executions set status='running', current_step=$2, steps_run=steps_run+1, error=null where id=$1`, [ex.id, step.type === 'end' ? null : next]);
    } catch (e: any) {
      await log(ex.id, step.key, 'error', String(e.message).slice(0, 500));
      throw Object.assign(e, { executionId: ex.id }); // reprise automatique par BullMQ, puis échec définitif journalisé
    }
  }
}
async function fail(id: string, step: string | null, msg: string) { await q(`update workflow_executions set status='failed', error=$2 where id=$1`, [id, msg]); await log(id, step, 'error', msg); }
export async function markExecutionFailed(id: string, msg: string) { await q(`update workflow_executions set status='failed', error=$2 where id=$1 and status in ('running','waiting')`, [id, msg.slice(0, 500)]); }
const log = (id: string, step: string | null, status: string, message: string) => q(`insert into workflow_logs (execution_id, step_key, status, message) values ($1,$2,$3,$4)`, [id, step, status, message]);

async function runStep(ex: any, step: any, c: any): Promise<{ wait?: Date; branch?: 'else'; message?: string }> {
  const cfg = step.config ?? {}; const ws = ex.workspace_id; const vars = { contact: c, event: ex.context?.payload ?? {} };
  // Le message est enregistré avant l'envoi : son identifiant sert au lien de désinscription et au suivi des ouvertures et clics.
  const send = async (channel: string, to: string, subject: string | null, transactional: boolean, go: (mid: string) => Promise<{ provider: string; messageId: string }>) => {
    const m = await one<any>(`insert into messages (workspace_id, contact_id, channel, to_address, subject, status, template_key, transactional) values ($1,$2,$3,$4,$5,'queued',$6,$7) returning id`, [ws, c.id, channel, to, subject, `workflow:${ex.workflow_id}`, transactional]);
    try {
      const res = await go(m.id);
      await q(`update messages set provider=$2, provider_message_id=$3, status='sent', sent_at=now() where id=$1`, [m.id, res.provider, res.messageId]);
    } catch (e: any) { await q(`update messages set status='failed', error=$2 where id=$1`, [m.id, String(e.message).slice(0, 300)]); throw e; }
    await q(`insert into activities (workspace_id, type, subject, contact_id) values ($1,$2,$3,$4)`, [ws, channel, `${channel.toUpperCase()} automatique : ${subject ?? ''}`.slice(0, 300), c.id]);
  };
  switch (step.type) {
    case 'wait': {
      const ms = (Number(cfg.minutes) || 0) * 60_000 + (Number(cfg.hours) || 0) * 3600_000 + (Number(cfg.days) || 0) * 86400_000;
      return { wait: new Date(Date.now() + Math.max(ms, 60_000)) };
    }
    case 'condition': {
      // « status » ou « contact.status » : un champ sans préfixe désigne le contact.
      const path = String(cfg.field ?? ''); const full = /^(contact|event)\./.test(path) ? path : `contact.${path}`;
      const v = full.split('.').reduce((o: any, p: string) => o?.[p], vars);
      const sv = String(v ?? '').toLowerCase(), cv = String(cfg.value ?? '').toLowerCase();
      const ok = cfg.operator === 'has_tag' ? (c.tags ?? []).map((t: string) => t.toLowerCase()).includes(cv)
        : cfg.operator === 'gt' ? Number(v) > Number(cfg.value) : cfg.operator === 'lt' ? Number(v) < Number(cfg.value)
        : cfg.operator === 'not_empty' ? v != null && v !== '' : cfg.operator === 'contains' ? sv.includes(cv)
        : cfg.operator === 'neq' ? sv !== cv : sv === cv;
      return ok ? { message: 'Condition vraie' } : { branch: 'else', message: 'Condition fausse' };
    }
    case 'send_email': {
      // Un e-mail transactionnel (confirmation demandée par la personne) part sans consentement marketing ; les autres le respectent.
      const isTx = cfg.transactional === true;
      if (!c.email || (!isTx && !c.email_consent)) return { message: 'Ignoré : pas d\'e-mail ou pas de consentement' };
      if (!isTx) { const sup = await one(`select 1 from suppression_lists where workspace_id=$1 and channel='email' and value=$2`, [ws, c.email]); if (sup) return { message: 'Ignoré : adresse en liste de suppression' }; }
      const tpl = cfg.templateId ? await one<any>(`select subject, blocks from email_templates where id=$1 and workspace_id=$2`, [cfg.templateId, ws]) : null;
      const subject = personalize(tpl?.subject ?? cfg.subject ?? '', vars);
      const transactional = isTx;
      await send('email', c.email, subject, transactional, async (mid) => {
        const unsub = `${config.API_PUBLIC_URL}/u/${unsubToken(mid)}`;
        const inner = renderBlocks(tpl?.blocks ?? [{ type: 'text', text: cfg.body ?? '' }], vars);
        const html = trackLinks(emailLayout(inner, { unsubscribeUrl: transactional ? undefined : unsub, pixelUrl: `${config.API_PUBLIC_URL}/t/o/${mid}`, preheader: personalize(cfg.preheader ?? '', vars) }), mid);
        return sendEmail(ws, { to: c.email, subject, html, headers: transactional ? undefined : { 'List-Unsubscribe': `<${unsub}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' } });
      });
      return { message: `E-mail envoyé : ${subject}` };
    }
    case 'send_sms': {
      if (!c.phone || !c.sms_consent) return { message: 'Ignoré : pas de téléphone ou pas de consentement' };
      const body = personalize(cfg.body ?? '', vars); await send('sms', c.phone, body.slice(0, 60), false, (mid) => sendSms(ws, c.phone, `${body}\nStop SMS : ${config.API_PUBLIC_URL}/u/${unsubToken(mid)}`, 'marketing')); return { message: 'SMS envoyé' };
    }
    case 'send_whatsapp': {
      if (!c.phone || !c.whatsapp_consent) return { message: 'Ignoré : pas de consentement WhatsApp' };
      if (!cfg.template && cfg.text) {
        // Message libre : autorisé par Meta seulement dans les 24 h qui suivent un message du contact.
        const last = await one<any>(`select max(m.created_at) as at from conversation_messages m join conversations v on v.id=m.conversation_id where v.contact_id=$1 and v.channel='whatsapp' and m.direction='in'`, [c.id]);
        if (!last?.at || Date.now() - new Date(last.at).getTime() > 24 * 3600_000) return { message: 'Ignoré : aucun message reçu du contact depuis moins de 24 h (utiliser un modèle approuvé)' };
        const body = personalize(String(cfg.text), vars);
        await send('whatsapp', c.phone, body.slice(0, 80), true, () => sendWhatsApp(ws, c.phone, { text: body }));
        const conv = await one<any>(`select id from conversations where workspace_id=$1 and channel='whatsapp' and contact_id=$2 order by last_message_at desc nulls last limit 1`, [ws, c.id]);
        if (conv) await q(`insert into conversation_messages (workspace_id, conversation_id, direction, body, status) values ($1,$2,'out',$3,'sent')`, [ws, conv.id, body]);
        return { message: 'Réponse WhatsApp envoyée' };
      }
      await send('whatsapp', c.phone, cfg.template, false, () => sendWhatsApp(ws, c.phone, { template: cfg.template, variables: (cfg.variables ?? []).map((v: string) => personalize(v, vars)) })); return { message: 'WhatsApp envoyé' };
    }
    case 'notify': {
      const uid = cfg.userId ?? c.owner_id; if (uid) await notify(ws, uid, personalize(cfg.title ?? 'Notification d\'automatisation', vars), personalize(cfg.body ?? '', vars), `/r/contacts/${c.id}/`);
      return { message: 'Notification créée' };
    }
    case 'add_tag': await q(`update contacts set tags = array(select distinct unnest(tags || $2::text)) where id=$1`, [c.id, cfg.tag]); return { message: `Tag ajouté : ${cfg.tag}` };
    case 'remove_tag': await q(`update contacts set tags = array_remove(tags, $2) where id=$1`, [c.id, cfg.tag]); return { message: `Tag retiré : ${cfg.tag}` };
    case 'set_attribute': {
      const allowed = ['status', 'source', 'city', 'job_title']; cfg.field = String(cfg.field ?? '').replace(/^(contact\.)?attributes\./, '').replace(/^contact\./, '');
      if (allowed.includes(cfg.field)) await q(`update contacts set ${cfg.field}=$2 where id=$1`, [c.id, personalize(String(cfg.value ?? ''), vars)]);
      else await q(`update contacts set attributes = attributes || jsonb_build_object($2::text, $3::text) where id=$1`, [c.id, String(cfg.field).slice(0, 60), String(cfg.value ?? '')]);
      await q(`insert into contact_attributes (workspace_id, contact_id, key, value, source) values ($1,$2,$3,$4,'automation')`, [ws, c.id, cfg.field, JSON.stringify(cfg.value ?? null)]);
      return { message: `Attribut ${cfg.field} mis à jour` };
    }
    case 'add_to_list': await q(`insert into list_memberships (list_id, contact_id) select $1, $2 where exists (select 1 from lists where id=$1 and workspace_id=$3) on conflict (list_id, contact_id) do update set status='subscribed'`, [cfg.listId, c.id, ws]); return { message: 'Ajouté à la liste' };
    case 'create_task': await q(`insert into tasks (workspace_id, title, type, due_at, assignee_id, contact_id, priority) values ($1,$2,$3, now() + ($4 || ' hours')::interval, $5, $6, $7)`,
      [ws, personalize(cfg.title ?? 'Relancer {{contact.first_name}}', vars), cfg.taskType ?? 'follow_up', Number(cfg.dueInHours ?? 24), cfg.assigneeId ?? c.owner_id, c.id, cfg.priority ?? 'normal']); return { message: 'Tâche créée' };
    case 'create_deal': {
      const pl = await one<any>(`select p.id, (select id from pipeline_stages s where s.pipeline_id=p.id order by position limit 1) as stage_id from pipelines p where p.workspace_id=$1 order by is_default desc limit 1`, [ws]);
      if (!pl) return { message: 'Aucun pipeline' };
      const d = await one<any>(`insert into deals (workspace_id, name, pipeline_id, stage_id, value, owner_id, source) values ($1,$2,$3,$4,$5,$6,'automatisation') returning id`, [ws, personalize(cfg.name ?? 'Opportunité — {{contact.first_name}} {{contact.last_name}}', vars), pl.id, pl.stage_id, Number(cfg.value ?? 0), c.owner_id]);
      await q(`insert into deal_contacts (deal_id, contact_id) values ($1,$2)`, [d.id, c.id]);
      await emit(ws, 'deal.created', { id: d.id }, { contactId: c.id }); return { message: 'Opportunité créée' };
    }
    case 'assign': {
      // Attribution tournante (round-robin) parmi les utilisateurs indiqués.
      const users: string[] = cfg.userIds ?? []; if (!users.length) return { message: 'Aucun utilisateur' };
      const n = await one<any>(`select count(*)::int as n from workflow_logs l join workflow_executions e on e.id=l.execution_id where e.workflow_id=$1 and l.step_key=$2 and l.status='ok'`, [ex.workflow_id, step.key]);
      await q(`update contacts set owner_id=$2 where id=$1`, [c.id, users[n.n % users.length]]); return { message: 'Responsable attribué' };
    }
    case 'webhook': {
      await assertPublicUrl(cfg.url);
      const res = await fetchWithTimeout(cfg.url, { method: 'POST', redirect: 'manual', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ contact: { id: c.id, first_name: c.first_name, last_name: c.last_name, email: c.email }, event: ex.context?.event }) }, 10_000);
      if (!res.ok) throw new Error(`Webhook ${res.status}`); return { message: `Webhook ${res.status}` };
    }
    case 'add_points': {
      // Points de fidélité : nombre fixe, ou calculé sur le montant de l'événement (paiement) avec le barème du programme.
      const prog = await one<any>('select id, name, points_per_unit, expiry_days, tiers from loyalty_programs where id=$1 and workspace_id=$2 and active', [cfg.programId, ws]);
      if (!prog) return { message: 'Ignoré : programme de fidélité introuvable ou inactif' };
      const amount = Number(vars.event?.amount ?? 0);
      const points = cfg.fromAmount ? Math.floor(amount * Number(prog.points_per_unit)) : Math.trunc(Number(cfg.points) || 0);
      if (!points) return { message: 'Ignoré : 0 point à attribuer' };
      const reason = personalize(String(cfg.reason || 'Points de fidélité'), vars).replace(/&#39;/g, '’').slice(0, 200);
      await awardPoints(ws, prog, c.id, points, reason, `wf-${ex.id}-${step.key}`);
      return { message: `${points} points ajoutés (${prog.name})` };
    }
    case 'create_coupon': {
      // Code personnel à usage unique, rattaché au contact, réutilisable par les étapes suivantes : {{event.coupon.code}}, {{event.coupon.expires}}.
      const prev = ex.context?.payload?.coupon;
      if (prev?.step === step.key) return { message: `Code déjà créé : ${prev.code}` };
      const kind = cfg.kind === 'amount' ? 'amount' : 'percent'; const value = Number(cfg.value ?? 10); const days = Math.max(1, Number(cfg.days ?? 30));
      if (!(value > 0) || (kind === 'percent' && value > 100)) throw new Error('Valeur du code invalide');
      const prefix = String(cfg.prefix || 'KOLO').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 20) || 'KOLO';
      const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let row: any = null;
      for (let t = 0; t < 5 && !row; t++) {
        const code = `${prefix}-${Array.from({ length: 5 }, () => ALPHA[crypto.randomInt(ALPHA.length)]).join('')}`;
        row = await one<any>(`insert into coupons (workspace_id, code, contact_id, program_id, kind, value, wallet_pass, expires_at) values ($1,$2,$3,$4,$5,$6,true, now() + ($7 || ' days')::interval)
          on conflict (workspace_id, code) do nothing returning code, expires_at`, [ws, code, c.id, cfg.programId || null, kind, value, String(days)]);
      }
      if (!row) throw new Error('Impossible de générer un code unique');
      const coupon = { step: step.key, code: row.code, value: kind === 'percent' ? `${value} %` : `${value.toLocaleString('fr-FR')} FCFA`,
        expires: new Date(row.expires_at).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Africa/Abidjan' }) };
      await q(`update workflow_executions set context = jsonb_set(coalesce(context, '{}'::jsonb), '{payload}', coalesce(context->'payload', '{}'::jsonb) || jsonb_build_object('coupon', $2::jsonb)) where id=$1`, [ex.id, JSON.stringify(coupon)]);
      ex.context = { ...(ex.context ?? {}), payload: { ...(ex.context?.payload ?? {}), coupon } };
      return { message: `Code créé : ${row.code} (${coupon.value}, jusqu’au ${coupon.expires})` };
    }
    case 'end': return { message: 'Fin du scénario' };
  }
  throw new Error(`Type d'étape inconnu : ${step.type}`);
}
