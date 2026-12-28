"""jeu.py <film> <dossier prises> <préfixe> : direction d'acteur. films/<film>/jeu.json = liste de phrases :
{ "l": bloc, "t": "texte", "prise": "C1", "reg": hauteur visée (demi-tons au-dessus de 100 Hz), "relief": x, "tempo": x (>1 = plus vite), "db": niveau, "fin": hauteur de la finale par rapport à reg, "apres": silence en s,
  "mots": { "mot": [demi-tons, étirement, dB] } }  -> prise.wav (silences voulus gardés), jeu-temps.json"""
import sys,os,json,re,unicodedata,difflib,numpy as np,soundfile as sf,parselmouth as pm
from parselmouth.praat import call
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from debit import syl,parole
CIBLE=5.0*float(os.environ.get('VITE','1'))
H=os.path.dirname(os.path.abspath(__file__))+'/../films/'+sys.argv[1]+'/';D=json.load(open(H+'jeu.json'));SR=24000
n1=lambda s:re.sub(r'[^a-z0-9]','',''.join(c for c in unicodedata.normalize('NFD',s.lower().replace('œ','oe')) if not unicodedata.combining(c)))
TM=json.load(open(sys.argv[2]+'/mots-'+sys.argv[3]+'.json'))   # {"C1-0":[[mot,t],...]} fourni par mots.py
o=[np.zeros(int(.12*SR))];pos=.12;T=[]
for k,d in enumerate(D):
    c=f"{d['prise']}-{d.get('k',k)}";x,sr=sf.read(f'{sys.argv[2]}/{sys.argv[3]}-{c}.wav');assert sr==SR
    e=np.sqrt(np.convolve(x**2,np.ones(480)/480,'same'));i=np.where(e>.025*e.max())[0];a0=max(0,i[0]-360);x=x[a0:i[-1]+1500].copy()
    L=len(x)/sr;W=[w for w in d['t'].replace('…',' ').split() if n1(w)];A=[(n1(m),t-a0/sr) for m,t in TM[c] if n1(m)]
    B=[n1(w) for w in W];tm=[None]*len(W)
    for op,p0,p1,q0,q1 in difflib.SequenceMatcher(None,[a[0] for a in A],B,autojunk=False).get_opcodes():
        if op=='equal':
            for q in range(p1-p0):tm[q0+q]=A[p0+q][1]
        elif op=='replace':
            for q in range(q1-q0):tm[q0+q]=float(np.interp(q/(q1-q0),np.arange(p1-p0+1)/(p1-p0),[A[z][1] for z in range(p0,p1)]+[A[p1][1] if p1<len(A) else L-.2]))
    I=[i for i,v in enumerate(tm) if v is not None];tm=[max(0,float(np.interp(i,I,[tm[q] for q in I]))) for i in range(len(W))];tm[0]=min(tm[0],.02);fin=[*tm[1:],L]
    if 'allure' in d:  # débit calé sur la voix d'origine : CIBLE syllabes/s hors silences, x allure
        d['tempo']=float(np.clip(CIBLE*d['allure']/(syl(d['t'])/parole(x,sr)),.7,1.12))
    s=pm.Sound(x,sr);m=call(s,'To Manipulation',.01,75,400);pt=call(m,'Extract pitch tier');n=call(pt,'Get number of points')
    P=np.array([[call(pt,'Get time from index',i),call(pt,'Get value at index',i)] for i in range(1,n+1)])
    st=12*np.log2(P[:,1]/100);med=np.median(st);d['reg']=med+np.clip(d.get('reg',med)-med,-3.5,3.5);B0=d.get('reg',med)+(st-med)*d.get('relief',1);tail=B0[P[:,0]>P[-1,0]-.12];st=B0
    gain=np.zeros(len(x));dur=[]
    dt=call('Create DurationTier','d',0,L);te=1/d.get('tempo',1)
    ts=np.arange(len(x))/sr;R=np.full(len(W),te)
    for q,w in enumerate(W):
        v=d.get('mots',{}).get(w.strip(',.!?:').lower())
        if not v:continue
        a,b=tm[q],fin[q];cl=lambda u:np.clip(np.minimum((u-a+.05)/.09,(b+.04-u)/.09),0,1)
        st+=v[0]*cl(P[:,0]);R[q]=te*(v[1] if len(v)>1 else 1);gain+=(v[2] if len(v)>2 else 0)*cl(ts)
    if d.get('fin'):a=fin[-1]-max(.3,min(.5,L-tm[-1]+.05));st+=np.clip(d['fin']+d.get('reg',med)-np.median(tail),-6,6)*np.clip((P[:,0]-a)/(L-.12-a),0,1)**1.2
    c_=d.get('reg',med);st=c_+9.5*np.tanh((st-c_)/9.5);st=np.clip(st,-6,17)
    for q in range(len(W)):
        a=0 if q==0 else tm[q]+.002;b=L if q==len(W)-1 else fin[q]-.002
        call(dt,'Add point',a,float(R[q]));call(dt,'Add point',max(b,a+.001),float(R[q]))
    call(pt,'Remove points between',0,L)
    for t,v in zip(P[:,0],st):call(pt,'Add point',float(t),float(100*2**(v/12)))
    call([pt,m],'Replace pitch tier');call([dt,m],'Replace duration tier')
    y=call(m,'Get resynthesis (overlap-add)').values[0]
    # gain par mot appliqué sur l'échelle de temps étirée
    ds=np.array([(fin[q]-tm[q]) for q in range(len(W))]);nt=np.concatenate([[0],np.cumsum(ds*R)]);ot=np.concatenate([[tm[0]],fin]);ot[0]=0
    y*=10**(np.interp(np.interp(np.arange(len(y))/sr,nt,ot),ts,gain)/20)
    v=y[np.abs(y)>.05*np.abs(y).max()];y*=.09/np.sqrt((v**2).mean())*10**(d.get('db',0)/20);q=int(.008*sr);y[:q]*=np.linspace(0,1,q);y[-3*q:]*=np.linspace(1,0,3*q)
    T.append({'l':d['l'],'m':[[w,round(pos+float(np.interp(t,ot,nt)),3)] for w,t in zip(W,tm)],'fin':round(pos+len(y)/sr,3)})
    g=d.get("apres",.12)*float(os.environ.get("SIL",".8"));o+=[y];pos+=len(y)/sr
    # silence réel = fin audible -> début suivant ; la traîne de 60 ms est déjà dans y
    z=int(max(0,g-.04)*sr);o.append(np.zeros(z));pos+=z/sr
x=np.concatenate(o);sf.write(H+'prise.wav',x,SR);json.dump(T,open(H+'jeu-temps.json','w'),ensure_ascii=False);print('durée %.2f'%(len(x)/sr))
