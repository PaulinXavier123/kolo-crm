/* node rendu.js <film> images t1,t2 dossier | node rendu.js <film> film début fin sortie.mp4 | node rendu.js <film> compte */
const{chromium}=require('playwright'),{spawn}=require('child_process'),fs=require('fs');
(async()=>{const[,,film,mode,a,b,so]=process.argv,W=1080,H=1920,srv=await require('./serveur')(),br=await chromium.launch({args:['--disable-lcd-text','--force-color-profile=srgb']}),p=await br.newPage({viewport:{width:W,height:H}});
p.on('pageerror',e=>console.log('ERREUR',e.message.slice(0,400)));p.on('response',r=>{if(r.status()>=400)console.log('ABSENT',r.url())});
await p.goto('http://localhost:'+srv.address().port+'/moteur/film.html?f='+film);const D=await p.evaluate(()=>window.pret());const N=Math.round(D*60);
if(mode==='compte'){const n=[],pos=[];for(let f=0;f<N;f++){const r=await p.evaluate(f=>window.pas(f,1),f);n.push(r.mo<1.3?1:Math.max(2,Math.min(13,Math.round(r.mo*.55/(r.mo>45?4:2.6)))));pos.push(Math.round(r.sx))}
 fs.writeFileSync(__dirname+'/../films/'+film+'/reperes.json',JSON.stringify({...await p.evaluate(()=>window.sons()),n,pos}));console.log('images',N,'sous-images',n.reduce((a,b)=>a+b));await br.close();srv.close();return}
const cdp=await p.context().newCDPSession(p),shot=async q=>Buffer.from((await cdp.send('Page.captureScreenshot',{format:'jpeg',quality:q,optimizeForSpeed:true})).data,'base64');
const L=mode==='images'?a.split(',').map(x=>Math.round(x*60)):null,f0=L?L[0]:+a,f1=L?L.at(-1)+1:+b;let ff;
if(!L)ff=spawn('python3',[__dirname+'/fondre.py',so,W,H],{stdio:['pipe','inherit','inherit']});else fs.mkdirSync(b,{recursive:true});
const ecr=async x=>{if(!ff.stdin.write(x))await new Promise(k=>ff.stdin.once('drain',k))};let u=0,mo=0,tot=0;const t0=Date.now();
const pas=async f=>{const r=await p.evaluate(([f,d])=>window.pas(f,d),[f,f-u||1]);u=f;mo=r.mo};
for(let f=0;f<f1;){await pas(f);const im=L?L.includes(f):f>=f0;
 if(im){if(L)fs.writeFileSync(b+'/'+(f/60).toFixed(2).padStart(5,'0')+'.jpg',await shot(88));else{const n=mo<1.3?1:Math.max(2,Math.min(13,Math.round(mo*.55/(mo>45?4:2.6))));tot+=n;const J=[await shot(95)];for(let i=1;i<n;i++){await pas(f+.55*i/n);J.push(await shot(95))}
  const h=Buffer.alloc(4);h.writeUInt32LE(n);await ecr(h);for(const j of J){const z=Buffer.alloc(4);z.writeUInt32LE(j.length);await ecr(z);await ecr(j)}}}
 const nx=(L?L.find(x=>x>f)??f1:f0)-f;f+=nx>66?6:1}
if(ff){ff.stdin.end();await new Promise(k=>ff.on('close',k))}
console.log(film,mode,a,(Date.now()-t0)/1000|0,'s, sous-images',tot);await br.close();srv.close()})().catch(e=>{console.log('ECHEC',e.message.slice(0,600));process.exit(1)});
