/* Le monde Kolo : décors, personnages et objets en 3D. Tout est calculé à partir du temps, sans état. */
import*as T from 'three';
import{RoundedBoxGeometry}from './lib/RoundedBoxGeometry.js';
export{T};
export const cl=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),mix=(a,b,p)=>a+(b-a)*p,P=(t,a,d)=>cl((t-a)/d);
export const io=p=>{p=cl(p);return p*p*p*(p*(6*p-15)+10)},out=p=>p>=1?1:1-Math.pow(2,-10*cl(p)),inn=p=>{p=cl(p);return p*p*p},
 back=(p,c=1.7)=>{p=cl(p);return 1+(c+1)*Math.pow(p-1,3)+c*Math.pow(p-1,2)},res=(p,a=.55,n=2.4)=>{p=cl(p);return p>=1?1:1-Math.exp(-5.5*p)*Math.cos(n*2*Math.PI*p)*(1-p*.0)-(1-1)*a},
 smash=p=>{p=cl(p);return p<.5?.5*Math.pow(2*p,4):1-.5*Math.pow(2-2*p,4)};
export const alea=n=>{const x=Math.sin(n*127.1+311.7)*43758.5453;return x-Math.floor(x)};
export const COL={encre:'#1b1d23',blanc:'#fbfaf7',vert:'#0D6B4E',menthe:'#cfe9dd',rose:'#f6dfe2',bleu:'#dfe5f7',creme:'#f7eedd',corail:'#ff7452',jaune:'#ffbd3d',ciel:'#7fb4ff',gris:'#b9bcc8',gris2:'#9ea2b2'};
const cm=new Map();
export const mat=(c,o={})=>{const k=c+JSON.stringify(o);if(!cm.has(k))cm.set(k,new T.MeshStandardMaterial({color:c,roughness:.62,metalness:0,...o}));return cm.get(k)};
const omb=m=>{m.castShadow=m.receiveShadow=true;return m};
export const mesh=(g,m,x=0,y=0,z=0)=>{const o=omb(new T.Mesh(g,typeof m==='string'?mat(m):m));o.position.set(x,y,z);return o};
export const gr=(...c)=>{const g=new T.Group();c.forEach(x=>x&&g.add(x));return g};
export const boite=(w,h,d,c,r=.08)=>mesh(new RoundedBoxGeometry(w,h,d,4,Math.min(r,w/2.01,h/2.01,d/2.01)),c);
let q=1;export const finesse=v=>{q=v};
export const caps=(r,l,c)=>mesh(new T.CapsuleGeometry(r,l,q<1?4:8,20*q|0),c);
export const bille=(r,c)=>mesh(new T.SphereGeometry(r,36*q|0,24*q|0),c);
export const tour=(pts,c,n=40*q|0)=>mesh(new T.LatheGeometry(pts.map(p=>new T.Vector2(...p)),n),typeof c==='string'?mat(c,{side:T.DoubleSide}):c);
/* ---------- lettres en relief, police Outfit ---------- */
let F;const lc=new Map();
export const police=async()=>{F=await(await fetch('lib/outfit.json')).json()};
const glyphe=(c,prof)=>{const k=c+prof;if(lc.has(k))return lc.get(k);const[adv,ops]=F[c]||F['?'],s=new T.ShapePath();let x=0,y=0;
 for(const[o,...a]of ops){if(o==='m')s.moveTo(a[0],a[1]);else if(o==='l')s.lineTo(a[0],a[1]);else if(o==='c'&&a.length)s.bezierCurveTo(...a);else if(o==='q'){for(let i=0;i+3<a.length;i+=2){const fin=i+4>=a.length;const ex=fin?a[i+2]:(a[i]+a[i+2])/2,ey=fin?a[i+3]:(a[i+1]+a[i+3])/2;s.quadraticCurveTo(a[i],a[i+1],ex,ey)}}}
 let r=[adv,null];if(ops.length){const g=new T.ExtrudeGeometry(s.toShapes(F['O'][1].length>0&&sens(ops)),{depth:prof,bevelEnabled:true,bevelThickness:.018,bevelSize:.012,bevelSegments:3,curveSegments:9});g.translate(0,0,-prof/2);r=[adv,g]}lc.set(k,r);return r};
/* sens du plus grand contour : fixe quels contours sont des trous */
const sens=ops=>{let best=0,cur=0,px,py,sx,sy;const fin=()=>{if(px!==undefined){cur+=px*sy-sx*py;if(Math.abs(cur)>Math.abs(best))best=cur}};for(const[o,...a]of ops){if(o==='m'){fin();cur=0;[px,py]=a;[sx,sy]=a}else if(a.length){const n=a.length;cur+=px*a[n-1]-a[n-2]*py;px=a[n-2];py=a[n-1]}}fin();return best>0};
export const mot=(s,h,c,o={})=>{const g=new T.Group(),k=h/.7,L=[];let x=0;const prof=(o.prof??.22)/k;for(const ch of s){const[a,ge]=glyphe(ch,prof);if(ge){const m=omb(new T.Mesh(ge,typeof c==='string'?mat(c,{roughness:.5}):c));m.scale.setScalar(k);const p=new T.Group();p.position.set(x+a*k/2,0,0);m.position.x=-a*k/2;p.add(m);g.add(p);p.x0=p.position.x;L.push(p)}x+=a*k-(o.serre??.012)*k}
 for(const p of L){p.x0-=x/2;p.position.x=p.x0}g.L=L;g.large=x;return g};
/* ---------- images et panneaux ---------- */
export const texture=cv=>{const t=new T.CanvasTexture(cv);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;return t};
export const toile=(w,h,f)=>{const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d');x.textAlign='center';x.textBaseline='middle';f(x,w,h);return texture(c)};
const rr=(x,a,b,w,h,r)=>{x.beginPath();x.roundRect(a,b,w,h,r)};
const im=new Map();export const charge=async L=>{await Promise.all(L.map(u=>new Promise((k,e)=>{const i=new Image();i.onload=()=>{im.set(u,i);k()};i.onerror=()=>e(Error('image '+u));i.src='../medias/'+u})))};
const couvre=(x,i,a,b,w,h,fy=.5)=>{const k=Math.max(w/i.width,h/i.height),W=w/k,H=h/k;x.drawImage(i,(i.width-W)/2,(i.height-H)*fy,W,H,a,b,w,h)};
const plan=(w,h,tex,c,ep=.07)=>{const g=gr(boite(w,h,ep,c,.05));const f=new T.Mesh(new T.PlaneGeometry(w*.985,h*.985),new T.MeshStandardMaterial({map:tex,roughness:.7,transparent:true}));f.position.z=ep/2+.004;f.receiveShadow=true;g.add(f);return g};
export const carte=(u,w=1.1)=>{const h=w*1.22;return plan(w,h,toile(440,537,(x,W,H)=>{x.fillStyle='#fff';rr(x,0,0,W,H,22);x.fill();x.save();rr(x,20,20,W-40,W-40,16);x.clip();couvre(x,im.get(u),20,20,W-40,W-40);x.restore();x.strokeStyle='#1b1d23';x.lineWidth=7;x.lineJoin='round';const y=H-58;x.beginPath();x.moveTo(58,y+22);x.bezierCurveTo(8,y-8,30,y-38,58,y-14);x.bezierCurveTo(86,y-38,108,y-8,58,y+22);x.stroke();x.fillStyle='#1b1d23';x.font='600 40px Outfit';x.textAlign='left';x.fillText('0',112,y-1)}),'#ffffff')};
export const enseigne=(s,w,h,bg,fg,o={})=>plan(w,h,toile(w*300|0,h*300|0,(x,W,H)=>{x.fillStyle=bg;rr(x,0,0,W,H,14);x.fill();x.fillStyle=fg;const L=s.split('\n');let q=o.t?o.t*300:H*.62/L.length;x.font=`700 ${q}px Outfit`;const l=Math.max(...L.map(a=>x.measureText(a).width));if(l>W*.88){q*=W*.88/l;x.font=`700 ${q}px Outfit`}L.forEach((a,i)=>x.fillText(a,W/2,H/2+(i-(L.length-1)/2)*q*1.08+q*.04))}),bg,o.ep||.1);
/* ---------- personnages ---------- */
const PEAU=['#8a5236','#6f3f2a','#a5683f','#5c3322','#b57a4c'];
export const perso=(o={})=>{const id=o.id||0,M=[],teinte=(c,r=.62)=>{const m=new T.MeshStandardMaterial({color:c,roughness:r});m.c1=new T.Color(c);const l=m.c1.getHSL({}).l;m.c0=new T.Color(COL.gris).lerp(new T.Color('#6d7183'),cl(.75-l*.95));M.push(m);return m};
 const peau=teinte(o.peau||PEAU[id%5],.55),hab=teinte(o.habit||COL.corail,.7),bas=teinte(o.bas||'#2d3040',.7),chv=teinte('#1d1715',.8),ac=teinte(o.accent||COL.jaune,.6),noir=mat('#17130f',{roughness:.25}),blanc=mat('#ffffff',{roughness:.3});
 const g=new T.Group(),c=new T.Group(),robe=o.robe??id%2===0;g.add(c);
 const jb=[-1,1].map(s=>{const j=new T.Group();j.position.set(s*.13,.5,0);const l=caps(.075,.3,robe?peau:bas);l.position.y=-.2;const p=mesh(new T.SphereGeometry(.105,24,16),chv,0,-.43,.05);p.scale.set(.9,.6,1.45);j.add(l,p);c.add(j);return j});
 const torse=robe?tour([[0,0],[.3,0],[.345,.03],[.33,.12],[.255,.42],[.2,.62],[.165,.74],[.09,.8],[0,.81]],hab):tour([[0,0],[.2,0],[.24,.04],[.25,.2],[.245,.42],[.215,.62],[.14,.74],[0,.78]],hab);torse.position.y=robe?.36:.42;c.add(torse);
 if(robe){const z=mesh(new T.TorusGeometry(.262,.028,12,40),ac,0,.75,0);z.rotation.x=Math.PI/2;c.add(z)}
 const br=[-1,1].map(s=>{const j=new T.Group();j.position.set(s*.2,1.06,0);const m=caps(.068,.2,hab);m.position.y=-.12;const a=new T.Group();a.position.y=-.27;const av=caps(.058,.17,peau);av.position.y=-.1;const ma=bille(.078,peau);ma.position.y=-.24;a.add(av,ma);j.add(m,a);j.av=a;j.s=s;c.add(j);return j});
 const t=new T.Group();t.position.y=1.2;c.add(t);const cr=bille(.34,peau);cr.scale.set(1,1.02,.95);cr.position.y=.27;t.add(cr);
 for(const s of[-1,1]){const e=bille(.07,peau);e.position.set(s*.335,.24,0);t.add(e)}
 const yx=[-1,1].map(s=>{const e=new T.Group();e.position.set(s*.125,.29,.3);const b=bille(.047,noir);b.scale.set(.85,1.15,.5);const l=bille(.014,blanc);l.position.set(.014,.022,.022);e.add(b,l);t.add(e);return e});
 const sr=[-1,1].map(s=>{const e=caps(.013,.07,chv);e.rotation.z=Math.PI/2;e.position.set(s*.125,.4,.296);t.add(e);e.s=s;return e});
 const nez=bille(.03,peau);nez.position.set(0,.22,.33);t.add(nez);
 const bo=mesh(new T.TorusGeometry(.075,.016,10,24,Math.PI),mat('#4a1f1a',{roughness:.4}),0,.155,.305);t.add(bo);const bouche=bille(.05,mat('#4a1f1a',{roughness:.4}));bouche.position.set(0,.125,.292);bouche.scale.set(1,1,.35);t.add(bouche);
 for(const s of[-1,1]){const j=bille(.05,mat('#d9694f',{transparent:true,opacity:.35}));j.scale.set(1,.6,.25);j.position.set(s*.215,.19,.262);j.castShadow=false;t.add(j)}
 const cf=o.coif??['afro','court','chignon','foulard','tresses'][id%5];
 const calotte=(r,m,a=1.75)=>{const k=mesh(new T.SphereGeometry(r,36,20,0,Math.PI*2,0,a),m,0,.29,-.02);k.rotation.x=-.42;return k};
 if(cf==='afro'){for(let i=0;i<22;i++){const u=i/21*Math.PI*2*2.6,v=.15+.85*i/21,b=bille(.15,chv);b.position.set(Math.cos(u)*.3*Math.sqrt(v),.52-.3*v*v+.06,Math.sin(u)*.27*Math.sqrt(v)-.09);if(b.position.z>.16&&b.position.y<.5)b.position.z=.1;t.add(b)}t.add(calotte(.365,chv,1.6))}
 else if(cf==='court')t.add(calotte(.358,chv,1.5));
 else if(cf==='chignon'){t.add(calotte(.36,chv,1.6));const b=bille(.17,chv);b.position.set(0,.7,-.1);t.add(b);const e=mesh(new T.TorusGeometry(.09,.03,10,24),ac,0,.62,-.08);e.rotation.x=Math.PI/2-.2;t.add(e)}
 else if(cf==='foulard'){t.add(calotte(.372,ac,1.62));const b=bille(.16,ac);b.scale.set(1.25,.85,1);b.position.set(.05,.68,-.06);t.add(b);for(const s of[-1,1]){const n=caps(.055,.14,ac);n.position.set(.05+s*.16,.78,-.04);n.rotation.z=-s*.7;t.add(n)}}
 else{t.add(calotte(.36,chv,1.6));for(let i=0;i<9;i++){const a=Math.PI*(1+i/8),n=caps(.045,.36,chv);n.position.set(Math.cos(a)*.31,.08,Math.sin(a)*.27-.03);t.add(n)}}
 if(o.boucles??robe)for(const s of[-1,1]){const b=bille(.036,ac);b.position.set(s*.355,.13,.03);t.add(b)}
 const p={g,c,t,br,jb,torse,M,id};
 p.couleur=k=>{for(const m of M)m.color.copy(m.c0).lerp(m.c1,cl(k))};
 /* humeur : 1 sourire, 0 neutre, -1 triste ; o : bouche ouverte */
 p.visage=(h=1,ouv=0,cl_=0)=>{bo.visible=ouv<.25;bouche.visible=!bo.visible;bouche.scale.set(1+.25*h*ouv,.3+ouv,.35);bo.rotation.z=h>=0?Math.PI:0;bo.scale.y=Math.max(.12,Math.abs(h));bo.position.y=h>=0?.165:.075;bo.scale.x=h>=0?1:.72;bo.scale.y*=h>=0?1:.6;for(const e of yx)e.scale.set(1,Math.max(.08,1-cl_),1);for(const s of sr){s.rotation.z=Math.PI/2+s.s*(h<0?-.38*h:0)*-1;s.position.y=.4+.035*ouv+(h>0?.008*h:0)}};
 p.pose=(o={})=>{const{ph=0,am=0,g:ga=.12,d=.12,ga2=0,d2=0,ax=0,dx=0,saut=0,ec=0,tx=0,ty=0,tz=0,rx=0}=o;const s=Math.sin(ph);jb[0].rotation.x=s*.75*am;jb[1].rotation.x=-s*.75*am;c.position.y=saut+Math.abs(Math.cos(ph))*.07*am;c.rotation.z=Math.cos(ph)*.045*am;c.rotation.x=rx;
  br[0].rotation.set(-s*.7*am+ax,0,-ga);br[1].rotation.set(s*.7*am+dx,0,d);br[0].av.rotation.set(-.25*am,0,-ga2);br[1].av.rotation.set(-.25*am,0,d2);t.rotation.set(tx,ty,tz);const e=1+ec;c.scale.set(1/Math.sqrt(e),e,1/Math.sqrt(e))};
 p.visage(o.h??1);p.pose();return p};
/* ---------- la boutique ---------- */
export const robeExpo=(c,h=1)=>{const g=gr(tour([[.02,0],[.3,0],[.33,.03],[.17,.5],[.13,.56],[.19,.74],[.15,.86],[.05,.9],[0,.9]],c),tour([[0,.9],[.05,.9],[.045,.99],[.075,1.02],[0,1.05]],'#d8b48a'),tour([[0,-.32],[.17,-.32],[.17,-.29],[.02,-.27],[.02,0],[0,0]],'#8b8f9d'));g.children.forEach(m=>m.position.y=.32);g.scale.setScalar(h);return g};
export const boutique=()=>{const g=new T.Group(),mur=COL.blanc,b={g};
 const corps=boite(3.6,2.75,1.7,mur,.1);corps.position.set(0,1.37,-.95);g.add(corps);const socle=boite(3.75,.16,1.95,'#e6d6c4',.05);socle.position.set(0,.08,-.9);g.add(socle);
 const fond=boite(1.72,1.42,.1,'#ffe2ae',.05);fond.position.set(-.68,1.12,-.1);fond.material=mat('#ffd996',{emissive:'#ffb84d',emissiveIntensity:.35});g.add(fond);b.vitrine=fond;
 for(const[x,y,w,h]of[[-.68,1.86,1.86,.1],[-.68,.4,1.86,.12],[-1.57,1.12,.1,1.5],[.21,1.12,.1,1.5]]){const c=boite(w,h,.2,'#3a2f2a',.03);c.position.set(x,y,-.06);g.add(c)}
 b.robes=[[-1.12,COL.corail],[-.68,COL.ciel],[-.24,COL.jaune]].map(([x,c])=>{const r=robeExpo(c,1);r.position.set(x,.46,.06);r.scale.set(.88,.9,.5);g.add(r);return r});
 const int=boite(.92,1.9,.08,'#2a2420',.04);int.position.set(1.08,1.1,-.09);g.add(int);
 const po=new T.Group();po.position.set(.64,.16,-.02);const pv=boite(.86,1.84,.09,COL.vert,.05);pv.position.set(.44,.95,0);const vi=boite(.56,1.02,.11,'#cfe6f2',.05);vi.position.set(.44,1.2,0);const pg=bille(.055,COL.jaune);pg.position.set(.76,.85,.09);po.add(pv,vi,pg);g.add(po);b.porte=po;
 const au=new T.Group();au.position.set(0,2.18,-.08);const n=9;for(let i=0;i<n;i++){const w=3.8/n,c=i%2?'#ffffff':COL.corail,x=-1.9+w*(i+.5);const l=boite(w,.06,1.02,c,.02);l.position.set(x,-.2,.46);l.rotation.x=.42;const f=mesh(new T.CylinderGeometry(w/2,w/2,.05,24,1,false,-Math.PI/2,Math.PI),c,x,-.4,.925);f.rotation.set(Math.PI/2,0,0);f.rotation.x=-Math.PI/2;f.rotation.x=Math.PI/2;au.add(l,f)}g.add(au);b.auvent=au;
 const en=enseigne('Couture Awa',2.7,.62,'#1b1d23','#ffffff',{ep:.14});en.position.set(0,2.62,.02);g.add(en);b.enseigne=en;
 for(const s of[-1,1]){const pt=tour([[0,0],[.16,0],[.21,.3],[.18,.3],[0,.28]],'#c96f4a');pt.position.set(s*1.98+(s>0?.05:-.05),0,.35);const f=gr();for(let i=0;i<9;i++){const q=bille(.13,i%3?'#2f8f63':'#1f7550');q.position.set((alea(i)-.5)*.3,.42+alea(i+9)*.34,(alea(i+20)-.5)*.3);f.add(q)}pt.add(f);g.add(pt)}
 return b};
/* ---------- objets ---------- */
export const megaphone=()=>{const g=new T.Group(),b=new T.Group();const pav=tour([[.13,-.5],[.17,-.45],[.2,0],[.33,.42],[.62,.78],[.68,.82],[.7,.8],[.66,.72],[.36,.36],[.22,0],[0,-.02]],COL.corail);const an=mesh(new T.TorusGeometry(.69,.045,14,50),'#ffffff',0,.81,0);an.rotation.x=Math.PI/2;const cu=tour([[0,-.86],[.19,-.86],[.23,-.8],[.23,-.5],[.18,-.44],[0,-.44]],'#ffffff');b.add(pav,an,cu);b.rotation.z=-Math.PI/2;const po=caps(.085,.36,'#2b2e3a');po.position.set(-.3,-.42,0);po.rotation.z=-.25;const ga=boite(.12,.16,.1,COL.jaune,.03);ga.position.set(-.14,-.27,0);g.add(b,po,ga);return g};
export const piece=(r=.3,e=.1)=>{const g=gr(tour([[0,-e/2],[r-.02,-e/2],[r,-e/2+.02],[r,e/2-.02],[r-.02,e/2],[r*.8,e/2],[r*.78,e/2-.02],[0,e/2-.02]],mat('#ffc23f',{roughness:.32,metalness:.35,side:T.DoubleSide})));return g};
export const bulle=(w,h,c='#ffffff')=>{const g=gr(boite(w,h,.22,c,.2));const s=new T.Shape();s.moveTo(-.2,.12);s.lineTo(.24,.12);s.quadraticCurveTo(0,-.1,-.22,-.34);s.quadraticCurveTo(-.12,-.05,-.2,.12);const q=mesh(new T.ExtrudeGeometry(s,{depth:.16,bevelEnabled:true,bevelSize:.02,bevelThickness:.02,bevelSegments:2}),c,-w*.22,-h/2-.04,-.08);g.add(q);return g};
export const curseur=()=>{const s=new T.Shape();[[0,0],[0,-1],[.25,-.78],[.42,-1.16],[.6,-1.08],[.44,-.71],[.76,-.7]].forEach((p,i)=>i?s.lineTo(...p):s.moveTo(...p));const m=mesh(new T.ExtrudeGeometry(s,{depth:.14,bevelEnabled:true,bevelSize:.045,bevelThickness:.045,bevelSegments:4}),'#ffffff');const n=mesh(new T.ExtrudeGeometry(s,{depth:.1,bevelEnabled:true,bevelSize:.1,bevelThickness:.03,bevelSegments:4}),'#1b1d23',0,0,-.05);return gr(m,n)};
export const jetonK=(r=1,c=COL.vert)=>{const d=mesh(new T.CylinderGeometry(r,r,.26*r,72),c);d.rotation.x=Math.PI/2;const g=gr(d),k=r/165,z=.15*r;const L=[[541,193,541,380],[645,190,553,278],[553,300,643,378]];for(const[a,b,u,v]of L){const l=Math.hypot(u-a,v-b)*k,m=caps(13*k,l,mat('#ffffff',{roughness:.4}));m.position.set(((a+u)/2-600)*k,(315-(b+v)/2)*k,z);m.rotation.z=Math.atan2((u-a),(v-b));m.scale.z=.7;g.add(m)}return g};
export const sac=(s)=>{const g=gr(boite(1.05,1.25,.42,COL.vert,.05));const e=enseigne(s,.9,.62,COL.vert,'#ffffff',{ep:.02});e.position.z=.215;g.add(e);const a=mesh(new T.TorusGeometry(.24,.028,10,30,Math.PI),'#ffffff',0,.6,.1);g.add(a);return g};
export const ondes=(n,c)=>{const g=new T.Group();for(let i=0;i<n;i++){const m=new T.Mesh(new T.TorusGeometry(1,.035,10,60),new T.MeshBasicMaterial({color:c,transparent:true}));g.add(m)}return g};
export const met=(o,x,y,z,s=1,ry=0)=>{o.position.set(x,y,z);o.scale.setScalar(Math.max(s,.0001));o.rotation.y=ry;o.visible=s>.002;return o};

/* apparition a, disparition b */
export const vie=(t,a,b=1e9,da=.42,db=.22)=>t<a||t>b+db?0:back(P(t,a,da),2)*(1-inn(P(t,b,db)));
/* rebond : hauteur d'un objet qui tombe de h et rebondit, 0 = au sol */
export const chute=(t,a,h=7,d=.34)=>{if(t<a)return h;const u=(t-a)/d;if(u<1)return h*(1-u*u);const v=(u-1)/.62;if(v<1)return h*.085*4*v*(1-v);const z=(v-1)/.6;return z<1?h*.018*4*z*(1-z):0};
/* écrasement élastique après un choc */
export const ecrase=(t,a,g=.28)=>{const u=t-a;return u<0||u>.9?0:-g*Math.exp(-u*7.5)*Math.cos(u*24)};
export const parab=(a,b,h,p)=>[mix(a[0],b[0],p),mix(a[1],b[1],p)+h*4*p*(1-p),mix(a[2],b[2],p)];
export const place=(o,p,s=1)=>{o.position.set(...p);o.scale.setScalar(Math.max(s,.0001));o.visible=s>.002;return o};
