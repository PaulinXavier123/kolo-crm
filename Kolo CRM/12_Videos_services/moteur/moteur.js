/* Moteur des vidéos de service Kolo (9:16). Repris de la démo v4 : tout est calé sur les mots de la voix.
   Un film = films/<nom>/film.js qui définit window.FILM (écrans, téléphone, caméra, curseur, titres, éléments, fin). */
const F=window.FILM,K=F.fin.t;
const FO=[[0,F.fonds[0]],...F.fonds.slice(1).map((k,i)=>Array.isArray(k)?k:[C[i+1]-.2,k])];
/* ---------- caméra ---------- */
const claque=p=>{if(p>=1)return 1;const q=1-Math.pow(1-p,1.7);return dou(q)+.05*Math.sin(Math.PI*cl((p-.5)/.5))*(1-p)*2};
let CAM;
function cam(t){let y=null;for(const[a,d,f,z]of CAM){if(t<a&&y)break;const p=f(t);if(!y){y=p.slice();y[2]=Math.log(y[2]);continue}const e=z?claque(P(t,a,d)):dou(P(t,a,d));p[2]=Math.log(p[2]);y=y.map((v,k)=>v+(p[k]-v)*e)}y[2]=Math.exp(y[2]);return[t,...y]}
/* ---------- curseur ---------- */
const CU=(F.curseur||[]).map(c=>c.slice());CU.forEach((c,i)=>{c[0]=Math.round(c[0]*60)/60;if(i)c[1]=Math.min(c[1],Math.max(.05,c[0]-CU[i-1][0]-.02))});
function curs(t){if(!CU.length)return[0,0];let q=CU[0][2]();for(let i=1;i<CU.length;i++){const[a,d,f]=CU[i];if(t<a-d)break;const p=dou(P(t,a-d,d)),b=f(),dx=b[0]-q[0],dy=b[1]-q[1],k=Math.sin(Math.PI*p)*.09*(i%2?1:-1);q=[mix(q[0],b[0],p)-dy*k,mix(q[1],b[1],p)+dx*k]}return q}
const CL=CU.filter(c=>c[3]).map(c=>c[0]);
/* ---------- titres, éléments qui sortent de l'écran ---------- */
const TI=F.titres,PO=[],FR=[];
/* o : {w,h (rapport), html|ic|src, cl, r, nom, de:'sélecteur', a:[x,y], ro, t, f, puis:[[t,x,y,échelle]], gris:t} */
function pop(o){const h=o.w*(o.h||1),d=document.createElement('div');d.className='pop '+(o.ic?'ic':o.cl||(o.html?'carte':'om'));st(d,{width:o.w+'px',height:h+'px'});
 if(o.ic)d.style.backgroundImage=`url(${M}icone-${o.ic}.webp)`;else if(o.html)d.innerHTML=o.html;else d.innerHTML=`<img src="${o.src}">`;if(o.r)d.style.borderRadius=o.r;if(o.nom)d.insertAdjacentHTML('beforeend',`<u>${o.nom}</u>`);$('#sur').append(d);o.hh=h;o.d=d;o.n=PO.length;PO.push(o)}
/* ---------- animations dans l'écran : data-a="type" data-t="expression" data-x="sortie" data-d="durée" ---------- */
let AN=[],EC=[];
const ev=s=>Function('w','C','A','K','return('+s+')')(w,C,A,K);
const TY={
 monte:(e,p)=>st(e,{opacity:cl(p*2.2),transform:`translateY(${(1-out(p))*46}px)`}),
 pop:(e,p)=>st(e,{opacity:cl(p*7),transform:`scale(${Math.max(.001,back(p))})`}),
 droite:(e,p)=>st(e,{opacity:cl(p*2.2),transform:`translateX(${(1-out(p))*120}px)`}),
 gauche:(e,p)=>st(e,{opacity:cl(p*2.2),transform:`translateX(${(1-out(p))*-120}px)`}),
 barre:(e,p)=>st(e,{transformOrigin:'0 50%',transform:`scaleX(${Math.max(.0001,dou(p))})`}),
 haut:(e,p)=>st(e,{transformOrigin:'50% 100%',transform:`scaleY(${Math.max(.0001,back(p))})`}),
 feuille:(e,p)=>st(e,{transform:`translateY(${(1-out(p))*104}%)`}),
 fondu:(e,p)=>st(e,{opacity:dou(p)}),
 trace:(e,p)=>{const L=e.__l||(e.__l=e.getTotalLength());st(e,{strokeDasharray:L+' '+L,strokeDashoffset:L*(1-dou(p)),opacity:p>0?1:0})},
 compte:(e,p)=>{const a=+e.dataset.de||0,b=+e.dataset.vers;e.textContent=Math.round(mix(a,b,out(p))).toLocaleString('fr-FR').replace(/\u202f|\u00a0/g,' ')},
 frappe:(e,p)=>{const s=e.__s||(e.__s=e.textContent);e.innerHTML=s.slice(0,Math.round(s.length*p))+(p>0&&p<1?'<i style="display:inline-block;width:.06em;height:.95em;background:#0d6b4e;vertical-align:-.12em;margin-left:.04em"></i>':'')+`<span style="opacity:0">${s.slice(Math.round(s.length*p))}</span>`},
 bouge:(e,p)=>{const q=dou(p);st(e,{transform:`translate(${(+e.dataset.dx||0)*q}px,${(+e.dataset.dy||0)*q}px) scale(${mix(1,+e.dataset.s||1,q)})`})},
 raye:(e,p)=>st(e,{transformOrigin:'0 50%',transform:`rotate(-6deg) scaleX(${Math.max(.0001,out(p))})`}),
 eteint:(e,p)=>st(e,{opacity:mix(1,+e.dataset.s||.25,dou(p)),filter:p>0?`grayscale(${p}) blur(${p*(+e.dataset.flou||0)}px)`:'none'}),
 allume:(e,p)=>e.classList.toggle('actif',p>0),
};
const DU={barre:.6,fondu:.4,trace:1,compte:.8,frappe:.9,bouge:.7,allume:.02,raye:.35,feuille:.5};
let av=null;
window.pret=async()=>{
 F.ecrans.forEach((p,i)=>{const d=document.createElement('div');d.className='pg';d.id='pg-'+p.id;d.innerHTML=p.html;$('#pgs').append(d);p.e=d;if(!i&&p.t===undefined)p.t=-1});EC=F.ecrans;
 if(F.tel)$('#te .ph').innerHTML=F.tel.html;
 (F.pops||[]).forEach(pop);
 $('#ba .k').innerHTML='<i></i>'.repeat(70);$('#fond').innerHTML=FO.map(f=>`<div class="n" style="background:${f[1]}"></div>`).join('');$('#an').innerHTML='<i></i>'.repeat(5);$('#ut').textContent=F.adresse||'kolobrandstudio.com';
 const LG='<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="12" fill="currentColor"/><path d="M8.6 6.4v11.2M8.9 12.3l5.9-5.8M10.6 10.9l4.6 6.4" fill="none" stroke="#f8f9fe" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>';
 $$('.logok').forEach(e=>e.innerHTML=LG);
 $('#fin').innerHTML=`<div class="lo">${LG}<b><i>Kolo</i></b></div><h2>${F.fin.titre.split(' ').map(m=>`<span style="display:inline-block;overflow:hidden;padding-bottom:.15em"><em style="display:inline-block;font-style:normal;${m[0]==='*'?'color:#0d6b4e':''}">${m.replace('*','')}</em></span>`).join(' ')}</h2><div class="u">${F.fin.bouton}</div><p>${F.fin.ligne}</p>`;
 TI.forEach(x=>{const d=document.createElement('div');d.innerHTML=x[2].split(' ').map(m=>`<span><em${m[0]==='*'?` style="color:${x[3]?'#8fd3b6':'#0d6b4e'}"`:''}>${m.replace('*','')}</em></span>`).join(' ');st(d,{position:'absolute',left:0,right:0,top:0,color:x[3]?'#f8f9fe':'#17181c'});$('#ti').append(d);x.d=$$('em',d);x.e=d});
 AN=$$('[data-a]').map(e=>({e,k:e.dataset.a,t:ev(e.dataset.t),d:+e.dataset.d||DU[e.dataset.a]||.55,x:e.dataset.x?ev(e.dataset.x):null}));
 AN.filter(a=>a.k==='frappe').forEach(a=>{const n=a.e.textContent.length;for(let i=0;i<n;i+=2)FR.push(a.t+a.d*i/n)});
 await document.fonts.load('700 20px Outfit');await document.fonts.load('500 20px Outfit');await document.fonts.ready;await Promise.all([...document.images].map(i=>i.decode().catch(()=>{throw Error('image '+i.src)})));
 CAM=F.camera;return FINI};
window.pas=(f,df=1)=>{const t=f/60;
 /* fond : vague circulaire à chaque chapitre */
 let Fi=0;FO.forEach((x,i)=>{const d=$('#fond').children[i],p=P(t,x[0],.85);d.style.display=t<x[0]||(FO[i+1]&&t>FO[i+1][0]+.9)?'none':'block';d.style.clipPath=i&&p<1?`circle(${dou(p)*Math.hypot(VW/2,VH*.6)*1.03}px at ${VW/2}px ${VH*.57}px)`:'none';if(t>=x[0]+.33)Fi=i});
 const so=FO[Fi][1]==='#17181c';$('#an').style.color=so?'rgba(228,232,246,.13)':'rgba(23,24,28,.075)';
 [...$('#an').children].forEach((e,i)=>{const r=((t*70+i*330)%1650)+350,q=(r-350)/1650;st(e,{width:r*1.5+'px',height:r*1.5+'px',opacity:t>K?0:Math.sin(Math.PI*q)})});
 /* écrans : la page suivante pousse la précédente */
 EC.forEach((p,i)=>{const a=i?dou(P(t,p.t,p.d||.8)):1,n=EC[i+1],b=n?dou(P(t,n.t,n.d||.8)):0;p.e.style.display=a<=0||b>=1?'none':'block';p.e.style.transform=`translateY(${(1-a)*836-b*836}px)`});
 for(const a of AN){let p=P(t,a.t,a.d);if(a.x!==null&&t>a.x)p=1-P(t,a.x,.22);TY[a.k](a.e,p,t)}
 if(F.chaque)F.chaque(t);
 /* caméra */
 const c=cam(t);st($('#w'),{transform:`translate(${VW/2+c[8]}px,${c[7]}px) scale(${c[3]}) rotateX(${c[4]}deg) rotateY(${c[5]+Math.sin(t*.9)*.7}deg) rotateZ(${c[6]}deg) translate3d(${-c[1]}px,${-c[2]}px,0)`});
 $('#mo').style.display=t>K+.3?'none':'block';$('#mo').style.opacity=1-P(t,K-.1,.3);
 $('#ba').style.transform='rotateX(84deg)';$('#tr').style.transform='translate3d(0,1050px,1014px)';st($('#om'),{transform:'translate3d(0,1070px,-420px) rotateX(86deg)'});
 /* ordinateur : présent sur des intervalles [arrivée, départ] */
 let lp=0,ls=1;for(const[a,b]of F.ordi||[[-9,99]]){if(t<a)continue;lp=out(P(t,a,.85));ls=b?1-Math.pow(P(t,b,.4),2):1;if(b&&t>b+.4)lp=0}
 st($('#lap'),{display:lp<=0||ls<=0?'none':'block',transform:`translate3d(0,${(1-lp)*1900-(1-ls)*0}px,${(1-ls)*-3000}px) rotateX(${(1-lp)*-34}deg)`,opacity:ls});
 /* téléphone */
 const T=F.tel,te=$('#te');if(T){let e=null;for(const[a,b,s=1]of T.vu)if(t>=a-.02&&t<b+.6)e=[a<=0?1:out(P(t,a,.8)),Math.pow(P(t,b,.55),2.2),s];te.style.display=e?'block':'none';if(e)st(te,{transform:`translate3d(${TP[0]+(1-e[0])*1500*e[2]-e[1]*1700*e[2]}px,${TP[1]+Math.sin(t*1.3)*7-e[1]*260}px,40px) rotateY(${(1-e[0])*-70-e[1]*75*e[2]}deg) rotateZ(${e[1]*-14}deg)`})}else te.style.display='none';
 /* projecteur */
 let sv=0,sq=0;for(const[a,b,q,m=0]of F.projecteur||[]){if(t<a||t>b+.3)continue;const e=$(q),r=loc(e),ph=e.closest('.ph'),s=$(ph?'#sq':'#sp'),o=Math.min(P(t,a+.15,.35),1-P(t,b,.3)),dx=ph?TP[0]:0,dy=ph?TP[1]:0;st(s,{position:'absolute',display:'block',left:r[0]-m-dx+'px',top:r[1]-m-dy+'px',width:r[2]+2*m+'px',height:r[3]+2*m+'px',opacity:o});ph?sq=1:sv=1}if(!sv)$('#sp').style.display='none';if(!sq)$('#sq').style.display='none';
 /* éléments sortis de l'écran */
 for(const o of PO){const a=P(t,o.t,.62),z=P(t,o.f,.3);if(a<=0||z>=1){o.d.style.display='none';continue}o.d.style.display='block';
  if(!o.r0||t<o.t+.04){const r=$(o.de).getBoundingClientRect();o.r0=[cl(r.left+r.width/2,80,VW-80),cl(r.top+r.height/2,300,1300),Math.max(.05,Math.min(1.2,r.width/o.w))]}
  let ax=o.a[0],ay=o.a[1],es=o.s||1;for(const[u,x,y,s=1]of o.puis||[]){const q=back(P(t,u,.5));if(t>u){ax=mix(ax,x,q);ay=mix(ay,y,q);es=mix(es,s,q)}}
  const k=1.9,p=1+(k+1)*Math.pow(a-1,3)+k*Math.pow(a-1,2),pp=1+1.75*Math.pow(a-1,3)+.75*Math.pow(a-1,2),q=z*z*(3-2*z),n0=o.n*1.7,dx=ax-VW/2,x=mix(o.r0[0],ax,pp)+c[5]*.9*(1+(o.n%3)*.3)+dx*q*.55,y=mix(o.r0[1],ay,pp)-Math.sin(Math.PI*a)*40+Math.sin(t*1.9+n0)*7+(o.chute?900*q:(ay-BY)*q*.35);
  st(o.d,{transform:`translate(${x-o.w/2}px,${y-o.hh/2}px) perspective(1500px) rotateY(${(o.ro||0)*p+c[5]*.5+(1-a)*50*(dx<0?1:-1)}deg) rotateZ(${(1-a)*(dx<0?-16:16)+Math.sin(t*1.3+n0)*1.2+(o.rz||0)}deg) scale(${Math.max(.001,mix(o.r0[2],es,p)*(1-q))})`,opacity:cl(a*9),filter:o.gris?`grayscale(${P(t,o.gris,.3)}) brightness(${1-.25*P(t,o.gris,.3)})`:'none',zIndex:o.z||0});
  const u=o.d.querySelector(':scope>u');if(u){const v=back(P(t,o.t+.22,.4));u.style.transform=`translateX(-50%) scale(${Math.max(0,v)})`}
  if(o.ic){const k=Math.floor(((t-o.t)*22+o.n*8)%64),m=k<32?k:63-k;o.d.style.backgroundPosition=`${m%8/7*100}% ${(m>>3)/3*100}%`}}
 /* éclats */
 let tr='';for(const o of PO){const p=P(t,o.t+.17,.42);if(p<=0||p>=1||o.muet)continue;const e=out(p),s=o.s||1,R0=o.w*s*.5*(o.hh>o.w?1.18:1.05);for(let i=0;i<10;i++){const g=i/10*6.283+.3,r1=R0+e*46,r2=r1+22*(1-p);tr+=`<path d="M${o.a[0]+Math.cos(g)*r1} ${o.a[1]+Math.sin(g)*r1*(o.hh/o.w)}L${o.a[0]+Math.cos(g)*r2} ${o.a[1]+Math.sin(g)*r2*(o.hh/o.w)}" opacity="${1-p}"/>`}}$('#ecl').innerHTML=tr;$('#ecl').style.stroke=so?'#8fd3b6':'#0d6b4e';
 /* curseur et ondes */
 const k=curs(t);let pr=0;CL.forEach(x=>{if(t>=x-.09&&t<x+.16)pr=Math.max(pr,Math.sin(Math.PI*P(t,x-.09,.25)))});const cs=1/Math.pow(c[3],.62)*.98,cv=(F.curseurVu||[]).some(([a,b])=>t>=a&&t<=b);
 st($('#cu'),{transform:`translate3d(${k[0]}px,${k[1]}px,3px) scale(${cs*(1-.2*pr)})`,display:cv?'block':'none'});
 const lc=CL.filter(x=>x<=t).pop();['#o1','#o2'].forEach((q,i)=>{const p=lc===undefined?1:P(t,lc+i*.09,.55),z=$(q);if(p>=1||p<=0){z.style.display='none';return}st(z,{display:'block',transform:`translate3d(${k[0]}px,${k[1]}px,2px) scale(${(.15+out(p)*.95)*cs})`,opacity:(1-p)*.9})});
 /* titres */
 for(const x of TI){const v=t>x[0]-.05&&t<x[1]+.5;x.e.style.display=v?'block':'none';if(v)x.d.forEach((e,i)=>{const a=out(P(t,x[0]+i*.07,.55)),b=Math.pow(P(t,x[1]+i*.03,.25),3);e.style.transform=`translateY(${(1-a)*112-b*112}%) rotate(${(1-a)*7}deg)`})}
 /* signature */
 const E=$('#fin');E.style.display=t<K?'none':'flex';if(t>=K){const g=$('.lo svg',E),a=back(P(t,K+.02,.7));g.style.transform=`scale(${Math.max(0,a)}) rotate(${(1-out(P(t,K+.02,.9)))*-160}deg)`;$('.lo i',E).style.transform=`translateX(${(1-out(P(t,K+.25,.75)))*-108}%)`;$$('h2 em',E).forEach((e,i)=>e.style.transform=`translateY(${(1-out(P(t,F.fin.mots+i*.09,.6)))*115}%)`);const b0=F.fin.tb,u=back(P(t,b0,.6)),bt=1+.035*Math.sin(Math.PI*P(t,b0+.75,.4))+.035*Math.sin(Math.PI*P(t,b0+1.65,.4));st($('.u',E),{transform:`scale(${mix(.5,1,u)*bt})`,opacity:P(t,b0,.12)});const v=out(P(t,b0+.25,.6));st($('p',E),{opacity:v,transform:`translateY(${(1-v)*26}px)`})}
 /* sous-titres : le mot prononcé s'allume */
 const sb=$('#st'),B0=MOTS.findIndex(b=>t>=b.m[0][1]-.06&&t<b.fin+.16-(MOTS[MOTS.indexOf(b)+1]&&MOTS[MOTS.indexOf(b)+1].m[0][1]-b.fin<.05?.22:0));
 if(B0<0)sb.style.display='none';else{const b=MOTS[B0];if(sb.k!==B0){sb.k=B0;sb.innerHTML=b.m.map(x=>`<b>${x[0]}</b>`).join(' ')}sb.className='n';sb.style.display='block';const p=out(P(t,b.m[0][1]-.06,.22)),q=P(t,b.fin+.04,.12),dr=B0===MOTS.length-1;st(sb,{opacity:Math.min(1,p*1.4)*(1-(dr?P(t,b.fin+.5,.25):q)),transform:`translate(-50%,${(1-p)*22}px) scale(${.86+.14*back(P(t,b.m[0][1]-.06,.32))})`});[...sb.children].forEach((e,i)=>{e.style.color=t>=b.m[i][1]-.03?'#0d6b4e':'inherit'})}
 /* ampleur du mouvement, pour doser le flou */
 let mo=0;const pt=[];for(const e of $$('#ec,#te,#cu,.pop,#fin .lo,#fin .u,[data-mo]'))if(e.id==='cu'||e.offsetParent!==null){const r=e.getBoundingClientRect();if(r.width&&r.right>-200&&r.left<VW+200)pt.push([e,r.left,r.top,r.right,r.bottom])}
 if(av)for(const x of pt){const y=av.find(q=>q[0]===x[0]);if(y)for(let i=1;i<5;i++)mo=Math.max(mo,Math.abs(x[i]-y[i])/df)}av=pt;
 for(const x of TI)if((t>x[0]&&t<x[0]+.4)||(t>x[1]+.1&&t<x[1]+.5))mo=Math.max(mo,14);for(const x of FO)if(x[0]&&t>x[0]&&t<x[0]+.9)mo=Math.max(mo,16);for(const p of EC)if(p.t>0&&t>p.t&&t<p.t+(p.d||.8)&&lp>0)mo=Math.max(mo,18);
 for(const a of AN)if(!['compte','frappe','allume','fondu','eteint'].includes(a.k)&&t>a.t&&t<a.t+Math.min(.3,a.d))mo=Math.max(mo,8);
 const r=$('#cu').getBoundingClientRect();return{mo,sx:cv?r.left:540}};
window.sons=()=>({CL,FR,CAM:CAM.map(x=>[x[0],x[1],x[3]||0]),EC:EC.slice(1).map(p=>[p.t,p.d||.8]),CU:CU.map(c=>[c[0],c[1],c[3]||0]),TI:TI.map(x=>[x[0],x[2].split(' ').length]),PO:PO.map(o=>[o.t,o.a[0],o.f]),AN:AN.filter(a=>['pop','monte','droite','gauche','feuille','haut','allume'].includes(a.k)&&!('muet' in a.e.dataset)).map(a=>[a.t,a.k]),FO:FO.map(x=>x[0]),K,fin:F.fin,plus:F.sons||[]});
