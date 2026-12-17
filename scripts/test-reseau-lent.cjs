// Règle 31 — Test sur téléphone lent et réseau lent.
// Simule un smartphone d'entrée de gamme (processeur ralenti ×4) sur réseau 3G, puis mesure les écrans clés.
//
//   node scripts/test-reseau-lent.cjs                 (appli sur http://localhost:3000, compte de démo)
//   KOLO_URL=https://crm.exemple.ci KOLO_EMAIL=… KOLO_PASSWORD=… node scripts/test-reseau-lent.cjs
//
// Prérequis : Playwright + Chromium (npx playwright install chromium). Code de sortie 1 si un budget est dépassé.
const { chromium, devices } = require('playwright');

const BASE = process.env.KOLO_URL ?? 'http://localhost:3000';
const EMAIL = process.env.KOLO_EMAIL ?? 'admin@kolo.local';
const PASSWORD = process.env.KOLO_PASSWORD ?? 'KoloDemo2026!';

// Profils réseau (mêmes valeurs que les préréglages des outils de développement Chrome).
const PROFILS = {
  '3G': { latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 },
  '3G lente': { latency: 400, downloadThroughput: (400 * 1024) / 8, uploadThroughput: (400 * 1024) / 8 },
};
const CPU = 4; // ralentissement processeur

// Budgets (millisecondes) : au-delà, l'utilisateur perçoit l'écran comme lent.
const BUDGET = { '3G': { fcp: 3000, donnees: 5000 }, '3G lente': { fcp: 6000, donnees: 10000 } };

const ECRANS = [
  ['Connexion', '/login', false],
  ['Accueil', '/', true],
  ['Contacts', '/r/contacts', true],
  ['Pipeline', '/ventes/pipeline', true],
  ['Conversations', '/conversations', true],
];

// Collecte FCP, LCP et CLS dans la page.
const SONDE = () => {
  window.__kolo = { lcp: 0, cls: 0 };
  new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__kolo.lcp = e.startTime; }).observe({ type: 'largest-contentful-paint', buffered: true });
  new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__kolo.cls += e.value; }).observe({ type: 'layout-shift', buffered: true });
};

async function mesurer(page, cdp, profil, chemin, connecte) {
  await cdp.send('Network.clearBrowserCache');
  await cdp.send('Network.emulateNetworkConditions', { offline: false, ...PROFILS[profil] });
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU });
  const t0 = Date.now();
  await page.goto(BASE + chemin, { waitUntil: 'commit' });
  // « Données visibles » : contenu affiché et plus aucun squelette de chargement.
  await page.waitForFunction(() => document.readyState !== 'loading' && document.body.innerText.trim().length > 20 && !document.querySelector('.skeleton'), null, { timeout: 60_000, polling: 100 });
  const donnees = Date.now() - t0;
  await page.waitForTimeout(500);
  const m = await page.evaluate(() => {
    const nav = performance.getEntriesByType('navigation')[0];
    const fcp = performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? 0;
    const octets = performance.getEntriesByType('resource').reduce((s, r) => s + (r.transferSize || 0), nav?.transferSize || 0);
    return { ttfb: nav ? nav.responseStart : 0, fcp, lcp: window.__kolo?.lcp ?? 0, cls: window.__kolo?.cls ?? 0, octets };
  });
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
  return { ...m, donnees, connecte };
}

(async () => {
  const navigateur = await chromium.launch();
  const ctx = await navigateur.newContext({ ...devices['Moto G4'] });
  await ctx.addInitScript(SONDE);
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);

  let echecs = 0;
  const lignes = [];
  for (const profil of Object.keys(PROFILS)) {
    // Session ouverte à pleine vitesse pour ne mesurer que les écrans.
    await ctx.clearCookies();
    for (const [nom, chemin, connecte] of ECRANS) {
      if (connecte && !(await ctx.cookies()).some((c) => c.name === 'kolo_session')) {
        await page.goto(BASE + '/login');
        await page.fill('input[type=email]', EMAIL); await page.fill('input[type=password]', PASSWORD);
        await page.click('button:has-text("Continuer")'); await page.waitForURL(BASE + '/');
      }
      process.stdout.write(`· ${profil} — ${nom}…\n`);
      const r = await mesurer(page, cdp, profil, chemin, connecte);
      const b = BUDGET[profil];
      const ok = r.fcp <= b.fcp && r.donnees <= b.donnees && r.cls < 0.1;
      if (!ok) echecs++;
      lignes.push({ profil, écran: nom, 'TTFB ms': Math.round(r.ttfb), 'FCP ms': Math.round(r.fcp), 'LCP ms': Math.round(r.lcp), 'Données visibles ms': r.donnees, CLS: r.cls.toFixed(3), 'Ko transférés': Math.round(r.octets / 1024), Budget: ok ? 'OK' : 'DÉPASSÉ' });
    }
  }
  console.log(`\nKOLO CRM — test téléphone lent (CPU ×${CPU}, écran Moto G4) — ${BASE}\n`);
  console.table(lignes);
  console.log(`Budgets : 3G → FCP ≤ ${BUDGET['3G'].fcp} ms, données ≤ ${BUDGET['3G'].donnees} ms · 3G lente → FCP ≤ ${BUDGET['3G lente'].fcp} ms, données ≤ ${BUDGET['3G lente'].donnees} ms · CLS < 0,1`);
  console.log(echecs ? `\n${echecs} écran(s) hors budget.` : '\nTous les écrans respectent les budgets.');
  await navigateur.close();
  process.exit(echecs ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
