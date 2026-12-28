/* Stratégie de marque : l'histoire d'Awa */
import{T,cl,mix,P,io,out,inn,back,smash,alea,COL,mat,gr,boite,bille,caps,tour,mesh,mot,enseigne,toile,carte,perso,boutique,robeExpo,megaphone,piece,bulle,curseur,jetonK,sac,ondes,met,finesse,vie,chute,ecrase,parab,place}from'../../monde/kit.js';
const PH=['ph/13.jpg','ph/1441986300917.jpg','ph/1556761175.jpg','ph/12.jpg','ph/60.jpg','ph/75.jpg','ph/45.jpg'];
export const images=PH;
const PROMESSE='Votre tenue\nprête en 48 h';
export const monte=({scene,w,ph,J,fin})=>{
 const S=[],son=(n,t,g=1,pan=0)=>S.push([n,+t.toFixed(3),g,pan]),add=(...o)=>{o.forEach(x=>scene.add(x));return o[0]};
 /* ---------- repères de la voix ---------- */
 const tVide=w('rester',0)+.1,tReg=w('regardez',0),tAwa=w('awa',0),tPub=w('publie',0),tPaie=w('paie',0),tPubl=w('publicité',0),tGens=w('gens',0),tArr=w('s’arrêter',0),
  t1=ph(1)-.12,tB=[w('baisse',1),w('encore',1,0),w('encore',1,1),w('presque',1)+.03],
  t2=ph(2)-.12,tBloq=w('bloque',2),tProd=w('produit',2),tCest=w('c’est',2),tDit=w('dit',2),tMonde=w('monde',2),tPers=w('personne',2),tConc=w('concerné',2),
  t3=ph(3),tKolo=w('kolo',3),tOrd=w('l’ordre',3),tDab=w('d’abord',3),tQui=w('qui',3),tVrai=w('elle',3,0)+.05,tDi=w('dit',3),tPr2=w('promesse',3,1),tEns=w('ensuite',3),tProm=w('promesse',3,0),tSeule=w('seule',3),tEnf=w('enfin',3),tPart=w('partout',3),tMeme=w('même',3),tFac=w('façon',3),
  t4=ph(4)-.1,tCli=w('cliente',4),tLeve=w('lève',4),tDitE=w('dit',4),tExa=w('exactement',4),tCher=w('cherchais',4),
  t5=ph(5)-.1,tVous=w('vous',5,0),tPhr=w('phrase',5),tLaq=w('laquelle',5),tEcr=w('écrivez-la',5),tCom=w('commentaire',5),tSi=w('si',5,1),tCliq=w('cliquez',5),tLien=w('lien',5),tTrou=w('trouver',5);
 const cD=t1+.02,cE=t2,cF=tKolo-.02,cG=tDab-.1,cH=tEns-.1,cI=tEnf-.1,cJ=t4,cK=t5,cL=tCliq-.15,cZ=tLien+.2;
 /* ---------- décors ---------- */
 const B=boutique();add(B.g);const nouv=enseigne('Votre tenue prête en 48 h',3.3,.74,COL.vert,'#ffffff',{ep:.16});B.g.add(nouv);
 const awa=perso({id:0,coif:'foulard',habit:COL.vert,accent:COL.jaune,robe:true});add(awa.g);
 const cli=perso({id:2,coif:'afro',habit:COL.corail,accent:'#ffffff',robe:true,peau:'#7a452d'});add(cli.g);
 const VIDE=mot('VIDE ?',.8,COL.corail,{prof:.3});add(VIDE);
 const cartes=PH.map((u,i)=>add(carte(u,1.25)));
 const meg=add(megaphone()),ond=add(ondes(5,'#ffffff')),pcs=[...Array(8)].map(()=>add(piece(.24,.09)));
 const caisse=add((()=>{const g=gr(boite(1.05,.95,.95,'#d9a066',.05));g.children[0].position.y=.475;for(const y of[.2,.48,.76]){const b=boite(1.09,.05,.99,'#b97f49',.02);b.position.y=y;g.add(b)}return g})());
 finesse(.6);
 const foule=[...Array(13)].map((_,i)=>{const p=perso({id:i%5,habit:[COL.ciel,'#ffffff',COL.jaune,'#b8a4ff','#ff9f8a'][i%5],robe:i%3===0});p.couleur(0);p.visage(0);add(p.g);return p});
 const grille=[];for(let i=0;i<35;i++){const p=perso({id:(i*3+1)%5,habit:'#ffffff',robe:i%2===0});p.couleur(0);p.visage(0);add(p.g);const c=i%5,l=i/5|0;p.gx=(c-2)*1.18+(l%2?.3:-.3)+(alea(i)-.5)*.2;p.gz=(l-3)*1.42+(alea(i+50)-.5)*.2;grille.push(p)}
 finesse(1);const elu=17,ex=grille[elu].gx,ez=grille[elu].gz;
 /* ---------- la pile de pièces ---------- */
 const EP=.27,pile=[...Array(15)].map(()=>add(piece(.82,EP*.96))),HT=[15,11,7,4,1],PRIX=['15 000 F','12 000 F','8 000 F','5 000 F','1 000 F'];
 const etiq=PRIX.map((s,i)=>{const g=gr(mot(s,.66,i===4?COL.corail:COL.encre,{prof:.2}));add(g);return g});
 const haut=t=>{let h=HT[0]*EP;for(let i=0;i<4;i++){const u=t-(tB[i]-.05);if(u>0){const a=(HT[i]-HT[i+1])*EP,d=Math.sqrt(a)*.17;h-=a*(u<d?(u/d)**2:1)}}return h};
 const choc=i=>tB[i]-.05+Math.sqrt((HT[i]-HT[i+1])*EP)*.17;
 /* ---------- le mur de mots ---------- */
 const MO=[['PAS CHER',2.5,0],['CHIC',1.75,1],['UNIQUE',2,2],['QUALITÉ',2.25,3],['POUR TOUS',2.7,1],['PROMO',1.85,4],['MODERNE',2.5,0],['RAPIDE',2.05,2],['TRADITION',2.55,3],['STYLE',1.7,1]],CO=[COL.corail,'#fbfaf7',COL.jaune,COL.ciel,'#c9b8ff'];
 const RH=.92,mur=MO.map(([s,l,c],i)=>{const r=i/2|0,g=gr(boite(l,RH-.05,.62,CO[c],.1));const m=mot(s,.31,COL.encre,{prof:.09});m.position.set(0,-.155,.33);g.add(m);add(g);g.w=l;const tot=MO[r*2][1]+MO[r*2+1][1]+.06;g.X=i%2?tot/2-l/2:-tot/2+l/2;g.X+=(r%2?.14:-.14);g.Y=RH*(r+.5);g.t=mix(tDit-.05,tMonde+.18,i/9);return g});
 const socle=add(tour([[0,0],[.95,0],[1,.05],[1,.24],[.95,.3],[0,.3]],'#fbfaf7')),vedette=add(robeExpo(COL.corail,1.55)),coche=add((()=>{const g=gr(tour([[0,-.08],[.42,-.08],[.45,0],[.42,.08],[0,.08]],COL.vert));g.children[0].rotation.x=Math.PI/2;const a=caps(.05,.17,'#ffffff');a.position.set(-.12,-.04,.1);a.rotation.z=.75;const b=caps(.05,.36,'#ffffff');b.position.set(.08,.03,.1);b.rotation.z=-.65;g.add(a,b);return g})());
 const point=add(mot('?',2.5,COL.jaune,{prof:.6}));
 /* ---------- Kolo : l'ordre ---------- */
 const K=add(jetonK(1.25)),cubes=[1,2,3].map((n,i)=>{const g=gr(boite(1.28,1.28,1.28,[COL.corail,COL.jaune,COL.vert][i],.16));const m=mot(''+n,.78,i===2?'#ffffff':COL.encre,{prof:.12});m.position.set(0,-.39,.67);g.add(m);return add(g)});
 const cercle=add(mesh(new T.TorusGeometry(.78,.055,14,64),mat(COL.corail,{emissive:COL.corail,emissiveIntensity:.35})));cercle.rotation.x=Math.PI/2;const tache=new T.Mesh(new T.CircleGeometry(.78,56),new T.MeshBasicMaterial({color:'#ffffff',transparent:true,opacity:.75,depthWrite:false}));tache.rotation.x=-Math.PI/2;tache.renderOrder=1;add(tache);
 const pan=add(enseigne(PROMESSE,3.3,1.5,COL.vert,'#ffffff',{ep:.24}));
 const etin=[...Array(16)].map((_,i)=>add(bille(.09,[COL.corail,COL.jaune,COL.vert,COL.ciel][i%4])));
 /* ---------- la même phrase partout ---------- */
 const affiche=add((()=>{const g=gr(enseigne(PROMESSE,2.7,1.45,COL.vert,'#ffffff',{ep:.16}));for(const s of[-1,1]){const p=caps(.06,1.7,'#2b2e3a');p.position.set(s*.85,-1.4,-.06);g.add(p)}return g})());
 const leSac=add(sac(PROMESSE)),post=add((()=>{const g=enseigne('',1.35,1.7,'#ffffff','#fff',{ep:.09});const a=enseigne(PROMESSE,1.2,1.1,COL.vert,'#ffffff',{ep:.03});a.position.set(0,.18,.06);const c=new T.Shape();c.moveTo(0,-.1);c.bezierCurveTo(-.22,.06,-.12,.2,0,.09);c.bezierCurveTo(.12,.2,.22,.06,0,-.1);const m=mesh(new T.ExtrudeGeometry(c,{depth:.05,bevelEnabled:true,bevelSize:.012,bevelThickness:.012,bevelSegments:3}),COL.corail,-.44,-.62,.05);m.scale.setScalar(1.3);g.add(a,m);g.coeur=m;return g})());
 const badge=((()=>{const g=gr(boite(1.5,.95,.3,'#ffffff',.06));const e=enseigne(PROMESSE,1.3,.74,COL.vert,'#ffffff',{ep:.03});e.position.z=.16;g.add(e);return g})());
 /* ---------- la cliente ---------- */
 const bul=add((()=>{const g=bulle(2.75,1.0);const m=mot('C’est pour moi !',.25,COL.vert,{prof:.06});m.position.set(0,-.11,.13);g.add(m);return g})());
 /* ---------- et vous ? ---------- */
 const tab=add((()=>{const g=enseigne('',3.5,2.25,'#ffffff','#fff',{ep:.16});const a=mot('Votre marque,',.33,COL.encre,{prof:.05}),b=mot('en une phrase :',.33,COL.vert,{prof:.05});a.position.set(0,.55,.1);b.position.set(0,.1,.1);const l=boite(2.7,.035,.03,'#c9ccd8',.01);l.position.set(0,-.66,.1);g.add(a,b,l);g.cur=boite(.05,.4,.05,COL.corail,.02);g.cur.position.set(-1.25,-.41,.11);g.add(g.cur);g.pts=[0,1,2].map(i=>{const b=bille(.075,COL.encre);b.position.set(-1.02+i*.27,-.5,.12);g.add(b);return b});return g})());
 const coms=[[-1.15,3.65,1.5,'#ffffff'],[1.1,4.35,1.3,'#ffe9b8'],[-.85,5.1,1.25,'#ffd3c7'],[1.25,5.75,1.05,'#ffffff'],[-1.35,6.2,.9,'#cfe0ff'],[.25,6.55,.8,'#ffffff']].map(([x,y,s,c],i)=>{const g=bulle(1.35,.78,c);g.pts=[0,1,2].map(k=>{const b=bille(.085,i%2?COL.encre:COL.vert);b.position.set((k-1)*.3,0,.13);g.add(b);return b});g.o=[x,y,s];return add(g)});
 const bout=add((()=>{const g=gr(boite(3.55,1.02,.5,COL.vert,.48));const m=mot('Le lien est ici',.38,'#ffffff',{prof:.08});m.position.set(0,-.14,.26);g.add(m);return g})()),cur=add(curseur());
 /* ---------- bande des gestes, pour le son ---------- */
 son('plouf',.12,.7);son('bloup',.42);for(let i=0;i<5;i++)son('goutte',tVide-.06+i*.045+.3,.7,-.4+.2*i);son('vague',tReg-.12);son('bloup',tAwa-.05,1.1);
 PH.forEach((_,i)=>son('goutte',tPub-.1+i*.13,.8,(i%2?.4:-.4)));son('plouf',tPaie-.02,.7,.4);pcs.forEach((_,i)=>son('micro',tPaie+.2+i*.09,.9,.2));son('courant',tPubl,1,.3);son('vague',tGens-.2);
 son('vague',cD-.1);for(let i=0;i<4;i++){son('plouf',choc(i),.9);son('micro',choc(i)+.1,1,-.4);son('micro',choc(i)+.17,1,.4)}
 son('vague',cE-.05);son('goutte',tBloq,1.2);son('bloup',tProd-.08,1);son('clic',tProd+.3,.8,.3);mur.forEach((m,i)=>son('goutte',m.t+.3,1,m.X/3));son('vague',tPers-.15);
 son('plouf',cF+.16,1.5);son('courant',cF+.2,1.1);[0,1,2].forEach(i=>son('bloup',tOrd-.3+i*.12,1,-.4+.4*i));
 son('vague',cG);for(let i=0;i<8;i++)son('micro',cG+.12+i*.05,.8,(i%2?.5:-.5));son('bloup',tVrai+.02,1.4);son('vague',cH);son('courant',tEns+.1,.9);son('plouf',tProm+.12,1.1);son('goutte',tSeule,1);
 son('vague',cI);[tDi,tPr2,tPart,tMeme].forEach((a,i)=>son('clic',a-.02,1,[0,-.4,.4,-.3][i]));son('courant',tFac+.1,1);
 son('plouf',cJ+.1,.8);son('micro',tLeve,1);son('vague',tLeve-.15);son('bloup',tExa-.05,1.4);son('goutte',tCher,1);son('goutte',tCher+.2,1);
 son('vague',cK);son('bloup',tPhr-.3,1.1);coms.forEach((_,i)=>son('goutte',tCom-.35+i*.11,1,(i%2?.5:-.5)));son('vague',cL);son('plouf',cL+.2,.8);son('clic',tLien+.08,1.7);son('courant',cZ,1.1);son('bloup',cZ+.35,1.2);son('goutte',J.accord,1.2);
 /* ---------- animation ---------- */
 const dans=(t,a,b)=>t>=a&&t<b,pas=(t,k=9.5)=>t*k;
 const v3=new T.Vector3();
 const anime=t=>{
  const visB=t<cD+.35||t>=cI-.0;
  /* boutique */
  B.g.visible=visB;const bJ=tFac+.02;
  if(t<cD+.35){const e=ecrase(t,.12,.22)-1.0*inn(P(t,cD,.3));B.g.position.set(0,0,0);B.g.scale.set(1-e*.4*(t<1?1:0),Math.max(.001,1+e),1);B.auvent.scale.set(1,1,Math.max(.02,back(P(t,.1,.4),2.2)));B.enseigne.visible=true;nouv.visible=false;B.enseigne.position.y=2.62+chute(t,.1,3.2,.3);B.enseigne.rotation.z=.12*Math.exp(-3*Math.max(0,t-.42))*Math.sin(11*Math.max(0,t-.42));B.robes.forEach((r,i)=>{const s=back(P(t,-.4+i*.05,.35),2.4);r.scale.set(.88*s,.9*s,.5*s);r.rotation.y=.25*Math.sin(t*2+i)});B.porte.rotation.y=-1.55*back(P(t,tReg-.16,.35),1.4)+(t<tReg?-.16*Math.sin(t*3)**2:0)}
  else if(visB){const s=vie(t,bJ,cL-.05,.5,.25),e=ecrase(t,bJ+.28,.18);B.g.scale.set(s*(1-e*.4),Math.max(.001,s*(1+e)),s);B.g.visible=s>.002;B.g.position.set(0,0,t>=cK?-2.2:0);B.auvent.scale.set(1,1,1);B.enseigne.visible=false;nouv.visible=true;nouv.position.set(0,2.66+chute(t,bJ+.22,2.6,.24),.06);nouv.rotation.z=0;nouv.scale.setScalar(1+.05*Math.max(0,Math.sin((t-tLeve)*7))*(dans(t,tLeve,tDitE+.4)?1:0));B.robes.forEach((r,i)=>{r.scale.set(.88,.9,.5);r.rotation.y=.25*Math.sin(t*2+i)});B.porte.rotation.y=-1.5*back(P(t,tDitE,.4),1.3)}
  /* VIDE ? */
  VIDE.visible=dans(t,tVide-.12,tReg+.5);VIDE.position.set(0,.02,3.1);VIDE.L.forEach((l,i)=>{const a=tVide-.1+i*.045,u=Math.max(0,t-(tReg-.12)),s=(i-2)*1.0;l.position.set(l.x0+u*s*7,chute(t,a,8,.3)+u*(9+3*alea(i))-u*u*13,u*(3+i));l.rotation.set(u*6*(alea(i)-.3),u*5*(i-2)*.5,-u*3*s+(t<a+.3?.5*(1-P(t,a,.3)):0));l.scale.set(1,1+ecrase(t,a+.3,.35),1)});
  /* Awa */
  const A=awa;let ps={},hum=1,ouv=0,cli_=0;A.g.visible=true;cli_=[1.3,3.4,5.1,8.2,11.4,14.6,18,21.3,25,28.4,31,34.2,37.7].some(b=>t>b&&t<b+.12)?1:0;
  const parle=(Math.sin(t*19)*.5+.5);
  if(t<cD){const u=P(t,tReg-.04,.5),s=t<tReg-.04?0:1;const[x,y,z]=parab([1.05,.1,.2],[.15,0,3],1.15,io(u));met(A.g,x,y,z,s*mix(.55,1,out(u)));const sa=1-P(t,tPub-.1,.25);
   if(t<tPub-.1)ps={g:.35,d:2.55+.35*Math.sin(t*13),d2:.35,ec:ecrase(t,tReg+.46,.22),tz:.09*Math.sin(t*6)},ouv=.5;
   else if(t<tPaie-.05){const k=Math.abs(Math.sin((t-tPub)*12.1));ps={g:.5,d:.5,ax:-1.3-1.2*k,dx:-1.3-1.2*k,saut:.13*k,ty:.3*Math.sin((t-tPub)*6),tx:-.15};ouv=.4*k}
   else if(t<tGens-.15){const k=Math.abs(Math.sin((t-tPaie)*15));ps={g:.3,d:1.1,dx:-1.1-.5*k,d2:.5,ty:.55,saut:.05*k};ouv=.2}
   else{const u=P(t,tGens+.15,1.1);ps={g:mix(2.5+.3*Math.sin(t*15),.12,io(u)),d:mix(2.5-.3*Math.sin(t*15),.12,io(u)),ty:.75*Math.sin((t-tGens)*4.4),tx:mix(-.05,.2,io(u)),saut:.18*Math.abs(Math.sin(t*8.5))*(1-io(u)),ec:-.03*u};hum=mix(1,-1,io(u));ouv=.6*(1-u)}
   if(t>tGens-.2){const g=smash(P(t,tGens-.2,.4));A.g.position.set(.15-.05*g,.95*g,mix(3,1.0,g))}}
  else if(t<cE){const y=haut(t),n=tB.filter((_,i)=>t>choc(i)).length,l=n?choc(n-1):-9;met(A.g,0,y,0,1,0);const air=tB.some((b,i)=>t>b-.05&&t<choc(i));ps={g:air?2.2:mix(.9,.35,P(t,l,.4)),d:air?2.2:mix(.9,.35,P(t,l,.4)),ec:ecrase(t,l,.34)+(air?.1:0),tx:air?-.2:.12+.05*n,tz:.06*Math.sin(t*9)};hum=-.25-.25*n;ouv=air?.9:0}
  else if(t<cG){const v=t<tCest?1:1;met(A.g,t<cF?1.35:mix(1.35,0,smash(P(t,cF+.35,.4))),0,t<cF?-.6:mix(-.6,-1.2,P(t,cF+.35,.4)),(t<tCest-.1?out(P(t,cE+.12,.3)):1)*(1-inn(P(t,cG-.05,.16))),t<cF?-.25:0);
   if(t<cF){ps={g:.5,d:.4,dx:t<tCest?-1.5:-.4,ty:-.35,tx:t>tMonde?.2:0};hum=t<tCest?.6:-.7}else{const k=Math.abs(Math.sin((t-cF)*9));ps={g:2.3,d:2.3,saut:.22*k,tx:-.1};ouv=.8}}
  else if(t<cH)A.g.visible=false;
  else if(t<cJ){const s=vie(t,tProm+.02,1e9,.35),k=ecrase(t,tProm+.3,.2),fi=smash(P(t,tFac,.4));met(A.g,mix(0,1.35,fi),0,mix(0,2.35,fi),s);ps=t<tFac?{g:2.65,d:2.65,ec:k,saut:.12*Math.abs(Math.sin((t-tProm)*8))+.5*Math.sin(P(t,tSeule-.02,.42)*Math.PI)+.42*Math.sin(P(t,tMeme-.03,.3)*Math.PI),tz:.07*Math.sin(t*8)}:{g:.4,d:2.4+.3*Math.sin(t*12),saut:.1*Math.abs(Math.sin(t*9))};ouv=.5}
  else if(t<cK){met(A.g,1.55,0,1.15,1,-.35);const e=t>tDitE;ps=e?{g:1.3+.12*Math.sin(t*9),d:1.3-.12*Math.sin(t*9),saut:.1*Math.abs(Math.sin(t*9)),ty:-.3}:{g:.15,d:2.4+.35*Math.sin(t*11),ty:-.5};ouv=e?.7:.2}
  else{const s=1,ln=smash(P(t,cL,.4));const m=smash(P(t,cK-.02,.4));met(A.g,mix(mix(1.55,.95,m),0,ln),0,mix(mix(1.15,3.4,m),1.35,ln),s,mix(-.35,-.12,m));const v=dans(t,cK,tVous+.45);
   ps=t>cL?{g:2.55,d:2.55,saut:.1*Math.abs(Math.sin(t*9)),ec:-.08*Math.sin(P(t,tLien+.05,.3)*Math.PI)}:v?{g:.3,d:.35,dx:-1.62-.12*Math.sin(t*14),ax:0,ec:ecrase(t,tVous,.12)}:dans(t,tEcr-.1,tSi-.1)?{g:2.4+.25*Math.sin(t*12),d:2.4-.25*Math.sin(t*12),saut:.14*Math.abs(Math.sin(t*9))}:t>=tSi-.1?{g:.2,d:2.75,d2:1.15+.25*Math.sin(t*16),tz:.2,tx:-.12}:{g:.2,d:.3,ax:-2.1,ga2:.15,ty:-.5,tx:-.1};ouv=t<tSi?.45*parle:.05;hum=t<tSi||t>cL?1:.3;if(t>cL)ouv=.6}
  A.pose(ps);A.visage(hum,ouv,cli_);
  const cs=vie(t,tGens-.3,cD-.05,.3,.2);met(caisse,.1,0,1.0,cs);
  /* publications */
  cartes.forEach((c,i)=>{const a=tPub-.12+i*.13,u=P(t,a,.55),ch=Math.max(0,t-(tGens+.05+i*.07));const an=i/7*Math.PI*2+t*.75-.6,R=1.3,cx=.1+Math.sin(an)*R,cy=3.95+Math.cos(an)*1.35,cz=2.6+.5*Math.sin(an*2);
   const[x,y,z]=parab([.15,1.4,3.2],[cx,cy,cz],.8,out(u));place(c,[x,y-ch*ch*7,z],t<a||t>cD+.1?0:mix(.15,.8,back(u,2))*(1-P(t,cD-.1,.2)));if(c.position.y<.12&&ch>0)c.position.y=.12+i*.02,c.rotation.set(-1.5,0,i);else c.rotation.set(ch*2.2,.35*Math.sin(an),(1-u)*-3+.12*Math.sin(t*3+i)+ch*1.5)});
  /* mégaphone et pièces */
  const mA=tPaie-.18,mE=cE+.0;let ms=0;
  if(t<cD+.2){ms=vie(t,mA,cD-.05,.4,.18);const tir=dans(t,tPubl-.02,cD)?Math.abs(Math.sin((t-tPubl)*13))*Math.exp(-(t-tPubl)*.8):0,g=smash(P(t,tGens-.2,.4));met(meg,mix(1.45,1.5,g),mix(1.85,2.1,g)+chute(t,mA,3,.28),mix(3.3,1.0,g),ms*mix(.92,.75,g)*(1+.1*tir),-.75);meg.rotation.z=.18+.12*tir}
  else if(dans(t,tCest-.1,tPers+.1)){ms=vie(t,tCest-.05,tMonde+.35,.35,.2);const tir=Math.abs(Math.sin((t-tDit)*16));met(meg,-1.55,5.35,1.7,ms*1.35*(1+(t>tDit-.1?.09*tir:0)),.12);meg.rotation.z=-1.02+.07*tir}
  else meg.visible=false;
  ond.children.forEach((o,i)=>{const a=tPubl+i*.13,u=P(t,a,.75);const v=u>0&&u<1&&t<cD;o.visible=v;if(v){const d=mix(.7,3.6,u);o.position.set(1.75-Math.sin(.75-1.57)*-d*.02+Math.cos(.75)*d,1.95+d*.18,3.3+Math.sin(.75)*d);o.rotation.set(0,Math.PI/2+.75-Math.PI,0);o.rotation.y=Math.PI/2-.75;o.scale.setScalar(mix(.5,2,u));o.material.opacity=.95*(1-u)}});
  pcs.forEach((p,i)=>{const a=tPaie+.02+i*.09,u=P(t,a,.42);const[x,y,z]=parab([.35,1.15,3.35],[1.3,2.05,3.4],1.15,u);place(p,[x,y,z],u<=0||u>=1?0:Math.min(1,u*6)*(1-P(u,.88,.12)));p.rotation.set(1.2+u*11,0,u*3)});
  /* les passants */
  foule.forEach((p,i)=>{let s=0;const k=i%2?1:-1;
   if(dans(t,tGens-.45,cD+.25)&&i<11){const v=2.5+alea(i)*1.1,z=[2.6,3.3,4.1,4.9,2.2][i%5]+alea(i+3)*.3,x=-k*(2.6+(i*1.37)%6.8)+k*v*(t-tGens+.55);met(p.g,x,0,z,1-inn(P(t,cD,.2)),k*1.57);p.pose({ph:pas(t,10+alea(i)*2)+i,am:1,ty:-k*.1});p.visage(-.1);p.couleur(0);return}
   if(dans(t,tPers-.45,cF+.35)&&i<5){const j=i-2,a=tPers-.35+Math.abs(j)*.07,q=P(t,tConc+.02,.8),kk=j<0||j===0&&0?-1:1;const u=Math.max(0,t-cF-.12);met(p.g,j*1.02+kk*q*q*1.3+u*j*9,chute(t,a,5,.26)+u*5-u*u*9,3.1-Math.abs(j)*.22,1,q>0?kk*1.3*out(q*2):0);const non=Math.sin((t-tPers)*13)*.45;p.pose({ph:pas(t),am:q>0?1:0,ty:q>0?0:non,g:.55,d:.55,ga2:.5,d2:.5,ec:ecrase(t,a+.26,.25)});p.visage(-.5);p.couleur(0);return}
   if(t>=cJ-.05&&t<cK+.3){if(i<8){const j=i,v=2.1+alea(i)*.7,z=[2.7,1.9,3,2.2,2.9,1.8,2.5,2.0][j],x0=-k*(1.6+j*1.05);const ar=j<4?tCher-.1+j*.09:1e9,te=Math.min(t,ar),x=x0+k*v*(te-cJ);met(p.g,x,0,z,1-inn(P(t,cK,.25)),t>ar?mix(k*1.57,Math.PI*k*.93,out(P(t,ar,.35))):k*1.57);const c=P(t,ar,.35);p.couleur(c);p.pose({ph:pas(t,10)+i,am:t>ar?0:1,g:.15+c*.9,d:.15+c*.9,saut:c*.2*Math.abs(Math.sin((t-ar)*9))});p.visage(c?1:0,c*.6);return}}
   p.g.visible=false});
  /* la pile */
  const yA=haut(t),nb=yA/EP;pile.forEach((p,i)=>{let s=0;const j=14-i;if(dans(t,cD-.05,cE+.2)){const a=cD-.02+i*.018;let q=-1;for(let k=0;k<4;k++)if(i>=HT[k+1]&&i<HT[k])q=k;const u=q>=0?t-(tB[q]-.05)-(HT[q]-1-i)*.012:-1;if(u>0){const d=(i%2?1:-1)*(5+3*alea(i)),z=2+4*alea(i+7);place(p,[d*u,Math.max(.1,(i+.5)*EP+u*(3+3*alea(i+2))-u*u*11),z*u],u>1.3?0:1);p.rotation.set(u*(6+i),0,u*7*(i%2?-1:1))}else{const e=chute(t,a,6-i*.1,.26);place(p,[.05*Math.sin(i*2.1),(i+.5)*EP+e,.05*Math.cos(i*1.7)],(1-inn(P(t,cE,.16))));p.rotation.set(0,i*.7,0)}}else p.visible=false});
  etiq.forEach((e,i)=>{const a=i?tB[i-1]-.02:cD+.08,b=i<4?tB[i]-.05:cE;e.visible=dans(t,a,b+.55)&&t<cE+.12;if(!e.visible)return;const u=Math.max(0,t-b),y=mix(haut(t),haut(t),1)+2.55;const yo=i<4&&t>b?haut(b)+2.55:y;e.position.set(0,yo+(i?chute(t,a,3.5,.2):chute(t,a,5,.26))-u*u*16+(u>0?u*2:0),.25+u*4);e.rotation.set(u*4,0,u*(i%2?2.4:-2.4)+.03*Math.sin(t*5));const k=(i===4?1:1)*(1-.06*i*(i<4?1:0));e.scale.set(k,k*(1+ecrase(t,a+.2,.3)),k)});
  /* le produit */
  const pr=vie(t,tProd-.42,tDit-.1,.4,.2);met(socle,0,0,0,pr);met(vedette,0,.28+chute(t,tProd-.36,4,.26),0,t<tProd-.36?0:pr*1.55,t*2.4);met(coche,.98,2.6,.75,vie(t,tProd+.08,tDit-.12,.35,.16)*1.15);coche.rotation.z=.15*Math.sin(t*7);
  point.visible=dans(t,cE,tProd-.3);point.position.set(0,1.1+chute(t,cE+.02,7,.26),.4);point.rotation.y=mix(-2.6,.12,out(P(t,cE,.55)))+4*inn(P(t,tProd-.55,.25));point.scale.setScalar(Math.max(.001,(1-inn(P(t,tProd-.55,.25)))));point.L[0].scale.y=1+ecrase(t,cE+.28,.25);
  /* le mur */
  mur.forEach((m,i)=>{m.visible=false;const a=m.t;
   if(dans(t,a,cF+.95)){m.visible=true;const u=P(t,a,.32),x=Math.max(0,t-(cF+.13));const p0=[-.75,4.75,2.2];let X=mix(p0[0],m.X,u),Y=mix(p0[1],m.Y,u*u)+1.1*4*u*(1-u)*.5,Z=mix(p0[2],1.1,u);const dx=(alea(i)-.5)*5+m.X*3.6,dz=5+8*alea(i+11),dy=3.5+5*alea(i+5);m.position.set(X+dx*x,Y+dy*x-x*x*12,Z+dz*x);m.rotation.set((1-u)*3+x*(6*alea(i)-1),(1-u)*2+x*5*(alea(i+4)-.5),(1-u)*(i%2?2:-2)+x*6*(alea(i+8)-.5));const e=ecrase(t,a+.32,.2);m.scale.set(mix(.25,1,out(u))*(1-e*.4),mix(.25,1,out(u))*(1+e),1);return}
   if(dans(t,cH,tProm+.35)){const u=P(t,cH,.35),c=inn(P(t,tProm-.32,.34)),an=i/10*6.283+(t-cH)*(2.2+c*6),R=mix(1.75,.02,c)*mix(.2,1,out(u));m.visible=c<1;m.position.set(Math.sin(an)*R*.72,2.75+Math.cos(an)*R*1.05,Math.sin(an*2)*.7*(1-c));m.rotation.set(.3*Math.sin(t*4+i),.4*Math.cos(an),.35*Math.sin(an+t));m.scale.setScalar(Math.max(.001,mix(.2,.62,back(u,1.6))*(1-c*.75)))}});
  /* le jeton Kolo, puis 1 2 3 */
  const kv=dans(t,cF-.1,tOrd-.05);K.visible=kv;if(kv){const u=P(t,cF-.1,.26),o=inn(P(t,tOrd-.4,.28));K.position.set(0,mix(9,2.35,u*u),mix(4.5,1.3,u)+.6*Math.sin(P(t,cF+.16,.5)*Math.PI));K.rotation.set(0,(1-P(t,cF-.1,.26))*-9.4+.25*Math.sin((t-cF)*6)*P(t,cF+.16,.2)+o*6,0);K.scale.setScalar((1+.35*Math.sin(P(t,cF+.16,.3)*Math.PI))*Math.max(.001,1-o))}
  cubes.forEach((c,i)=>{const a=tOrd-.42+i*.12;c.visible=dans(t,a,cG+.4);if(!c.visible)return;const f=smash(P(t,cG-.1,.42)),y=chute(t,a,6,.26);c.position.set((i-1)*1.42,.64+y+(i?-2.4*f:1.2*f),1.2+(i?0:2.2*f));c.rotation.set(0,mix(-1.5,0,out(P(t,a,.5)))+(i?0:f*1.6),0);const e=ecrase(t,a+.26,.3);c.scale.set(1-e*.4,1+e,1-e*.4).multiplyScalar(Math.max(.001,1-inn(P(t,cG+.1,.2))))});
  /* la foule et le bon client */
  const g0=cG+.02,vG=dans(t,g0,cH+.25),cho=P(t,tVrai-.02,.3);
  grille.forEach((p,i)=>{if(!vG||i===elu){p.g.visible=false;return}const d=Math.hypot(p.gx,p.gz),a=g0+d*.055,s=vie(t,a,tVrai+.1+Math.hypot(p.gx-ex,p.gz-ez)*.035,.36,.28);met(p.g,p.gx,0,p.gz,s,Math.sin(i*7)*.5);const r=Math.sin(t*3.2+i*1.9);p.pose({ty:.5*r,tz:.06*r,g:.15,d:.15,ec:ecrase(t,a+.2,.15)});p.visage(0)});
  const L=[[cG+.1,-1.7,-3],[mix(cG,tVrai,.33),1.9,-1.4],[mix(cG,tVrai,.55),-1.5,1.6],[mix(cG,tVrai,.76),1.7,2.7],[tVrai-.05,ex,ez]];let lx=L[0][1],lz=L[0][2];for(let i=1;i<L.length;i++){const d=L[i][0]-L[i-1][0],q=io(P(t,L[i][0]-d*.72,d*.72));lx=mix(lx,L[i][1],q);lz=mix(lz,L[i][2],q)}
  const cv=dans(t,cG+.2,cH+.1);cercle.visible=tache.visible=cv;const cr=mix(1,.86,out(cho))*(1-inn(P(t,cH-.05,.15)))*out(P(t,cG+.2,.25));cercle.position.set(lx,.06,lz);cercle.scale.setScalar(Math.max(.001,cr*(1+.05*Math.sin(t*14))));tache.position.set(lx,.012,lz);tache.scale.setScalar(Math.max(.001,cr));
  /* la cliente */
  if(vG){const s=vie(t,g0+.05,cH,.36,.2);met(cli.g,ex,0,ez,s,0);cli.couleur(cho);const k=Math.abs(Math.sin((t-tVrai)*9));cli.pose(cho?{g:.4,d:2.5+.3*Math.sin(t*13),d2:.3,saut:.28*k,ec:-.05*(1-k)}:{ty:.4*Math.sin(t*3),g:.15,d:.15});cli.visage(cho?1:0,cho*.7*k)}
  else if(t>=cJ-.05&&t<cK+.3){cli.couleur(1);const x0=-3.6,x1=-.35,aA=tLeve-.12,u=P(t,cJ-.05,aA-cJ+.05),va=t>tCher-.05,q=io(P(t,tCher+.02,.55));const tour_=out(P(t,aA,.3));met(cli.g,mix(x0,x1,u)+q*1.2,0,mix(3.6,3.6,u)-q*2.6,1-inn(P(t,cK,.25)),mix(1.57,t<tExa?.15:.35,tour_)+q*2.3);
   const j=Math.max(0,Math.sin((t-tExa)*8.5));cli.pose(u<1?{ph:pas(t,10.5),am:1}:t<tDitE-.05?{tx:-.42*tour_,ty:.1,g:.2,d:.2,ec:ecrase(t,tLeve,.12)}:t<tExa-.08?{tx:-.1,g:.2,dx:-2.2,d:.05,d2:-.5,tz:.13}:va?{ph:pas(t,13),am:1.15}:{g:2.4,d:2.4,saut:.42*Math.abs(Math.sin((t-tExa)*8.5)),tx:-.12});cli.visage(u<1?.2:1,u<1?0:t<tDitE?.85:t<tExa?0:.8,0)}
  else cli.g.visible=false;
  const bs=vie(t,tExa-.12,tCher+.45,.36,.18);met(bul,.12,3.15+.06*Math.sin(t*4),3.7,bs,-.08);bul.rotation.z=.05*Math.sin(t*5);
  /* la promesse */
  const pI=smash(P(t,cI+.02,.42)),pf=smash(P(t,tFac,.38)),ps_=dans(t,tProm-.02,tFac+.4)?back(P(t,tProm-.02,.36),2.6):0;place(pan,[0,mix(2.68,2.68,pI)+(.12*Math.abs(Math.sin((t-tProm)*8))+.5*Math.sin(P(t,tSeule-.02,.42)*Math.PI)+.42*Math.sin(P(t,tMeme-.03,.3)*Math.PI))*(t<tFac?1:0),mix(.28,.28,pI)-pf*.4],ps_*(1-pf));pan.rotation.set(0,(1-out(P(t,tProm-.02,.5)))*3.2,.03*Math.sin(t*7));
  etin.forEach((e,i)=>{const src=t<tSeule+.05?tProm+.02:t<tSeule+1?tSeule+.06:t<tFac+1?tFac+.12:tExa,u=P(t,src,.75);const an=i/16*6.283+.2,R=out(u)*(2.1+1.2*alea(i));const c=t<tSeule+1?[0,2.6,.4]:t<tFac+1?[0,2,1]:[-.3,2.1,3.2];place(e,[c[0]+Math.cos(an)*R,c[1]+Math.sin(an)*R*1.1-u*u*.9,c[2]+.4],u<=0||u>=1?0:(1-u)*1.3)});
  const SM=t=>.42*Math.sin(P(t,tMeme-.03,.3)*Math.PI),TI=[tDi-.06,tPr2-.06,tPart-.08,tMeme-.08],it=[[affiche,0,5.0,-.9,1.0,0],[leSac,-1.62,1.0,1.15,1.02,.3],[post,1.62,1.25,1.1,1.0,-.28]];it.forEach(([o,x,y,z,k,ry],i)=>{const a=TI[i],s=t<a||t>tFac+.45?0:back(P(t,a,.3),2.6),f=smash(P(t,tFac+.02,.4));place(o,[mix(x,0,f),mix(y,2.4,f)+SM(t)+.05*Math.sin(t*4+i),mix(z,.4,f)+ (1-out(P(t,a,.28)))*4],s*k*(1-f));o.rotation.set((1-out(P(t,a,.3)))*-.8,ry+f*3,(1-out(P(t,a,.3)))*(i%2?.8:-.8)+.03*Math.sin(t*5+i))});post.coeur.scale.setScalar(1.3*(1+.18*Math.max(0,Math.sin(t*12))));
  /* et vous ? */
  const ts=vie(t,tPhr-.95,cL-.02,.42,.2);met(tab,0,3.05+.04*Math.sin(t*3),1.5,ts,.05);tab.rotation.z=.02*Math.sin(t*2.6);tab.cur.visible=(t*2.2%1)<.6;const np=t<tLaq?0:t<tEcr?Math.floor((t-tLaq)*7)%4:t<tSi?3:Math.max(0,3-Math.floor((t-tSi)*7));tab.pts.forEach((b,i)=>b.visible=i<np);tab.cur.position.x=-1.25+np*.27;
  coms.forEach((g,i)=>{const a=tCom-.42+i*.11,[x,y,s]=g.o,u=out(P(t,a,.6));place(g,[x,mix(1.2,y,u)+.07*Math.sin(t*3+i),mix(5,2.2,u)],vie(t,a,tSi-.1+i*.05,.4,.22)*s);g.rotation.set(0,x>0?-.22:.2,.05*Math.sin(t*4+i));g.pts.forEach((b,k)=>b.position.y=.1*Math.max(0,Math.sin(t*11-k*.9)))});
  /* le lien */
  const lc=tLien+.08,app=Math.sin(P(t,lc-.05,.22)*Math.PI),bo=t<cL?0:back(P(t,cL,.42),1.9);place(bout,[0,2.75+.1*Math.abs(Math.sin(t*9))+(1-out(P(t,cL,.4)))*4,1.4-.28*app],bo);bout.rotation.set(-.06,mix(-.8,-.1,out(P(t,cL,.7)))+.05*Math.sin(t*3),0);const cu=io(P(t,cL+.05,lc-cL-.08));cur.visible=t>cL+.02;cur.position.set(mix(2.9,.75,cu),mix(-.6,2.62,cu),mix(5,2.15,cu)-.3*app);cur.scale.setScalar(1.05-.12*app);cur.rotation.set(-.1,-.25,.12);
 };
 /* ---------- écran de fin ---------- */
 let F=null;const dessus=(t,e)=>{if(!F){e.innerHTML='<div class="l"><i><svg viewBox="435 150 330 330"><circle cx="600" cy="315" r="165" fill="#1b1d23"/><g fill="none" stroke="#fff" stroke-width="26" stroke-linecap="round" stroke-linejoin="round"><path d="M541 193V380"/><path d="M645 190L553 278"/><path d="M553 300L643 378"/></g></svg></i><span>Kolo</span></div><h2><div>Votre marque,</div><div><em>en une phrase.</em></div></h2><div class="c">Cliquez sur le lien</div><p>kolobrandstudio.com<br>WhatsApp : +225 07 49 62 32 33</p>';F=[e.querySelector('i'),e.querySelector('.l span'),...e.querySelectorAll('h2 div'),e.querySelector('.c'),e.querySelector('p')]}
  const u=smash(P(t,cZ,.55));e.style.clipPath=`circle(${u*1500}px at 50% 45%)`;e.style.visibility=u?'visible':'hidden';if(!u)return;
  F[0].style.transform=`translateX(${mix(190,0,smash(P(t,cZ+.45,.5)))}px) rotate(${mix(-220,0,out(P(t,cZ+.12,.8)))}deg) scale(${back(P(t,cZ+.12,.45),2.2)})`;F[1].style.clipPath=`inset(-20% ${mix(100,-14,out(P(t,cZ+.55,.5)))}% -20% 0)`;F[1].style.transform=`translateX(${mix(-90,0,out(P(t,cZ+.5,.55)))}px)`;
  [2,3].forEach(i=>{const p=out(P(t,cZ+.75+(i-2)*.12,.6));F[i].style.opacity=cl(p*1.6);F[i].style.transform=`translateY(${(1-p)*70}px)`});const b=back(P(t,cZ+1.05,.42),2.2);F[4].style.transform=`translateX(-50%) scale(${Math.max(0,b)*(1+.035*Math.max(0,Math.sin((t-cZ-1.6)*5))*(t>cZ+1.6&&t<cZ+2.9?1:0))})`;const p=out(P(t,cZ+1.25,.6));F[5].style.opacity=p;F[5].style.transform=`translateY(${(1-p)*40}px)`};
 /* ---------- caméra ---------- */
 const cam=[
  [-1,0,{p:[-.68,1.35,3.0],r:[-.68,1.1,0],f:34,d:[0,0,-.1]}],
  [.1,.6,{p:[1.9,2.7,14.8],r:[0,1.45,.6],f:32,d:[-.55,.05,-.35]}],
  [tVide-.12,.42,{p:[-1.6,1.2,15.2],r:[0,1.6,2],f:32,d:[.4,.1,-.4],z:-.03}],
  [tReg-.1,.42,{p:[.75,1.6,9.4],r:[.15,1.3,3],f:30,d:[-.5,.05,-.3],z:.03}],
  [tPub-.14,.44,{p:[-1.2,2.6,16.4],r:[.1,2.55,2.6],f:32,d:[.9,.1,-.3],z:-.02}],
  [tPaie-.12,.42,{p:[2.9,2.2,12.2],r:[.72,1.55,3.1],f:31,d:[-.7,.1,-.4],z:.045}],
  [tPubl-.04,.4,{p:[4.4,1.7,11.4],r:[1.15,1.75,3.2],f:32,d:[.3,0,.5],z:-.05}],
  [tGens-.2,.46,{p:[-2.0,3.0,16],r:[0,1.6,1.5],f:32,d:[2.0,0,-.7],dr:[.15,0,0]}],
  [cD-.06,.46,{p:[-1.2,5.6,14.5],r:[0,3.9,0],f:32,d:[.7,0,-.3],suit:(t,v)=>{const h=haut(t);return{...v,p:[v.p[0],h+1.8,mix(12.2,15.4,h/4.05)],r:[0,h+1.25,0]}}}],
  [cE-.05,.44,{p:[.9,1.9,12.6],r:[.25,1.9,.2],f:30,d:[-.9,.1,-.7],z:.04}],
  [tProd-.42,.44,{p:[-1.4,2.0,11],r:[.35,1.5,0],f:31,d:[1.1,.2,-.2],z:-.02}],
  [tCest-.02,.44,{p:[1.2,3.4,19],r:[0,2.5,.8],f:32,d:[-.7,0,-.2]}],
  [tPers-.3,.46,{p:[-1.2,2.1,18.4],r:[0,2.1,2],f:32,d:[.6,.1,-.6],z:.02}],
  [cF-.12,.34,{p:[0,2.4,17.4],r:[0,2.2,1.2],f:36,d:[0,.1,-.8]}],
  [tOrd-.42,.44,{p:[1.4,3.0,16.2],r:[0,1.2,1.2],f:32,d:[-1.0,0,-.4],z:-.02}],
  [cG-.06,.5,{p:[.4,15.6,6.4],r:[0,-.2,.55],f:32,d:[-.2,-.9,-.3],z:.05}],
  [tVrai-.02,.46,{p:[ex+.8,5.4,ez+7.4],r:[ex,.88,ez],f:31,d:[-.6,0,-.4]}],
  [cH-.06,.44,{p:[-1.0,2.8,15.4],r:[0,2.4,0],f:32,d:[.6,0,-.5],z:-.03}],
  [tProm-.04,.4,{p:[.9,2.0,13.4],r:[0,1.75,0],f:31,d:[-.5,.1,-.3],z:.02}],
  [tSeule-.08,.42,{p:[-1.5,1.1,11.6],r:[0,1.95,0],f:33,d:[.9,.1,-.3],z:-.04}],
  [cI-.04,.5,{p:[-.9,3.2,18.4],r:[0,2.65,.3],f:32,d:[.7,0,-.5]}],
  [tFac-.02,.46,{p:[1.6,2.3,15],r:[0,1.6,1],f:32,d:[-.5,0,-.3]}],
  [cJ-.02,.46,{p:[-2.4,2.0,15],r:[-.45,1.45,2],f:32,d:[.9,0,-.4]}],
  [tLeve-.16,.4,{p:[-1.15,.95,8.1],r:[-.32,1.42,3.4],f:32,d:[.35,-.06,-.35],z:-.04}],
  [tExa-.14,.42,{p:[1.0,1.9,13],r:[.1,1.95,3.0],f:32,d:[-.4,0,-.2],z:.03}],
  [tCher-.08,.46,{p:[-1.5,2.8,16],r:[0,1.75,1.5],f:32,d:[.7,.1,-.5]}],
  [cK-.02,.44,{p:[.6,1.7,10.2],r:[.75,1.35,3.4],f:31,d:[-.3,0,-.3],z:.03}],
  [tPhr-.95,.46,{p:[-.9,2.3,15.4],r:[0,2.0,2],f:32,d:[.7,0,-.4]}],
  [tCom-.45,.46,{p:[.7,3.6,18.6],r:[0,3.1,2],f:32,d:[-.4,0,-.3]}],
  [tSi-.12,.44,{p:[-.6,2.2,14.8],r:[.05,2.0,2.4],f:32,d:[.5,0,-.4],z:-.02}],
  [cL,.44,{p:[1.4,2.5,15.2],r:[0,1.8,1.4],f:32,d:[-.4,0,-.4]}],
  [tLien-.3,.4,{p:[.5,2.7,13.2],r:[.1,2.15,1.4],f:32,d:[0,0,-.3],z:.03}]];
 const chocs=[[.12,.1],[tVide+.2,.09],[tPaie+.1,.06],...[0,1,2,3].map(i=>[choc(i),.13]),[cE+.28,.09],...mur.map(m=>[m.t+.32,.035]),[cF+.15,.3],[tOrd,.05],[tProm+.02,.1],[tFac+.3,.08],[tLien+.1,.05]];
 return{anime,camera:cam,chocs,sons:S,dessus,muet:cZ+.5,fonds:[[0,COL.rose],[tPub-.1,COL.bleu,.15,3],[tGens-.2,'#e6e7ec',0,2],[cD,COL.creme,0,0],[cE,'#262932',0,0],[cF+.13,COL.menthe,0,1.2,.6],[cG,COL.rose,0,0],[cH,COL.bleu,0,0],[tProm-.02,'#ffe3a6',0,0,.55],[tFac+.05,COL.rose,0,0],[cK,COL.creme,1.3,3.4],[tCom-.42,COL.bleu,0,2],[cL,COL.menthe,0,1.4]]};
};
