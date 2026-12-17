// Vidéo de démonstration « une journée avec KOLO CRM chez Kolo Brand Studio », générée à partir de l'appli en marche (données fictives).
//   node scripts/video-demo-kolo.cjs       → docs/video/kolo-crm-demo-2027.mp4
// Prérequis : Playwright + Chromium, ffmpeg, API locale (port 4000, KOLO_PLATFORM=supabase), export statique servi sur le port 3000
// sous /kolo-crm, kit d'automatisations installé. Option : KOLO_PHOTOS=/dossier/*.jpg remplace les photos Unsplash (hors connexion).
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const { chromium } = require('playwright');

const BASE = process.env.KOLO_URL ?? 'http://localhost:3000/kolo-crm';
const API = process.env.KOLO_API ?? 'http://localhost:4000';
const CRON = process.env.CRON_SECRET ?? '';
const EMAIL = process.env.KOLO_EMAIL ?? 'admin@kolo.local';
const PASSWORD = process.env.KOLO_PASSWORD ?? 'KoloDemo2026!';
const OUT = path.resolve(__dirname, '..', 'docs', 'video', 'kolo-crm-demo-2027.mp4');
const W = 1600, H = 900;
const FRAMES = fs.mkdtempSync(path.join(os.tmpdir(), 'kolo-video-'));
const chapters = [];
let t0 = 0;

// Curseur visible et bandeau de sous-titres, conservés d'une page à l'autre.
const OVERLAY = () => {
  const css = `#kv-cur{position:fixed;z-index:2147483647;width:22px;height:22px;margin:-3px 0 0 -3px;pointer-events:none;transition:transform .08s}
  #kv-cur svg{filter:drop-shadow(0 1px 2px rgba(0,0,0,.35))}
  #kv-cur.down{transform:scale(.85)}
  #kv-cap{position:fixed;z-index:2147483646;left:50%;bottom:28px;transform:translateX(-50%);max-width:1100px;display:flex;gap:14px;align-items:center;
    background:rgba(10,10,10,.92);color:#fff;font:500 19px/1.4 Outfit,system-ui,sans-serif;padding:14px 22px;border-radius:999px;box-shadow:0 10px 30px rgba(0,0,0,.18);pointer-events:none}
  #kv-cap b{background:#E4E8F6;color:#0A0A0A;border-radius:999px;padding:3px 12px;font-weight:600;font-size:15px;white-space:nowrap}
  #kv-cap:empty{display:none}`;
  const mount = () => {
    if (document.getElementById('kv-cur')) return;
    const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
    const c = document.createElement('div'); c.id = 'kv-cur';
    c.innerHTML = '<svg width="22" height="22" viewBox="0 0 24 24"><path d="M3 2l7 19 2.6-7.4L20 11z" fill="#0A0A0A" stroke="#fff" stroke-width="1.5" stroke-linejoin="round"/></svg>';
    const p = JSON.parse(sessionStorage.getItem('kv-pos') || '[800,450]'); c.style.left = p[0] + 'px'; c.style.top = p[1] + 'px';
    document.body.appendChild(c);
    const cap = document.createElement('div'); cap.id = 'kv-cap'; cap.innerHTML = sessionStorage.getItem('kv-cap') || ''; document.body.appendChild(cap);
    addEventListener('mousemove', (e) => { c.style.left = e.clientX + 'px'; c.style.top = e.clientY + 'px'; sessionStorage.setItem('kv-pos', JSON.stringify([e.clientX, e.clientY])); }, true);
    addEventListener('mousedown', () => c.classList.add('down'), true); addEventListener('mouseup', () => c.classList.remove('down'), true);
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount); else mount();
  window.__kvCap = (html) => { sessionStorage.setItem('kv-cap', html); const el = document.getElementById('kv-cap'); if (el) el.innerHTML = html; };
};

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, locale: 'fr-FR', timezoneId: 'Africa/Abidjan' });
  await ctx.addInitScript(OVERLAY);
  if (process.env.KOLO_PHOTOS) {
    const imgs = fs.readdirSync(process.env.KOLO_PHOTOS).filter((f) => f.endsWith('.jpg')).sort().map((f) => fs.readFileSync(path.join(process.env.KOLO_PHOTOS, f)));
    const ids = [];
    await ctx.route(/images\.unsplash\.com/, (r) => { const id = (r.request().url().match(/photo-([0-9a-f-]+)/) ?? [])[1] ?? ''; if (!ids.includes(id)) ids.push(id);
      r.fulfill({ status: 200, contentType: 'image/jpeg', body: imgs[ids.indexOf(id) % imgs.length] }); });
  }
  const page = await ctx.newPage();
  page.on('dialog', (d) => d.accept(d.type() === 'prompt' ? 'Budget reporté au prochain trimestre' : undefined));
  const cdp = await ctx.newCDPSession(page);
  const stamps = [];
  cdp.on('Page.screencastFrame', async (f) => {
    fs.writeFileSync(path.join(FRAMES, `f${String(stamps.length).padStart(6, '0')}.jpg`), Buffer.from(f.data, 'base64'));
    stamps.push(f.metadata.timestamp);
    await cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {});
  });

  const wait = (ms) => page.waitForTimeout(ms);
  const cap = async (step, text, pause = 0) => {
    chapters.push({ t: stamps.length ? stamps[stamps.length - 1] - t0 : 0, titre: `${step} — ${text}` });
    await page.evaluate((h) => window.__kvCap?.(h), step ? `<b>${step}</b><span>${text}</span>` : '').catch(() => {});
    if (pause) await wait(pause);
  };
  const go = async (url) => { await page.goto(BASE + url); await page.waitForLoadState('networkidle').catch(() => {}); await wait(400); };
  const moveTo = async (loc) => { await loc.scrollIntoViewIfNeeded().catch(() => {}); const b = await loc.boundingBox(); if (!b) return null; const x = b.x + Math.min(b.width / 2, 120), y = b.y + b.height / 2; await page.mouse.move(x, y, { steps: 18 }); await wait(180); return { x, y }; };
  const click = async (loc) => { const p = await moveTo(loc); if (p) { await page.mouse.down(); await wait(70); await page.mouse.up(); } else await loc.click(); await wait(350); };
  const type = async (loc, text) => { await click(loc); await loc.pressSequentially(text, { delay: 35 }); };
  const scroll = async (dy, steps = 12) => { for (let i = 0; i < steps; i++) { await page.mouse.wheel(0, dy / steps); await wait(40); } };

  const tick = async () => { if (!CRON) return; for (let i = 0; i < 3; i++) { await fetch(`${API}/api/cron/tick`, { headers: { authorization: `Bearer ${CRON}` } }).catch(() => {}); await wait(400); } };
  const frame = () => page.frameLocator('iframe').first();

  // ——— Carton d'ouverture ———
  await page.setContent(`<html><body style="margin:0;height:100vh;display:grid;place-items:center;background:#FFFFFF;font-family:Outfit,system-ui,sans-serif">
    <div style="text-align:center"><div style="display:inline-grid;place-items:center;width:84px;height:84px;border-radius:20px;background:#0A0A0A;color:#fff;font-size:44px;font-weight:600">K</div>
    <h1 style="font-size:64px;margin:28px 0 8px;color:#0A0A0A">KOLO CRM</h1>
    <p style="font-size:26px;color:#0A0A0A;margin:0">Une journée chez Kolo Brand Studio, de la demande au client fidèle.</p>
    <p style="margin-top:36px;display:inline-block;background:#E4E8F6;border-radius:999px;padding:10px 24px;font-size:18px">Démonstration · données fictives</p></div></body></html>`);
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 88, maxWidth: W, maxHeight: H, everyNthFrame: 1 });
  await wait(300); t0 = stamps[0] ?? 0; await wait(3500);

  // 1. Connexion
  await go('/login/'); await cap('1', 'Connexion sécurisée à votre CRM', 600);
  await type(page.locator('input[type=email]'), EMAIL); await type(page.locator('input[type=password]'), PASSWORD);
  await page.keyboard.press('Enter'); await page.waitForURL((u) => !u.pathname.includes('/login'), { timeout: 15000 }); await page.waitForLoadState('networkidle').catch(() => {}); await wait(800);

  // 2. Tableau de bord
  await cap('2', 'Tableau de bord : contacts, opportunités, campagnes et tâches du jour', 2600);
  await scroll(600); await wait(1400); await scroll(-600); await wait(400);

  // 3. Le prospect remplit la page d'offre
  await go('/p/offre-essentiel/'); await cap('3', 'Un prospect découvre la page de l’Offre Essentiel (lien partagé sur vos réseaux)', 2400);
  await scroll(900, 15); await wait(900); await scroll(-900, 8); await wait(300);
  const f = frame();
  await cap('3', 'Il remplit le formulaire de demande en 30 secondes', 300);
  await type(f.locator('input[name=first_name]').last(), 'Koffi'); await type(f.locator('input[name=last_name]').last(), 'Yao');
  await type(f.locator('input[name=email]').last(), 'koffi.yao@exemple.ci'); await type(f.locator('input[name=phone]').last(), '+225 07 00 00 00 01');
  await type(f.locator('input[name=company]').last(), 'Yao Distribution');
  const sec = f.locator('select[name=sector]').last(); if (await sec.count()) { await moveTo(sec); await sec.selectOption({ index: 5 }).catch(() => {}); await wait(400); }
  await click(f.locator('input[name=consent]').last());
  await click(f.locator('button', { hasText: 'Envoyer ma demande' }).last()); await wait(2500); await tick(); await wait(800);

  // 4. Le CRM fait la suite tout seul
  await go('/'); await cap('4', 'Le CRM réagit tout seul : e-mail de confirmation, opportunité, tâche et notification', 600);
  const bell = page.locator('button[aria-label^="Notifications"]'); await click(bell); await wait(2600); await page.keyboard.press('Escape'); await click(bell).catch(() => {}); await wait(300);
  await go('/r/contacts/'); await cap('4', 'Koffi apparaît dans vos contacts', 900);
  await click(page.locator('tbody a', { hasText: 'Koffi' }).first()); await page.waitForURL(/\/r\/contacts\/[0-9a-f-]{36}/); await page.waitForLoadState('networkidle').catch(() => {}); await wait(900);
  const contactUrl = page.url();
  await cap('4', 'Fiche contact : e-mail envoyé, tags, tâche « écrire sur WhatsApp sous 2 h »', 3200);
  await scroll(500); await wait(1500); await scroll(-500); await wait(300);

  // 5. Le scénario de relances
  await go('/automatisations/'); await cap('5', 'Automatisations : un scénario par offre, par secteur, par mot-clé WhatsApp', 2200);
  await click(page.locator('a', { hasText: 'Offre Essentiel' }).first()); await page.waitForLoadState('networkidle').catch(() => {}); await wait(900);
  await cap('5', 'Relances automatiques à J0, J+1, J+2, J+4 et J+7, arrêtées dès que le prospect devient client', 2200); await scroll(700, 14); await wait(1600);

  // 6. Répondre sur WhatsApp avec un modèle
  await go('/conversations/'); await cap('6', 'Boîte de réception : WhatsApp, e-mail et chat au même endroit', 900);
  await click(page.locator('aside button.border-b', { hasText: 'WhatsApp' }).first()); await page.waitForURL(/conversations.*id=/).catch(() => {}); await page.waitForLoadState('networkidle').catch(() => {}); await wait(1200);
  const tplSel = page.locator('select[aria-label="Modèle de réponse"]');
  if (await tplSel.count()) { await cap('6', '25 modèles de réponse prêts : le prénom du client est inséré automatiquement', 300); await moveTo(tplSel); await tplSel.selectOption({ index: 3 }).catch(() => {}); await wait(2800); }

  // 7. Pipeline
  await go('/ventes/pipeline/'); await cap('7', 'Pipeline : l’opportunité « Offre Essentiel » de Koffi est déjà créée', 3000);

  // 8. Devis à partir du catalogue
  const contactId = contactUrl.match(/contacts\/([0-9a-f-]{36})/)[1];
  await go('/r/quotes/'); await cap('8', 'Devis : vous partez des 7 offres du catalogue', 900);
  await click(page.locator('button:has-text("Nouveau")').first()); await wait(800);
  const dq = page.locator('[role=dialog]');
  const ti = dq.locator('label:has-text("Titre") input'); if (await ti.count()) await type(ti, 'Offre Essentiel, 3 mois, Yao Distribution');
  const cl = dq.locator('label', { has: page.locator('span', { hasText: /^Contact/ }) }).first();
  await type(cl.locator('input[aria-label="Filtrer la liste"]'), 'Koffi'); await wait(1200);
  const cs = cl.locator('select'); const cv = await cs.locator('option', { hasText: 'Koffi' }).first().getAttribute('value').catch(() => null);
  if (cv) { await moveTo(cs); await cs.selectOption(cv); await wait(600); }
  await click(dq.locator('button:has-text("Créer")')); await page.waitForURL(/\/r\/quotes\/[0-9a-f-]{36}/); await page.waitForLoadState('networkidle').catch(() => {}); await wait(900);
  const cat = page.locator('select[aria-label="Ajouter une offre du catalogue"]');
  await cap('8', 'Un clic : l’offre s’ajoute avec son prix (250 000 FCFA par mois)', 300); await moveTo(cat);
  const ess = await cat.locator('option', { hasText: 'Offre Essentiel' }).getAttribute('value'); await cat.selectOption(ess); await wait(1200);
  const qty = page.locator('tbody tr').first().locator('input').nth(1); await click(qty); await qty.fill('3'); await wait(600);
  await cap('8', '3 mois d’engagement, TVA 18 % : le total se calcule seul', 300);
  await click(page.locator('button:has-text("Enregistrer et recalculer")')); await wait(2200);
  await click(page.locator('button:has-text("Aperçu / PDF")')).catch(() => {}); await wait(2500);
  const pages = ctx.pages(); if (pages.length > 1) { await pages[pages.length - 1].close(); } await page.bringToFront(); await wait(300);

  // 9. Paiement reçu sur Wave
  await page.reload(); await page.waitForLoadState('networkidle').catch(() => {}); await wait(800);
  await cap('9', 'Koffi paie sur Wave : vous enregistrez le paiement reçu', 300);
  await scroll(500); await wait(500);
  await type(page.locator('input[placeholder="Facultatif"]').last(), 'WAVE-2027-0142');
  await click(page.locator('button:has-text("Enregistrer le paiement reçu")')); await wait(2500); await tick(); await wait(500);

  // 10. Fidélité
  await page.goto(contactUrl); await page.waitForLoadState('networkidle').catch(() => {}); await wait(600);
  await cap('10', 'Le CRM remercie Koffi, passe le devis en accepté et crédite ses points de fidélité', 300);
  await click(page.locator('button', { hasText: 'Fidélité' }).first()); await wait(3200);
  await go('/r/loyalty-programs/'); await cap('10', '3 programmes : Club Partenaires, Ambassadeurs (recommandations), Contributeurs (avis)', 2800);
  await go('/p/club-kolo/'); await cap('10', 'La page Club Kolo explique au client comment gagner et utiliser ses points', 1500); await scroll(1400, 20); await wait(1500);

  // 11. Communication
  await go('/calendrier/'); await cap('11', 'Calendrier éditorial : les publications du mois, légendes et liens prêts à copier', 2200); await scroll(900, 15); await wait(1500);
  await go('/liens/'); await cap('11', 'Liens & partage : le bon lien pour chaque réseau, avec le suivi de la source', 2800);
  await go('/r/campaigns/'); await cap('11', 'Campagnes de promotion prêtes, en pause jusqu’au lancement de la prospection', 2600);

  // 12. Pilotage
  await go('/analytics/'); await cap('12', 'Analytics : demandes, conversions, revenus et performance des campagnes', 2200); await scroll(700); await wait(1500);
  await go('/integrations/'); await cap('12', 'Intégrations : Brevo pour les e-mails et SMS, WhatsApp Business, IA', 2600);

  // ——— Carton de fin ———
  await cap('', '');
  await page.setContent(`<html><body style="margin:0;height:100vh;display:grid;place-items:center;background:#FFFFFF;font-family:Outfit,system-ui,sans-serif">
    <div style="text-align:center;max-width:1100px"><h1 style="font-size:54px;margin:0 0 18px;color:#0A0A0A">KOLO CRM</h1>
    <p style="font-size:24px;margin:0 0 30px">Une marque claire attire. Une marque suivie vend.</p>
    <p style="display:inline-block;background:#DCEBE4;border-radius:999px;padding:12px 26px;font-size:20px;margin:0">Kolo Brand Studio · Votre marque, visible et rentable.</p></div></body></html>`);
  await wait(4000);
  await cdp.send('Page.stopScreencast');
  await browser.close();

  // ——— Assemblage : chaque image dure jusqu'à la suivante (rendu fidèle au rythme réel) ———
  const list = stamps.map((t, i) => `file '${path.join(FRAMES, `f${String(i).padStart(6, '0')}.jpg`)}'\nduration ${Math.max(0.001, ((stamps[i + 1] ?? t + 2) - t)).toFixed(3)}`).join('\n')
    + `\nfile '${path.join(FRAMES, `f${String(stamps.length - 1).padStart(6, '0')}.jpg`)}'\n`;
  fs.writeFileSync(path.join(FRAMES, 'liste.txt'), list);
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', path.join(FRAMES, 'liste.txt'),
    '-vf', `fps=30,scale=${W}:${H}:flags=lanczos,format=yuv420p`, '-c:v', 'libx264', '-preset', 'slow', '-crf', '20', '-movflags', '+faststart', OUT], { stdio: 'inherit' });
  const fmt = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  const seen = new Set();
  const chap = chapters.filter((c) => c.titre.trim() !== '—' && !seen.has(c.titre.split(' — ')[0]) && seen.add(c.titre.split(' — ')[0]));
  fs.writeFileSync(OUT.replace(/\.mp4$/, '-chapitres.txt'), chap.map((c) => `${fmt(c.t)}  Étape ${c.titre}`).join('\n') + '\n');
  fs.rmSync(FRAMES, { recursive: true, force: true });
  console.log(`Vidéo : ${OUT} (${stamps.length} images, ${fmt((stamps[stamps.length - 1] - t0) || 0)})`);
})().catch((e) => { console.error('Échec de la vidéo :', e); process.exit(1); });
