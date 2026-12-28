/* node rendu.js <film> images t1,t2 dossier | <film> film début fin sortie.mp4 | <film> compte a b sortie.json */
const{chromium}=require('playwright'),{spawn}=require('child_process'),fs=require('fs');
(async()=>{const[,,film,mode,a,b,so]=process.argv,W=1080,H=1920,srv=await require('../moteur/serveur')(),br=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--disable-lcd-text','--force-color-profile=srgb']}),p=await br.newPage({viewport:{width:W,height:H}});
p.on('pageerror',e=>console.log('ERREUR',(e.stack||e.message).slice(0,500)));p.on('console',m=>m.type()==='error'&&console.log('CONSOLE',m.text().slice(0,300)));p.on('response',r=>{if(r.status()>=400&&!r.url().includes('favicon'))console.log('ABSENT',r.url())});
await p.goto('http://localhost:'+srv.address().port+'/monde/film.html?f='+film);await p.waitForFunction('window.ok',{timeout:40000});const D=await p.evaluate(()=>window.pret()),N=Math.round(D*60),t0=Date.now();
const cdp=await p.context().newCDPSession(p),shot=async q=>Buffer.from((await cdp.send('Page.captureScreenshot',{format:'jpeg',quality:q,optimizeForSpeed:true})).data,'base64');
const nb=mo=>mo<1.6?1:Math.max(2,Math.min(8,Math.round(mo/(mo>40?8:5)))),bouge=f=>p.evaluate(t=>window.bouge(t),f/60),pas=f=>p.evaluate(t=>window.pas(t),f/60);
if(mode==='compte'){const n=[];for(let f=0;f<N;f+=3)n.push(nb(await bouge(f)));fs.writeFileSync(a,JSON.stringify({n,N,sons:await p.evaluate(()=>window.sons())}));console.log('images',N,'sous-images ~',3*n.reduce((x,y)=>x+y))}
else if(mode==='images'){fs.mkdirSync(b,{recursive:true});for(const t of a.split(',')){await p.evaluate(t=>window.pas(t),+t);fs.writeFileSync(`${b}/${(+t).toFixed(2).padStart(5,'0')}.jpg`,await shot(88))}}
else{const ff=spawn('python3',[__dirname+'/../moteur/fondre.py',so,W,H],{stdio:['pipe','inherit','inherit']}),ecr=async x=>{if(!ff.stdin.write(x))await new Promise(k=>ff.stdin.once('drain',k))};
 for(let f=+a;f<+b;f++){const n=nb(await bouge(f)),h=Buffer.alloc(4);h.writeUInt32LE(n);await ecr(h);for(let i=0;i<n;i++){await pas(f+.55*i/n);const j=await shot(95),z=Buffer.alloc(4);z.writeUInt32LE(j.length);await ecr(z);await ecr(j)}}
 ff.stdin.end();await new Promise(k=>ff.on('close',k))}
console.log(film,mode,a.length<30?a:'',(Date.now()-t0)/1000|0,'s');await br.close();srv.close()})().catch(e=>{console.log('ECHEC',e.message.slice(0,600));process.exit(1)});
