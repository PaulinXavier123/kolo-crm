const PH=M+'ph/',post=(img,j,sp)=>`<div class="post"><div class="h"><i>V</i><div>Votre marque<small>${sp?'Sponsorisé':j}</small></div></div><img src="${PH+img}"><div class="b">${ic('coeur',27)}${ic('bulle',27)}${ic('envoi',27)}</div></div>`;
const ct=(cl,x,img,n,s,p,plus='')=>`<div class="ct ${cl}" style="left:${x}px" ${plus}><img src="${PH+img}"><h4>${n}</h4><p>${s}</p><b>${p}</b></div>`;
const vis=['commerce','startup','resto','event','immo','sante'],dit=['Pas cher !','Haut de gamme','Pour tous','Unique !','Moderne','Tradition'],t6=i=>w(1,3,2)+.12+i*.2;
const q3=(n,img,t,pos='50% 30%')=>`<div class="qst"><img src="${img}" style="object-position:${pos}"><b>${n}</b><p>${t}</p></div>`;
const TC=window.TC=w(2,1,2)+.16;const K0=w(6,4)-.12;
window.FILM={
 adresse:'Kolo Brand Studio',
 fonds:['#17181c','#f1e5e9','#e4e8f6','#dcebe4','#f1e5e9','#17181c','#e4e8f6',[K0-.2,'#f8f9fe']],
 tel:{vu:[[0,C[1]-.38,1]],html:`<div class="ent">Votre page</div><div id="feed">${post('1441986300917.jpg','Lundi')}${post('1556761175.jpg','Mardi')}${post('1517248135467.jpg','Mercredi')}${post('13.jpg','Jeudi')}${post('1441986300917.jpg','',1)}${post('1552664730.jpg','Samedi')}</div>
  <div id="msg" data-a="feuille" data-t="w(0,3)-.1" data-d=".55"><div class="t">Messages</div><div id="msg0"><b data-a="pop" data-t="w(0,3,2)-.08">0</b><span data-a="monte" data-t="w(0,4)">nouveau message</span></div></div>`},
 ordi:[[C[1]-.42,null]],
 ecrans:[
  {id:'marque',html:`<div class="c lgm" id="lg"><svg width="330" height="330" viewBox="0 0 100 100"><path d="M50 4 92 28v44L50 96 8 72V28z" fill="#17181c"/><path d="M50 27 71 39v22L50 73 29 61V39z" fill="#f8f9fe"/></svg></div><div class="c ok" data-a="pop" data-t="w(1,2,1)-.1">${ic('check',92,'#fff',2.600)}</div><div class="c dit">Votre message&nbsp;:</div><div class="c slo" id="slo">Votre logo.</div>`},
  {id:'prix',t:C[2]-.42,html:`<div class="c hd">Trois offres</div><div class="c tri"><i data-a="allume" data-t="-1" data-x="TC" id="tq">Avis</i><i data-a="allume" data-t="TC" data-muet id="tp">Prix</i></div><div class="c cts" id="cts">
   <div data-a="bouge" data-t="TC+.04" data-dx="900" data-d=".5" style="position:absolute;z-index:3">${ct('v',0,'1441986300917.jpg','Vous','Une offre solide.','15 000 F')}</div>
   <div data-a="bouge" data-t="TC+.04" data-dx="0" data-d=".5" style="position:absolute">${ct('',450,'1441986300917.jpg','Concurrent A','La même chose…','12 000 F')}</div>
   <div data-a="bouge" data-t="TC+.04" data-dx="-900" data-d=".5" style="position:absolute;z-index:2">${ct('',900,'1441986300917.jpg','Concurrent B','La même chose…','9 000 F')}<div class="ct" style="left:900px;background:none;box-shadow:none;overflow:visible"><span class="mc" data-a="pop" data-t="TC+.34">Le moins cher</span></div></div></div>`},
  {id:'kolo',t:C[3]-.42,html:`<div class="c gl logok" id="gl" data-a="pop" data-t="w(3,0,1)-.22"></div><div class="c gt" data-a="monte" data-t="w(3,1)-.1">Stratégie de marque</div>`},
  {id:'pos',t:C[4]-.42,html:`<div class="c" id="carte"><i class="ax" style="left:70px;top:366px;width:900px;height:4px"></i><i class="ax" style="left:518px;top:60px;width:4px;height:616px"></i><i class="z" data-a="pop" data-t="w(4,0,1)+.1"></i>
   ${[[180,470],[290,560],[380,440],[250,390],[420,590]].map(p=>`<i class="d" style="left:${p[0]}px;top:${p[1]}px"></i>`).join('')}<i class="d v" style="left:300px;top:450px" data-a="bouge" data-t="w(4,0,1)" data-dx="453" data-dy="-261" data-d=".75" data-mo></i><span style="left:90px;top:300px">Tous pareils</span><div class="lb" data-a="pop" data-t="w(4,0,2)">Votre place</div></div>`},
  {id:'msgcle',t:w(4,1)-.3,d:.55,html:`<div class="c" id="phr"><small>Votre message</small><p data-a="frappe" data-t="w(4,1)-.1" data-d=".62">Une promesse.\nUne seule.</p><i class="su" data-a="barre" data-t="w(4,1,2)+.02" data-d=".4"></i></div>`},
  {id:'plan',t:w(4,2)-.3,d:.55,html:`<div class="c plz"></div><div class="c hd">Votre plan</div>${[0,1,2].map(i=>`<div class="c mo" style="left:${80+i*440}px" data-a="monte" data-t="w(4,2)+${.05+i*.09}"><h5>Mois ${i+1}</h5></div>`).join('')}
   ${[['Positionnement',100,290,520,''],['Plateforme de marque',330,416,640,'g'],['Messages clés',560,542,560,''],['Plan d’action et suivi',560,668,780,'g']].map((b,i)=>`<div class="c bar ${b[4]}" style="left:${b[1]}px;top:${b[2]}px;width:${b[3]}px" data-a="barre" data-t="w(4,3)+${.02+i*.13}" data-d=".45">${b[0]}</div>`).join('')}`},
  {id:'reco',t:C[5]-.42,html:`<div class="c hd">Trois offres</div><div class="c cts">
   <div data-a="eteint" data-t="w(5,1)" data-s=".2" data-flou="7">${ct('',0,'1441986300917.jpg','Concurrent B','La même chose…','9 000 F')}${ct('',900,'1441986300917.jpg','Concurrent A','La même chose…','12 000 F')}</div>
   <div id="vous" style="position:absolute;left:450px;top:0;width:420px;height:600px">${ct('v',0,'1441986300917.jpg','Vous','Une offre solide.','15 000 F')}</div></div>`},
  {id:'page',t:C[6]-.42,html:`<div class="c lp"><div class="nv"><span class="logok"></span>Kolo</div><h1>Un positionnement clair, un message fort, un plan.</h1><p>Stratégie de marque sur 3 mois. À partir de 300 000 FCFA, selon votre projet.</p><img src="${PH}hero-strategie.jpg"><div id="cta">Je demande cette offre ${ic('fleche',44,'#fff',2.400)}</div></div>`}],
 chaque(t){/* fil d'actualité : trois balayages du pouce, puis la publication sponsorisée */
  const y=470*(out(P(t,.02,.5))+out(P(t,w(0,0,1)-.05,.5))+out(P(t,w(0,1)-.12,.55))+out(P(t,w(0,2,2)-.22,.6)));$('#feed').style.transform=`translateY(${-y}px)`;
  let s='Votre logo.';for(let i=0;i<6;i++)if(t>=t6(i)+.05)s=dit[i];if(t>=w(1,5)-.05)s='…';if($('#slo').k!==s){$('#slo').k=s;$('#slo').textContent=s}$('#slo').style.opacity=t<t6(0)+.05?0:1;$('.dit').style.opacity=P(t,w(1,3)-.1,.2)},
 pops:[
  {html:`<div class="pub">Publicité<small>Campagne lancée</small></div>`,w:330,h:.42,de:'#te .ph',a:[212,690],ro:9,t:w(0,1,1)-.1,f:w(0,3)-.05},
  {html:`<div class="pub">Budget dépensé<div class="j"><i data-a="barre" data-t="w(0,2,1)+.1" data-d=".7"></i></div></div>`,w:330,h:.42,de:'#te .ph',a:[868,1060],ro:-9,t:w(0,2,1)-.12,f:w(0,3)},
  ...vis.map((n,i)=>({src:M+`secteur-${n}.webp`,cl:'om vis',w:188,r:'50%',de:'#slo',a:[[185,520],[540,498],[895,520],[185,1222],[540,1250],[895,1222]][i],t:t6(i)-.08,f:w(1,5,2)-.02+i*.03,gris:w(1,5)-.05,chute:1,nom:dit[i]})),
  {html:q3(1,M+'secteur-commerce.webp','Qui<br><nobr>servez-vous ?</nobr>','50% 25%'),w:350,h:1.42,de:'#gl',a:[540,880],s:1.12,ro:0,t:w(3,2+1)-.16,f:C[4]-.34,puis:[[w(3,4)-.18,212,812,.86]],z:1},
  {html:q3(2,PH+'1600880292203.jpg','Que<br><nobr>promettez-vous ?</nobr>'),w:350,h:1.42,de:'#gl',a:[540,880],s:1.12,ro:0,t:w(3,4)-.12,f:C[4]-.34,puis:[[w(3,5)-.18,868,812,.86]],z:2},
  {html:q3(3,PH+'19.jpg','Comment<br><nobr>le dire ?</nobr>'),w:350,h:1.42,de:'#gl',a:[540,930],s:1.12,ro:0,t:w(3,5)-.12,f:C[4]-.34,z:3},
  ...['cible','megaphone','calendrier'].map((n,i)=>({ic:n,w:215,de:'#pg-plan .hd',a:[[195,515],[540,490],[885,515]][i],t:w(4,2)-.02+i*.13,f:w(4,3)-.1,nom:['Position','Message','Plan'][i]})),
  {html:`<div style="padding:24px;height:100%;background:#17181c;color:#f8f9fe"><img src="${M}secteur-event.webp" style="height:300px;object-position:50% 25%;border-radius:24px"><div style="font-size:62px;font-weight:700;letter-spacing:-2.4px;margin-top:24px">Vous</div><div style="font-size:34px;font-weight:600;color:#8fd3b6;letter-spacing:-.8px;margin-top:4px">La marque qu’on choisit.</div></div>`,cl:'carte vert',w:430,h:1.2,de:'#vous',a:[540,880],t:w(5,2)-.3,f:C[6]-.32,z:4},
  ...[0,1,2,5].map((k,i)=>({src:M+`secteur-${vis[k]}.webp`,cl:'om vis',w:170,r:'50%',de:'#vous',a:[[165,560],[915,560],[165,1215],[915,1215]][i],t:w(5,2)+.02+i*.09,f:C[6]-.32,z:2}))],
 titres:[[.12,w(0,3)-.22,'Vous *publiez.',1],[C[1]+.1,w(1,1)-.2,'Le *problème.'],[w(1,3)+.1,C[2]-.42,'À tout le *monde ?'],[C[2]-.05,w(2,1)-.1,'*Résultat ?'],[w(3,1)-.05,C[4]-.42,'Trois *questions.'],[w(4,2)-.05,w(4,3)-.14,'Un *plan.'],[w(5,1,3)-.1,C[6]-.42,'Enfin *reconnue.',1],[C[6]-.05,w(6,3)-.16,'Ça commence *ici.']],
 curseur:[[0,0,fx(760,620)],[w(2,1),.5,fx(900,300)],[TC,.4,el('#tp',.55,.6),1],[TC+.7,.4,fx(1180,420)],[w(6,1),.1,fx(980,640)],[w(6,3,3)-.02,.5,el('#cta',.62,.62),1]],
 curseurVu:[[C[2]+.1,C[3]-.3],[C[6]+.2,K0]],
 projecteur:[[w(1,1)-.12,w(1,3)-.2,'#lg'],[w(4,0,1)-.1,w(4,1)-.35,'#carte']],
 camera:[[0,0,tel({s:2.3,y:330,ry:-20,rz:4})],[.02,.62,tel({s:1.12}),1],[w(0,3,1)-.02,.5,vise('#msg0',{h:760,mx:180,ry:-5}),1],[C[1]-.42,.7,large(1)],[w(1,1)-.12,.5,vise('#lg',{h:760,mx:170}),1],[w(1,3)-.2,.55,large(1),1],[C[2]-.42,.8,large(2)],[w(2,1)-.12,.55,vise('#cts',{mx:46,ry:-3}),1],
  [C[3]-.36,.8,large(3)],[w(3,0,1)-.14,.45,vise('#gl',{h:640,mx:250,ry:-5}),1],[w(3,1)-.1,.5,large(3),1],[C[4]-.4,.75,large(4)],[w(4,0,1)-.12,.5,vise('#carte',{mx:60}),1],[w(4,1)-.22,.5,vise('#phr',{mx:56,ry:-4}),1],[w(4,2)-.22,.55,large(4),1],
  [w(4,3)-.12,.5,vise('.plz',{mx:44,ry:-4}),1],[C[5]-.4,.8,large(5)],[C[6]-.4,.8,large(6)],[w(6,3)-.12,.5,vise('#cta',{mx:150,h:300}),1],[K0-.25,.55,t=>[720,450,.2,24,-50,8,VH*.55,0]]],
 fin:{t:K0,titre:'Votre *stratégie *de *marque commence ici.',bouton:'Cliquez sur le lien',ligne:'kolobrandstudio.com<br>WhatsApp : +225 07 49 62 32 33',mots:K0+.28,tb:w(6,5,1)-.05}
};
