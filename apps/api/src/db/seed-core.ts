import { ENV } from '../lib/config.js';
import { q, one } from '../lib/db.js';
import { hashPassword, randomToken, passwordPolicy } from '../lib/crypto.js';
import { SYSTEM_ROLES } from '../lib/permissions.js';

/** Initialisation idempotente (organisation, rôles, administrateur, pipeline). Appelée par le script seed.ts et par l'hébergement Supabase. */
export async function seed({ demo = false }: { demo?: boolean } = {}) {

  // Initialisation : organisation Kolo Brand Studio, 12 rôles système, administrateur principal.
  // Avec --demo : jeu de données fictif pour la démonstration (aucune donnée réelle).

  const adminEmail = (ENV.SEED_ADMIN_EMAIL?.trim() || 'admin@kolo.local').toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(adminEmail)) throw new Error(`SEED_ADMIN_EMAIL invalide : « ${adminEmail} ».`);
  const adminPassword = ENV.SEED_ADMIN_PASSWORD?.trim() || (demo ? 'KoloDemo2026!' : randomToken(12) + 'Aa1');
  if (ENV.SEED_ADMIN_PASSWORD?.trim()) {
    const problem = passwordPolicy(adminPassword);
    if (problem) throw new Error(`SEED_ADMIN_PASSWORD refusé : ${problem}`);
  }

  let ws = await one<any>(`select id from workspaces order by created_at limit 1`);
  if (!ws) ws = await one<any>(`insert into workspaces (name, legal_name, settings) values ('Kolo Brand Studio', 'Kolo Brand Studio', $1) returning id`, [{ brevo_hook_token: randomToken(16) }]);
  for (const r of SYSTEM_ROLES) await q(`insert into roles (workspace_id, key, name, permissions, is_system) values ($1,$2,$3,$4,true) on conflict (workspace_id, key) do update set permissions=excluded.permissions, name=excluded.name`, [ws.id, r.key, r.name, r.permissions]);
  const role = async (k: string) => (await one<any>(`select id from roles where workspace_id=$1 and key=$2`, [ws.id, k])).id;
  const existingAdmin = await one<any>(`select id from users where email=$1`, [adminEmail]);
  // Sur Vercel, le mot de passe ne doit jamais être tiré au hasard puis écrit dans le journal de build.
  if (!existingAdmin && !demo && ENV.VERCEL && !ENV.SEED_ADMIN_PASSWORD?.trim()) {
    throw new Error('Ajoutez SEED_ADMIN_EMAIL et SEED_ADMIN_PASSWORD dans Settings → Environment Variables du projet Vercel, puis relancez le déploiement.');
  }
  const adminId = existingAdmin?.id ?? (await one<any>(`insert into users (workspace_id, email, name, password_hash, role_id) values ($1,$2,'Administrateur Kolo',$3,$4) returning id`, [ws.id, adminEmail, await hashPassword(adminPassword), await role('owner')])).id;
  for (const [p, f, r] of [['low', 48, 120], ['normal', 24, 72], ['high', 8, 24], ['urgent', 2, 8]] as const)
    await q(`insert into sla_policies (workspace_id, priority, first_response_hours, resolution_hours) values ($1,$2,$3,$4) on conflict do nothing`, [ws.id, p, f, r]);
  let pipe = await one<any>(`select id from pipelines where workspace_id=$1 and is_default`, [ws.id]);
  if (!pipe) {
    pipe = await one<any>(`insert into pipelines (workspace_id, name, is_default) values ($1,'Prestations Kolo',true) returning id`, [ws.id]);
    for (const [i, [n, p, k]] of ([['Nouveau prospect', 10, 'open'], ['Découverte', 25, 'open'], ['Audit / diagnostic', 40, 'open'], ['Proposition envoyée', 60, 'open'], ['Négociation', 80, 'open'], ['Gagné', 100, 'won'], ['Perdu', 0, 'lost']] as const).entries())
      await q(`insert into pipeline_stages (workspace_id, pipeline_id, name, position, probability, kind) values ($1,$2,$3,$4,$5,$6)`, [ws.id, pipe.id, n, i, p, k]);
  }
  for (const [e, pts, d] of [['form.submitted', 15, 'Formulaire rempli'], ['email.clicked', 5, 'Clic dans une campagne'], ['meeting.booked', 25, 'Rendez-vous réservé'], ['payment.succeeded', 40, 'Achat'], ['page.viewed', 1, 'Page consultée']] as const)
    if (!(await one(`select 1 from scoring_rules where workspace_id=$1 and event_type=$2`, [ws.id, e]))) await q(`insert into scoring_rules (workspace_id, event_type, points, description) values ($1,$2,$3,$4)`, [ws.id, e, pts, d]);

  if (demo && !(await one(`select 1 from contacts where workspace_id=$1 limit 1`, [ws.id]))) {
    // En ligne, définir SEED_ADMIN_PASSWORD : tous les comptes de démo l'utilisent (jamais le mot de passe publié dans la doc).
    const pw = await hashPassword(adminPassword);
    const team = await one<any>(`insert into teams (workspace_id, name) values ($1,'Équipe commerciale') returning id`, [ws.id]);
    const u = async (email: string, name: string, r: string) => (await one<any>(`insert into users (workspace_id, email, name, password_hash, role_id, team_id) values ($1,$2,$3,$4,$5,$6) on conflict (email) do update set name=excluded.name returning id`, [ws.id, email, name, pw, await role(r), team.id])).id;
    const sales = await u('commercial@kolo.local', 'Awa Traoré', 'sales_rep');
    const mkt = await u('marketing@kolo.local', 'Yao Kouassi', 'marketing_manager');
    const cs = await u('client@kolo.local', 'Mariam Diabaté', 'account_manager');
    await u('analyste@kolo.local', 'Serge N\'Guessan', 'analyst');
    await u('lecture@kolo.local', 'Invité lecture seule', 'readonly');
    const owners = [adminId, sales, mkt];
    const companies = [
      ['Akwaba Délices', 'Agroalimentaire', '11-50', 'Abidjan'], ['Lagune Tech', 'Technologies', '51-200', 'Abidjan'], ['Bouaké Textiles', 'Mode & textile', '51-200', 'Bouaké'],
      ['Sahel Immobilier', 'Immobilier', '11-50', 'Abidjan'], ['Ivoire Santé Plus', 'Santé', '201-1000', 'Abidjan'], ['Cacao Prestige', 'Agro-industrie', '201-1000', 'San-Pédro'],
      ['Plateau Conseil', 'Conseil', '1-10', 'Abidjan'], ['Yamoussoukro Hôtels', 'Hôtellerie', '51-200', 'Yamoussoukro'], ['Grand-Bassam Events', 'Événementiel', '1-10', 'Grand-Bassam'], ['Cocody Fitness', 'Sport & bien-être', '11-50', 'Abidjan'],
    ];
    const coIds: string[] = [];
    for (const [i, [n, ind, size, city]] of companies.entries()) coIds.push((await one<any>(`insert into companies (workspace_id, name, industry, size, city, country, website, status, owner_id, source) values ($1,$2,$3,$4,$5,'Côte d''Ivoire',$6,$7,$8,$9) returning id`,
      [ws.id, n, ind, size, city, `https://${n.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z]/g, '')}.example`, i % 3 === 0 ? 'active' : 'prospect', owners[i % 3], ['LinkedIn', 'Recommandation', 'Site web', 'Événement'][i % 4]])).id);
    const first = ['Aïcha', 'Koffi', 'Fatou', 'Jean-Marc', 'Aminata', 'Ibrahim', 'Grâce', 'Moussa', 'Nadia', 'Olivier', 'Salimata', 'Christian', 'Mariame', 'Didier', 'Estelle', 'Adama', 'Ruth', 'Sékou', 'Chantal', 'Patrick', 'Kadi', 'Hervé', 'Bintou', 'Franck'];
    const last = ['Koné', 'Kouamé', 'Bamba', 'Yao', 'Ouattara', 'Touré', 'Aka', 'Diallo', 'Gbagbo', 'Coulibaly', 'Kassi', 'Brou', 'Fofana', 'Assi', 'Doumbia', 'Konan'];
    const jobs = ['Directeur général', 'Directrice marketing', 'Responsable communication', 'Fondateur', 'Chef de projet digital', 'Directeur commercial', 'Responsable RH', 'Gérante'];
    const statuses = ['lead', 'lead', 'qualified', 'customer', 'qualified', 'lead', 'customer', 'inactive'];
    const list = await one<any>(`insert into lists (workspace_id, name, description) values ($1,'Newsletter Kolo','Abonnés à la lettre mensuelle stratégie & marque') returning id`, [ws.id]);
    const vip = await one<any>(`insert into lists (workspace_id, name, description) values ($1,'Dirigeants PME','Décideurs ciblés pour l''offre d''audit') returning id`, [ws.id]);
    const contactIds: string[] = [];
    for (let i = 0; i < 60; i++) {
      const fn = first[i % first.length], ln = last[(i * 7) % last.length];
      const email = `${fn}.${ln}${i}`.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9.]/g, '') + '@example.ci';
      const created = new Date(Date.now() - (60 - i) * 2.5 * 86400_000);
      const id = (await one<any>(`insert into contacts (workspace_id, first_name, last_name, email, phone, company_id, job_title, city, country, status, owner_id, tags, score, source, email_consent, sms_consent, whatsapp_consent, created_at, last_interaction_at)
        values ($1,$2,$3,$4,$5,$6,$7,'Abidjan','Côte d''Ivoire',$8,$9,$10,$11,$12,$13,$14,$15,$16,$17) returning id`,
        [ws.id, fn, ln, email, `+225 07 ${String(10 + i).padStart(2, '0')} ${String(30 + (i * 3) % 60).padStart(2, '0')} ${String(11 + (i * 5) % 80).padStart(2, '0')}`, coIds[i % coIds.length], jobs[i % jobs.length], statuses[i % statuses.length], owners[i % 3],
          [['PME'], ['Startup', 'Branding'], ['Institution'], ['E-commerce'], ['PME', 'Audit']][i % 5], (i * 13) % 90, ['LinkedIn', 'Site web', 'Recommandation', 'Événement', 'Facebook'][i % 5], i % 6 !== 0, i % 3 === 0, i % 4 === 0, created, new Date(created.getTime() + 3 * 86400_000)])).id;
      contactIds.push(id);
      if (i % 6 !== 0) await q(`insert into list_memberships (list_id, contact_id) values ($1,$2)`, [list.id, id]);
      if (i % 4 === 0) await q(`insert into list_memberships (list_id, contact_id) values ($1,$2)`, [vip.id, id]);
      await q(`insert into activities (workspace_id, type, subject, contact_id, user_id, occurred_at) values ($1,'note','Premier échange — besoin en identité de marque',$2,$3,$4)`, [ws.id, id, owners[i % 3], new Date(created.getTime() + 86400_000)]);
    }
    const stages = await q<any>(`select id, name, kind, probability from pipeline_stages where pipeline_id=$1 order by position`, [pipe.id]);
    const services = ['Audit de marque', 'Identité visuelle', 'Stratégie digitale', 'Campagne de lancement', 'Site web vitrine', 'Accompagnement réseaux sociaux'];
    for (let i = 0; i < 28; i++) {
      const st = stages[i % stages.length]; const created = new Date(Date.now() - (120 - i * 4) * 86400_000);
      const d = await one<any>(`insert into deals (workspace_id, name, pipeline_id, stage_id, company_id, value, owner_id, expected_close_date, status, closed_at, service, source, probability, lost_reason, position, created_at)
        values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16) returning id`,
        [ws.id, `${services[i % services.length]} — ${companies[i % companies.length][0]}`, pipe.id, st.id, coIds[i % coIds.length], [850000, 1500000, 2500000, 4200000, 650000, 3000000][i % 6], owners[i % 3],
          new Date(Date.now() + ((i % 8) - 2) * 15 * 86400_000).toISOString().slice(0, 10), st.kind === 'open' ? 'open' : st.kind, st.kind === 'open' ? null : new Date(created.getTime() + 30 * 86400_000), services[i % services.length],
          ['LinkedIn', 'Recommandation', 'Site web'][i % 3], st.probability, st.kind === 'lost' ? 'Budget reporté' : null, i, created]);
      await q(`insert into deal_contacts (deal_id, contact_id) values ($1,$2)`, [d.id, contactIds[i * 2]]);
    }
    const t = (title: string, type: string, h: number, pr: string, who: string, ci: number) => q(`insert into tasks (workspace_id, title, type, due_at, priority, assignee_id, contact_id) values ($1,$2,$3, now() + ($4 || ' hours')::interval, $5,$6,$7)`, [ws.id, title, type, h, pr, who, contactIds[ci]]);
    await t('Rappeler pour valider le devis identité visuelle', 'call', -20, 'high', adminId, 2); await t('Préparer la proposition audit de marque', 'quote', 6, 'urgent', adminId, 4);
    await t('Envoyer le portfolio', 'email', 30, 'normal', sales, 6); await t('Atelier découverte', 'meeting', 50, 'normal', adminId, 8); await t('Relance post-événement', 'follow_up', -3, 'normal', mkt, 10);
    for (let i = 0; i < 6; i++) await q(`insert into meetings (workspace_id, title, starts_at, ends_at, owner_id, contact_id, location) values ($1,$2, now() + ($3 || ' hours')::interval, now() + ($3 || ' hours')::interval + interval '1 hour', $4, $5, $6)`,
      [ws.id, ['Atelier de marque', 'Présentation proposition', 'Point d\'avancement', 'Découverte besoins', 'Revue de campagne', 'Signature'][i], 20 + i * 26, owners[i % 3], contactIds[i * 3], i % 2 ? 'Google Meet' : 'Bureaux Kolo — Cocody']);
    await q(`insert into booking_pages (workspace_id, slug, title, owner_id, duration_min) values ($1,'audit-kolo','Audit de marque offert (30 min)',$2,30) on conflict do nothing`, [ws.id, adminId]);
    const tpl = [{ type: 'heading', text: 'Bonjour {{contact.first_name|à vous}},' }, { type: 'text', text: 'Votre marque mérite d\'être vue — et choisie. Ce mois-ci, Kolo Brand Studio offre un audit de présence en ligne aux 10 premières entreprises inscrites.' },
      { type: 'image', url: 'https://images.unsplash.com/photo-1552664730-d307ca884978?w=1120&fm=webp&q=70', alt: 'Atelier de stratégie de marque' },
      { type: 'button', label: 'Réserver mon audit', href: 'https://kolobrandstudio.netlify.app/' }, { type: 'divider' }, { type: 'text', text: 'La stratégie donne la direction. La marque crée la différence.' }];
    await q(`insert into email_templates (workspace_id, name, channel, category, subject, blocks) values ($1,'Offre audit du mois','email','Prospection','{{contact.first_name}}, votre audit de marque offert',$2)`, [ws.id, JSON.stringify(tpl)]);
    await q(`insert into campaigns (workspace_id, name, channel, status, subject, subject_b, ab_split, sender_name, sender_email, blocks, audience, created_by) values ($1,'Audit de marque — décembre','email','draft',
      'Votre audit de marque offert ce mois-ci','{{contact.first_name}}, 10 places pour un audit offert',50,'Kolo Brand Studio','hello@kolobrandstudio.com',$2,$3,$4)`, [ws.id, JSON.stringify(tpl), { list_ids: [vip.id], segment_ids: [] }, mkt]);
    await q(`insert into campaigns (workspace_id, name, channel, status, body, audience, created_by) values ($1,'Rappel atelier SMS','sms','draft','Bonjour {{contact.first_name}}, rappel : atelier marque Kolo jeudi 10h, Cocody. Répondez OUI pour confirmer.',$2,$3)`, [ws.id, { list_ids: [list.id], segment_ids: [] }, mkt]);
    await q(`insert into segments (workspace_id, name, definition) values ($1,'Prospects chauds (score ≥ 40)',$2), ($1,'Dirigeants sans e-mail récent',$3)`, [ws.id,
      { op: 'and', rules: [{ field: 'score', operator: 'gt', value: 39 }, { field: 'status', operator: 'neq', value: 'customer' }] },
      { op: 'and', rules: [{ field: 'job_title', operator: 'contains', value: 'Direct' }, { op: 'or', not: true, rules: [{ field: 'x', operator: 'did_event', value: 'email.clicked', days: 30 }] }] }]);
    const form = await one<any>(`insert into forms (workspace_id, name, slug, fields, list_id, consent_text) values ($1,'Demande d''audit','demande-audit',$2,$3,'J''accepte d''être recontacté(e) par Kolo Brand Studio.') returning id`,
      [ws.id, JSON.stringify([{ key: 'first_name', label: 'Prénom', required: true }, { key: 'email', label: 'E-mail', required: true }, { key: 'phone', label: 'Téléphone' }, { key: 'company', label: 'Entreprise' }]), vip.id]);
    await q(`insert into landing_pages (workspace_id, title, slug, status, published_at, blocks, seo) values ($1,'Audit de marque offert','audit-offert','published',now(),$2,$3)`, [ws.id,
      JSON.stringify([{ type: 'hero', title: 'Votre marque, visible et rentable.', subtitle: 'Audit de présence en ligne offert aux 10 premières entreprises du mois. Diagnostic, priorités et plan d\'action en 30 minutes.', cta: 'Je réserve mon audit', image: 'https://images.unsplash.com/photo-1522202176988-66273c2fd55f?w=1120&fm=webp&q=70' },
        { type: 'text', title: 'Ce que vous obtenez', text: 'Un regard stratégique sur votre positionnement, votre identité et vos canaux.\nDes recommandations concrètes, classées par impact.' }, { type: 'form', formSlug: 'demande-audit', title: 'Réservez votre audit', cta: 'Envoyer ma demande' }]),
      { title: 'Audit de marque offert — Kolo Brand Studio', description: 'Diagnostic de marque et de présence en ligne pour les entreprises en Côte d\'Ivoire.' }]);
    const wf = await one<any>(`insert into workflows (workspace_id, name, status, trigger) values ($1,'Bienvenue — demande d''audit','active','{"type":"form.submitted"}') returning id`, [ws.id]);
    const steps = [['s1', 'send_email', { subject: 'Merci {{contact.first_name}}, votre demande est bien reçue', body: 'Nous revenons vers vous sous 24 h pour fixer votre audit.' }, 's2', null],
      ['s2', 'create_task', { title: 'Appeler {{contact.first_name}} pour planifier l\'audit', taskType: 'call', dueInHours: 24, priority: 'high' }, 's3', null], ['s3', 'add_tag', { tag: 'Audit demandé' }, 's4', null],
      ['s4', 'wait', { days: 3 }, 's5', null], ['s5', 'condition', { field: 'contact.status', operator: 'eq', value: 'customer' }, 's7', 's6'],
      ['s6', 'send_email', { subject: '{{contact.first_name}}, on planifie votre audit ?', body: 'Il reste quelques places ce mois-ci. Répondez simplement à cet e-mail.' }, 's7', null], ['s7', 'end', {}, null, null]];
    for (const [i, [k, ty, cfg, n, e]] of steps.entries()) await q(`insert into workflow_steps (workspace_id, workflow_id, key, type, config, next_key, else_key, position) values ($1,$2,$3,$4,$5,$6,$7,$8)`, [ws.id, wf.id, k, ty, cfg, n, e, i]);
    for (let i = 0; i < 8; i++) {
      const conv = await one<any>(`insert into conversations (workspace_id, channel, contact_id, subject, status, priority, assignee_id, last_message_at) values ($1,$2,$3,$4,$5,$6,$7, now() - ($8 || ' hours')::interval) returning id`,
        [ws.id, ['whatsapp', 'email', 'chat', 'instagram'][i % 4], contactIds[i + 10], ['Question sur vos tarifs', 'Disponibilité pour un atelier', 'Devis logo + charte', 'Collaboration influence'][i % 4], i < 5 ? 'open' : 'closed', i % 3 === 0 ? 'high' : 'normal', i % 2 ? cs : null, i * 5]);
      await q(`insert into conversation_messages (workspace_id, conversation_id, direction, body, created_at) values ($1,$2,'in',$3, now() - ($4 || ' hours')::interval)`, [ws.id, conv.id, ['Bonjour, quels sont vos tarifs pour une identité complète ?', 'Êtes-vous disponibles la semaine prochaine pour un atelier ?', 'Pouvez-vous m\'envoyer un devis logo + charte ?', 'Nous aimerions collaborer sur une campagne.'][i % 4], i * 5]);
    }
    for (let i = 0; i < 7; i++) await q(`insert into tickets (workspace_id, number, subject, category, priority, status, contact_id, assignee_id, due_at, created_at) values ($1,$2,$3,$4,$5,$6,$7,$8, now() + ($9 || ' hours')::interval, now() - interval '1 day')`,
      [ws.id, 1001 + i, ['Fichiers sources du logo', 'Modification de la charte', 'Accès au rapport d\'audit', 'Facture à corriger', 'Retard de livraison visuels', 'Question sur le planning', 'Mot de passe site'][i], ['Livrables', 'Modifications', 'Accès', 'Facturation'][i % 4], ['normal', 'high', 'low', 'urgent'][i % 4], i < 5 ? 'open' : 'resolved', contactIds[i + 20], cs, i === 0 ? -2 : 24 + i * 6]);
    await q(`insert into kb_articles (workspace_id, title, slug, category, body, status) values ($1,'Comment récupérer mes fichiers de marque ?','fichiers-marque','Livrables','Tous les livrables sont disponibles dans votre espace partagé…','published')`, [ws.id]);
    for (const [n, sku, price, cat] of [['Audit de marque', 'KOLO-AUD', 250000, 'Conseil'], ['Identité visuelle complète', 'KOLO-IDV', 1500000, 'Design'], ['Pack réseaux sociaux (mensuel)', 'KOLO-RS', 450000, 'Social media'], ['Site vitrine', 'KOLO-WEB', 1200000, 'Digital'], ['Atelier stratégie (1 jour)', 'KOLO-ATL', 350000, 'Conseil']] as const)
      await q(`insert into products (workspace_id, name, sku, price, category, image_url) values ($1,$2,$3,$4,$5,$6)`, [ws.id, n, sku, price, cat, 'https://images.unsplash.com/photo-1542744173-8e7e53415bb0?w=480&fm=webp&q=70']);
    const prog = await one<any>(`insert into loyalty_programs (workspace_id, name, points_per_unit, tiers, rewards, expiry_days) values ($1,'Club Kolo',0.001,$2,$3,365) returning id`, [ws.id,
      JSON.stringify([{ name: 'Essentiel', min: 0 }, { name: 'Premium', min: 2000 }, { name: 'Prestige', min: 5000 }]), JSON.stringify([{ name: 'Atelier offert', points: 1500 }, { name: '-10 % prochaine prestation', points: 800 }])]);
    for (let i = 0; i < 10; i++) await q(`insert into loyalty_transactions (workspace_id, program_id, contact_id, points, reason) values ($1,$2,$3,$4,'Prestation réglée')`, [ws.id, prog.id, contactIds[i * 3], 500 + i * 300]);
    await q(`insert into quotes (workspace_id, number, title, company_id, contact_id, status, valid_until, items, subtotal, discount_total, tax_total, total, terms, created_by) values ($1,'DEV-2026-0001','Identité visuelle complète',$2,$3,'sent', current_date + 30, $4, 1850000, 92500, 316350, 2073850, 'Acompte de 50 % à la commande. Livraison sous 4 semaines.', $5)`,
      [ws.id, coIds[1], contactIds[1], JSON.stringify([{ label: 'Plateforme de marque', quantity: 1, unit_price: 600000, discount_pct: 0, tax_pct: 18, net: 600000 }, { label: 'Logo + déclinaisons', quantity: 1, unit_price: 850000, discount_pct: 10, tax_pct: 18, net: 765000 }, { label: 'Charte graphique', quantity: 1, unit_price: 400000, discount_pct: 2.5, tax_pct: 18, net: 390000 }]), adminId]);
    // Commandes, paiements de test et coupons wallet (démonstration e-commerce / paiements / fidélité).
    const prods = await q<any>('select id, name, price from products where workspace_id=$1 order by price', [ws.id]);
    for (let i = 0; i < 4; i++) {
      const p = prods[i % prods.length]; const qty = 1 + (i % 2);
      const o = await one<any>(`insert into orders (workspace_id, number, contact_id, status, total, source, created_at) values ($1,$2,$3,$4,$5,'site web', now() - ($6 || ' days')::interval) returning id`,
        [ws.id, `CMD-2026-${String(i + 1).padStart(4, '0')}`, contactIds[i * 4], ['paid', 'completed', 'pending', 'abandoned'][i], p.price * qty, 3 + i * 5]);
      await q('insert into order_items (order_id, product_id, name, quantity, unit_price) values ($1,$2,$3,$4,$5)', [o.id, p.id, p.name, qty, p.price]);
      if (i < 3) await q(`insert into payments (workspace_id, provider, provider_ref, order_id, contact_id, amount, status, payment_url) values ($1,'sandbox',$2,$3,$4,$5,$6,$7)`,
        [ws.id, `demo-${i + 1}`, o.id, contactIds[i * 4], p.price * qty, i < 2 ? 'succeeded' : 'pending', i < 2 ? null : 'http://localhost:3000/paiement-test']);
    }
    for (let i = 0; i < 3; i++) await q(`insert into coupons (workspace_id, code, program_id, contact_id, kind, value, wallet_pass, expires_at) values ($1,$2,$3,$4,$5,$6,true, now() + interval '90 days')`,
      [ws.id, `KOLO-${['BIENVENUE', 'FIDELE10', 'ATELIER'][i]}`, prog.id, contactIds[i * 3], i === 2 ? 'amount' : 'percent', [10, 10, 50000][i]]);
    await q(`insert into reply_templates (workspace_id, name, body) values ($1,'Tarifs','Bonjour, merci pour votre message. Nos formules mensuelles : Essentiel à 250 000 FCFA par mois, Croissance à 400 000 FCFA par mois. Nos prestations ponctuelles démarrent à 50 000 FCFA (audit digital complet) ; leur prix évolue selon la complexité de votre projet et il est confirmé dans un devis. Je vous propose un appel de 15 minutes pour cadrer votre besoin.')`, [ws.id]);
    console.log('Jeu de démonstration créé : 10 entreprises, 60 contacts, 28 opportunités, campagnes, scénario, formulaire, landing page, tickets, produits, fidélité.');
  }
  console.log(`\nOrganisation : Kolo Brand Studio\nAdministrateur : ${adminEmail}${existingAdmin ? ' (existant, mot de passe inchangé)' : `\nMot de passe initial : ${ENV.SEED_ADMIN_PASSWORD?.trim() ? 'celui de SEED_ADMIN_PASSWORD (non affiché)' : adminPassword}\n→ Changez-le dès la première connexion et activez la MFA.`}`);
}
