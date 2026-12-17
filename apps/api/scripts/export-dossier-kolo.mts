// Génère le dossier de sauvegarde « Kolo CRM » (sans aucune donnée personnelle ni secret) à partir d'une base où le kit
// d'automatisation est installé : landing pages, e-mails, scénarios, campagnes, formulaires, liens réseaux sociaux.
// Usage : DATABASE_URL=... node --import tsx scripts/export-dossier-kolo.mts "<dossier>"
import fs from 'node:fs';
import path from 'node:path';
import pg from 'pg';
import { renderBlocks, emailLayout, landingHtml } from '../src/modules/render.ts';

const OUT = process.argv[2]; if (!OUT) throw new Error('dossier ?');
const APP = 'https://paulinxavier123.github.io/kolo-crm';
const API = 'https://mhucajlqxtjscztbzfuq.supabase.co/functions/v1/kolo';
const db = new pg.Client({ connectionString: process.env.DATABASE_URL }); await db.connect();
const q = async (s: string, p: unknown[] = []) => (await db.query(s, p)).rows;
const KIT = new Set([...fs.readFileSync(new URL("../sql/kit-automatisations.sql", import.meta.url), "utf8").matchAll(/\$(k\d+)\$([^$]{2,160}?)\$\1\$/g)].map((m) => m[2]));
const inKit = (n: string) => KIT.has(n);
const safe = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 80);
const dir = (d: string) => { const p = path.join(OUT, d); fs.mkdirSync(p, { recursive: true }); return p; };
const w = (d: string, f: string, c: string) => fs.writeFileSync(path.join(dir(d), f), c);
const demo = { contact: { first_name: 'Awa', last_name: 'Exemple', attributes: { company: 'Exemple SARL', sector: 'Immobilier' } }, event: { title: 'Audit de marque', startLabel: 'vendredi 8 janvier 2027 à 10:00' } };

// 02 — Landing pages
const pages = (await q(`select title, slug, blocks, seo from landing_pages where status='published' order by created_at`)).filter((p) => inKit(p.slug) || inKit(p.title));
const D2 = '02_Landing_pages';
for (const p of pages) w(D2, `${safe(p.slug)}.html`, landingHtml(p, API));
w(D2, 'LISEZ-MOI.md', `# Landing pages\n\nChaque fichier .html est une copie de la page publiée (s'ouvre dans un navigateur). Le formulaire envoie réellement au CRM.\n\n| Page | Lien public |\n|---|---|\n${pages.map((p) => `| ${p.title} | ${APP}/p/${p.slug}/ |`).join('\n')}\n`);

// 03 — E-mails
const tpls = (await q(`select name, category, subject, blocks, transactional from email_templates order by category, name`)).filter((t) => inKit(t.name));
const D3 = '03_Emails';
for (const t of tpls) w(`${D3}/${safe(t.category)}`, `${safe(t.name)}.html`, emailLayout(renderBlocks(t.blocks, demo), { preheader: t.subject, company: 'Kolo Brand Studio', unsubscribeUrl: t.transactional ? undefined : '#desinscription' }));
w(D3, 'LISEZ-MOI.md', `# Modèles d'e-mails (${tpls.length})\n\nAperçus avec un contact fictif (« Awa »). Dans le CRM : Marketing → Modèles.\n\n| Catégorie | Modèle | Objet | Type |\n|---|---|---|---|\n${tpls.map((t) => `| ${t.category} | ${t.name} | ${t.subject} | ${t.transactional ? 'transactionnel' : 'marketing (désinscription)'} |`).join('\n')}\n`);

// 04 — Scénarios
const wfs = (await q(`select w.id, w.name, w.trigger, w.status from workflows w order by w.created_at`)).filter((x) => inKit(x.name));
const tplName = Object.fromEntries((await q(`select id, name from email_templates`)).map((t) => [t.id, t.name]));
const lbl: Record<string, string> = { send_email: 'Envoyer l’e-mail', wait: 'Attendre', condition: 'Si', add_tag: 'Ajouter l’étiquette', create_task: 'Créer la tâche', create_deal: 'Créer l’opportunité', assign: 'Attribuer à l’administrateur', notify: 'Notifier l’équipe', add_to_list: 'Ajouter à la liste', end: 'Fin' };
let md4 = `# Scénarios d'automatisation (${wfs.length})\n\nTous actifs dans le CRM (Automatisations). Les e-mails partent dans la seconde qui suit l'événement ; les attentes sont vérifiées toutes les 30 secondes.\n`;
for (const x of wfs) {
  const steps = await q(`select key, type, config, next_key, else_key from workflow_steps where workflow_id=$1 order by position`, [x.id]);
  const desc = (s: any) => s.type === 'send_email' ? `${lbl.send_email} « ${tplName[s.config.templateId] ?? '?'} »` : s.type === 'wait' ? `Attendre ${s.config.days ? `${s.config.days} jour(s)` : `${s.config.hours ?? 0} h`}`
    : s.type === 'condition' ? `Si ${s.config.operator === 'has_tag' ? `l’étiquette « ${s.config.value} » est présente` : `${s.config.field} = ${s.config.value}`} → ${s.next_key}, sinon → ${s.else_key}`
    : `${lbl[s.type] ?? s.type}${s.config.tag ? ` « ${s.config.tag} »` : s.config.title ? ` : ${s.config.title}` : s.config.name ? ` : ${s.config.name}` : ''}`;
  const t = x.trigger; const body = `## ${x.name}\n\nDéclencheur : ${t.type}${t.filter?.slug ? ` (formulaire « ${t.filter.slug} »)` : ''}\n\n${steps.map((s: any, i: number) => `${i + 1}. [${s.key}] ${desc(s)}`).join('\n')}\n`;
  md4 += `\n${body}`; w('04_Scenarios', `${safe(x.name)}.md`, body);
}
w('04_Scenarios', '00_TOUS_LES_SCENARIOS.md', md4);

// 05 — Campagnes
const camps = (await q(`select name, subject, scheduled_at, blocks, status from campaigns order by scheduled_at nulls last`)).filter((c) => inKit(c.name));
for (const c of camps) w('05_Campagnes_promotions', `${c.scheduled_at?.toISOString().slice(0, 10) ?? 'brouillon'}_${safe(c.name)}.html`, emailLayout(renderBlocks(c.blocks, demo), { preheader: c.subject, company: 'Kolo Brand Studio', unsubscribeUrl: '#desinscription' }));
w('05_Campagnes_promotions', 'CALENDRIER.md', `# Calendrier des promotions\n\nEnvoi à 9 h (heure d'Abidjan) aux abonnés de la lettre et aux prospects des offres ayant donné leur accord. Modifiable ou annulable dans Campagnes.\n\n| Date | Campagne | Objet | Statut |\n|---|---|---|---|\n${camps.map((c) => `| ${c.scheduled_at?.toISOString().slice(0, 10)} | ${c.name} | ${c.subject} | ${c.status} |`).join('\n')}\n`);

// 06 — Formulaires
const forms = (await q(`select name, slug, fields, consent_text, success_message from forms order by created_at`)).filter((f) => inKit(f.slug));
w('06_Formulaires', 'FORMULAIRES.md', `# Formulaires (${forms.length})\n\nChaque envoi crée ou met à jour le contact, enregistre le consentement et déclenche le scénario du même nom.\n${forms.map((f) => `\n## ${f.name} (${f.slug})\n\nChamps : ${f.fields.map((x: any) => `${x.label}${x.required ? ' *' : ''}`).join(', ')}\n\nConsentement : ${f.consent_text}\n\nMessage de confirmation : ${f.success_message}\n`).join('')}`);
await db.end();
console.log(`${pages.length} pages, ${tpls.length} e-mails, ${wfs.length} scénarios, ${camps.length} campagnes, ${forms.length} formulaires`);
