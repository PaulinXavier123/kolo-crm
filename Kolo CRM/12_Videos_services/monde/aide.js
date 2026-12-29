/* aide.js : écrire une scène plan par plan. F.s(instant, couleur, mode, (fond, instant) => t => …) enchaîne les plans, le précédent se ferme tout seul. */
import{C,N,p,vie,glisse,titre,plan,ic,parle,jeton,appel,bouge,P,io,out,inn,back,smash,mix}from'./plat.js';
import*as K from'./kit.js';import{RoomEnvironment}from'./lib/RoomEnvironment.js';
const T=K.T;
export const film2=X=>{const{plan:R,w,ph,J}=X,S=[],L=[];const son=(n,t,g=1,q=0)=>S.push([n,t,g,q]);let Z;
 const s=(t0,col,m,f,o={})=>{const c=L.length?t0-.1:-1,pl=plan(R,col);if(L.length)son(o.son||'vague',c,o.g||1);L.push({c,pl,m,o,f:f(pl,Math.max(0,c))})};
 const fin=o=>{Z=appel(R,{w,son,J,...o});const V=L.filter(l=>l.c<1e8);const an=t=>{V.forEach((l,i)=>{const b=(i<V.length-1?V[i+1].c:Z.cv)+.5;if(l.pl.ouvre(t,l.c,b,{m:l.m,...l.o}))l.f(t)});L.forEach(l=>{if(l.c>1e8)l.pl.ouvre(t,1e9)});Z.a(t)};return{plat:true,anime:an,bouge:bouge(an),sons:S,dessus:Z.F,muet:Z.cZ+.5}};
 return{s,son,w,ph,fin,J}};
/* apparition en ressort à l'instant a, tenue, sortie avant b */
export const pop=(o,t,a,q={},b=1e9)=>{const[s,v]=vie(t,a,b);p(o,{...q,s:s*(q.s??1),o:v*(q.o??1)})};
/* montée depuis le bas de l'image */
export const mont=(o,t,a,q={},d=.45)=>{const u=back(P(t,a,d),1.7);p(o,{...q,y:q.y+150*(1-u),s:(q.s??1)*mix(.5,1,u),o:(q.o??1)*P(t,a,.1)})};
/* glissade depuis un côté */
export const gli=(o,t,a,q={},dx=-900,d=.5)=>p(o,{...q,x:q.x+dx*(1-back(P(t,a,d),1.1)),o:(q.o??1)*(P(t,a,.01))});
/* étiquette pleine : mot fort sur un fond */
export const tag=(par,x,{f='#fff',c=C.encre,s=110,r=36,css={}}={})=>N(par,x,{background:f,color:c,borderRadius:r+'px',padding:`${s*.12}px ${s*.44}px ${s*.26}px`,fontSize:s+'px',fontWeight:800,letterSpacing:'-.045em',whiteSpace:'nowrap',lineHeight:1.15,...css});
/* ligne avec icône : liste d'actions */
export const ligne=(par,icn,x,{w=900,h=200,f='#fff',c=C.encre,ci=C.vert,s=80,css={}}={})=>N(par,`<div style="left:${h*.24}px;top:${h*.22}px">${ic(icn,h*.56,ci,2)}</div><div style="left:${h*1.02}px;top:0;height:${h}px;display:flex;align-items:center;font-size:${s}px;font-weight:770;letter-spacing:-.035em;white-space:nowrap;color:${c}"><span>${x}</span></div>`,{background:f,borderRadius:h*.24+'px',boxShadow:'0 22px 50px rgba(24,28,45,.13)',...css},w,h);
export const kolo=(o,t,a,q)=>p(o,{...q,s:(q.s??1)*Math.max(0,back(P(t,a-.3,.5),1.6)),r:-160*(1-out(P(t,a-.3,.8)))});
/* secousse amortie */
export const choc=(t,a,g=14,f=38)=>t>a?g*Math.exp(-(t-a)*6)*Math.sin((t-a)*f):0;
/* tracé main levée : trait SVG prêt pour .trace */
export const trait=(d,c,w,x='')=>`<path data-t d="${d}" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${x}/>`;
/* ---------- petite scène 3D posée dans un plan 2D ---------- */
let R3=null,RM=null;
const moteur=()=>{if(R3)return R3;R3=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true});R3.setPixelRatio(1);R3.shadowMap.enabled=true;R3.shadowMap.type=T.PCFShadowMap;R3.setClearColor(0,0);R3.localClippingEnabled=true;RM=new T.PMREMGenerator(R3).fromScene(new RoomEnvironment(),.05).texture;return R3};
/* o=trois(fond,l,h,{fov,cam:[x,y,z],vise:[x,y,z],sol}) ; o.s = scène, o.cam ; o.rend() après avoir placé les objets */
export const trois=(par,w=1080,h=1300,{fov=30,cam=[0,3.2,9],vise=[0,1,0],sol=.2,lum=[-4,8,6],teinte='#2b2440',champ=7}={})=>{const o=N(par,'<canvas></canvas>',{},w,h),cv=o.e.firstChild,x=cv.getContext('2d');cv.width=w;cv.height=h;moteur();
 const s=new T.Scene();s.environment=RM;s.environmentIntensity=.45;s.add(new T.HemisphereLight('#ffffff','#e9d9d9',1.1));const d=new T.DirectionalLight('#fff4e6',2.2);d.position.set(...lum);d.castShadow=true;d.shadow.mapSize.set(1536,1536);d.shadow.radius=5;d.shadow.bias=-.0004;d.shadow.normalBias=.03;Object.assign(d.shadow.camera,{left:-champ,right:champ,top:champ,bottom:-champ,near:.5,far:40});s.add(d,d.target);
 const g=new T.Mesh(new T.PlaneGeometry(80,80),new T.ShadowMaterial({color:teinte,opacity:sol}));g.rotation.x=-Math.PI/2;g.receiveShadow=true;s.add(g);
 const c=new T.PerspectiveCamera(fov,w/h,.1,100);c.position.set(...cam);c.lookAt(...vise);
 Object.assign(o,{s,cam:c,sol:g,lum:d,rend:()=>{R3.setSize(w,h,false);R3.render(s,c);x.clearRect(0,0,w,h);x.drawImage(R3.domElement,0,0,w,h)}});return o};
export{K,T};
/* maison 3D simple : m.vit = matières des fenêtres (à éclairer), m.ens = enseigne */
export const maison=({l=2.2,h=2.4,p:pr=1.6,mur='#f4efe6',store='#ff7452',nom,bg='#1b1d23',fg='#fff',porte='#0D6B4E'}={})=>{const g=new T.Group(),v=new T.MeshStandardMaterial({color:'#20242f',roughness:.4,emissive:'#ffc766',emissiveIntensity:0});
 const c=K.boite(l,h,pr,mur,.08);c.position.set(0,h/2,-pr/2);g.add(c);const f=K.boite(l*.46,h*.36,.06,v,.04);f.position.set(-l*.18,h*.34,.02);g.add(f);const d=K.boite(l*.24,h*.5,.08,porte,.03);d.position.set(l*.28,h*.25,.02);g.add(d);
 [-1,1].forEach(q=>{const w=K.boite(l*.22,h*.16,.05,v,.03);w.position.set(q*l*.24,h*.86,.01);if(!nom)g.add(w)});
 const n=6;for(let i=0;i<n;i++){const b=K.boite(l*1.04/n,.05,.62,i%2?'#ffffff':store,.02);b.position.set(-l*.52+l*1.04/n*(i+.5),h*.6,.24);b.rotation.x=.42;g.add(b)}
 if(nom){const e=K.enseigne(nom,l*.94,h*.2,bg,fg,{ep:.1});e.position.set(0,h*.84,.05);g.add(e);g.ens=e}g.vit=v;return g};
/* lampadaire : r.a(0..1) l'allume */
export const lampe=()=>{const g=K.gr(K.tour([[0,0],[.16,0],[.14,.1],[.05,.16],[.04,2.6],[0,2.6]],'#2b2e3a')),m=new T.MeshStandardMaterial({color:'#5a5f70',emissive:'#ffd27a',emissiveIntensity:0}),b=K.mesh(new T.SphereGeometry(.2,24,16),m,0,2.75,0);b.castShadow=false;g.add(b);const l=new T.PointLight('#ffc873',0,7,1.6);l.position.set(0,2.5,.5);g.add(l);g.a=u=>{m.emissiveIntensity=2.4*u;l.intensity=16*u};return g};
/* barre de recherche ; ecrit(barre, texte, 0..1) tape le texte */
export const barre=(par,z='',{w=900,s=68}={})=>N(par,`<div style="left:50px;top:42px">${ic('search',84,'#8a93a5',2.200)}</div><div class="q" style="left:170px;top:0;height:166px;display:flex;align-items:center;font-size:${s}px;font-weight:700;white-space:nowrap;letter-spacing:-.025em">${z}</div>`,{background:'#fff',borderRadius:'85px',boxShadow:'0 26px 60px rgba(24,28,45,.15)'},w,170);
export const ecrit=(o,x,k)=>{o.e.querySelector('.q').textContent=x.slice(0,Math.round(x.length*k))+(k>0&&k<1?'|':'')};
export const T8=(a,x,s=150,o={})=>titre(a,x,{s,g:800,...o});
