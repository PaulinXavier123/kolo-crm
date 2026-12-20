// Génère les icônes de l'application installable (Android, ordinateur, iPhone) depuis le logo Kolo (apps/web/public/brand/kolo-logo.svg).
// - « any » : le rond noir et le K blanc sur fond transparent.
// - « maskable » (Android découpe l'icône en rond, carré ou goutte) : fond noir plein, K dans la zone sûre.
// Usage : NODE_PATH=$(npm root -g) node scripts/icones-app.cjs
const { chromium } = require('playwright');
const fs = require('fs'); const path = require('path');
const root = path.join(__dirname, '..', 'apps/web/public');
const svg = fs.readFileSync(path.join(root, 'brand/kolo-logo.svg'), 'utf8');
// Version plein cadre : on agrandit le cadrage pour que le rond noir déborde et remplisse le carré (le K reste dans la zone sûre centrale de 80 %).
const plein = svg.replace('viewBox="435 150 330 330"', 'viewBox="413 105 360 360"').replace('<circle cx="600" cy="315" r="165"', '<rect x="0" y="0" width="1200" height="630"');
const page = (size, s) => `<html><body style="margin:0;background:transparent">${s.replace('<svg ', `<svg width="${size}" height="${size}" `)}</body></html>`;
(async () => {
  const b = await chromium.launch();
  for (const [name, size, s] of [['icon-192.png', 192, svg], ['icon-512.png', 512, svg], ['maskable-512.png', 512, plein], ['maskable-192.png', 192, plein], ['apple-touch-icon.png', 180, plein], ['favicon-32.png', 32, svg]]) {
    const p = await b.newPage({ viewport: { width: size, height: size } });
    await p.setContent(page(size, s));
    await p.screenshot({ path: path.join(root, 'icons', name), omitBackground: true }); await p.close();
  }
  await b.close();
})();
