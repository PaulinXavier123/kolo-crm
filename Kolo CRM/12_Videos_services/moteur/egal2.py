"""egal.py <film> <prise.wav> [fin voulue=38.0] : voix d'une seule traite -> vitesse uniforme.
1. mots repérés ; 2. vitesse locale mesurée (syllabes et phonèmes, silences retirés) ; 3. étirement doux et continu vers UNE vitesse ;
4. silences réglés selon la ponctuation ; 5. intonation : mots appuyés plus hauts, jamais plus lents. -> prise.wav, jeu-temps.json"""
import sys,os,json,re,unicodedata,difflib,numpy as np,soundfile as sf,parselmouth as pm,sherpa_onnx as so
from parselmouth.praat import call
S='/tmp/claude-0/s/628525520403/scratchpad/';sys.path.insert(0,S+'sv')
from phon import n as pn,ph
f,src=sys.argv[1:3];FIN=float(sys.argv[3]) if len(sys.argv)>3 else 37.6;H='/home/user/kolo-videos/films/'+f+'/';D=json.load(open(H+'jeu.json'));ESSAI=os.environ.get('ESSAI')
nz=lambda s:re.sub(r'[^a-z0-9]','',''.join(c for c in unicodedata.normalize('NFD',s.lower().replace('œ','oe')) if not unicodedata.combining(c)))
def coupe(x,sr,n):
    """n-1 coupures dans les silences les plus calmes près des points réguliers"""
    h=int(.05*sr);L=len(x);c=[0]
    for q in range(1,n):
        a,b=int(max((q-.35)/n,0)*L),int((q+.35)/n*L);e=np.array([np.sqrt((x[i:i+h]**2).mean()) for i in range(a,b,h)]);k=5;m=np.convolve(e,np.ones(k)/k,'valid');c.append(a+(int(m.argmin())+k//2)*h+h//2)
    return c+[L]
CACHE={}
def asr(x,sr,n=2):
    """écoute en n morceaux coupés dans les silences : le modèle oublie parfois la fin des longs extraits"""
    k=(len(x),float(np.abs(x).sum()),n)
    if k not in CACHE:
        c=coupe(x,sr,n if len(x)>n*4*sr else 1);CACHE[k]=[[w,t+a/sr] for a,b in zip(c,c[1:]) for w,t in asr1(x[a:b],sr)]
    return CACHE[k]
def asr1(x,sr):
    global R
    if 'R' not in globals():
        P=S+'tts/asr/sherpa-onnx-nemo-parakeet-tdt-0.6b-v3-int8/';R=so.OfflineRecognizer.from_transducer(encoder=P+'encoder.int8.onnx',decoder=P+'decoder.int8.onnx',joiner=P+'joiner.int8.onnx',tokens=P+'tokens.txt',model_type='nemo_transducer',num_threads=2)
    w=[];pas=20*sr
    s=R.create_stream();s.accept_waveform(sr,np.r_[np.zeros(sr//5,'f4'),x.astype('f4'),np.zeros(sr//4,'f4')]);R.decode_stream(s)
    for k,t in zip(s.result.tokens,s.result.timestamps):
        if k[0] in ' ▁' or not w:w.append([k.strip(' ▁'),max(0,t-.2)])
        else:w[-1][0]+=k
    i=0
    while i<len(w)-1:   # « 10 000 » s'entend « dix mille »
        q=re.match(r'^000(\W*)$',w[i+1][0])
        if re.match(r'^\d{1,3}$',w[i][0]) and q:
            w[i+1][0]='mille'+q[1]
            if w[i][0]=='1':del w[i];continue
        i+=1
    o=[]
    for i,(m,t) in enumerate(w):
        q=re.match(r'^(\d+)h(\W*)$',m);n=HR.get(q[1]) if q else None
        if n:
            z=min(w[i+1][1] if i+1<len(w) else t+1.2,t+1.2);e=(z-t)*.85/len(n);o+=[[v+(q[2] if j==len(n)-1 else ''),t+j*e] for j,v in enumerate(n)]
        else:o.append([m,t])
    return o
HR={k:v.split() for k,v in {'9':'neuf heures','12':'douze heures','18':'dix-huit heures','20':'vingt heures','21':'vingt et une heures','22':'vingt-deux heures','23':'vingt-trois heures'}.items()}
def cale(x,sr,W):
    B=[nz(w) for w in W];A=None;br=0
    for n in(2,4,3):
        A_=[(nz(m),t) for m,t in asr(x,sr,n) if nz(m)];r_=difflib.SequenceMatcher(None,''.join(a for a,_ in A_),''.join(B),autojunk=False).ratio()
        if A is None or r_>br:A,br=A_,r_
        if br>.985:break
    tm=[None]*len(W);L=len(x)/sr
    r=difflib.SequenceMatcher(None,''.join(a for a,_ in A),''.join(B),autojunk=False).ratio();faux=[]
    # alignement au caractère : robuste aux mots collés ou coupés par la reconnaissance
    ca=[(c,t+i*.055) for (m,t) in A for i,c in enumerate(m)];cb=[(c,k,i) for k,m in enumerate(B) for i,c in enumerate(m)]
    for op,a0,a1,b0,b1 in difflib.SequenceMatcher(None,[c for c,_ in ca],[c for c,*_ in cb],autojunk=False).get_opcodes():
        if op=='equal':
            for q in range(a1-a0):
                k,i=cb[b0+q][1:]
                if tm[k] is None and i<=2:tm[k]=ca[a0+q][1]-i*.055
        elif b1>b0:faux+=[W[cb[b0][1]]]
    I=[i for i,v in enumerate(tm) if v is not None];tm=[float(np.interp(i,I,[tm[q] for q in I])) for i in range(len(W))]
    return np.maximum.accumulate(tm),r,faux
def pron(x,sr,brut):
    """compare les sons entendus et les sons voulus : (note 0-1, mots mal dits)"""
    ns=lambda t:re.sub(r'\([a-z-]+\)','',ph(t));net=lambda t:re.sub('[ˈˌː ‿-]','',ns(t)).replace('ɑ̃','A').replace('ɔ̃','O').replace('ɛ̃','I').replace('œ̃','I').replace('ɑ','a').replace('ɔ','o').replace('ɛ','e').replace('œ','ø').replace('ə','')
    B=[net(w) for w in brut];b=''.join(B);ix=[k for k,w in enumerate(B) for _ in w];best=0;mal=None
    for n in(2,4,3):
        a=''.join(net(m) for m,_ in asr(x,sr,n) if nz(m));M=difflib.SequenceMatcher(None,a,b,autojunk=False);bad={}
        for op,_,_,b0,b1 in M.get_opcodes():
            if op!='equal':
                for q in range(b0,max(b1,b0+1)):
                    if q<len(ix):bad[ix[q]]=bad.get(ix[q],0)+1
        v={k for k,c in bad.items() if c>=max(2,.45*len(B[k]))};mal=v if mal is None else mal&v;best=max(best,M.ratio())
        if not mal:break
    return best,[brut[k] for k in sorted(mal)]
def silences(x,sr,mini=.09):
    e=np.sqrt(np.convolve(x**2,np.ones(int(.015*sr))/int(.015*sr),'same'));a=e>.035*np.percentile(e,97);d=np.flatnonzero(np.diff(np.r_[1,a,1]));z=d.reshape(-1,2)
    return [(p/sr,q/sr) for p,q in z if q-p>mini*sr]
def mesure(x,sr,W,sig=1.0):
    """vitesse locale (équivalent syllabes/s hors silences), échantillonnée toutes les 50 ms"""
    tm,r,faux=cale(x,sr,W);Z=silences(x,sr);L=len(x)/sr;g=np.arange(0,L,.01);p=np.ones(len(g))
    for a,b in Z:p[(g>=a)&(g<b)]=0
    u=np.zeros(len(g));E=[*tm[1:],L]
    for w,a,b in zip(W,tm,E):
        s_,h=pn(w);U=.5*s_+.5*h/2.35;i=(g>=a)&(g<max(b,a+.05))&(p>0)
        if i.sum()<4:i=(g>=a-.05)&(g<b+.05)
        u[i]+=U/i.sum()
    c=np.cumsum(p)*.01;k=np.arange(0,c[-1],.05);d=np.histogram(c,bins=np.r_[k,k[-1]+.05],weights=u)[0];n=np.histogram(c,bins=np.r_[k,k[-1]+.05],weights=p*.01)[0]
    G=np.exp(-.5*(np.arange(-80,81)*.05/sig)**2);v=np.convolve(d,G,'full')[80:80+len(d)]/np.maximum(1e-6,np.convolve(n,G,'full')[80:80+len(d)])
    return dict(tm=tm,Z=Z,g=g,c=c,k=k,v=v,U=float(u.sum()),P=float(p.sum()*.01),r=r,faux=faux)
def bilan(m):
    v=m['v'];return 'vitesse %.2f, écart %.1f %%, min %.2f max %.2f'%(m['U']/m['P'],100*v.std()/v.mean(),v.min(),v.max())
def duree(x,sr,pts,vals):
    s=pm.Sound(x,sr);M=call(s,'To Manipulation',.01,75,400);dt=call('Create DurationTier','d',0,len(x)/sr)
    for t,v in zip(pts,vals):call(dt,'Add point',float(t),float(v))
    call([dt,M],'Replace duration tier');return M
if __name__=='__main__':
    x,sr=sf.read(src);i=np.flatnonzero(np.abs(x)>.02*np.abs(x).max());x=x[max(0,i[0]-int(.03*sr)):i[-1]+int(.12*sr)]
    PH=[[w for w in d['t'].replace('…',' ').split() if nz(w)] for d in D];W=[w for q in PH for w in q];brut=[]
    for d in D:
        q=d['t'].split();brut+=[w+(' '+q[i+1] if i+1<len(q) and not nz(q[i+1]) else '') for i,w in enumerate(q) if nz(w)]
    m=mesure(x,sr,W);print(f,'mots %.3f'%m['r'],m['faux'][:8]);print('avant',bilan(m))
    q=pron(x,sr,brut);print('sons %.3f'%q[0],q[1])
    if ESSAI:sys.exit()
    x0=x;L0=len(x0)/sr;G0=np.arange(0,L0+.01,.01);F0=np.ones(len(G0));T0=lambda:np.r_[0,np.cumsum((F0[1:]+F0[:-1])*.005)]
    for sig,lim in ((1.3,.24),(.7,.16),(.7,.12),(.5,.08)):
        V=m['U']/m['P'];z=np.clip(m['v']/V,1-lim,1+lim);t=np.interp(m['k']+.025,m['c'],m['g']);F0=np.clip(F0*np.interp(T0(),t,z),.62,1.5)
        x=call(duree(x0,sr,G0[::4],F0[::4]),'Get resynthesis (overlap-add)').values[0];m=mesure(x,sr,W,sig if sig>.7 else .7);print('  passe',bilan(m))
    inv=lambda t:np.interp(t,T0(),G0)
    # silences : même règle partout
    tm=m['tm'];nb=np.cumsum([len(q) for q in PH])-1;Z=[z for z in m['Z'] if z[0]>.05 and z[1]<len(x)/sr-.05];SZ=[]
    for a,b in Z:
        k=int(np.argmin(np.abs(tm-b)));k=max(0,k-1);w=brut[k]
        if k in nb:j=list(nb).index(k);v=.44 if j+1<len(D) and D[j+1]['l']!=D[j]['l'] else .34
        elif re.search(r'[.!?…]$',w.strip()):v=.32
        elif re.search(r'[,:;]$',w.strip()):v=.17
        else:v=min(b-a,.09)
        if abs(tm[min(k+1,len(tm)-1)]-b)>.22:v=min(b-a,.10)
        SZ.append((a,b,v))
    P=len(x)/sr-sum(b-a for a,b,_ in SZ);tot=sum(v for *_,v in SZ);al=(FIN-.12-tot)/P;V=m['U']/m['P']/al
    if V<5.15:# texte court : silences un peu plus longs plutôt qu'une voix lente
        g=min(1.35,(FIN-.12-P*m['U']/m['P']/5.15)/tot);SZ=[(a,b,v*g if v>.12 else v) for a,b,v in SZ];tot=sum(v for *_,v in SZ);al=(FIN-.12-tot)/P;V=m['U']/m['P']/al
    print('vitesse finale %.2f (étirement global %.3f), silences %.1f s'%(V,al,tot))
    # débit perçu : mots ET silences réglés ensemble, pour un même débit dans toute fenêtre de 4 s
    if os.environ.get('PERCU'):
        from scipy.optimize import minimize
        LX=len(x)/sr;E_=[*tm[1:],LX];Uw=np.array([.5*pn(w)[0]+.5*pn(w)[1]/2.35 for w in W]);n=len(SZ)+1;A=np.array([0]+[b for _,b,_ in SZ]);Bf=np.array([a for a,_,_ in SZ]+[LX]);dc=(Bf-A)
        uc=np.zeros(n);mil=(np.array(tm)+np.minimum(np.array(E_),np.array(tm)+.35))/2
        for u,t in zip(Uw,mil):uc[int(np.clip(np.searchsorted(A,t+.03,'right')-1,0,n-1))]+=u
        p0=np.array([v for *_,v in SZ]);lo=np.where(p0>.3,.17,np.where(p0>.12,.10,.03));hi=np.where(p0>.3,.42,np.where(p0>.12,.24,.09));TOT=FIN-.12;art=float(os.environ.get('ART','.05'));F_=float(os.environ.get('FEN','4'))
        print('morceaux',n,'unités',uc.round(1),'durées',dc.round(2))
        base=np.maximum(uc,.3);ok=uc>.3
        def pose(z):
            s_=z[:n];p=z[n:];d=dc*s_;t=[0]
            for i in range(n):t+=[t[-1]+d[i]]+([t[-1]+d[i]+p[i]] if i<n-1 else [])
            return np.array(t)
        gx=np.arange(0,LX,.04);de=np.zeros(len(gx));ch=np.zeros(len(gx),bool)
        for a_,b_ in zip(A,Bf):ch|=(gx>=a_)&(gx<=b_)
        for u,t0,t1 in zip(Uw,tm,E_):
            i=(gx>=t0)&(gx<max(t1,t0+.08))&ch
            if not i.any():i=np.zeros(len(gx),bool);i[min(len(gx)-1,int(t0/.04))]=True
            de[i]+=u/i.sum()
        cum=np.r_[0,np.cumsum(de)];gx=np.r_[gx,LX];kx=np.ravel(np.c_[A,Bf])
        FE=[(w_,np.linspace(0,TOT-w_,90)) for w_ in (3.5,5,9,TOT/3)]
        def cout(z,dit=False):
            t=pose(z);to=np.interp(gx,kx,t);R=cum[-1]/t[-1];c_=0
            for (w_,g_),pd in zip(FE,(1,1,2,4)):
                h_=((np.interp(g_+w_,to,cum)-np.interp(g_,to,cum))/w_/R-1);c_+=pd*1e4*(h_**2).mean()
                if dit:print('  fenêtre %.1f s : écart %.1f %%, extrêmes %+.1f %+.1f'%(w_,100*h_.std(),100*h_.min(),100*h_.max()))
            q=(z[:n]/z[:n].mean()-1);return c_+float(os.environ.get('LAM','.25'))*1e4*(q**2).mean()+2e5*(t[-1]/TOT-1)**2
        z0=np.r_[np.full(n,al),p0];sm=(TOT-(lo+hi).sum()/2)/dc.sum();bd=[(sm*(1-art),sm*(1+art))]*n+list(zip(lo,hi));z0=np.clip(z0,[a for a,_ in bd],[b for _,b in bd])
        q=minimize(cout,z0,bounds=bd,method='L-BFGS-B',options=dict(maxiter=4000,maxfun=400000));z=q.x;print('cout %.2f -> %.2f'%(cout(z0),q.fun));SZ=[(a,b,float(v)) for (a,b,_),v in zip(SZ,z[n:])];tot=sum(z[n:]);cout(z,True);al=float((TOT-tot)/(dc*z[:n]).sum()*1.0);mu=z[:n]
        print('étirement morceaux',(mu*al).round(3),'pauses',z[n:].round(2))
        if os.environ.get('CALCUL'):sys.exit()
        To=T0();mm=np.interp(To,np.ravel(np.c_[A,Bf]),np.repeat(mu,2));F0=F0*mm;Tn=T0();al=1.0 if abs(al-1)<1e-9 else al
        rm=lambda t:np.interp(t,To,Tn);tm=np.array([float(rm(t)) for t in tm]);SZ=[(float(rm(a)),float(rm(b)),v) for a,b,v in SZ];x=np.zeros(int(rm(LX)*sr));V=Uw.sum()/(TOT-tot)
    # intonation : mots appuyés
    M=duree(x0,sr,G0[::4],F0[::4]*al);pt=call(M,'Extract pitch tier');N=call(pt,'Get number of points');Q=np.array([[call(pt,'Get time from index',i),call(pt,'Get value at index',i)] for i in range(1,N+1)]);Q0=Q[:,0].copy();Q[:,0]=np.interp(Q0,G0,T0());st=12*np.log2(Q[:,1]/100);md=np.median(st);E=[*tm[1:],len(x)/sr];k0=0;gain=np.zeros(len(x));ts=np.arange(len(x))/sr
    for d,q in zip(D,PH):
        for j,w in enumerate(q):
            v=d.get('mots',{}).get(w.strip(',.!?:').lower())
            if v:
                a,b=tm[k0+j],E[k0+j];h=lambda u:np.clip(np.minimum((u-a+.05)/.09,(b+.03-u)/.09),0,1);st+=1.3*h(Q[:,0]);gain+=1.2*h(ts)
        a,b=tm[k0+len(q)-1],E[k0+len(q)-1];s_=(Q[:,0]>b-.45)&(Q[:,0]<b)
        if d.get('i')=='vous' and s_.sum()>4:
            e=np.median(st[s_][-8:])-md
            if e<3:st+=(3-e)*np.clip((Q[:,0]-(b-.4))/.3,0,1)*(Q[:,0]<b+.02)
        k0+=len(q)
    st=md+10*np.tanh((st-md)*1.06/10);call(pt,'Remove points between',0,L0)
    for t,v in zip(Q0,st):call(pt,'Add point',float(t),float(100*2**(v/12)))
    call([pt,M],'Replace pitch tier');y=call(M,'Get resynthesis (overlap-add)').values[0];y=y*10**(np.interp(np.arange(len(y))/sr/al,ts,gain)/20)
    # pose des silences exacts
    o=[np.zeros(int(.12*sr))];pos=.12;C=[(0,0)];map_=[(0,.12)];c0=0;q=int(.006*sr)
    def bout(a,b):
        s_=y[int(a*al*sr):int(b*al*sr)].copy()
        if len(s_)>2*q:s_[:q]*=np.linspace(0,1,q);s_[-q:]*=np.linspace(1,0,q)
        return s_
    for a,b,v in SZ+[(len(x)/sr,None,0)]:
        s_=bout(c0,a);map_+=[(c0,pos),(a-1e-4,pos+len(s_)/sr)];pos+=len(s_)/sr;o.append(s_)
        if b is not None:z_=np.zeros(int(v*sr));o.append(z_);pos+=len(z_)/sr;c0=b
    y=np.concatenate(o);v=y[np.abs(y)>.05*np.abs(y).max()];y*=.09/np.sqrt((v**2).mean());mx,my=zip(*map_);nt=np.interp(tm,mx,my);T=[];k0=0
    for d,p_ in zip(D,PH):
        a=k0+len(p_)-1;e=float(np.interp(E[a]-.01,mx,my)) if a+1<len(tm) else len(y)/sr
        T.append(dict(l=d['l'],m=[[w,round(float(nt[k0+j]),3)] for j,w in enumerate(p_)],fin=round(min(e,float(nt[a+1])-.02) if a+1<len(tm) else e,3)));k0+=len(p_)
    sf.write(H+'prise.wav',y,sr);json.dump(T,open(H+'jeu-temps.json','w'),ensure_ascii=False);m=mesure(y,sr,W);q=pron(y,sr,brut);v=m['v'];print('après',bilan(m),'mots %.3f'%m['r'],'durée %.2f'%(len(y)/sr));print('sons %.3f'%q[0],q[1]);json.dump(dict(prise=src,vitesse=round(V,2),ecart=round(float(v.std()/v.mean()*100),2),min=round(float(v.min()),2),max=round(float(v.max()),2),sons=round(q[0],4),mots=round(m['r'],4),mal=q[1],etirement=round(al,3)),open(H+'voix-note.json','w'),ensure_ascii=False)
