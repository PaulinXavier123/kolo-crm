// Vidéo de démonstration de KOLO CRM, générée automatiquement à partir de l'appli en marche (données fictives).
//   node scripts/video-demo.cjs            → docs/video/kolo-crm-demo.mp4
// Prérequis : Playwright + Chromium, ffmpeg, appli démarrée avec le jeu de démonstration (npm run reset:demo).
// Option : KOLO_PLACEHOLDER=/chemin/image.jpg remplace les photos externes (utile hors connexion).
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const { chromium } = require('playwright');

const BASE = process.env.KOLO_URL ?? 'http://localhost:3000';
const EMAIL = process.env.KOLO_EMAIL ?? 'admin@kolo.local';
const PASSWORD = process.env.KOLO_PASSWORD ?? 'KoloDemo2026!';
const OUT = path.resolve(__dirname, '..', 'docs', 'video', 'kolo-crm-demo.mp4');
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
  if (process.env.KOLO_PLACEHOLDER) {
    const img = fs.readFileSync(process.env.KOLO_PLACEHOLDER);
    await ctx.route(/images\.unsplash\.com/, (r) => r.fulfill({ status: 200, contentType: 'image/jpeg', body: img }));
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

  // ——— Carton d'ouverture ———
  await page.setContent(`<html><body style="margin:0;height:100vh;display:grid;place-items:center;background:#FFFFFF;font-family:Outfit,system-ui,sans-serif">
    <div style="text-align:center"><div style="display:inline-grid;place-items:center;width:84px;height:84px;border-radius:20px;background:#0A0A0A;color:#fff;font-size:44px;font-weight:600">K</div>
    <h1 style="font-size:64px;margin:28px 0 8px;color:#0A0A0A">KOLO CRM</h1>
    <p style="font-size:26px;color:#0A0A0A;margin:0">Toutes vos relations clients. Un seul espace.</p>
    <p style="margin-top:36px;display:inline-block;background:#E4E8F6;border-radius:999px;padding:10px 24px;font-size:18px">Démonstration complète · données fictives</p></div></body></html>`);
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 88, maxWidth: W, maxHeight: H, everyNthFrame: 1 });
  await wait(300); t0 = stamps[0] ?? 0; await wait(3500);

  // 1. Connexion
  await go('/login'); await cap('1', 'Connexion sécurisée : mot de passe Argon2id, code à usage unique et double authentification', 600);
  await type(page.locator('input[type=email]'), EMAIL); await type(page.locator('input[type=password]'), PASSWORD);
  await click(page.locator('button:has-text("Continuer")')); await page.waitForURL(BASE + '/'); await page.waitForLoadState('networkidle'); await wait(600);

  // 2. Tableau de bord
  await cap('2', 'Tableau de bord : ventes, marketing et service client en un coup d’œil', 2500);
  await scroll(700); await wait(1500); await scroll(-700); await wait(400);
  await cap('2', 'Chaque collaborateur personnalise ses indicateurs et les enregistre', 300);
  await click(page.locator('button:has-text("Personnaliser")')); await wait(1200);
  await click(page.locator('button:has-text("+ Tickets ouverts")')); await wait(700);
  await click(page.locator('button:has-text("Enregistrer")')); await wait(1300);

  // 3. Recherche globale
  await cap('3', 'Recherche globale (Ctrl K) : contacts, entreprises, opportunités, tickets', 300);
  await type(page.locator('input[aria-label="Recherche globale"]'), 'Akwaba'); await wait(2200);
  await page.keyboard.press('Escape'); await wait(300);

  // 4. Contacts
  await go('/r/contacts'); await cap('4', 'Contacts : recherche, filtres, tri, import et export', 1800);
  await click(page.locator('button:has-text("Nouveau")'));
  const dr = page.locator('[role=dialog]');
  await cap('4', 'Création d’un prospect en quelques secondes', 300);
  await type(dr.locator('label:has-text("Prénom") input'), 'Fatou');
  await type(dr.locator('label:has-text("E-mail") input').first(), 'fatou.bamba@exemple.ci');
  await click(dr.locator('button:has-text("Créer")')); await page.waitForURL(/\/r\/contacts\/[0-9a-f-]{36}/); await page.waitForLoadState('networkidle'); await wait(800);
  await cap('4', 'Fiche 360° : historique, consentements, score expliqué, tâches et assistant IA', 1800);
  await click(page.locator('button:has-text("Consentements")')); await wait(500);
  await click(page.locator('button:has-text("Accorder")').first()); await wait(1200);
  await cap('4', 'Conversion du prospect en opportunité', 300);
  await click(page.locator('button:has-text("Convertir")'));
  await type(page.locator('input[placeholder="Valeur estimée (XOF)"]'), '750000');
  await click(page.locator('button:has-text("Convertir en opportunité")')); await page.waitForURL(/\/r\/deals\//); await page.waitForLoadState('networkidle'); await wait(1800);

  // 5. Pipeline
  await go('/ventes/pipeline'); await cap('5', 'Pipeline commercial : glissez une opportunité d’une étape à l’autre', 1500);
  const col = (n) => page.locator('section', { has: page.locator('h2', { hasText: n }) });
  const card = col('Nouveau prospect').locator('article').first();
  const target = col('Découverte').locator('div.min-h-24');
  const cb = await card.boundingBox(); const tb = await target.boundingBox();
  if (cb && tb) {
    await page.mouse.move(cb.x + 40, cb.y + cb.height - 50, { steps: 15 }); await wait(250); await page.mouse.down();
    await page.mouse.move(cb.x + 70, cb.y + cb.height - 40, { steps: 6 }); await page.mouse.move(tb.x + tb.width / 2, tb.y + 70, { steps: 30 }); await wait(150); await page.mouse.up();
  }
  await wait(1500);
  await cap('5', 'L’écran réagit instantanément ; en cas de refus du serveur, la carte revient à sa place', 1800);
  const name = (await col('Découverte').locator('article a').first().textContent()) ?? '';
  await cap('5', 'Opportunité gagnée : le chiffre d’affaires signé se met à jour', 300);
  const sel = page.locator('article', { hasText: name }).first().locator('select');
  await moveTo(sel); await sel.selectOption({ label: 'Gagné' }); await wait(2200);

  // 6. Prévisions et devis
  await go('/ventes/previsions'); await cap('6', 'Prévisions : montant pondéré, ventes gagnées et perdues, par commercial', 2800);
  await go('/r/quotes'); await cap('6', 'Devis : prestations, remises, TVA 18 %, version imprimable', 900);
  await click(page.locator('tbody tr a').first()); await page.waitForLoadState('networkidle'); await wait(2500);

  // 7. Segments
  await go('/crm/segments'); await cap('7', 'Segments dynamiques : conditions ET / OU / NON, aperçu immédiat', 900);
  await click(page.locator('button:has-text("Nouveau segment")')); await wait(2800);

  // 8. Campagne e-mail
  await go('/r/campaigns'); await cap('8', 'Campagnes e-mail, SMS et WhatsApp', 900);
  await click(page.locator('tbody a', { hasText: 'Audit' }).first()); await page.waitForLoadState('networkidle'); await wait(700);
  await cap('8', 'Éditeur par blocs, variables, contenu conditionnel et test A/B des objets', 1500);
  await click(page.locator('button:has-text("Actualiser")')); await wait(1800);
  await click(page.locator('button:has-text("Mobile")')); await wait(1800);
  await cap('8', 'Destinataires : seuls les contacts ayant consenti, hors liste de suppression', 300);
  await click(page.locator('button:has-text("Destinataires")')); await wait(2200);

  // 9. Automatisations
  await go('/automatisations'); await cap('9', 'Automatisations : déclencheurs, conditions, délais, e-mails, tâches, webhooks', 900);
  await click(page.locator('a', { hasText: 'Bienvenue' }).first()); await page.waitForLoadState('networkidle'); await wait(2500); await scroll(500); await wait(1200);

  // 10. Landing page publique + formulaire
  await go('/p/audit-offert'); await cap('10', 'Landing page publique : le formulaire crée le contact et lance le scénario', 1500);
  await scroll(900, 15); await wait(500);
  await type(page.locator('input[name=first_name]'), 'Koffi'); await type(page.locator('input[name=email]'), 'koffi.yao@exemple.ci');
  await click(page.locator('input[name=consent]')); await click(page.locator('button:has-text("Envoyer ma demande")')); await page.waitForLoadState('networkidle'); await wait(2200);

  // 11. Conversations
  await go('/conversations'); await cap('11', 'Boîte de réception unique : WhatsApp, e-mail, chat web, Instagram', 1000);
  await click(page.locator('aside:has(select) button').first()); await wait(1000);
  await type(page.locator('textarea'), 'Bonjour, merci pour votre message. Je vous propose un appel demain à 10 h.');
  await click(page.locator('footer button:has-text("Envoyer")')); await wait(1800);

  // 12. Service client
  await go('/r/tickets'); await cap('12', 'Service client : tickets, priorités, SLA et base de connaissances', 900);
  await click(page.locator('tbody tr a').first()); await page.waitForLoadState('networkidle'); await wait(2500);

  // 13. Analytics
  await go('/analytics'); await cap('13', 'Analytics : performances par commercial, source et prestation', 2000); await scroll(700); await wait(1800);

  // 14. Assistant IA
  await go('/ia'); await cap('14', 'Assistant IA : données personnelles masquées, validation humaine (ici sans clé IA : réponse type)', 600);
  await type(page.locator('textarea').first(), 'Rédige une relance pour un prospect intéressé par un audit de marque.');
  await click(page.locator('button:has-text("Lancer")')); await wait(4500);

  // 15. Intégrations et administration
  await go('/integrations'); await cap('15', 'Intégrations : e-mail, SMS Orange, WhatsApp, CinetPay, IA — testables et remplaçables', 2600);
  await go('/admin'); await cap('15', 'Administration : utilisateurs sans coût par siège, rôles et permissions', 1800);
  await click(page.locator('button:has-text("Journal d’audit")')); await wait(800);
  await cap('15', 'Journal d’audit inaltérable : l’intégrité de la chaîne se vérifie en un clic', 300);
  await click(page.locator('button:has-text("Vérifier l’intégrité")')); await wait(1800);
  await click(page.locator('button:has-text("Vitesse réelle")')); await cap('15', 'Vitesse réelle mesurée chez les utilisateurs (Core Web Vitals)', 2200);
  await click(page.locator('button:has-text("Sauvegardes")')); await cap('15', 'Sauvegardes chiffrées toutes les 15 minutes, restauration testée', 900);
  await click(page.locator('button:has-text("Sauvegarder maintenant")')); await wait(4500); await click(page.locator('button:has-text("Sauvegardes")')); await wait(1500);

  // ——— Carton de fin ———
  await cap('', '');
  await page.setContent(`<html><body style="margin:0;height:100vh;display:grid;place-items:center;background:#FFFFFF;font-family:Outfit,system-ui,sans-serif">
    <div style="text-align:center;max-width:1100px"><h1 style="font-size:54px;margin:0 0 18px;color:#0A0A0A">KOLO CRM</h1>
    <p style="font-size:24px;margin:0 0 30px">CRM, marketing, conversations, service client, e-commerce et fidélisation — sans abonnement, sans coût par utilisateur.</p>
    <p style="display:inline-block;background:#DCEBE4;border-radius:999px;padding:12px 26px;font-size:20px;margin:0">Kolo Brand Studio — Votre marque, visible et rentable.</p></div></body></html>`);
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
