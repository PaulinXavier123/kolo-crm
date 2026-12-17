import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { q, one, tx } from '../lib/db.js';
import { config } from '../lib/config.js';
import { requirePerm, ctxOf } from '../lib/context.js';
import { badRequest, notFound } from '../lib/errors.js';
import { audit } from '../lib/audit.js';
import { emit } from '../lib/events.js';
import { enqueue, dequeue } from '../lib/queue.js';
import { hmac, safeEqual } from '../lib/crypto.js';
import { renderBlocks, emailLayout, landingHtml } from './render.js';
import { sendEmail } from '../providers/email.js';
import { listWhatsAppTemplates } from '../providers/whatsapp.js';
import { audienceSql } from './audience.js';

const SIGN_KEY = config.ENCRYPTION_KEY + ':track';
export const signLink = (mid: string, url: string) => hmac(SIGN_KEY, `${mid}|${url}`).slice(0, 32);
export const unsubToken = (mid: string) => `${mid}.${hmac(SIGN_KEY, `unsub|${mid}`).slice(0, 32)}`;
const PIXEL = Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64');

/** Adresse publique d'une landing page : servie par l'API, ou par l'interface quand celle-ci est sur un autre domaine. */
const publicPageUrl = (slug: string) => config.CROSS_SITE ? `${config.APP_URL}/p/${encodeURIComponent(slug)}/` : `${config.API_PUBLIC_URL}/p/${slug}`;

export async function marketingRoutes(app: FastifyInstance) {
  // « Liens & partage » : toutes les adresses publiques (pages, formulaires, réservation), ce qu'elles déclenchent et ce qu'elles rapportent.
  app.get('/api/v1/share-links', { preHandler: requirePerm('marketing', 'read') }, async (req) => {
    const ws = ctxOf(req).workspaceId;
    const [pages, forms, flows, bySrc, booking] = await Promise.all([
      q<any>(`select id, title, slug, status, views, conversions, seo->>'description' as description, blocks from landing_pages where workspace_id=$1 order by created_at`, [ws]),
      q<any>(`select id, name, slug, status, submissions_count from forms where workspace_id=$1 order by created_at`, [ws]),
      q<any>(`select w.id, w.name, w.status, w.trigger->'filter'->>'slug' as form_slug, (select count(*)::int from workflow_steps s where s.workflow_id=w.id and s.type='send_email') as emails,
        (select count(*)::int from workflow_executions e where e.workflow_id=w.id) as runs from workflows w where w.workspace_id=$1 and w.trigger->>'type'='form.submitted'`, [ws]),
      q<any>(`select f.slug, coalesce(fs.data->>'source_reseau','direct') as src, count(*)::int as n from form_submissions fs join forms f on f.id=fs.form_id where fs.workspace_id=$1 group by 1,2`, [ws]),
      q<any>(`select bp.id, bp.slug, bp.title, bp.active, bp.duration_min, (select count(*)::int from meetings m where m.booking_page_id=bp.id) as meetings from booking_pages bp where bp.workspace_id=$1 order by bp.created_at`, [ws]),
    ]);
    // Suivi KPI du calendrier éditorial : demandes d'audit (formulaire ou mot-clé AUDIT sur WhatsApp), rendez-vous, devis, clients signés, par semaine.
    const AUDIT = `(e.type='form.submitted' and e.payload->>'slug'='demande-audit') or (e.type='whatsapp.received' and e.payload->>'keyword'='AUDIT')`;
    const [kpiWeeks, auditMonth] = await Promise.all([
      q<any>(`with w as (select generate_series(date_trunc('week', now()) - interval '5 weeks', date_trunc('week', now()), interval '1 week') as d)
        select to_char(w.d, 'YYYY-MM-DD') as week,
          (select count(distinct e.contact_id)::int from events e where e.workspace_id=$1 and (${AUDIT}) and e.created_at >= w.d and e.created_at < w.d + interval '1 week') as audit_requests,
          (select count(distinct e.contact_id)::int from events e where e.workspace_id=$1 and e.type='whatsapp.received' and e.payload->>'keyword'='AUDIT' and e.created_at >= w.d and e.created_at < w.d + interval '1 week') as audit_whatsapp,
          (select count(*)::int from meetings m where m.workspace_id=$1 and m.status <> 'cancelled' and m.starts_at >= w.d and m.starts_at < w.d + interval '1 week') as meetings,
          (select count(*)::int from quotes qu where qu.workspace_id=$1 and qu.status in ('sent','accepted','refused') and qu.updated_at >= w.d and qu.updated_at < w.d + interval '1 week') as quotes_sent,
          (select count(*)::int from deals d where d.workspace_id=$1 and d.status='won' and d.closed_at >= w.d and d.closed_at < w.d + interval '1 week') as won
        from w order by w.d desc`, [ws]),
      one<any>(`select count(distinct e.contact_id)::int as n from events e where e.workspace_id=$1 and (${AUDIT}) and e.created_at >= date_trunc('month', now())`, [ws]),
    ]);
    const srcOf = (slug: string) => Object.fromEntries(bySrc.filter((x) => x.slug === slug).map((x) => [x.src, x.n]));
    const formInfo = (slug: string) => { const f = forms.find((x) => x.slug === slug); return f && { ...f, workflows: flows.filter((w) => w.form_slug === slug), sources: srcOf(slug) }; };
    const used = new Set<string>();
    const outPages = pages.map((p) => {
      const blocks = (p.blocks ?? []) as any[];
      const formSlugs = [...new Set(blocks.filter((b) => b.type === 'form' && b.formSlug).map((b) => String(b.formSlug)))];
      formSlugs.forEach((s) => used.add(s));
      const hero = blocks.find((b) => b.type === 'hero');
      const ob = blocks.filter((b) => b.type === 'offers'); const offer = ob.length === 1 && ob[0].items?.length === 1 ? ob[0].items[0] : null; // prix affiché seulement pour une page à offre unique
      return { id: p.id, title: p.title, slug: p.slug, status: p.status, views: p.views, conversions: p.conversions, description: p.description, headline: hero?.title ?? null,
        price: offer?.price ? `${offer.price}${offer.period ?? ''}` : null, url: publicPageUrl(p.slug), forms: formSlugs.map(formInfo).filter(Boolean) };
    });
    return {
      app: config.APP_URL, networks: ['linkedin', 'facebook', 'instagram', 'tiktok', 'youtube', 'whatsapp'],
      pages: outPages,
      forms: forms.filter((f) => !used.has(f.slug)).map((f) => formInfo(f.slug)),
      booking: booking.map((b) => ({ ...b, url: `${config.APP_URL}/reserver/${encodeURIComponent(b.slug)}/` })),
      whatsapp: 'https://wa.me/2250749623233',
      kpi: { auditPlaces: 10, auditThisMonth: auditMonth?.n ?? 0, weeks: kpiWeeks },
    };
  });
  app.post('/api/v1/campaigns/:id/preview', { preHandler: requirePerm('marketing', 'read') }, async (req, rep) => {
    const ws = ctxOf(req).workspaceId;
    const c = await one<any>('select channel, subject, blocks, body from campaigns where id=$1 and workspace_id=$2', [(req.params as any).id, ws]); if (!c) throw notFound('Campagne');
    const vars = { contact: { first_name: 'Aïcha', last_name: 'Koné', email: 'aicha@exemple.ci', company: 'Exemple SA' } };
    rep.header('content-type', 'text/html; charset=utf-8').header('content-security-policy', "default-src 'none'; img-src * data:; style-src 'unsafe-inline'");
    return c.channel === 'email' ? emailLayout(renderBlocks(c.blocks ?? [], vars), { unsubscribeUrl: '#' }) : `<pre style="font-family:Outfit,sans-serif;white-space:pre-wrap">${c.body ?? ''}</pre>`;
  });

  app.get('/api/v1/campaigns/:id/audience-count', { preHandler: requirePerm('marketing', 'read') }, async (req) => {
    const ws = ctxOf(req).workspaceId;
    const c = await one<any>('select channel, audience from campaigns where id=$1 and workspace_id=$2', [(req.params as any).id, ws]); if (!c) throw notFound('Campagne');
    const { sql, params } = await audienceSql(ws, c.channel, c.audience);
    const r = await one<{ n: number }>(`select count(*)::int as n from (${sql}) a`, params);
    return { count: r?.n ?? 0 };
  });

  app.post('/api/v1/campaigns/:id/test', { preHandler: requirePerm('marketing', 'update') }, async (req) => {
    const ctx = ctxOf(req);
    const { to } = z.object({ to: z.string().email() }).parse(req.body);
    const c = await one<any>('select channel, subject, blocks, sender_name, sender_email from campaigns where id=$1 and workspace_id=$2', [(req.params as any).id, ctx.workspaceId]);
    if (!c) throw notFound('Campagne'); if (c.channel !== 'email') throw badRequest('Test disponible pour les e-mails');
    const html = emailLayout(renderBlocks(c.blocks ?? [], { contact: { first_name: 'Test' } }), {});
    const r = await sendEmail(ctx.workspaceId, { to, subject: `[TEST] ${c.subject ?? ''}`, html, fromName: c.sender_name, fromEmail: c.sender_email });
    return { ok: true, provider: r.provider };
  });

  // Envoi immédiat ou programmé : la page répond tout de suite, l'envoi est réalisé par le worker (règle 7).
  app.post('/api/v1/campaigns/:id/send', { preHandler: requirePerm('marketing', 'update') }, async (req) => {
    const ctx = ctxOf(req), id = (req.params as any).id;
    const { scheduledAt } = z.object({ scheduledAt: z.string().datetime({ offset: true }).optional() }).parse(req.body ?? {});
    const c = await one<any>('select id, status, channel, subject, body, blocks, whatsapp_template, audience from campaigns where id=$1 and workspace_id=$2', [id, ctx.workspaceId]);
    if (!c) throw notFound('Campagne');
    if (!['draft', 'scheduled'].includes(c.status)) throw badRequest('Campagne déjà envoyée');
    if (c.channel === 'email' && (!c.subject || !(c.blocks?.length))) throw badRequest('Objet et contenu obligatoires');
    if (c.channel === 'sms' && !c.body) throw badRequest('Texte du SMS obligatoire');
    if (c.channel === 'whatsapp' && !c.whatsapp_template) throw badRequest('Un modèle WhatsApp approuvé est obligatoire pour une campagne');
    if (!c.audience?.list_ids?.length && !c.audience?.segment_ids?.length) throw badRequest('Choisissez au moins une liste ou un segment');
    const at = scheduledAt ? new Date(scheduledAt) : new Date();
    const delay = Math.max(0, at.getTime() - Date.now());
    await q(`update campaigns set status=$3, scheduled_at=$4 where id=$1 and workspace_id=$2`, [id, ctx.workspaceId, delay > 0 ? 'scheduled' : 'sending', at.toISOString()]);
    await enqueue('messaging', 'campaign', { campaignId: id }, { delay, jobId: `campaign-${id}-${at.getTime()}` });
    await audit({ workspaceId: ctx.workspaceId, actorId: ctx.userId, action: delay > 0 ? 'campaign.schedule' : 'campaign.send', entity: 'campaigns', entityId: id, ip: req.ip });
    return { ok: true, status: delay > 0 ? 'scheduled' : 'sending' };
  });
  app.post('/api/v1/campaigns/:id/cancel', { preHandler: requirePerm('marketing', 'update') }, async (req) => {
    const ctx = ctxOf(req), id = (req.params as any).id;
    const c = await one<any>(`update campaigns set status='cancelled' where id=$1 and workspace_id=$2 and status in ('scheduled','draft') returning scheduled_at`, [id, ctx.workspaceId]);
    if (!c) throw badRequest('Seule une campagne non envoyée peut être annulée');
    if (c.scheduled_at) await dequeue('messaging', `campaign-${id}-${new Date(c.scheduled_at).getTime()}`).catch(() => {});
    await audit({ workspaceId: ctx.workspaceId, actorId: ctx.userId, action: 'campaign.cancel', entity: 'campaigns', entityId: id, ip: req.ip });
    return { ok: true };
  });
  app.post('/api/v1/campaigns/:id/duplicate', { preHandler: requirePerm('marketing', 'create') }, async (req) => {
    const ctx = ctxOf(req);
    const r = await one(`insert into campaigns (workspace_id, name, channel, subject, subject_b, ab_split, sender_name, sender_email, template_id, blocks, body, whatsapp_template, audience, created_by)
      select workspace_id, name || ' (copie)', channel, subject, subject_b, ab_split, sender_name, sender_email, template_id, blocks, body, whatsapp_template, audience, $3 from campaigns where id=$1 and workspace_id=$2 returning id`,
      [(req.params as any).id, ctx.workspaceId, ctx.userId]);
    if (!r) throw notFound('Campagne'); return r;
  });
  app.get('/api/v1/campaigns/:id/stats', { preHandler: requirePerm('marketing', 'read') }, async (req) => {
    const ws = ctxOf(req).workspaceId, id = (req.params as any).id;
    const [byStatus, byEvent, byVariant, links] = await Promise.all([
      q(`select status, count(*)::int as n from messages where campaign_id=$1 and workspace_id=$2 group by status`, [id, ws]),
      q(`select e.type, count(*)::int as n, count(distinct e.message_id)::int as uniq from message_events e join messages m on m.id=e.message_id where m.campaign_id=$1 and m.workspace_id=$2 group by e.type`, [id, ws]),
      q(`select m.variant, count(*)::int as sent, count(distinct e.message_id) filter (where e.type='opened')::int as opened, count(distinct e.message_id) filter (where e.type='clicked')::int as clicked
         from messages m left join message_events e on e.message_id=m.id where m.campaign_id=$1 and m.workspace_id=$2 and m.variant is not null group by m.variant`, [id, ws]),
      q(`select e.metadata->>'url' as url, count(*)::int as clicks from message_events e join messages m on m.id=e.message_id where m.campaign_id=$1 and e.type='clicked' group by 1 order by 2 desc limit 20`, [id]),
    ]);
    return { byStatus, byEvent, byVariant, links, note: "Les ouvertures sont indicatives : la protection de la vie privée (Apple Mail, Gmail) charge ou bloque les images automatiquement. Fiez-vous d'abord aux clics." };
  });

  app.get('/api/v1/whatsapp/templates', { preHandler: requirePerm('marketing', 'read') }, async (req) => listWhatsAppTemplates(ctxOf(req).workspaceId));

  // Landing pages : publication / dépublication.
  for (const [verb, status] of [['publish', 'published'], ['unpublish', 'draft']] as const) {
    app.post(`/api/v1/pages/:id/${verb}`, { preHandler: requirePerm('marketing', 'update') }, async (req) => {
      const ctx = ctxOf(req);
      const r = await one(`update landing_pages set status=$3, published_at = case when $3='published' then now() else published_at end where id=$1 and workspace_id=$2 returning slug`, [(req.params as any).id, ctx.workspaceId, status]);
      if (!r) throw notFound('Page');
      await audit({ workspaceId: ctx.workspaceId, actorId: ctx.userId, action: `page.${verb}`, entity: 'landing_pages', entityId: (req.params as any).id, ip: req.ip });
      return { ok: true, url: publicPageUrl((r as any).slug) };
    });
  }
  app.get('/api/v1/forms/:id/submissions', { preHandler: requirePerm('marketing', 'read') }, async (req) =>
    q(`select fs.id, fs.data, fs.contact_id, fs.created_at from form_submissions fs where fs.form_id=$1 and fs.workspace_id=$2 order by created_at desc limit 100`, [(req.params as any).id, ctxOf(req).workspaceId]));

  // ——— Routes publiques (sans session) : suivi, désinscription, formulaires, pages, réservation ———
  app.get('/t/o/:mid', async (req, rep) => {
    const mid = (req.params as any).mid;
    q(`insert into message_events (workspace_id, message_id, type, metadata) select workspace_id, id, 'opened', $2 from messages where id=$1`, [mid, { ua: String(req.headers['user-agent'] ?? '').slice(0, 200) }]).catch(() => {});
    rep.header('content-type', 'image/gif').header('cache-control', 'no-store'); return PIXEL;
  });
  app.get('/t/c/:mid', async (req, rep) => {
    const mid = (req.params as any).mid; const { u, s } = req.query as any;
    if (!u || !s || !safeEqual(signLink(mid, u), s)) return rep.code(400).send('Lien invalide'); // pas de redirection ouverte
    const m = await one<any>(`select workspace_id, contact_id from messages where id=$1`, [mid]);
    if (m) {
      await q(`insert into message_events (workspace_id, message_id, type, metadata) values ($1,$2,'clicked',$3)`, [m.workspace_id, mid, { url: u }]);
      await emit(m.workspace_id, 'email.clicked', { messageId: mid, url: u }, { contactId: m.contact_id });
    }
    return rep.redirect(u, 302);
  });
  app.get('/u/:token', async (req, rep) => {
    const [mid, sig] = String((req.params as any).token).split('.');
    // Interface sur un autre domaine (Supabase sert le HTML en texte brut) : confirmation affichée par l'interface.
    if (!mid || !sig || !safeEqual(unsubToken(mid), `${mid}.${sig}`)) return config.CROSS_SITE ? rep.redirect(`${config.APP_URL}/desinscription/?ok=0`, 302) : rep.code(400).send('Lien invalide');
    const m = await one<any>(`select m.workspace_id, m.contact_id, m.channel, m.to_address, m.campaign_id from messages m where m.id=$1`, [mid]);
    if (m) await tx(async (c) => {
      await q(`insert into suppression_lists (workspace_id, channel, value, reason) values ($1,$2,$3,'unsubscribed') on conflict do nothing`, [m.workspace_id, m.channel, m.to_address], c);
      if (m.contact_id) {
        await q(`update contacts set ${m.channel === 'sms' ? 'sms' : m.channel === 'whatsapp' ? 'whatsapp' : 'email'}_consent=false where id=$1`, [m.contact_id], c);
        await q(`insert into consent_records (workspace_id, contact_id, channel, granted, source, ip) values ($1,$2,$3,false,'lien de désinscription',$4)`, [m.workspace_id, m.contact_id, m.channel, req.ip], c);
      }
      await q(`insert into message_events (workspace_id, message_id, type) values ($1,$2,'unsubscribed')`, [m.workspace_id, mid], c);
    });
    if (config.CROSS_SITE) return rep.redirect(`${config.APP_URL}/desinscription/?ok=1`, 302);
    rep.header('content-type', 'text/html; charset=utf-8');
    return `<!DOCTYPE html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><body style="font-family:Outfit,sans-serif;max-width:520px;margin:80px auto;padding:24px"><h1>Désinscription confirmée</h1><p>Vous ne recevrez plus nos communications sur ce canal.</p><p style="color:#6B7280">Kolo Brand Studio</p></body></html>`;
  });

  // Formulaire public : anti-spam (pot de miel + limitation par IP + délai), consentement, création/MAJ contact, liste, automatisation.
  app.post('/public/forms/:slug', { config: { rateLimit: { max: 10, timeWindow: '1 minute' } } }, async (req, rep) => {
    const slug = (req.params as any).slug; const page = (req.query as any)?.page;
    const src = String((req.query as any)?.src ?? '').toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 40) || null; // réseau d'origine du lien
    const f = await one<any>(`select id, workspace_id, fields, list_id, success_message, redirect_url, consent_text from forms where slug=$1 and status='active'`, [slug]);
    if (!f) throw notFound('Formulaire');
    const body = (req.body ?? {}) as Record<string, any>;
    if (body.website_url_hp) return rep.code(200).send({ ok: true }); // robot détecté : réponse neutre
    const email = String(body.email ?? '').trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw badRequest('E-mail invalide');
    for (const fd of (f.fields ?? []) as any[]) if (fd.required && !String(body[fd.key] ?? '').trim()) throw badRequest(`Champ obligatoire : ${fd.label ?? fd.key}`);
    const consent = body.consent === 'yes' || body.consent === true || body.consent === 'on';
    const data = Object.fromEntries(Object.entries(body).filter(([k]) => k !== 'website_url_hp').map(([k, v]) => [k.slice(0, 60), String(v).slice(0, 2000)]));
    if (src) data.source_reseau = src;
    const contactId = await tx(async (c) => {
      const ct = await one<any>(`update contacts set first_name=coalesce(first_name,$3), last_name=coalesce(last_name,$4), phone=coalesce(phone,$5), email_consent = email_consent or $6, last_interaction_at=now()
          where id = (select id from contacts where workspace_id=$1 and email=$2 and archived_at is null order by created_at limit 1) returning id`, [f.workspace_id, email, data.first_name ?? null, data.last_name ?? null, data.phone ?? null, consent], c)
        ?? await one<any>(`insert into contacts (workspace_id, email, first_name, last_name, phone, source, email_consent, last_interaction_at) values ($1,$2,$3,$4,$5,$6,$7,now()) returning id`,
          [f.workspace_id, email, data.first_name ?? null, data.last_name ?? null, data.phone ?? null, `formulaire:${slug}${src ? ` · ${src}` : ''}`, consent], c);
      // Réponses utiles à la qualification (entreprise, besoin, budget) : recopiées sur la fiche contact, sans écraser ce qui existe.
      const extra: Record<string, string> = Object.fromEntries(['company', 'need', 'budget', 'sector'].filter((k) => data[k]).map((k) => [k, data[k]]));
      if (src) extra.source_reseau = src;
      if (Object.keys(extra).length) await q(`update contacts set attributes = $2::jsonb || coalesce(attributes, '{}'::jsonb) where id=$1`, [ct.id, extra], c);
      await q(`insert into form_submissions (workspace_id, form_id, contact_id, data, ip) values ($1,$2,$3,$4,$5)`, [f.workspace_id, f.id, ct.id, data, req.ip], c);
      await q(`update forms set submissions_count = submissions_count + 1 where id=$1`, [f.id], c);
      if (consent) await q(`insert into consent_records (workspace_id, contact_id, channel, granted, source, proof, ip) values ($1,$2,'email',true,$3,$4,$5)`, [f.workspace_id, ct.id, `formulaire:${slug}`, f.consent_text ?? 'case cochée', req.ip], c);
      if (f.list_id && consent) await q(`insert into list_memberships (list_id, contact_id) values ($1,$2) on conflict (list_id, contact_id) do update set status='subscribed'`, [f.list_id, ct.id], c);
      if (page) await q(`update landing_pages set conversions = conversions + 1 where slug=$1`, [page], c);
      return ct.id as string;
    });
    await emit(f.workspace_id, 'form.submitted', { formId: f.id, slug, data }, { contactId, source: 'form' });
    if ((req.headers['content-type'] ?? '').includes('application/x-www-form-urlencoded')) {
      if (f.redirect_url) return rep.redirect(f.redirect_url, 303);
      if (config.CROSS_SITE) return rep.redirect(`${config.APP_URL}/merci/?m=${encodeURIComponent(String(f.success_message ?? '').slice(0, 500))}`, 303);
      rep.header('content-type', 'text/html; charset=utf-8');
      return `<!DOCTYPE html><html lang="fr"><meta charset="utf-8"><body style="font-family:Outfit,sans-serif;max-width:520px;margin:80px auto;padding:24px"><h1>Merci !</h1><p>${String(f.success_message).replace(/</g, '&lt;')}</p></body></html>`;
    }
    return { ok: true, message: f.success_message, redirect: f.redirect_url };
  });
  app.get('/public/forms/:slug', async (req) => {
    const f = await one<any>(`select name, fields, consent_text from forms where slug=$1 and status='active'`, [(req.params as any).slug]); if (!f) throw notFound('Formulaire');
    q(`update forms set views=views+1 where slug=$1`, [(req.params as any).slug]).catch(() => {});
    return f;
  });
  // Landing page en données : l'interface l'affiche (hébergement où l'API ne peut pas servir de HTML, comme Supabase).
  app.get('/public/pages/:slug', async (req) => {
    const p = await one<any>(`select id, workspace_id, title, slug, blocks, seo from landing_pages where slug=$1 and status='published'`, [(req.params as any).slug]);
    if (!p) throw notFound('Page');
    q(`update landing_pages set views = views + 1 where id=$1`, [p.id]).catch(() => {});
    const qs = req.query as any;
    return { title: p.seo?.title ?? p.title, html: landingHtml(p, config.API_PUBLIC_URL, qs?.src ?? qs?.utm_source) };
  });
  app.get('/p/:slug', async (req, rep) => {
    if (config.CROSS_SITE) return rep.redirect(publicPageUrl((req.params as any).slug), 302);
    const p = await one<any>(`select id, workspace_id, title, slug, blocks, seo from landing_pages where slug=$1 and status='published'`, [(req.params as any).slug]);
    if (!p) return rep.code(404).type('text/html').send('<h1>Page introuvable</h1>');
    q(`update landing_pages set views = views + 1 where id=$1`, [p.id]).catch(() => {});
    rep.header('content-type', 'text/html; charset=utf-8').header('cache-control', 'public, max-age=60');
    return landingHtml(p, '', (req.query as any)?.src ?? (req.query as any)?.utm_source);
  });

  // Réservation publique de rendez-vous.
  app.get('/public/booking/:slug', async (req) => {
    const b = await one<any>(`select bp.id, bp.workspace_id, bp.title, bp.duration_min, bp.availability, bp.owner_id, u.name as owner_name from booking_pages bp join users u on u.id=bp.owner_id where bp.slug=$1 and bp.active`, [(req.params as any).slug]);
    if (!b) throw notFound('Page de réservation');
    const days = 14, slots: string[] = []; const av = b.availability;
    const busy = await q<any>(`select starts_at, ends_at from meetings where owner_id=$1 and status <> 'cancelled' and starts_at between now() and now() + interval '15 days'`, [b.owner_id]);
    for (let d = 1; d <= days; d++) {
      const day = new Date(); day.setUTCDate(day.getUTCDate() + d);
      if (!av.days.includes(day.getUTCDay())) continue;
      const [sh, sm] = av.start.split(':').map(Number), [eh, em] = av.end.split(':').map(Number);
      for (let t = sh * 60 + sm; t + b.duration_min <= eh * 60 + em; t += b.duration_min) {
        const s = new Date(Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate(), Math.floor(t / 60), t % 60)); // Abidjan = UTC
        const e = new Date(s.getTime() + b.duration_min * 60_000);
        if (!busy.some((m) => new Date(m.starts_at) < e && new Date(m.ends_at) > s)) slots.push(s.toISOString());
      }
    }
    return { title: b.title, owner: b.owner_name, duration: b.duration_min, slots: slots.slice(0, 120) };
  });
  app.post('/public/booking/:slug', { config: { rateLimit: { max: 5, timeWindow: '1 minute' } } }, async (req) => {
    const b = await one<any>(`select id, workspace_id, title, duration_min, owner_id from booking_pages where slug=$1 and active`, [(req.params as any).slug]); if (!b) throw notFound('Page');
    const d = z.object({ start: z.string().datetime({ offset: true }), name: z.string().min(2).max(120), email: z.string().email(), phone: z.string().max(40).optional(), note: z.string().max(1000).optional() }).parse(req.body);
    const start = new Date(d.start), end = new Date(start.getTime() + b.duration_min * 60_000);
    if (start < new Date()) throw badRequest('Créneau passé');
    const m = await tx(async (c) => {
      const clash = await one(`select 1 from meetings where owner_id=$1 and status<>'cancelled' and starts_at < $3 and ends_at > $2 for update`, [b.owner_id, start, end], c);
      if (clash) throw badRequest('Ce créneau vient d\'être réservé');
      const [first, ...rest] = d.name.split(' ');
      const ct = await one<any>(`select id from contacts where workspace_id=$1 and email=$2 and archived_at is null`, [b.workspace_id, d.email.toLowerCase()], c)
        ?? await one<any>(`insert into contacts (workspace_id, email, first_name, last_name, phone, source) values ($1,$2,$3,$4,$5,'réservation') returning id`, [b.workspace_id, d.email.toLowerCase(), first, rest.join(' ') || null, d.phone ?? null], c);
      return one<any>(`insert into meetings (workspace_id, title, starts_at, ends_at, owner_id, contact_id, booking_page_id, description) values ($1,$2,$3,$4,$5,$6,$7,$8) returning id, contact_id`,
        [b.workspace_id, `${b.title} — ${d.name}`, start, end, b.owner_id, ct.id, b.id, d.note ?? null], c);
    });
    await emit(b.workspace_id, 'meeting.booked', { meetingId: m.id, start: start.toISOString(), startLabel: new Intl.DateTimeFormat('fr-FR', { dateStyle: 'full', timeStyle: 'short', timeZone: 'Africa/Abidjan' }).format(start), title: b.title }, { contactId: m.contact_id });
    return { ok: true, meetingId: m.id };
  });
}
