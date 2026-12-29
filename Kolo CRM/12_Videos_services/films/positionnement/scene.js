/* Positionnement : l'histoire de Yao et de son bissap. 3D + vraies photos et vidéos (Adobe Stock, licences gratuites). */
import{T,cl,mix,P,io,out,inn,back,smash,alea,COL,mat,gr,boite,bille,caps,tour,mesh,mot,enseigne,toile,carte,perso,bulle,curseur,jetonK,ondes,met,finesse,vie,chute,ecrase,parab,place,ecran,suite,tuile,bouteille,etiquette,coeur,ballon,epingle,coche}from'../../monde/kit.js';
const D='pos/',N={rayon:144,verse:77,buveur:96,equipe:80};
const CA=['pos/463081835.jpg','pos/576753445.jpg','pos/415980526.jpg'];
const PL=[['pos/416688364.jpg','Le petit-déj',{fx:.42,fy:.35,z:1.1}],['pos/356355346.jpg','Le bureau',{fx:.6,fy:.4}],['pos/1575545555.jpg','La fête',{fx:.42,fy:.45,z:1.05}],null,['pos/274875478.jpg','Entre copines',{fx:.5,fy:.5}],['pos/378276871.jpg','Le moins cher',{fx:.42,fy:.4,z:1.05}]];
export const images=[...CA,...PL.filter(Boolean).map(p=>p[0]),'pos/119340108.jpg','pos/510258444.jpg','pos/terrain.jpg',...Object.entries(N).flatMap(([d,n])=>suite(D+d,n))];
const ROUGE='#a30d33',vid=d=>({n:N[d],ips:d==='rayon'?15:24,url:i=>`${D}${d}/${String(i).padStart(3,'0')}.jpg`});
export const repli=1;
export const monte=({scene,w,ph,J})=>{
 const S=[],son=(n,t,g=1,pan=0)=>S.push([n,+t.toFixed(3),g,pan]),add=(...o)=>{o.forEach(x=>scene.add(x));return o[0]};
 /* ---------- repères de la voix ---------- */
 const tDix=w('dix',0),tLeq=w('lequel',0),tMoi=w('moins',0),tChe=w('cher',0),tIls=w('ils',0),tRes=w('ressemblent',0),tTou=w('tous',0),
  tIma=ph(1),tYao=w('yao',1),tSon=w('son',1),tExc=w('excellent',1),tGou=w('goûtent',1),tTs=w('tous',1),tRev=w('reviennent',1),tMais=w('mais',1),tEta=w('l’étagère',1),tPer=w('personne',1),tDif=w('différence',1),tAlo=w('alors',1),tCom=w('compare',1),tPri=w('prix',1),tEt5=w('c’est',1)-.06,tEnc=w('encore',1),tBai=w('baisse',1),tSie=w('sien',1),
  t2=ph(2),tBlo=w('bloque',2),tPas=w('pas',2),tQua=w('qualité',2),tCes=w('c’est',2),tAuc=w('aucune',2),tPla=w('place',2),tTet=w('tête',2),
  t3=ph(3),tKol=w('kolo',3),tTro=w('trouver',3),tSnn=w('sienne',3),tDab=w('d’abord',3),tReg=w('regarde',3),tDej=w('déjà',3),tPrs=w('prises',3),tEns=w('ensuite',3),tLib=w('libre',3),tCpt=w('compte',3),tVra=w('vraiment',3),tCli=w('clients',3),tPou=w('pour',3,1),tAM=w('l’après-match',3),tEnf=w('enfin',3),tDit=w('dit',3),tNom=w('nom',3),tEti=w('l’étiquette',3),tMes=w('message',3),
  t4=ph(4),tBor=w('bord',4),tPlu=w('plus',4),tMC=w('moins',4),tOnD=w('demande',4,1),tUn=w('un',4),tA2=w('après-match',4),tFra=w('frais',4),
  t5=ph(5),tVou=w('vous',5),tFac=w('quand',5),tPrq=w('voit-il',5),tCho=w('prix',5),tRep=w('si',5),tCmt=w('distingue',5)+.35,tClq=w('cliquez',5),tSi=tClq-.15,tLie=w('lien',5);
 const cB=tIma-.1,cC=tMais-.1,cD=tAlo-.08,cE=t2-.12,cF=tCes-.1,cG=tKol-.02,cH=tDab-.08,cI=tEns-.05,cJ=tPou-.1,cK=tEnf-.1,cL=t4-.1,cM=tOnD-.3,cN=t5-.1,cO=tClq-.15,cZ=tLie+.2;
 const dans=(t,a,b)=>t>=a&&t<b,pas=(t,k=9.5)=>t*k;
 /* ---------- vraies images ---------- */
 const eRay=add(ecran(vid('rayon'))),eVer=add(ecran(vid('verse'))),eBuv=add(ecran(vid('buveur'))),eEqu=add(ecran(vid('equipe'))),ePen=add(ecran({url:'pos/510258444.jpg'})),eTer=add(ecran({url:'pos/terrain.jpg'})),eCou=add(ecran({url:'pos/119340108.jpg'}));
 const ECR=[eRay,eVer,eBuv,eEqu,ePen,eTer,eCou];
 /* ---------- le rayon de dix jus ---------- */
 const JUS=etiquette(['BISSAP'],'#ffffff','#1b1d23',ROUGE),AMT=etiquette(['APRÈS-','MATCH'],'#ffbd3d','#1b1d23','#1b1d23');
 const R=new T.Group();add(R);const LAR=4.75;
 {const b=boite(LAR,1.25,1.25,'#fbfaf7',.08);b.position.set(0,.625,0);const f=boite(LAR,4.05,.1,'#e9e4da',.05);f.position.set(0,3.1,-.52);R.add(b,f);for(const y of[1.3,3.12,4.98]){const p=boite(LAR+.1,.13,1.3,COL.vert,.04);p.position.set(0,y,0);R.add(p)}for(const s of[-1,1]){const m=boite(.12,3.8,1.2,'#fbfaf7',.04);m.position.set(s*(LAR/2),3.15,0);R.add(m)}}
 const YR=[3.18,1.36],dix=[...Array(10)].map((_,i)=>{const b=bouteille(JUS);b.X=(i%5-2)*.88;b.Y=YR[i/5|0];b.scale.setScalar(1.05);R.add(b);return b});
 const PX=['500 F','500 F','450 F','500 F','500 F','500 F','500 F','500 F','500 F','500 F'],tags=PX.map((s,i)=>{const g=i===2?enseigne(s,.86,.4,COL.corail,'#ffffff',{ep:.05}):enseigne(s,.7,.28,'#ffffff','#1b1d23',{ep:.04});g.X=(i%5-2)*.88;g.Y=(i<5?3.12:1.3);R.add(g);return g});
 const quoi=add(mot('?',1.55,COL.jaune,{prof:.4}));
 /* ---------- Yao, son étal ---------- */
 const yao=perso({id:1,coif:'court',habit:COL.vert,accent:COL.jaune,robe:false,bas:'#2d3040',peau:'#6f3f2a'});add(yao.g);
 const main=bouteille(JUS);main.scale.setScalar(.62);const mp=new T.Group();mp.position.set(0,-.27,.03);main.position.y=-.3;mp.add(main);yao.br[1].av.add(mp);const mainAM=bouteille(AMT);mainAM.scale.setScalar(.62);mainAM.position.y=-.3;mp.add(mainAM);
 const et=new T.Group();add(et);{const c=boite(3.0,1.0,.95,'#d9964e',.06);c.position.y=.5;const p=boite(3.2,.12,1.12,'#b9742f',.04);p.position.y=1.04;const e=enseigne('Bissap de Yao',2.5,.58,'#ffffff',ROUGE,{ep:.05});e.position.set(0,.5,.5);et.add(c,p,e);
  for(const s of[-1,1]){const m=caps(.05,2.5,'#fbfaf7');m.position.set(s*1.42,2.2,-.35);et.add(m)}
  for(let i=0;i<9;i++){const L=3.5/9,x=-1.75+L*(i+.5),k=boite(L,.07,1.35,i%2?'#ffffff':ROUGE,.02);k.position.set(x,3.5,.05);k.rotation.x=.3;const f=mesh(new T.CylinderGeometry(L/2,L/2,.05,24,1,false,-Math.PI/2,Math.PI),i%2?'#ffffff':ROUGE,x,3.3,.69);f.rotation.x=Math.PI/2;et.add(k,f)}
  et.bt=[-1.15,-.72,.72,1.15].map(x=>{const b=bouteille(JUS);b.position.set(x,1.1,.12);b.scale.setScalar(.6);et.add(b);return b})}
 const cartes=CA.map(u=>add(carte(u,1.45)));
 const amis=[[0,'afro',COL.corail,-1],[3,'foulard',COL.ciel,1]].map(([id,c,h,s])=>{const p=perso({id,coif:c,habit:h,accent:s>0?'#7a3fd1':COL.jaune,robe:true});p.s=s;add(p.g);return p});
 finesse(.6);const foule=[...Array(7)].map((_,i)=>{const p=perso({id:i%5,habit:[COL.ciel,'#ffffff',COL.jaune,'#b8a4ff','#ff9f8a'][i%5],robe:i%3===0});p.couleur(0);p.visage(0);add(p.g);return p});finesse(1);
 /* ---------- la course au moins cher : cinq colonnes ---------- */
 const HC=[3.35,3.5,3.1,3.45,3.3],HF=[2.75,2.9,0,2.85,2.7],colo=HC.map((h,i)=>{const g=new T.Group(),c=boite(.94,4,.94,i===2?COL.corail:'#d6d0c2',.06);g.add(c);g.fut=c;g.p=[['500 F','450 F'],['500 F','450 F'],['500 F'],['500 F','450 F'],['500 F','450 F']][i].map(s=>{const e=enseigne(s,.82,.4,i===2?COL.corail:'#ffffff',i===2?'#ffffff':'#1b1d23',{ep:.03});e.position.set(0,-.42,.48);g.add(e);e.visible=false;return e});if(i!==2){const b=bouteille(JUS);b.scale.setScalar(.78);g.add(b)}return add(g)});
 const tP=[tEt5,tEnc+.14,tBai+.02],HY=[3.1,2.2,1.2,.32],PY=['450 F','400 F','300 F','150 F'],grosPrix=PY.map((s,i)=>add(gr(mot(s,.62,i===3?COL.corail:COL.encre,{prof:.2}))));
 const choc=i=>tP[i]-.04+Math.sqrt(HY[i]-HY[i+1])*.17,hautY=t=>{let h=HY[0];for(let i=0;i<3;i++){const u=t-(tP[i]-.04);if(u>0){const a=HY[i]-HY[i+1],d=Math.sqrt(a)*.17;h-=a*(u<d?(u/d)**2:1)}}return h};
 /* ---------- la qualité, puis la tête des gens ---------- */
 const okQ=add(coche()),pQ=add(enseigne('La qualité',2.5,.72,'#ffffff',COL.vert,{ep:.16}));
 const cases=['#ffbd3d','#3fae6c','#7fb4ff','#ff9148'].map((c,i)=>{const g=gr(boite(1.0,1.55,.5,'#ffffff',.1)),f=boite(.84,1.38,.1,'#dfe9f6',.06);f.position.z=.23;const b=bouteille(etiquette([['MATIN','BUREAU','FÊTE','PRIX'][i]],'#ffffff','#1b1d23',c),c);b.scale.setScalar(.8);b.position.set(0,-.62,.5);g.add(f,b);return add(g)});
 const pens=[0,1,2].map(i=>add(bille(.1+i*.055,'#ffffff'))),refus=add(bouteille(JUS));
 for(const g of[...cases,...pens,refus,pQ,okQ])g.traverse(o=>{o.castShadow=false});
 /* ---------- Kolo ---------- */
 const K=add(jetonK(1.25,mat('#0c0d10',{roughness:.5}))),pin=add(epingle(COL.vert));
 /* ---------- le mur des places ---------- */
 const PW=2.2,PH=1.95,mur=PL.map((p,i)=>{const g=new T.Group();const a=p?tuile(p[0],p[1],PW,PH,p[2]):tuile(null,'Place libre',PW,PH,{bg:'#fff2cf'});g.add(a);if(!p){const b=tuile('pos/119340108.jpg','Après le sport',PW,PH,{fx:.4,fy:.42,z:1.12,bg:COL.vert,fg:'#ffffff'});b.rotation.y=Math.PI;b.position.z=-.06;g.add(b);g.dos=b}else{const t=enseigne('Prise',.95,.42,COL.corail,'#ffffff',{ep:.09});t.position.set(.5,.62,.12);t.rotation.z=.14;g.add(t);g.tp=t}g.X=(i%2?1:-1)*1.16;g.Y=5.3-(i/2|0)*2.07;return add(g)}),LI=3;
 const cad=add((()=>{const g=new T.Group(),m=mat(COL.vert,{emissive:COL.vert,emissiveIntensity:.35});for(const[x,y,W,H]of[[0,1.06,2.5,.12],[0,-1.06,2.5,.12],[-1.2,0,.12,2.2],[1.2,0,.12,2.2]]){const b=boite(W,H,.16,m,.05);b.position.set(x,y,.1);g.add(b)}return g})());
 const coeurs=[...Array(9)].map((_,i)=>add(coeur([COL.corail,'#ff5a7a',COL.jaune][i%3])));
 /* ---------- l'après-match ---------- */
 const L1=add(mot('APRÈS-',.54,'#ffffff',{prof:.3})),L2=add(mot('MATCH',.66,COL.jaune,{prof:.34})),bal=add(ballon(.55));
 const socle=add(tour([[0,0],[1.02,0],[1.08,.05],[1.08,.26],[1.02,.32],[0,.32]],'#fbfaf7')),BO=add(bouteille(AMT)),BO0=add(bouteille(JUS));
 const nom=add(enseigne('Après-match',3.5,.86,COL.encre,COL.jaune,{ep:.2})),msg=add((()=>{const g=bulle(3.7,1.12,'#ffffff');const e=enseigne('Bien joué.\nBien frais.',3.3,.98,'#ffffff',COL.vert,{ep:.02,t:.4});e.position.z=.115;g.add(e);return g})());
 const etin=[...Array(14)].map((_,i)=>add(bille(.09,[COL.corail,COL.jaune,COL.vert,'#ffffff'][i%4])));
 /* ---------- au bord du terrain ---------- */
 const pan=add(enseigne('Le moins cher ?',3.4,.86,'#ffffff',COL.encre,{ep:.16}));
 const glac=new T.Group();add(glac);{const c=boite(2.7,1.02,1.15,'#2b7fd4',.12);c.position.y=.51;const b=boite(2.84,.16,1.28,'#ffffff',.06);b.position.y=1.04;const e=enseigne('Après-match',2.2,.56,'#ffbd3d','#1b1d23',{ep:.04});e.position.set(0,.5,.6);glac.add(c,b,e);glac.gl=[...Array(12)].map((_,i)=>{const g=boite(.26,.26,.26,mat('#e8f6ff',{roughness:.1,transparent:true,opacity:.85}),.06);g.position.set(-1.1+(i%6)*.44,1.16,.3-(i/6|0)*.5);g.rotation.set(i,i*2,i*3);glac.add(g);return g});glac.bt=[-.9,-.3,.3,.9].map(x=>{const b=bouteille(AMT);b.scale.setScalar(.82);b.position.set(x,1.0,.05);glac.add(b);return b})}
 const joueurs=[[0,'court',-1],[4,'court',1]].map(([id,c,s])=>{const p=perso({id,coif:c,habit:'#d5163c',bas:'#d5163c',accent:'#ffffff',robe:false});p.s=s;add(p.g);const b=bouteille(AMT);b.scale.setScalar(.6);const m=new T.Group();m.position.set(0,-.27,.03);b.position.y=-.3;m.add(b);p.br[s>0?1:0].av.add(m);p.m=m;return p});
 const bul=add((()=>{const g=bulle(3.6,1.0);const m=mot('Un Après-match !',.285,COL.vert,{prof:.07});m.position.set(0,-.12,.13);g.add(m);return g})());
 const gout=[...Array(16)].map(()=>add(bille(.07,mat('#dff3ff',{roughness:.08}))));
 /* ---------- et vous ? ---------- */
 const tab=add((()=>{const g=enseigne('',3.7,2.25,'#ffffff','#fff',{ep:.16});const a=mot('Ce que le client',.33,COL.encre,{prof:.05}),b=mot('voit de vous :',.33,COL.vert,{prof:.05});a.position.set(0,.55,.1);b.position.set(0,.08,.1);const l=boite(2.9,.035,.03,'#c9ccd8',.01);l.position.set(0,-.74,.1);g.add(a,b,l);g.cur=boite(.05,.4,.05,COL.corail,.02);g.cur.position.set(-1.35,-.41,.11);g.add(g.cur);g.pts=[0,1,2].map(i=>{const b=bille(.075,COL.encre);b.position.set(-1.12+i*.27,-.5,.12);g.add(b);return b});g.prix=mot('le prix',.42,COL.corail,{prof:.08});g.prix.position.set(0,-.58,.14);g.add(g.prix);return g})());
 const coms=[[-1.05,6.35,1.18,'#ffffff'],[1.05,6.6,1.12,'#ffe9b8'],[-1.0,7.6,1.08,'#ffd3c7'],[1.08,7.8,1.02,'#ffffff'],[-.95,8.75,.95,'#cfe0ff'],[1.0,8.9,.9,'#ffffff']].map(([x,y,s,c],i)=>{const g=bulle(1.35,.78,c);g.pts=[mot(['-10 %','-20 %','-30 %','-40 %','-50 %','-60 %'][i],.27,i%2?COL.encre:COL.corail,{prof:.06})];g.pts[0].position.set(0,0,.13);g.add(g.pts[0]);g.o=[x,y,s];return add(g)});
 const bout=add((()=>{const g=gr(boite(3.55,1.02,.5,COL.vert,.48));const m=mot('Le lien est ici',.38,'#ffffff',{prof:.08});m.position.set(0,-.14,.26);g.add(m);return g})()),cur=add(curseur());
 /* ---------- bande des gestes, pour le son ---------- */
 son('plouf',.12,.7);for(let i=0;i<5;i++)son('goutte',tDix+i*.05,.8,-.4+.2*i);son('bloup',tLeq+.18,1.1);son('clic',tMoi-.02,.9);son('bloup',tChe+.02,1.2);son('courant',tRes+.1,1);for(let i=0;i<4;i++)son('micro',tTou+i*.05,1,-.4+.25*i);
 son('vague',cB-.05);son('bloup',tYao,1.2);son('goutte',tExc,1.2);son('courant',tExc+.1,.8);CA.forEach((_,i)=>son('goutte',tTs-.05+i*.14,1,(i-1)*.4));son('micro',tRev,1,-.4);son('micro',tRev+.12,1,.4);
 son('vague',cC-.05);son('bloup',tEta-.05);son('goutte',tPer,.9,.3);son('goutte',tPer+.2,.9,.3);
 son('vague',cD-.05);for(let i=0;i<5;i++)son('micro',cD+.1+i*.06,1,-.4+.2*i);son('clic',tPri,1);for(let i=0;i<3;i++){son('plouf',choc(i),.9);son('micro',choc(i)+.1,1,.3)}
 son('courant',cE+.15,1.2);son('clic',tQua,1);son('goutte',tQua+.18,1);
 son('vague',cF);for(let i=0;i<4;i++)son('goutte',cF+.18+i*.07,.9,-.4+.27*i);son('bloup',tAuc+.1,1);son('goutte',tPla,1);son('bloup',tTet-.05,1);son('goutte',tTet+.16,1);
 son('plouf',cG+.16,1.5);son('courant',cG+.2,1.1);son('clic',tSnn-.02,1.2);son('goutte',tSnn+.18,1);
 son('vague',cH);[0,1,2,4,5].forEach((i,j)=>son('goutte',cH+.2+j*.07,.9,i%2?.4:-.4));[0,1,2,4,5].forEach((i,j)=>son('clic',tDej+j*.09,.7,i%2?.4:-.4));son('vague',cI);son('bloup',tLib,1.5);son('courant',tCpt,1);son('goutte',tVra,1);son('goutte',tCli,1);
 son('plouf',cJ+.1,1.1);son('clic',tAM-.02,1.3);son('plouf',tAM+.26,1);
 son('vague',cK);son('goutte',tDit,1);son('clic',tNom-.03,1.2);son('bloup',tEti,1.3);son('courant',tEti+.05,.9);son('clic',tMes-.03,1.2);
 son('plouf',cL+.12,1);son('vague',tBor-.1);son('goutte',tPlu,.9);son('plouf',tMC+.18,1.2);son('vague',cM);son('bloup',tUn-.05,1.4);son('goutte',tA2,1);son('courant',tFra-.05,1.2);son('micro',tFra+.1,1.1,-.3);son('micro',tFra+.18,1.1,.3);
 son('vague',cN);son('bloup',tFac-.05,1.1);son('goutte',tCho,1);coms.forEach((_,i)=>son('goutte',tCmt-.35+i*.11,1,(i%2?.5:-.5)));son('vague',cO);son('plouf',cO+.2,.8);son('clic',tLie+.08,1.7);son('courant',cZ,1.1);son('bloup',cZ+.35,1.2);son('goutte',J.accord,1.2);
 /* ---------- animation ---------- */
 const DS=t=>5.5*smash(P(t,tCmt-.45,.4))*(1-smash(P(t,tSi-.12,.4)));
 const parle=t=>Math.sin(t*19)*.5+.5;
 const anime=t=>{
  ECR.forEach(e=>e.visible=false);
  /* --- images réelles --- */
  if(t<cB+.3)eRay.montre(t*.9,{h:1.12,y0:-.04,z:1+.03*t,trou:1.3*smash(P(t,cB-.06,.36))});
  else if(dans(t,cC-.05,cD+.3))eRay.montre(3+(t-cC)*.8,{h:1.12,y0:-.04,z:1.06+.03*(t-cC),r:1.3*smash(P(t,cC-.05,.36)),trou:1.3*smash(P(t,cD-.06,.36))});
  if(dans(t,cE-.02,cF+.3))eVer.montre(t-cE,{h:1.1,y0:-.02,fx:.5,z:mix(1.35,1.02,out(P(t,cE,.7)))+.05*(t-cE),r:1.3*smash(P(t,cE-.02,.34)),trou:-1});
  if(dans(t,cF-.04,cG+.3))ePen.montre(0,{h:.6,y0:0,fx:.51,z:mix(1.3,1,out(P(t,cF,.6)))+.035*(t-cF),c:[.5,.3],r:1.4*smash(P(t,cF-.04,.36)),trou:1.4*smash(P(t,cG-.02,.3))});
  if(dans(t,cJ-.02,cK+.3))eBuv.montre(t-cJ,{h:1.04,y0:-.02,fx:.4,z:mix(1.25,1,out(P(t,cJ,.7)))+.04*(t-cJ),c:[.62,.52],r:1.4*smash(P(t,cJ-.02,.4)),trou:1.4*smash(P(t,cK-.04,.34))});
  if(dans(t,cL-.02,tBor+.2))eTer.montre(0,{h:1.5,y0:0,fx:.5,z:1+.08*(t-cL),r:1.4*smash(P(t,cL-.02,.36))});
  else if(dans(t,cM+.2,cN+.35))eTer.montre(0,{h:1.5,y0:0,fx:.5,z:1.04+.02*(t-cM),trou:1.4*smash(P(t,cN-.04,.34))});
  if(dans(t,tBor-.12,cM+.26))eEqu.montre((t-tBor+.12),{h:1,y0:-.13,fx:.5,z:mix(1.4,1.02,out(P(t,tBor-.12,.5)))+.03*(t-tBor),c:[.5,.6],r:1.4*smash(P(t,tBor-.12,.3)),trou:-1});
  if(eTer.visible&&eEqu.visible&&t>cM)eTer.material.uniforms.r.value=1.4*smash(P(t,cM-.06,.3));
  if(t>cM-.06&&t<cM+.26){eTer.montre(0,{h:1.5,y0:0,fx:.5,z:1.04,r:1.4*smash(P(t,cM-.06,.3))});eEqu.renderOrder=-1.2}else eEqu.renderOrder=-1;eTer.renderOrder=-1.1;if(t<tBor+.25)eTer.renderOrder=-1.3;
  /* --- le rayon --- */
  const vr=t<cB+.22||dans(t,cC-.02,cD+.25);R.visible=vr;
  if(vr){const s2=t>cC-.1,k=s2?back(P(t,cC-.02,.36),1.6)*(1-inn(P(t,cD-.02,.2))):1-inn(P(t,cB-.02,.2));R.position.set(0,s2?0:(1-out(P(t,-.3,.5)))*0,0);R.scale.set(1,Math.max(.001,k),1);
   dix.forEach((b,i)=>{let y=b.Y,ry=0,z=.12,s=1.05,e=0;if(!s2){const a=tDix-.06+(i%5)*.055+(i/5|0)*.03,u=P(t,a,.34);y+=.42*4*u*(1-u)*.6;e=ecrase(t,a+.33,.22);const c=P(t,tLeq-.02+i*.075,.3);z+=.34*Math.sin(c*Math.PI);ry=(1-out(P(t,-.5+i*.03,.8)))*3+Math.PI*2*io(P(t,tRes-.02+(i%5)*.03,.75));const h=P(t,tTou-.02+(i%5)*.045,.3);y+=.3*4*h*(1-h);if(i===2)z+=.3*io(P(t,tChe-.1,.3))*(1-io(P(t,tIls-.1,.25)))}
    else if(i===2){const u=Math.abs(Math.sin((t-tEta)*8.5))*(t>tEta-.1&&t<tDif+.5?1:0);y+=.34*u;z+=.12;ry=.4*Math.sin(t*8)*(u?1:0);e=-.06*(1-u)}
    b.position.set(b.X,y,z);b.rotation.y=ry;b.scale.set(s*(1-e*.4),s*(1+e),s*(1-e*.4))});
   tags.forEach((g,i)=>{const a=tMoi-.12+(i%5)*.04,s=s2?1:back(P(t,a,.3),2.4),gros=i===2&&!s2?1+.75*back(P(t,tChe-.08,.3),2.6)*(1-io(P(t,tIls-.05,.3))):1;g.visible=s>.01;g.position.set(g.X,g.Y-(gros-1)*.05,.7+(gros-1)*.35);g.scale.setScalar(s*gros*(i===2&&!s2?1:1));g.rotation.x=(1-s)*1.4})}
  quoi.visible=dans(t,tLeq-.1,tMoi+.2);quoi.position.set(0,5.12+chute(t,tLeq-.08,5,.26)+7*inn(P(t,tMoi-.12,.3)),.1);quoi.rotation.set(0,(1-out(P(t,tLeq-.08,.5)))*3+.25*Math.sin(t*4),0);quoi.L[0].scale.y=1+ecrase(t,tLeq+.18,.28);
  /* --- Yao --- */
  const A=yao;let ps={},hum=1,ouv=0,cli=[4.6,7.3,9.9,12.6,15.4,18.7,21,24.4,27.6,30.2,33.1,36.4,39.2,42].some(b=>t>b&&t<b+.12)?1:0,mb=0;A.g.visible=true;
  if(t<cB-.02)A.g.visible=false;
  else if(t<cC){const u=back(P(t,tYao-.26,.34),1.8);met(A.g,0,mix(-.9,.42,u),-1.0,1);const ex=dans(t,tSon,cC);ps=ex?{g:.5+.25*Math.sin(t*9),d:2.75+.12*Math.sin(t*12),saut:.09*Math.abs(Math.sin(t*9)),tz:.05*Math.sin(t*7)}:{g:.4,d:2.55+.35*Math.sin(t*13),d2:.3,ec:ecrase(t,tYao+.05,.24),tz:.07*Math.sin(t*6)};mb=ex?1:0;ouv=.5}
  else if(t<cD){met(A.g,0,5.05+chute(t,cC+.12,4,.26),.05,back(P(t,cC+.1,.2),1.5));const d=io(P(t,tDif-.1,.6));ps={g:mix(2.5+.3*Math.sin(t*15),.12,d),d:mix(2.5-.3*Math.sin(t*15),.12,d),saut:.14*Math.abs(Math.sin(t*8.5))*(1-d),ty:.45*Math.sin((t-tMais)*4.2),tx:mix(.15,.35,d),ec:ecrase(t,cC+.38,.24)};hum=mix(.6,-1,d);ouv=.6*(1-d)}
  else if(t<cE){const y=hautY(t),n=[0,1,2].filter(i=>t>choc(i)).length,l=n?choc(n-1):-9,air=[0,1,2].some(i=>t>tP[i]-.04&&t<choc(i));met(A.g,0,y+chute(t,cD+.1,4,.24),.05,1-inn(P(t,cE-.16,.15)));ps={g:air?2.2:mix(.9,.3,P(t,l,.4)),d:air?2.2:mix(.9,.3,P(t,l,.4)),ec:ecrase(t,l,.34)+(air?.1:0),tx:air?-.2:.1+.07*n,tz:.05*Math.sin(t*9)};hum=-.2-.27*n;ouv=air?.9:0}
  else if(t<cG+.12)A.g.visible=false;
  else if(t<cH+.06){const j=Math.abs(Math.sin((t-cG)*9));met(A.g,0,0,1.1,back(P(t,cG+.2,.3),2)*(1-inn(P(t,cH-.08,.14))));ps={g:.5+.5*j,d:2.6,saut:.12*j,tx:-.22,ec:ecrase(t,cG+.4,.2)};mb=1;ouv=.7}
  else if(t<cM+.02)A.g.visible=false;
  else if(t<cN){met(A.g,0,.36,-.85,back(P(t,cM+.02,.32),1.8));const j=Math.abs(Math.sin((t-cM)*9.5));ps={g:2.5+.2*Math.sin(t*12),d:2.6,saut:.16*j,tz:.06*Math.sin(t*8)};mb=2;ouv=.7}
  else{const ln=smash(P(t,cO,.4)),m=smash(P(t,cN-.02,.4)),re=smash(P(t,tFac-.12,.42));met(A.g,mix(0,1.2*0,re)+1.2*ln,-DS(t),mix(mix(3.1,1.5,re),1.35,ln),out(P(t,cN-.02,.25)),mix(-.1,-.12,m));const v=dans(t,cN,tVou+.45);
   ps=t>cO?{g:2.55,d:2.55,saut:.1*Math.abs(Math.sin(t*9)),ec:-.08*Math.sin(P(t,tLie+.05,.3)*Math.PI)}:v?{g:.3,d:.35,dx:-1.62-.12*Math.sin(t*14),ec:ecrase(t,tVou,.12)}:t>=tRep-.1?{g:.2,d:2.75,d2:1.15+.25*Math.sin(t*16),tz:.2,tx:-.12}:{g:.35,d:2.6,tx:-.12,saut:.1*Math.max(0,Math.sin((t-tCho+.1)*9))*(t>tCho-.1?1:0)};mb=!v&&t<tRep-.1?2:0;ouv=t<tSi?.45*parle(t):t>cO?.6:.05;hum=t<tSi||t>cO?1:.2}
  mp.visible=mb>0;main.visible=mb===1;mainAM.visible=mb===2;mp.rotation.z=-((ps.d??.12)+(ps.d2??0));A.pose(ps);A.visage(hum,ouv,cli);
  /* --- l'étal, les photos des clients --- */
  const eV=dans(t,cB-.02,cC+.2);et.visible=eV;if(eV){const s=back(P(t,cB,.36),1.5)*(1-inn(P(t,cC-.02,.18)));et.scale.set(1,Math.max(.001,s*(1+ecrase(t,cB+.3,.14))),1);et.bt.forEach((b,i)=>{const h=P(t,tExc-.02+i*.05,.3);b.position.y=1.1+.3*4*h*(1-h);b.rotation.y=.3*Math.sin(t*2+i)})}
  cartes.forEach((c,i)=>{const a=tTs-.1+i*.14,u=P(t,a,.42),o=P(t,cC-.12+i*.03,.22);place(c,[(i-1)*1.62,mix(3.4,4.95+(i===1?.38:0),back(u,1.5))+.05*Math.sin(t*3+i)*u+3*inn(o),-.3],t<a||o>=1?0:mix(.35,1,out(u)));c.rotation.set(0,(1-out(u))*2.6,(i-1)*-.07+.03*Math.sin(t*3+i*1.7))});
  amis.forEach((p,i)=>{const a=tRev-.5+i*.1,v=dans(t,a,cC+.15);p.g.visible=v;if(!v)return;const u=out(P(t,a,.5)),j=Math.abs(Math.sin((t-a)*9));met(p.g,p.s*mix(4.2,1.72,u),0,1.15,.92*(1-inn(P(t,cC-.04,.18))),-p.s*mix(1.4,.5,u));p.pose(u<.9?{ph:pas(t,13),am:1}:{g:p.s<0?2.4:.3,d:p.s>0?2.4:.3,saut:.2*j});p.visage(1,.6)});
  foule.forEach((p,i)=>{
   if(dans(t,cC-.05,cD+.2)){const x=-4.2-i*1.55+2.9*(t-cC+.55)*1.05;met(p.g,x,0,2.3,.8*(1-inn(P(t,cD-.04,.18))),1.57);p.pose({ph:pas(t,10.5)+i*1.3,am:1,ty:0});p.visage(-.1);return}
   if(t>=tFac-.2&&i<4){const X=[-1.85,-1.02,1.22,2.0][i],a=tFac-.12+i*.05;met(p.g,X,-DS(t),-.35-(i%3?0:.25),.92*back(P(t,a,.34),1.8)*(1-inn(P(t,cO-.04,.2))),0);const n=t>tCho-.1&&t<tRep;p.pose({g:.15,d:.15,ty:X<0?.55:-.55,tx:n?.15:0,ec:ecrase(t,a+.24,.2)});p.visage(t>tRep-.1&&t<tSi?-.3:-.2);return}
   p.g.visible=false});
  /* --- les colonnes --- */
  colo.forEach((c,i)=>{const v=dans(t,cD-.04,cE+.02);c.visible=v;if(!v)return;const a=cD-.02+i*.05,s=back(P(t,a,.34),1.5)*(1-inn(P(t,cE-.15,.16)));let h=i===2?hautY(t):mix(HC[i],HF[i],back(P(t,tPri-.12+[0,.1,0,.2,.3][i],.24),1.5));const H=Math.max(.02,h*s);c.position.set((i-2)*1.0,H,i===2?.05:-.3);c.fut.scale.y=H/4;c.fut.position.y=-H/2;c.scale.set(1,1,1);if(i===2)c.p[0].visible=false;else{const b=t>tPri-.04+[0,.1,0,.2,.3][i];c.p[0].visible=!b&&t>tCom-.1;c.p[1].visible=b;c.p.forEach(e=>e.scale.setScalar(1+.3*Math.sin(P(t,(b?tPri-.04+[0,.1,0,.2,.3][i]:tCom-.1),.25)*Math.PI)))}});
  grosPrix.forEach((e,i)=>{const a=i?tP[i-1]+.05:tCom-.05,b=i<3?tP[i]-.05:cE;e.visible=dans(t,a,b+.2)&&t<cE+.02;if(!e.visible)return;const u=i<3?P(t,b,.17):P(t,cE-.17,.14);e.position.set(0,Math.max(4.55,hautY(Math.min(t,b))+2.2)+(i?chute(t,a,3,.2):chute(t,a,4,.24))+2.2*inn(u),.3);e.rotation.set(-1.2*u,0,.03*Math.sin(t*5));const k=1+(i===3?.12:0);e.scale.set(k*(1-inn(u)),k*(1+ecrase(t,a+.2,.3))*(1-inn(u)),k)});
  /* --- la qualité --- */
  const q1=vie(t,tQua-.3,cF-.12,.34,.16);met(pQ,0,5.55+chute(t,tQua-.3,2.4,.22),1,q1,.05*Math.sin(t*4));pQ.rotation.z=.04*Math.sin(t*5);met(okQ,1.3,6.05,1.3,vie(t,tQua+.04,cF-.12,.34,.16)*1.05);okQ.rotation.z=.15*Math.sin(t*7);
  /* --- la tête des gens --- */
  cases.forEach((g,i)=>{const a=cF+.12+i*.07,s=vie(t,a,cG-.08,.36,.16);place(g,[(i-1.5)*1.1,5.2+.05*Math.sin(t*3+i)+chute(t,a,1.6,.22),0],s*.98);const c1=P(t,tAuc+.1+Math.abs(i-1)*.03,.35),c2=P(t,tTet+.05+Math.abs(i-2)*.03,.35);g.rotation.z=.12*Math.sin(c1*Math.PI*3)*(1-c1)+.12*Math.sin(c2*Math.PI*3)*(1-c2)});
  pens.forEach((b,i)=>place(b,[.42+[0,.12,.06][i],[3.62,3.83,4.11][i]+.03*Math.sin(t*4+i),.2],vie(t,cF+.1+i*.06,cG-.1,.3,.14)));
  {const v=dans(t,tAuc-.36,cG+.05);refus.visible=v;if(v){const a1=tAuc+.1,a2=tTet+.05,Y=6.02;let p,r=0,e=0;if(t<a1){const u=P(t,tAuc-.36,a1-tAuc+.36);p=parab([-3.4,6.2,1.6],[-.55,Y,.1],1.0,u);r=-3*(1-u)}else if(t<a2){const u=P(t,a1,a2-a1);p=parab([-.55,Y,.1],[1.1,Y,.1],1.1,u);r=-6.283*io(u);e=ecrase(t,a1,.3)}else{const u=t-a2;p=[1.1+2.6*u,Y+2.2*u-8*u*u,.1+2.2*u];r=-6*u;e=ecrase(t,a2,.3)}place(refus,p,.8);refus.scale.y*=1+e;refus.rotation.z=r}}
  /* --- Kolo --- */
  const kv=dans(t,cG-.1,cH+.1);K.visible=kv;if(kv){const u=P(t,cG-.1,.26),o=inn(P(t,tSnn-.42,.3));K.position.set(0,mix(9.5,3.72,u*u)+5.5*o,mix(4.5,1.0,u)+.6*Math.sin(P(t,cG+.16,.5)*Math.PI));K.rotation.set(0,(1-u)*-9.4+.25*Math.sin((t-cG)*6)*P(t,cG+.16,.2)+o*6,0);K.scale.setScalar((1+.35*Math.sin(P(t,cG+.16,.3)*Math.PI))*Math.max(.001,1-o))}
  {const s=vie(t,tSnn-.3,cH-.05,.3,.14);met(pin,0,2.45+chute(t,tSnn-.28,5,.26)+.08*Math.sin(t*6),1.0,s*1.25,(1-out(P(t,tSnn-.28,.6)))*5);pin.scale.y*=1+ecrase(t,tSnn-.02,.25)}
  /* --- le mur des places --- */
  const flip=back(P(t,tCpt-.16,.42),1.2),zo=smash(P(t,tEns-.1,.45));
  mur.forEach((g,i)=>{const L=i===LI,j=[0,1,2,5,3,4][i],a=cH+.05+j*.07,v=dans(t,a,cJ+.35);g.visible=v;if(!v)return;const s=back(P(t,a,.36),1.7),rec=L?0:io(P(t,tLib-.1,.35));g.position.set(g.X+(1-out(P(t,a,.36)))*(g.X>0?3:-3),g.Y+.03*Math.sin(t*3+i),-.9*rec+(L?.55*io(P(t,tLib-.12,.3)):0));g.rotation.set(0,(1-out(P(t,a,.42)))*(g.X>0?-1.6:1.6)+(L?Math.PI*flip:0),L?0:.02*Math.sin(t*2.4+i*2));g.scale.setScalar(s*(L?1+.08*Math.sin(P(t,tLib-.02,.3)*Math.PI):1-.08*rec));if(g.tp){const b=tDej-.03+[0,1,2,0,3,4][i]*.09,q=P(t,b,.2);g.tp.visible=q>0;g.tp.scale.setScalar(mix(2.6,1,out(q)));g.tp.position.z=.12+(1-out(q))*1.4}});
  {const v=dans(t,tEns-.05,cJ+.3);cad.visible=v;if(v){const u=t<tLib-.05?Math.min(3,(t-tEns+.05)/(tLib-tEns)*4):3,ch=[0,1,4,LI],k=u|0,f=smash(cl((u-k)*2.2)),A_=mur[ch[Math.max(0,k-1)]],B_=mur[ch[k]];const q=k?f:1;place(cad,[mix(A_.X,B_.X,q),mix(A_.Y,B_.Y,q),t>tLib-.1?.62:.2],(1+.06*Math.sin(t*12)*(t>tLib?1:0))*back(P(t,tEns-.05,.25),2));cad.rotation.z=0}}
  coeurs.forEach((h,i)=>{const a=tVra-.05+i*.08,u=P(t,a,1.0),m=mur[LI];place(h,[m.X+(i%2?1:-1)*(.72+.5*alea(i))+.1*Math.sin(t*5+i),m.Y-.5+u*2.6,.95],u<=0||u>=1||t>cJ+.2?0:(.3+.16*alea(i+4))*Math.min(1,u*7)*(1-inn(P(u,.7,.3))));h.rotation.y=.6*Math.sin(t*4+i)});
  /* --- l'après-match --- */
  [[L1,1.92,0,1],[L2,1.08,.12,-1]].forEach(([m,y,d,s])=>{const v=dans(t,tAM-.12+d,cK+.2);m.visible=v;if(!v)return;const u=t-(cK-.06);m.position.set(0,y,1.4);m.L.forEach((l,i)=>{const a=tAM-.1+d+i*.03,o=Math.max(0,u-i*.012);l.position.set(l.x0,chute(t,a,7,.24)+12*o*o*6,0);l.rotation.set(0,(1-out(P(t,a,.4)))*2.4*s,0);l.scale.set(1,1+ecrase(t,a+.24,.3),1)})});
  /* --- le ballon --- */
  {let v=true,p,s=1;if(dans(t,tAM+.02,cK+.1)){const u=P(t,tAM+.02,cK-tAM);p=parab([-3.4,4.2,3.0],[3.6,3.1,3.0],-0.4,u);const y=3.05+.0;p[1]=y+1.5*Math.abs(Math.cos(u*Math.PI*1.5));s=.9}
   else if(dans(t,cL,tBor+.05)){const u=P(t,cL,.5);p=[mix(-3.2,0,out(u)),.62+chute(t,cL,5.5,.34),mix(1,1.4,u)];s=1.15}
   else if(dans(t,tMC-.18,cM+.1)){const u=(t-tMC+.18)/.4;p=u<1?parab([-2.6,.2,6],[.1,6.2,1.0],.6,u):[.1-2.6*(u-1),6.2+1.2*(u-1)-1.6*(u-1)**2,1+3*(u-1)];s=.95}
   else v=false;bal.visible=v;if(v){place(bal,p,s);bal.rotation.set(t*7,t*3,-t*9)}}
  /* --- la marque se construit --- */
  {const v=dans(t,cK-.04,cL+.2),f=1-inn(P(t,cL-.04,.18)),s=back(P(t,cK,.36),1.7)*f,sp=io(P(t,tEti-.12,.5));met(socle,0,0,0,v?s:0);const y=.32+chute(t,cK+.04,4,.26);met(BO0,0,y,0,v&&sp<.5?s*1.9:0,t*1.2+sp*12.566);met(BO,0,y,0,v&&sp>=.5?s*1.9:0,(sp<1?t*1.2+sp*12.566:0)*(1-io(P(t,tEti+.36,.4)))+.22*Math.sin(t*2.4)*P(t,tEti+.5,.4));for(const b of[BO0,BO])b.scale.y*=1+ecrase(t,cK+.3,.2)+ecrase(t,tEti+.34,.16);
   met(nom,0,3.98+chute(t,tNom-.12,3.4,.2),.5,vie(t,tNom-.12,cL-.06,.32,.16)*.98,(1-out(P(t,tNom-.12,.4)))*1.6);nom.rotation.z=.02*Math.sin(t*4);met(msg,0,5.45+.05*Math.sin(t*3),.5,vie(t,tMes-.14,cL-.06,.34,.16)*.94,.05*Math.sin(t*3));msg.rotation.z=(1-out(P(t,tMes-.14,.4)))*.6}
  etin.forEach((e,i)=>{const src=t<cC?tExc:t<cK?tSnn:tEti+.24,c=t<cC?[.55,3.1,0]:t<cK?[0,3.4,-.6]:[0,1.9,.6],u=P(t,src,.75),an=i/14*6.283+.2,q=out(u)*(1.5+1.0*alea(i));place(e,[c[0]+Math.cos(an)*q,c[1]+Math.sin(an)*q*1.05-u*u*.9,c[2]+.4],u<=0||u>=1?0:(1-u)*1.25)});
  /* --- au bord du terrain --- */
  {const h=tMC+.2,v=dans(t,tPlu-.2,cM+.25);pan.visible=v;if(v){const u=Math.max(0,t-h);place(pan,[2.6*u,6.12+chute(t,tPlu-.2,3,.26)+3.2*u-3*u*u,.4+5*u*0-2*u],(t<tMC-.05?1:1+.08*Math.sin(P(t,tMC-.05,.2)*Math.PI))*(1-inn(P(t,cM-.02,.16))));pan.rotation.set(u*4,u*3,.03*Math.sin(t*5)-u*7)}}
  {const v=dans(t,cM+.0,cN+.2),f=1-inn(P(t,cN-.06,.18));glac.visible=v;if(v){const s=back(P(t,cM,.34),1.6)*f;glac.scale.set(s*.88,s*.94*(1+ecrase(t,cM+.3,.18)),s*.9);glac.position.set(0,0,.55);glac.bt.forEach((b,i)=>{const h=P(t,tFra-.06+i*.05,.42);b.position.y=.92+.75*4*h*(1-h);b.rotation.y=.25*Math.sin(t*3+i)+h*6.283});glac.gl.forEach((g,i)=>{const h=P(t,tFra-.04+(i%6)*.03,.4);g.position.y=1.16+(.4+.4*alea(i))*4*h*(1-h)})}
   joueurs.forEach((p,i)=>{p.g.visible=v;if(!v)return;const a=cM+.06+i*.08,j=Math.abs(Math.sin((t-a)*8.5+i*.6));met(p.g,p.s*1.68,0,1.0,back(P(t,a,.34),1.7)*f*.98,-p.s*.35);const o={saut:.24*j,tx:-.12,tz:.05*Math.sin(t*8+i)};if(p.s>0){o.d=2.6;o.g=.5}else{o.g=2.6;o.d=.5}p.m.rotation.z=p.s>0?-2.6:2.6;p.pose(o);p.visage(1,.75*j)});
   const bs=vie(t,tUn-.1,cN-.1,.36,.16);met(bul,0,4.35+.06*Math.sin(t*4),.6,bs*1.0,-.05);bul.rotation.z=.04*Math.sin(t*5);
   gout.forEach((g,i)=>{const u=P(t,tFra-.02+(i%4)*.03,.8),an=-.3+3.7*(i/15),q=out(u)*(1.6+1.1*alea(i));place(g,[Math.cos(an)*q,1.5+Math.sin(an)*q*1.2-u*u*1.6,1.6+.5*alea(i+3)],u<=0||u>=1||!v?0:(1-u*.7)*1.1)})}
  /* --- et vous ? --- */
  const ts=vie(t,tFac-.1,cO-.2,.42,.18);met(tab,0,4.2+.04*Math.sin(t*3),-2.0,ts*1.04,.03);tab.rotation.z=.02*Math.sin(t*2.6);tab.cur.visible=(t*2.2%1)<.6;const np=t<tPrq?0:t<tRep?Math.floor((t-tPrq)*5)%4:t<tSi?3:Math.max(0,3-Math.floor((t-tSi)*7));tab.pts.forEach((b,i)=>b.visible=i<np);tab.cur.position.x=-1.35+np*.27;const px=t>tCho-.06;tab.prix.visible=px;tab.prix.scale.setScalar(Math.max(.01,back(P(t,tCho-.06,.32),2.4)));if(px){tab.cur.visible=false;tab.pts.forEach(b=>b.visible=false)};
  coms.forEach((g,i)=>{const a=tCmt-.42+i*.11,[x,y,s]=g.o,u=out(P(t,a,.6));place(g,[x,mix(5.2,y,out(u))+.06*Math.sin(t*3+i),mix(-3.4,-2.1,u)],vie(t,a,tSi-.1+i*.05,.4,.22)*s);g.rotation.set(0,x>0?-.22:.2,.05*Math.sin(t*4+i));g.pts.forEach((b,k)=>b.position.y=.03*Math.sin(t*5+i))});
  const lc=tLie+.08,app=Math.sin(P(t,lc-.05,.22)*Math.PI),bo=t<cO?0:back(P(t,cO,.42),1.9);place(bout,[0,3.05+.08*Math.abs(Math.sin(t*9))+(1-out(P(t,cO,.4)))*4,1.4-.28*app],bo);bout.rotation.set(-.06,mix(-.8,-.1,out(P(t,cO,.7)))+.05*Math.sin(t*3),0);const cu=io(P(t,cO+.05,lc-cO-.08));cur.visible=t>cO+.02;cur.position.set(mix(3.0,1.02,cu),mix(-.6,2.78,cu),mix(5,2.15,cu)-.3*app);cur.scale.setScalar(.88-.1*app);cur.rotation.set(-.1,-.25,.12);
 };
 /* ---------- écran de fin ---------- */
 let F=null;const dessus=(t,e)=>{if(!F){e.innerHTML='<div class="l"><i><svg viewBox="435 150 330 330"><circle cx="600" cy="315" r="165" fill="#1b1d23"/><g fill="none" stroke="#fff" stroke-width="26" stroke-linecap="round" stroke-linejoin="round"><path d="M541 193V380"/><path d="M645 190L553 278"/><path d="M553 300L643 378"/></g></svg></i><span>Kolo</span></div><h2><div>Votre place,</div><div><em>dans leur tête.</em></div></h2><div class="c">Cliquez sur le lien</div><p>Lien en bio ou dans la légende<br>kolobrandstudio.com<br>WhatsApp : +225 07 49 62 32 33</p>';F=[e.querySelector('i'),e.querySelector('.l span'),...e.querySelectorAll('h2 div'),e.querySelector('.c'),e.querySelector('p')]}
  const u=smash(P(t,cZ,.55));e.style.clipPath=`circle(${u*1500}px at 50% 45%)`;e.style.visibility=u?'visible':'hidden';if(!u)return;
  F[0].style.transform=`translateX(${mix(190,0,smash(P(t,cZ+.4,.45)))}px) rotate(${mix(-220,0,out(P(t,cZ+.12,.8)))}deg) scale(${back(P(t,cZ+.12,.45),2.2)})`;F[1].style.clipPath=`inset(-20% ${mix(100,-14,out(P(t,cZ+.76,.45)))}% -20% 0)`;F[1].style.transform=`translateX(${mix(-22,0,out(P(t,cZ+.76,.45)))}px)`;
  [2,3].forEach(i=>{const p=out(P(t,cZ+.75+(i-2)*.12,.6));F[i].style.opacity=cl(p*1.6);F[i].style.transform=`translateY(${(1-p)*70}px)`});const b=back(P(t,cZ+1.05,.42),2.2);F[4].style.transform=`translateX(-50%) scale(${Math.max(0,b)*(1+.035*Math.max(0,Math.sin((t-cZ-1.6)*5))*(t>cZ+1.6&&t<cZ+2.9?1:0))})`;const p=out(P(t,cZ+1.25,.6));F[5].style.opacity=p;F[5].style.transform=`translateY(${(1-p)*40}px)`};
 /* ---------- caméra ---------- */
 const mL=mur[LI];
 const cam=[
  [-1,0,{p:[-.1,3.7,6.2],r:[0,3.72,0],f:34,d:[.2,0,-.2]}],
  [.1,.55,{p:[1.5,3.9,17.6],r:[0,3.35,0],f:32,d:[-.6,0,-.4]}],
  [tLeq-.1,.42,{p:[-1.4,3.6,18],r:[0,3.7,0],f:32,d:[.5,.1,-.4],z:-.025}],
  [tMoi-.12,.42,{p:[.9,3.7,11.4],r:[.1,3.55,0],f:31,d:[-.4,0,-.4],z:.03}],
  [tIls-.12,.42,{p:[-4.4,4.0,8.4],r:[.1,3.15,0],f:33,d:[1.9,.05,-.1],z:-.03}],
  [cB-.04,.46,{p:[.9,2.7,12.4],r:[0,2.05,0],f:32,d:[-.5,0,-.4],z:.02}],
  [tExc-.1,.42,{p:[.9,2.9,11.6],r:[.1,1.85,-.4],f:31,d:[-.4,0,-.2],z:-.03}],
  [tTs-.14,.46,{p:[-1.2,3.4,17.4],r:[0,3.0,0],f:32,d:[.7,0,-.4],z:.015}],
  [cC-.06,.46,{p:[1.5,4.0,18.8],r:[0,3.75,0],f:32,d:[-.7,0,-.4]}],
  [tPer-.1,.44,{p:[-1.0,4.9,15.6],r:[-.1,4.35,0],f:32,d:[.5,0,-.5],z:-.025}],
  [cD-.06,.46,{p:[-1.3,4.2,17.4],r:[0,3.4,0],f:32,d:[.7,0,-.3]}],
  [tEnc-.14,.42,{p:[1.2,3.4,15.6],r:[0,2.9,0],f:32,d:[-.6,0,-.2],z:.025}],
  [cE-.05,.4,{p:[0,3.1,15],r:[0,3.4,0],f:32,d:[.15,0,-.2]}],
  [cF-.05,.44,{p:[-.5,3.4,16.4],r:[0,3.5,0],f:32,d:[.3,0,-.3]}],
  [cG-.12,.34,{p:[0,2.7,17.8],r:[0,2.6,0],f:36,d:[0,.1,-.8]}],
  [tSnn-.3,.42,{p:[1.0,2.3,12.6],r:[0,2.05,1],f:32,d:[-.5,0,-.3],z:.02}],
  [cH-.05,.46,{p:[-1.6,3.9,18.6],r:[0,3.0,0],f:32,d:[.9,0,-.5]}],
  [tDej-.08,.42,{p:[1.1,3.6,17.4],r:[0,3.05,0],f:32,d:[-.6,0,-.3],z:.02}],
  [cI-.04,.44,{p:[-.6,3.4,16.8],r:[0,3.05,0],f:32,d:[.3,0,-.4],z:-.02}],
  [tLib-.1,.42,{p:[mL.X+.9,mL.Y+.3,10.6],r:[mL.X-.1,mL.Y-.15,0],f:31,d:[-.4,0,-.3],z:.03}],
  [tCpt-.12,.42,{p:[mL.X-.6,mL.Y+.4,9.9],r:[mL.X-.05,mL.Y+.02,.3],f:31,d:[.3,0,-.3],z:-.02}],
  [cJ-.02,.42,{p:[0,2.6,14.6],r:[0,2.7,0],f:32,d:[0,0,-.5]}],
  [cK-.05,.44,{p:[-1.2,2.7,13.6],r:[0,2.0,0],f:32,d:[.7,0,-.3]}],
  [tNom-.12,.42,{p:[1.2,3.2,17.4],r:[0,2.95,0],f:32,d:[-.6,0,-.35],z:.02}],
  [cL-.05,.4,{p:[0,2.2,13.4],r:[0,1.75,0],f:32,d:[.1,0,-.4]}],
  [tBor-.14,.42,{p:[0,3.0,15.6],r:[0,3.2,0],f:32,d:[.1,0,-.3]}],
  [cM-.05,.44,{p:[-.9,2.9,19],r:[0,2.7,0],f:32,d:[.6,0,-.4]}],
  [tFra-.14,.4,{p:[.6,2.7,17.2],r:[0,2.55,.4],f:32,d:[-.3,0,-.3],z:.02}],
  [cN-.02,.44,{p:[.4,2.7,11.6],r:[0,1.6,2.4],f:31,d:[-.3,0,-.3],z:.03}],
  [tFac-.14,.46,{p:[-.9,3.0,17.4],r:[0,2.8,-1],f:32,d:[.7,0,-.4]}],
  [tCmt-.45,.46,{p:[.7,5.4,16.4],r:[0,5.55,-2],f:32,d:[-.4,0,-.3]}],
  [cO,.44,{p:[1.4,2.5,15.2],r:[0,1.95,1.4],f:32,d:[-.4,0,-.4]}],
  [tLie-.3,.4,{p:[.5,2.7,13.2],r:[.1,2.15,1.4],f:32,d:[0,0,-.3],z:.03}]];
 const chocs=[[.12,.08],[tLeq+.18,.1],[tChe,.07],[cB+.3,.06],[cC+.38,.07],...[0,1,2].map(i=>[choc(i),.13]),[tQua-.08,.06],[tAuc+.1,.09],[tTet+.05,.09],[cG+.15,.3],[tSnn-.02,.08],[tLib,.06],[tAM+.14,.16],[tAM+.3,.14],[tNom+.08,.07],[tEti+.34,.06],[tMes+.05,.05],[tMC+.22,.12],[tFra,.06],[tLie+.1,.05]];
 return{anime,camera:cam,chocs,sons:S,dessus,muet:cZ+.5,fonds:[[0,'#e8edf2'],[cB,'#ffe0a8',0,0,.45],[cC,'#e8edf2',0,0,.3],[cD,'#ffd9cc',0,0,.45],[cE,'#eceef1',0,0,.3],[cF,'#1b8fe6',0,0,.3],[cG-.06,COL.menthe,0,1.2,.5],[cH,COL.bleu,0,0],[tLib-.06,COL.menthe,1,0,.5],[cJ+.1,'#d9c9b0',0,0,.3],[cK,COL.rose,0,0],[cL,'#cfe0b8',0,0,.3],[cN,COL.creme,0,2],[tCmt-.42,COL.bleu,0,2],[cO,COL.menthe,0,1.4]]};
};
