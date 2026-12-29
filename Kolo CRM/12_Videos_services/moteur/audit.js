/* node audit.js <film> [pas=0.2] : à chaque instant, cherche les textes et icônes cachés, qui se chevauchent ou sortent du cadre. Un défaut compte s'il dure au moins 0,4 s. */
const{chromium}=require('playwright');
(async()=>{const[,,film,pas='0.2']=process.argv,W=1080,H=1920,srv=await require('./serveur')(),br=await chromium.launch({args:['--disable-lcd-text']}),p=await br.newPage({viewport:{width:W,height:H}});
p.on('pageerror',e=>console.log('ERREUR',(e.stack||e.message).slice(0,300)));
await p.goto('http://localhost:'+srv.address().port+'/monde/film.html?f='+film);await p.waitForFunction(()=>window.pas&&window.pret,null,{timeout:40000});const D=await p.evaluate(()=>window.pret());
await p.addStyleTag({content:'*{pointer-events:auto!important}canvas{pointer-events:none!important}'});
await p.evaluate(()=>{const op=e=>{let o=1;for(let q=e;q&&q!==document.body;q=q.parentElement){const s=getComputedStyle(q);if(s.visibility==='hidden'||s.display==='none')return 0;o*=+s.opacity}return o};
 window.voir=()=>{const L=[],T=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let n;const vu=new Map();
  while(n=T.nextNode()){const x=n.nodeValue.trim();if(!x||/^[★…zZ]+$/.test(x))continue;const e=n.parentElement;if(['STYLE','SCRIPT'].includes(e.tagName))continue;const r=document.createRange();r.selectNodeContents(n);for(const b of r.getClientRects()){if(b.width<6||b.height<6)continue;L.push({e,x,b})}}
  document.querySelectorAll('svg[viewBox="0 0 24 24"],svg[viewBox="435 150 330 330"]').forEach(e=>{const b=e.getBoundingClientRect();if(b.width>40)L.push({e,x:e.getAttribute('viewBox').startsWith('435')?'(logo K)':'(icône)',b,ic:1})});
  const R=[],V=[];
  for(const q of L){const b=q.b;if(b.right<0||b.left>1080||b.bottom<0||b.top>1920)continue;if(op(q.e)<.55)continue;let ok=0,bad=0,par='';
   for(let i=1;i<6;i++){const X=b.left+b.width*i/6,Y=b.top+b.height*(q.ic?.5:.55);if(X<0||X>1079||Y<0||Y>1919)continue;const S=document.elementsFromPoint(X,Y);let t=null;for(const s of S){if(s===q.e||q.e.contains(s)||s.contains(q.e)){t='moi';break}if(op(s)<.4)continue;const c=getComputedStyle(s),im=s.tagName==='CANVAS'||s.tagName==='IMG'||(s instanceof SVGElement&&s.tagName!=='svg'&&(c.fill!=='none'||c.stroke!=='none'))||(c.backgroundColor!=='rgba(0, 0, 0, 0)');if(im){t=(s.textContent||s.tagName).trim().slice(0,24)||s.tagName;break}}
    if(t==='moi')ok++;else if(t){bad++;par=t}}
   if(ok+bad===0)continue;if(ok===0&&bad>=4){V.push({...q,cache:1});continue}
   if(bad>=1)R.push('CACHÉ « '+q.x.slice(0,26)+' » par « '+par+' »');
   if(b.left<24||b.right>1056)R.push('BORD « '+q.x.slice(0,26)+' » '+Math.round(b.left)+'…'+Math.round(b.right));V.push(q)}
  const A=V.filter(q=>!q.cache);
  for(let i=0;i<A.length;i++)for(let j=i+1;j<A.length;j++){const a=A[i],c=A[j];if(a.e===c.e||a.e.contains(c.e)||c.e.contains(a.e)||a.e.parentElement===c.e.parentElement&&!a.ic&&!c.ic&&a.e.tagName==='I')continue;const w=Math.min(a.b.right,c.b.right)-Math.max(a.b.left,c.b.left),h=Math.min(a.b.bottom,c.b.bottom)-Math.max(a.b.top,c.b.top),ha=Math.min(a.b.height,c.b.height);if(w>8&&h>ha*.3)R.push('CHEVAUCHE « '+a.x.slice(0,20)+' » et « '+c.x.slice(0,20)+' »')}
  return[...new Set(R)]}});
const dt=+pas,H_={};let u=0;for(let t=0;t<D-.1;t+=dt){await p.evaluate(t=>window.pas(t,true),t);for(const r of await p.evaluate(()=>window.voir())){const k=r.replace(/\d+…\d+/,'').replace(/ par .*/,'');const h=H_[k]||(H_[k]=[]);const z=h.at(-1);if(z&&t-z.b<dt*1.6)z.b=t;else h.push({a:t,b:t,r})}}
let n=0;for(const k in H_)for(const z of H_[k])if(z.b-z.a>=.39){n++;console.log(z.a.toFixed(1)+'–'+z.b.toFixed(1),z.r)}
console.log(film,'défauts',n);await br.close();srv.close()})().catch(e=>{console.log('ECHEC',e.message.slice(0,400));process.exit(1)});
