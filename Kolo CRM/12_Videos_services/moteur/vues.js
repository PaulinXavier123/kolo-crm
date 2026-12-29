/* node moteur/vues.js <sortie.jpg> film:t1,t2 film2:t … : planche des instants demandés (270 px de large), légende film + temps. */
const{chromium}=require('playwright'),fs=require('fs'),cp=require('child_process');
(async()=>{const[,,out,...A]=process.argv,srv=await require('./serveur')(),br=await chromium.launch({args:['--disable-lcd-text']}),L=[],tmp=fs.mkdtempSync(require('os').tmpdir()+'/vues-');let n=0;
await Promise.all([0,1].map(async k=>{for(let i=k;i<A.length;i+=2){const[f,ts]=A[i].split(':'),p=await br.newPage({viewport:{width:1080,height:1920}});try{await p.goto('http://localhost:'+srv.address().port+'/monde/film.html?f='+f);await p.waitForFunction(()=>window.pas&&window.pret,null,{timeout:40000});await p.evaluate(()=>window.pret());
 for(const t of ts.split(',')){await p.evaluate(t=>window.pas(t),+t);const q=tmp+'/'+String(i).padStart(3,'0')+'-'+t.padStart(5,'0')+'.jpg';await p.screenshot({path:q,type:'jpeg',quality:80});L.push([q,f+' '+t])}}catch(e){console.log(f,e.message.slice(0,200))}await p.close()}}));
await br.close();srv.close();L.sort((a,b)=>a[0]<b[0]?-1:1);fs.writeFileSync(tmp+'/l.json',JSON.stringify(L));
cp.execFileSync('python3',['-c',`
import json,sys
from PIL import Image,ImageDraw
L=json.load(open(sys.argv[1]));w,h=236,420;c=8;S=Image.new('RGB',(w*c,((len(L)+c-1)//c)*(h+18)),'white');d=ImageDraw.Draw(S)
for i,(p,t) in enumerate(L):
    x,y=i%c*w,i//c*(h+18);S.paste(Image.open(p).resize((w-4,h)),(x,y+16));d.text((x+3,y+2),t,fill='red')
S.save(sys.argv[2],quality=85)`,tmp+'/l.json',out]);console.log(L.length,'vues')})()
