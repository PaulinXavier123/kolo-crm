// Rendu HTML : e-mails (blocs → HTML compatible messageries), devis imprimables, landing pages publiques.
export const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const safeUrl = (u: unknown) => { const s = String(u ?? ''); return /^(https?:|mailto:|tel:)/i.test(s) ? s : '#'; };
// CSS « autorisé et contrôlé » : propriétés en liste blanche uniquement.
const ALLOWED_CSS = /^(color|background(-color)?|font-(size|weight|style|family)|text-align|line-height|padding(-\w+)?|margin(-\w+)?|border(-\w+)?|border-radius|width|max-width|letter-spacing|text-decoration)$/;
export function safeCss(css: unknown) {
  return String(css ?? '').split(';').map((d) => d.trim()).filter(Boolean).filter((d) => {
    const [p, v] = d.split(':').map((x) => x?.trim() ?? '');
    return ALLOWED_CSS.test(p) && v && !/url\(|expression|javascript:|@import|</i.test(v);
  }).join(';');
}
// HTML personnalisé : suppression des scripts, gestionnaires d'événements, iframes et URLs javascript.
export function sanitizeHtml(html: unknown) {
  return String(html ?? '')
    .replace(/<\s*(script|iframe|object|embed|form|style|link|meta|base)[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, '')
    .replace(/<\s*(script|iframe|object|embed|link|meta|base)[^>]*\/?>/gi, '')
    .replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/(href|src)\s*=\s*("|')\s*(javascript|data|vbscript):[^"']*\2/gi, '$1="#"');
}

export type Block = { type: string; text?: string; url?: string; href?: string; label?: string; audit?: boolean; alt?: string; html?: string; css?: string; columns?: Block[][]; condition?: { field: string; equals: string } };

export function personalize(tpl: string, vars: Record<string, unknown>) {
  return tpl.replace(/\{\{\s*([\w.]+)\s*(?:\|\s*([^}]*))?\}\}/g, (_, k, def) => {
    const v = k.split('.').reduce((o: any, p: string) => (o == null ? undefined : o[p]), vars);
    return esc(v ?? def ?? '');
  });
}

export function renderBlocks(blocks: Block[], vars: Record<string, unknown>): string {
  return blocks.map((b) => {
    if (b.condition) {
      const v = b.condition.field.split('.').reduce((o: any, p) => (o == null ? undefined : o[p]), vars);
      if (String(v ?? '') !== b.condition.equals) return '';
    }
    const style = safeCss(b.css);
    switch (b.type) {
      case 'heading': return `<h1 style="font-family:Outfit,Arial,sans-serif;font-size:26px;font-weight:600;color:#0A0A0A;margin:0 0 16px;${style}">${personalize(b.text ?? '', vars)}</h1>`;
      case 'text': return `<p style="font-family:Outfit,Arial,sans-serif;font-size:16px;line-height:1.6;color:#0A0A0A;margin:0 0 16px;${style}">${personalize(b.text ?? '', vars).replace(/\n/g, '<br>')}</p>`;
      case 'image': return `<img src="${esc(safeUrl(b.url))}" alt="${esc(b.alt)}" width="560" style="display:block;max-width:100%;height:auto;border-radius:12px;margin:0 0 16px;${style}">`;
      case 'button': return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:8px 0 20px"><tr><td style="background:${b.audit ? '#0D6B4E' : '#0A0A0A'};border-radius:999px;${style}"><a href="${esc(safeUrl(b.href))}" style="display:inline-block;padding:14px 28px;color:#FFFFFF;font-family:Outfit,Arial,sans-serif;font-weight:600;text-decoration:none">${esc(b.label ?? 'En savoir plus')}</a></td></tr></table>`;
      case 'divider': return `<hr style="border:none;border-top:1px solid #E4E8F6;margin:24px 0">`;
      case 'video': return `<a href="${esc(safeUrl(b.href))}"><img src="${esc(safeUrl(b.url))}" alt="Lire la vidéo" width="560" style="display:block;max-width:100%;border-radius:12px"></a>`;
      case 'columns': return `<table role="presentation" width="100%"><tr>${(b.columns ?? []).map((col) => `<td valign="top" style="padding:0 8px">${renderBlocks(col, vars)}</td>`).join('')}</tr></table>`;
      case 'html': return sanitizeHtml(personalize(b.html ?? '', vars).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"'));
      default: return '';
    }
  }).join('\n');
}

export function emailLayout(inner: string, opts: { unsubscribeUrl?: string; pixelUrl?: string; preheader?: string; company?: string }) {
  return `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(opts.company ?? 'Kolo Brand Studio')}</title></head>
<body style="margin:0;background:#F5F6F8"><span style="display:none;max-height:0;overflow:hidden">${esc(opts.preheader ?? '')}</span>
<table role="presentation" width="100%" style="background:#F5F6F8;padding:24px 0"><tr><td align="center">
<table role="presentation" width="600" style="max-width:600px;width:100%;background:#FFFFFF;border-radius:16px;padding:32px"><tr><td>
${inner}
</td></tr></table>
<p style="font-family:Outfit,Arial,sans-serif;font-size:12px;color:#6B7280;margin:16px">${esc(opts.company ?? 'Kolo Brand Studio')} · Votre marque, visible et rentable.${!opts.company || opts.company === 'Kolo Brand Studio' ? ` <a href="https://kolobrandstudio.com/" style="color:#6B7280">kolobrandstudio.com</a>` : ''}${opts.unsubscribeUrl ? ` <a href="${esc(opts.unsubscribeUrl)}" style="color:#6B7280">Se désinscrire</a>` : ''}</p>
</td></tr></table>${opts.pixelUrl ? `<img src="${esc(opts.pixelUrl)}" width="1" height="1" alt="" style="display:none">` : ''}</body></html>`;
}

const money = (n: number, cur: string) => new Intl.NumberFormat('fr-FR', { style: 'currency', currency: cur, maximumFractionDigits: cur === 'XOF' ? 0 : 2 }).format(n);
export function quoteHtml(qd: any) {
  const rows = (qd.items ?? []).map((i: any) => `<tr><td>${esc(i.label)}</td><td class="r">${i.quantity}</td><td class="r">${money(i.unit_price, qd.currency)}</td><td class="r">${i.discount_pct || 0} %</td><td class="r">${i.tax_pct || 0} %</td><td class="r">${money(i.net, qd.currency)}</td></tr>`).join('');
  return `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><title>${esc(qd.number)}</title><style>
body{font-family:Outfit,Arial,sans-serif;color:#0A0A0A;margin:40px;font-size:14px}h1{font-size:28px;margin:0}table{width:100%;border-collapse:collapse;margin-top:24px}
th{background:#F5F6F8;text-align:left;padding:10px;font-weight:600}td{padding:10px;border-bottom:1px solid #E4E8F6}.r{text-align:right}.tot td{border:none}.big{font-size:18px;font-weight:600}
.head{display:flex;justify-content:space-between;align-items:flex-start}.pill{display:inline-block;background:#E4E8F6;border-radius:999px;padding:4px 12px;font-size:12px}
@media print{body{margin:16mm}}</style></head><body>
<div class="head"><div><h1>Devis ${esc(qd.number)}</h1><p>${esc(qd.title ?? '')}</p><span class="pill">${esc(qd.status)}</span></div>
<div style="text-align:right"><b>${esc(qd.ws_name)}</b><br>Abidjan, Côte d'Ivoire<br>Émis le ${new Date(qd.created_at).toLocaleDateString('fr-FR')}<br>${qd.valid_until ? `Valable jusqu'au ${new Date(qd.valid_until).toLocaleDateString('fr-FR')}` : ''}</div></div>
<p style="margin-top:24px"><b>Client :</b> ${esc(qd.company_name ?? '')} ${esc([qd.first_name, qd.last_name].filter(Boolean).join(' '))}<br>${esc(qd.company_address ?? '')} ${esc(qd.email ?? '')}</p>
<table><thead><tr><th>Prestation</th><th class="r">Qté</th><th class="r">Prix unitaire</th><th class="r">Remise</th><th class="r">Taxe</th><th class="r">Total HT</th></tr></thead><tbody>${rows}</tbody></table>
<table class="tot" style="width:320px;margin-left:auto"><tr><td>Sous-total</td><td class="r">${money(qd.subtotal, qd.currency)}</td></tr><tr><td>Remises</td><td class="r">− ${money(qd.discount_total, qd.currency)}</td></tr>
<tr><td>Taxes</td><td class="r">${money(qd.tax_total, qd.currency)}</td></tr><tr class="big"><td>Total TTC</td><td class="r">${money(qd.total, qd.currency)}</td></tr></table>
${qd.terms ? `<h3>Conditions</h3><p>${esc(qd.terms).replace(/\n/g, '<br>')}</p>` : ''}
<p style="margin-top:48px;color:#6B7280;font-size:12px">Kolo Brand Studio · Votre marque, visible et rentable.</p></body></html>`;
}

// Lien interne (#form) : reste dans la page (target _self), sinon la balise <base target="_top"> de l'aperçu l'enverrait hors de la page.
const link = (href: any) => { const h = safeUrl(href ?? '#form'); return `href="${esc(h)}"${String(h).startsWith('#') ? ' target="_self"' : ''}`; };
const list = (a: any, max: number): any[] => (Array.isArray(a) ? a.slice(0, max) : []);
// src : provenance de la visite (?utm_source= ou ?src= sur le lien partagé), transmise au formulaire pour mesurer chaque réseau.
export function landingHtml(p: any, apiBase: string, src?: string) {
  const from = src ? `&src=${encodeURIComponent(String(src).toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 40))}` : '';
  const blocks = (p.blocks ?? []).map((b: any) => {
    switch (b.type) {
      case 'hero': return `<section class="hero"><div><h1>${esc(b.title)}</h1><p>${esc(b.subtitle)}</p>${b.cta ? `<a class="btn" ${link(b.ctaHref)}>${esc(b.cta)}</a>` : ''}</div>${b.image ? `<img src="${esc(safeUrl(b.image))}" alt="${esc(b.title)}" width="560" height="420" fetchpriority="high">` : ''}</section>`;
      case 'text': return `<section class="text"><h2>${esc(b.title ?? '')}</h2><p>${esc(b.text ?? '').replace(/\n/g, '<br>')}</p></section>`;
      case 'image': return `<section><img src="${esc(safeUrl(b.url))}" alt="${esc(b.alt)}" loading="lazy" width="1100" height="600"></section>`;
      case 'video': return `<section><a href="${esc(safeUrl(b.href))}" class="btn ghost">▶ ${esc(b.label ?? 'Voir la vidéo')}</a></section>`;
      case 'form': return `<section id="form" class="form"><h2>${esc(b.title ?? 'Contactez-nous')}</h2><form method="post" action="${apiBase}/public/forms/${esc(b.formSlug)}?page=${esc(p.slug)}${esc(from)}">
        <input name="first_name" placeholder="Prénom" required><input name="last_name" placeholder="Nom"><input type="email" name="email" placeholder="E-mail professionnel" required><input name="phone" placeholder="Téléphone (WhatsApp)">
        ${(Array.isArray(b.extra) ? b.extra : []).slice(0, 6).map((x: any) => { const n = String(x.name ?? '').replace(/[^a-z_]/g, '').slice(0, 30); if (!n) return '';
          return Array.isArray(x.options) ? `<select name="${n}" aria-label="${esc(x.label)}"${x.required ? ' required' : ''}><option value="">${esc(x.label)}</option>${x.options.slice(0, 12).map((o: any) => `<option>${esc(o)}</option>`).join('')}</select>`
            : `<input name="${n}" placeholder="${esc(x.label)}"${x.required ? ' required' : ''}>`; }).join('')}
        <input name="website_url_hp" tabindex="-1" autocomplete="off" style="position:absolute;left:-9999px" aria-hidden="true">
        <label class="consent"><input type="checkbox" name="consent" value="yes" required> ${esc(b.consent ?? "J'accepte d'être recontacté(e) par Kolo Brand Studio.")}</label><button class="btn">${esc(b.cta ?? 'Envoyer')}</button></form></section>`;
      case 'features': return `<section><h2>${esc(b.title ?? '')}</h2><div class="grid">${list(b.items, 9).map((x: any) => `<div class="card"><h3>${esc(x.title)}</h3><p>${esc(x.text ?? '').replace(/\n/g, '<br>')}</p></div>`).join('')}</div></section>`;
      case 'offers': return `<section id="offres"><h2>${esc(b.title ?? 'Nos offres')}</h2>${b.text ? `<p class="lead">${esc(b.text)}</p>` : ''}<div class="grid">${list(b.items, 6).map((x: any) => `<div class="card${x.badge ? ' star' : ''}">${x.badge ? `<span class="badge">${esc(x.badge)}</span>` : ''}<h3>${esc(x.name)}</h3><p class="price">${esc(x.price ?? '')}<small>${esc(x.period ?? '')}</small></p><ul>${list(x.points, 8).map((pt: any) => `<li>${esc(pt)}</li>`).join('')}</ul>${x.cta ? `<a class="btn" ${link(x.href)}>${esc(x.cta)}</a>` : ''}</div>`).join('')}</div>${b.note ? `<p class="note">${esc(b.note)}</p>` : ''}</section>`;
      case 'faq': return `<section><h2>${esc(b.title ?? 'Questions fréquentes')}</h2>${list(b.items, 12).map((x: any) => `<details><summary>${esc(x.q)}</summary><p>${esc(x.a ?? '').replace(/\n/g, '<br>')}</p></details>`).join('')}</section>`;
      case 'links': return `<section class="links">${b.title ? `<h2>${esc(b.title)}</h2>` : ''}${list(b.items, 20).map((x: any) => `<a class="btn${x.ghost ? ' ghost' : ''}" ${link(x.href)}>${esc(x.label)}</a>`).join('')}</section>`;
      case 'cta': return `<section class="cta"><h2>${esc(b.title ?? '')}</h2>${b.text ? `<p>${esc(b.text)}</p>` : ''}<a class="btn" ${link(b.href)}>${esc(b.cta ?? 'Je me lance')}</a></section>`;
      case 'testimonial': return `<section class="text"><blockquote>« ${esc(b.quote ?? '')} »</blockquote><p>${esc(b.author ?? '')}</p></section>`;
      default: return '';
    }
  }).join('\n');
  const seo = p.seo ?? {};
  return `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(seo.title ?? p.title)}</title>
<meta name="description" content="${esc(seo.description ?? '')}"><meta property="og:title" content="${esc(seo.title ?? p.title)}"><meta property="og:description" content="${esc(seo.description ?? '')}">${seo.image ? `<meta property="og:image" content="${esc(seo.image)}">` : ''}
<style>html{scroll-behavior:smooth}body{margin:0;font-family:Outfit,system-ui,sans-serif;color:#0A0A0A}section{max-width:1100px;margin:0 auto;padding:56px 24px}.hero{display:grid;grid-template-columns:1fr 1fr;gap:40px;align-items:center}
.hero h1{font-size:44px;line-height:1.1;margin:0 0 16px}.hero p{font-size:18px;color:#374151}img{max-width:100%;height:auto;border-radius:20px}.btn{display:inline-block;background:#0A0A0A;color:#fff;border:0;border-radius:999px;padding:14px 28px;font-weight:600;text-decoration:none;font-size:16px;cursor:pointer}
.ghost{background:#E4E8F6;color:#0A0A0A}.form form{display:grid;gap:12px;max-width:520px}.form input,.form select{padding:14px;border:1px solid #E4E8F6;border-radius:12px;font:inherit;background:#fff}.consent{font-size:13px;color:#374151}
.text{background:#F5F6F8;border-radius:24px}h2{font-size:30px;margin:0 0 20px}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:20px}.card{border:1px solid #E4E8F6;border-radius:20px;padding:24px;background:#fff;position:relative}
.card h3{margin:0 0 8px;font-size:20px}.card p{color:#374151;line-height:1.6}.card ul{padding-left:18px;line-height:1.7;color:#374151}.star{background:#E4E8F6;border-color:#0A0A0A}.badge{position:absolute;top:-12px;left:24px;background:#0A0A0A;color:#fff;border-radius:999px;padding:4px 12px;font-size:12px}
.price{font-size:26px;font-weight:600;color:#0A0A0A!important;margin:8px 0}.price small{font-size:14px;font-weight:400;color:#6B7280}.lead,.note{color:#374151;max-width:760px}.note{font-size:14px;margin-top:20px}
details{border-bottom:1px solid #E4E8F6;padding:16px 0}summary{font-weight:600;cursor:pointer}.links{max-width:520px;display:grid;gap:12px;text-align:center}.cta{background:#DCEBE4;border-radius:24px;text-align:center}blockquote{font-size:20px;margin:0 0 8px}@media(max-width:760px){.hero{grid-template-columns:1fr}.hero h1{font-size:32px}}</style></head><body>${blocks}
<footer style="text-align:center;padding:32px;color:#6B7280;font-size:13px">Kolo Brand Studio · Votre marque, visible et rentable.<br><a href="mailto:xavier.kadjo@kolobrandstudio.com" style="color:#6B7280">xavier.kadjo@kolobrandstudio.com</a> · <a href="https://kolobrandstudio.com/" style="color:#6B7280">kolobrandstudio.com</a> · WhatsApp +225 07 49 62 32 33</footer></body></html>`;
}
