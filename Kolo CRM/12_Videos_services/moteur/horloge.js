/* Horloge virtuelle : le site avance image par image, sans dépendre de la vitesse de la machine */
(()=>{let v=0,id=1,rq=new Map(),tm=new Map(),tw=[];
performance.now=()=>v;const D0=Date.now();Date.now=()=>D0+v;
window.requestAnimationFrame=f=>{rq.set(++id,f);return id};window.cancelAnimationFrame=i=>rq.delete(i);
window.setTimeout=(f,d=0,...a)=>{tm.set(++id,{t:v+(+d||0),f:typeof f==='function'?()=>f(...a):()=>{}});return id};window.clearTimeout=i=>tm.delete(i);
const sb=Element.prototype.scrollBy;Element.prototype.scrollBy=function(o){if(o&&o.behavior==='smooth'){tw.push({e:this,a:this.scrollLeft,b:this.scrollLeft+(o.left||0),t:v});this.style.scrollSnapType='none'}else sb.apply(this,arguments)};
HTMLMediaElement.prototype.play=function(){this.dispatchEvent(new Event('playing'));return Promise.resolve()};HTMLMediaElement.prototype.pause=()=>{};
const of=window.fetch;window.fetch=function(u,o){return o&&o.method==='POST'?Promise.resolve(new Response('ok')):of.apply(this,arguments)};
window.__tic=dt=>{v+=dt;
 for(const[i,o]of[...tm])if(o.t<=v){tm.delete(i);o.f()}
 tw=tw.filter(o=>{const p=Math.min(1,(v-o.t)/650),q=p<.5?4*p*p*p:1-Math.pow(-2*p+2,3)/2;o.e.scrollTo({left:o.a+(o.b-o.a)*q,behavior:'instant'});if(p===1)o.e.style.scrollSnapType='';return p<1});
 const c=[...rq.values()];rq.clear();c.forEach(f=>f(v));
 for(const a of document.getAnimations()){if(a.__s===undefined){a.__s=v-dt;a.pause()}const e=a.effect.getComputedTiming().endTime,n=v-a.__s;if(n>=e)a.finish();else a.currentTime=n}};
window.__v=()=>v})();
