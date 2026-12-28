/* outils communs : courbes, repères de la voix, icônes */
const VW=1080,VH=1920,FINI=A.fin,C=A.c;
const $=(q,d=document)=>d.querySelector(q),$$=(q,d=document)=>[...d.querySelectorAll(q)];
const cl=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),mix=(a,b,p)=>a+(b-a)*p,P=(t,a,d)=>cl((t-a)/d);
const dou=p=>{p=cl(p);return p*p*p*(p*(6*p-15)+10)};
const out=p=>p>=1?1:1-Math.pow(2,-10*p),back=p=>{const c=1.4;return 1+(c+1)*Math.pow(p-1,3)+c*Math.pow(p-1,2)};
const st=(e,o)=>Object.assign(e.style,o);
/* w(phrase, groupe, mot) : instant exact où le mot est prononcé */
const w=(l,k=0,i=0)=>{const g=MOTS.filter(b=>b.l===l)[k];if(!g)throw Error(`groupe ${l}.${k} absent`);return g.m[Math.min(i,g.m.length-1)][1]};
const COUL={encre:'#17181c',blanc:'#f8f9fe',bleu:'#e4e8f6',menthe:'#dcebe4',rose:'#f1e5e9',vert:'#0d6b4e',clair:'#8fd3b6'};
const IC={
 coeur:'<path d="M12 20s-7.5-4.6-9-9.4C2 7 4.2 4.5 7 4.5c2 0 3.700 1 5 2.900 1.300-1.900 3-2.900 5-2.900 2.800 0 5 2.500 4 6.100C19.500 15.400 12 20 12 20z"/>',
 bulle:'<path d="M4 5h16v11H11l-5 4v-4H4z"/>',envoi:'<path d="M3 11.500 21 4l-6.500 17-3-7.500z"/>',
 check:'<path d="M5 12.500l4.500 4.500L19 7.500"/>',croix:'<path d="M6 6l12 12M18 6L6 18"/>',fleche:'<path d="M5 12h14M13 6l6 6-6 6"/>',
 maison:'<path d="M4 11l8-7 8 7v9H4z"/>',loupe:'<circle cx="11" cy="11" r="6.500"/><path d="M16 16l5 5"/>',personne:'<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.500 3.500-7 8-7s8 2.500 8 7"/>',plus:'<path d="M12 5v14M5 12h14"/>'};
const ic=(n,s=24,c='currentColor',e=2)=>`<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="${c}" stroke-width="${e}" stroke-linecap="round" stroke-linejoin="round" style="display:block;flex:none">${IC[n]}</svg>`;
const M='../medias/';
const LOGO='<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="50" fill="currentColor"/></svg>';
/* ---------- position d'un élément dans l'écran de l'ordinateur (o) ou du téléphone (t), sans les animations ---------- */
const TP=[503,6];
function loc(e){let x=0,y=0,n=e;const W=e.offsetWidth,H=e.offsetHeight;while(n&&n.id!=='pgs'&&!(n.classList.contains('ph'))){x+=n.offsetLeft;y+=n.offsetTop-0;n=n.offsetParent}
 return n&&n.classList.contains('ph')?[x+22+TP[0],y+22+TP[1],W,H]:[x,y,W,H]}
/* ---------- caméra ---------- */
const BS=.44,BY=880,MX=90;
const large=(i,o={})=>t=>{const u=t-C[i],g=i%2?1:-1;return[720,o.y||450,(o.s||BS)*(1+.012*u),21-1.1*Math.min(u,4),g*(11-4*Math.min(u,2.6)),g*-.5,o.sy||BY,o.sx||0]};
const tel=(o={})=>{let t0=null;return t=>{if(t0===null)t0=t;const u=t-t0;return[TP[0]+217+(o.dx||0),TP[1]+(o.y||444),(o.s||1.12)*(1+.014*u),(o.rx??6)-1.2*Math.min(u,3),(o.ry??-13)+3.4*Math.min(u,4),(o.rz??1.2)*(1-.25*Math.min(u,3)),o.sy||BY,o.sx||0]}};
const vise=(q,o={})=>{let g=null,t0=o.t0??null;return t=>{if(t0===null)t0=t;if(!g){const e=typeof q==='string'?$(q):q;if(!e)throw Error('cible absente '+q);g=loc(e)}let r=g.slice();if(o.r)r=[r[0]+r[2]*o.r[0],r[1]+r[3]*o.r[1],r[2]*o.r[2],r[3]*o.r[3]];
 const k=Math.min((VW-2*(o.mx||MX))/r[2],(o.h||1000)/r[3]),u=t-t0;return[r[0]+r[2]/2,r[1]+r[3]/2,k*(1+.022*u),3,(o.ry??4)*(1-.55*Math.min(u,3)),0,o.sy||BY,0]}};
const el=(q,x=.5,y=.5)=>()=>{const r=loc($(q));return[r[0]+r[2]*x,r[1]+r[3]*y]},fx=(x,y)=>()=>[x,y];
