// Pages dynamiques en hébergement statique (GitHub Pages).
// Une seule page est générée par route dynamique, avec « _ » à la place de la valeur (ex. /r/_/_/).
//  1. Navigation dans l'application : les fichiers que le routeur Next demande pour /r/deals/123/ sont lus dans /r/_/_/
//     (adaptation de fetch) ; la page lit la vraie valeur dans l'adresse (lib/route.ts).
//  2. Ouverture directe ou actualisation d'une adresse comme /r/deals/123/ : GitHub Pages répond par 404.html,
//     qui redirige vers /r/_/_/?__p=… ; l'adresse d'origine est remise dans la barre avant le démarrage de Next.
import fs from 'node:fs';
import path from 'node:path';

const PATTERNS = [['r', '*', '*'], ['r', '*'], ['p', '*'], ['automatisations', '*'], ['campagnes', '*'], ['clients', '*'], ['reserver', '*']];

function runtime(base) {
  return `(function(){var B=${JSON.stringify(base)},P=${JSON.stringify(PATTERNS)};
function map(dirs){for(var i=0;i<P.length;i++){var p=P[i];if(p.length!==dirs.length)continue;var ok=true,out=[],ch=false;
for(var j=0;j<p.length;j++){if(p[j]==='*'){out.push('_');if(dirs[j]!=='_')ch=true;}else if(p[j]===dirs[j]){out.push(dirs[j]);}else{ok=false;break;}}
if(ok&&ch)return out;}return null;}
function split(pathname){if(pathname.indexOf(B+'/')!==0&&pathname!==B)return null;var s=pathname.slice(B.length).split('/').filter(Boolean);
var file=s.length&&s[s.length-1].indexOf('.')>=0?s.pop():'';return{dirs:s,file:file};}
window.__koloMap=function(pathname){var x=split(pathname);if(!x)return null;var m=map(x.dirs);return m?B+'/'+m.join('/')+'/'+x.file:null;};
var q=new URLSearchParams(location.search),p=q.get('__p');if(p&&p.charAt(0)==='/'&&p.charAt(1)!=='/'){history.replaceState(history.state,'',B+p);}
var f=window.fetch;window.fetch=function(input,init){try{var u=new URL(typeof input==='string'?input:(input&&input.url)||String(input),location.href);
if(u.origin===location.origin){var m=window.__koloMap(u.pathname);if(m){u.pathname=m;input=typeof input==='string'||input instanceof URL?u.toString():new Request(u.toString(),input);}}}catch(e){}
return f.call(this,input,init);};})();`;
}

function redirect404(base) {
  return `(function(){var B=${JSON.stringify(base)},s=location.pathname;if(s.slice(-1)!=='/'&&s.split('/').pop().indexOf('.')<0)s+='/';
var m=window.__koloMap&&window.__koloMap(s);if(m){location.replace(m+'?__p='+encodeURIComponent(location.pathname.slice(B.length)+location.search+location.hash));}})();`;
}

function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const f = path.join(dir, e.name);
    if (e.isDirectory()) walk(f, out); else if (e.name.endsWith('.html')) out.push(f);
  }
  return out;
}

export function finish(outDir, base) {
  const script = `<script>${runtime(base)}</script>`;
  let n = 0;
  for (const f of walk(outDir)) {
    let html = fs.readFileSync(f, 'utf8');
    const extra = path.basename(f) === '404.html' && path.dirname(f) === outDir ? `<script>${redirect404(base)}</script>` : '';
    html = html.replace(/<head>/, `<head>${script}${extra}`);
    fs.writeFileSync(f, html); n++;
  }
  // GitHub Pages : pas de traitement Jekyll (dossier _next conservé).
  fs.writeFileSync(path.join(outDir, '.nojekyll'), '');
  console.log(`Export statique prêt : ${n} pages, base ${base}.`);
}
