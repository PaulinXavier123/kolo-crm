import{T,police,charge,cl,mix,P,io,out,back,smash,COL,mat}from './kit.js';
import{RoomEnvironment}from './lib/RoomEnvironment.js';
const q=new URLSearchParams(location.search),f=q.get('f'),W=1080,H=1920,$=s=>document.querySelector(s);
const J=await(await fetch(`../films/${f}/temps.json`)).json();
await document.fonts.load('700 40px Outfit');await document.fonts.load('600 40px Outfit');await police();
const r=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true,powerPreference:'high-performance'});r.setSize(W,H);r.setPixelRatio(+(q.get('pr')||1));r.shadowMap.enabled=true;r.shadowMap.type=T.PCFShadowMap;document.body.prepend(r.domElement);
const s=new T.Scene(),cam=new T.PerspectiveCamera(32,W/H,.1,160);s.background=new T.Color();s.fog=new T.Fog('#fff',26,60);
const pm=new T.PMREMGenerator(r);s.environment=pm.fromScene(new RoomEnvironment(),.05).texture;s.environmentIntensity=.42;
const he=new T.HemisphereLight('#ffffff','#e9d3d3',1.12);s.add(he);const so=new T.DirectionalLight('#fff1de',2.15);so.castShadow=true;so.shadow.mapSize.set(2048,2048);so.shadow.radius=5;so.shadow.bias=-.0004;so.shadow.normalBias=.03;so.shadow.camera.near=1;so.shadow.camera.far=70;s.add(so,so.target);
const omb=new T.ShadowMaterial({color:'#3b2f4a',opacity:.24});const sol=new T.Mesh(new T.PlaneGeometry(300,300),omb);sol.rotation.x=-Math.PI/2;sol.position.y=.004;sol.receiveShadow=true;sol.renderOrder=2;s.add(sol);
const base=new T.Mesh(new T.PlaneGeometry(400,400),new T.MeshBasicMaterial({fog:true,depthWrite:false}));base.rotation.x=-Math.PI/2;base.renderOrder=-3;s.add(base);
const dq=new T.Mesh(new T.CircleGeometry(1,96),new T.MeshBasicMaterial({fog:true,depthWrite:false}));dq.rotation.x=-Math.PI/2;dq.position.y=.002;dq.renderOrder=-2;s.add(dq);
/* w('mot', n, phrase) : instant du n-ième emploi d'un mot */
const mt=s=>s.toLowerCase().replace(/[^a-zàâéèêëîïôùûç’'-]/g,''),plat=J.ordre?J.ordre.map(o=>({m:mt(o[0]),l:o[1],t:o[2]})):J.mots.flatMap(b=>b.m.map(m=>({m:mt(m[0]),t:m[1],l:b.l})));
const w=(m,l,n=0)=>{const x=plat.filter(p=>p.m===m&&(l===undefined||p.l===l))[n];if(!x)throw Error('mot absent '+m+' '+l+' '+n);return repli&&x.t>1e8?(plat.slice(plat.indexOf(x)).find(p=>p.t<1e8)||{t:J.fv}).t:x.t};let repli=false;
const ph=l=>plat.find(p=>p.l===l&&p.t<1e8).t;
await(await import('./plat.js')).chargeIcones(await(await fetch(`../films/${f}/scene.js`)).text());const mod=await import(`../films/${f}/scene.js`);if(mod.images)await charge(mod.images);
const X={plan:$('#plan'),scene:s,w,ph,J,fin:J.fin,cam};let muets=null;if(mod.repli){muets=(await mod.monte({...X,scene:new T.Scene(),plan:document.createElement('div'),cam:cam.clone()})).sons;repli=true}const S=await mod.monte(X);if(muets)S.sons=muets;/* phrases coupées : leurs repères valent 1e9 */for(const k of['camera','fonds','chocs'])if(S[k])S[k]=S[k].filter(e=>e[0]<1e8);
/* caméra : K=[t,durée,{p,r,f,z,d},courbe] ; d = dérive par seconde */
const E={smash,io,out,back,lin:p=>cl(p)};
const vc=(k,t)=>{const o=k[2],u=Math.max(0,t-k[0]),d=o.d||[0,0,0],e=o.dr||[0,0,0],g=1-Math.exp(-u*.55),v={p:o.p.map((x,i)=>x+d[i]*g/.55),r:o.r.map((x,i)=>x+e[i]*g/.55),f:o.f||32,z:(o.z||0)+(o.dz||0)*g/.55};return o.suit?o.suit(t,v)||v:v};
const mv=(a,b,p)=>({p:a.p.map((x,i)=>mix(x,b.p[i],p)),r:a.r.map((x,i)=>mix(x,b.r[i],p)),f:mix(a.f,b.f,p),z:mix(a.z,b.z,p)});
const camera=t=>{let c=vc(S.camera[0],t);for(const k of S.camera.slice(1)){if(t<k[0])break;c=k[1]?mv(c,vc(k,t),E[k[3]||'smash']((t-k[0])/k[1])):vc(k,t)}
 let sx=0,sy=0;for(const[a,g]of S.chocs||[]){const u=t-a;if(u>0&&u<.5){const e=Math.exp(-u*9)*g;sx+=Math.sin(u*71)*e*.6;sy+=Math.cos(u*83)*e}}
 cam.position.set(c.p[0]+sx,c.p[1]+sy,c.p[2]);cam.up.set(Math.sin(c.z),Math.cos(c.z),0);cam.lookAt(c.r[0]+sx*.5,c.r[1]+sy*.5,c.r[2]);cam.fov=c.f;cam.setViewOffset(W,H,0,120,W,H);cam.updateProjectionMatrix();
 const d=cam.position.distanceTo(new T.Vector3(...c.r)),k=cl(d*.62,3.2,17);so.target.position.set(...c.r);so.position.set(c.r[0]-6,c.r[1]+13,c.r[2]+9);const z=so.shadow.camera;z.left=-k;z.right=k;z.top=k*1.15;z.bottom=-k*1.15;z.updateProjectionMatrix();so.target.updateMatrixWorld()};
const c1=new T.Color(),c2=new T.Color();
const fond=t=>{let i=0;while(i+1<S.fonds.length&&t>=S.fonds[i+1][0])i++;const[a,c,x=0,z=0,du=.55]=S.fonds[i],av=S.fonds[i-1];c2.set(c);const p=av?P(t,a,du):1;dq.visible=p<1;if(p<1){c1.set(av[1]);dq.material.color.copy(c2);dq.position.set(x,.002,z);dq.scale.setScalar(.01+inn(p)*46)}else c1.copy(c2);
 base.material.color.copy(c1);const k=av?io(P(t,a+du*.22,du*.5)):1,ci=c1.clone().lerp(c2,k);s.background.copy(ci);s.fog.color.copy(ci);if(p<1)base.material.color.copy(c1);const l=c2.getHSL({}).l;omb.opacity=mix(omb.opacity,l<.3?.55:.24,1)};const inn=p=>p*p*(.4+.6*p);
/* sous-titres */
const B=J.mots;let vu=-1;const zs=$('#st');
const titres=t=>{let i=B.findIndex((b,k)=>t>=b.m[0][1]-.06&&t<(B[k+1]?B[k+1].m[0][1]-.06:J.fv+.35));if(S.muet&&t>S.muet)i=-1;if(i!==vu){vu=i;zs.innerHTML=i<0?'':'<div>'+B[i].m.map(m=>`<b>${m[0]}</b>`).join(' ')+'</div>';if(i>=0){const e=zs.firstChild;e.dataset.k=Math.min(1,940/e.offsetWidth)}}if(i<0)return;const b=B[i],d=zs.firstChild,kl=+d.dataset.k;[...d.children].forEach((e,k)=>{const u=P(t,b.m[k][1]-.05,.16);e.className=u>0?'d':'';e.style.transform=u>0&&u<1?`translateY(${-7*Math.sin(u*Math.PI)}px)`:''});const u=P(t,b.m[0][1]-.06,.2);d.style.transform=`scale(${kl*mix(.86,1,back(u,2.4))})`;d.style.opacity=cl(u*3)};
if(S.plat)r.domElement.style.display='none';
const pose=t=>{window.HEURE=t;S.anime(t);if(!S.plat){camera(t);fond(t)}titres(t);if(S.dessus)S.dessus(t,$('#fin'))};
const rendre=()=>{if(S.plat)return;r.render(s,cam);r.getContext().readPixels(0,0,1,1,6408,5121,new Uint8Array(4))};
const v=new T.Vector3(),points=()=>{s.updateMatrixWorld();cam.updateMatrixWorld();cam.matrixWorldInverse.copy(cam.matrixWorld).invert();const m=new Map();const go=(o)=>{if(!o.visible)return;if(o.isMesh&&o!==sol&&o!==base&&o!==dq){v.setFromMatrixPosition(o.matrixWorld);const R=(o.geometry.boundingSphere||(o.geometry.computeBoundingSphere(),o.geometry.boundingSphere)).radius*o.matrixWorld.getMaxScaleOnAxis();const w_=v.clone();v.project(cam);if(v.z<1&&Math.abs(v.x)<1.25&&Math.abs(v.y)<1.25){const u=w_.add(new T.Vector3(0,R*.7,0)).project(cam);m.set(o.id,[v.x*W/2,v.y*H/2,u.x*W/2,u.y*H/2])}}o.children.forEach(go)};go(s);return m};
window.pret=()=>J.fin;
window.pas=(t,sec=false)=>{pose(t);if(!sec)rendre();return 1};
/* déplacement à l'écran pendant l'ouverture de l'obturateur (px) : décide du nombre de sous-images */
window.bouge=t=>{if(S.plat)return S.bouge(t);pose(t);const a=points();pose(t+.55/60);const b=points(),L=[];for(const[k,p]of a){const u=b.get(k);if(u)L.push(Math.max(Math.hypot(u[0]-p[0],u[1]-p[1]),Math.hypot(u[2]-p[2],u[3]-p[3])))}L.sort((x,y)=>y-x);return L.length?L[Math.min(L.length-1,Math.floor(L.length*.12))]*.6+L[0]*.4:0};
window.sons=()=>(S.sons||[]).filter(e=>e[1]<1e8);window.S=S;window.monde=s;window.cam=cam;window.ok=1;
