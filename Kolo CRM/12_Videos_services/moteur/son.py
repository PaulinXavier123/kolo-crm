"""son.py <film> : bande-son, même recette que la démo v4 : musique devant, eau en retrait ; voix + gouttes d'eau synthétisées, calées sur chaque geste + « Curiosity » (Diego Nava, Mixkit)."""
import sys,os,json,subprocess,numpy as np,soundfile as sf
from scipy.signal import butter,sosfilt,sosfiltfilt,fftconvolve,resample_poly
SR=48000;H_=os.path.dirname(os.path.abspath(__file__))+'/../';F=H_+'films/'+sys.argv[1]+'/';A=json.load(open(F+'temps.json'));C=A['c'];AC=A['accord'];D=A['fin'];n=int(D*SR);R=np.random.default_rng(7)
def filtre(x,a,b=None,o=2):
    s=butter(o,a,'high',fs=SR,output='sos') if b is None else butter(o,b,'low',fs=SR,output='sos') if a is None else butter(o,[a,b],'band',fs=SR,output='sos')
    return sosfilt(s,x,axis=0)
# --- musique : départ au début d'une phrase (ou à sa moitié), raccord entre deux phrases, dernier accord (95,97 s) posé juste après la voix
m=np.frombuffer(subprocess.run(['ffmpeg','-v','0','-i',H_+'audio/curiosity.mp3','-ac','2','-ar',str(SR),'-f','f32le','-'],capture_output=True).stdout,np.float32).reshape(-1,2)
s0=(-AC)%6;t0=5.985+s0;cf=24-s0;c=int((cf-.015)*SR);x=int(.03*SR);f=np.linspace(0,1,x)[:,None];mus=np.zeros((n,2));s1=int(t0*SR);b0=int((95.97+.015-AC+cf-.015)*SR)
mus[:c+x]=m[s1:s1+c+x];mus[c:c+x]*=1-f;z=m[b0:b0+n-c].copy();z[:x]*=f;mus[c:c+len(z)]+=z
# --- fx : bulles de Minnaert (sinus très amorti dont la hauteur monte), impact, éclaboussure, courant
NOTES=np.array([622.25,739.99,830.61,932.33,1108.73])   # ré#, fa#, sol#, la#, do# : dans le ton du morceau
def note(k,o=0):return NOTES[k%5]*2.**(k//5+o)
sec=np.zeros((n,2));mou=np.zeros((n,2))
def pose(s,t,g=1,pan=0,rev=.35):
    i=int(t*SR);j=max(0,i);s=s[j-i:];k=min(n-j,len(s))
    if k<=0:return
    a=(np.clip(pan,-.8,.8)+1)*np.pi/4;L=np.array([np.cos(a),np.sin(a)])*2**.5*g;w=(s[:k,None] if s.ndim==1 else s[:k])*L;sec[j:j+k]+=w;mou[j:j+k]+=w*rev
def bulle(f,tau,monte=.35,d=None,att=.002):
    d=d or tau*7;t=np.arange(int(d*SR))/SR;h=f*(1+monte*(1-np.exp(-t/(tau*1.6))));return np.sin(2*np.pi*np.cumsum(h)/SR)*np.exp(-t/tau)*np.minimum(1,t/att)
def impact(d=.006,f=2600):
    x=R.standard_normal(int(.05*SR))*np.exp(-np.arange(int(.05*SR))/SR/d);return filtre(x,f*.5,f*2)
def mel(*L):
    y=np.zeros(max(int(t*SR)+len(s) for t,s,_ in L))
    for t,s,g in L:i=int(t*SR);y[i:i+len(s)]+=s*g
    return y
def goutte(f,corps=1.):     # « ploc » : petit choc à la surface, puis la bulle
    return mel((0,impact(.0022,3200),.22),(.006,bulle(f,.032*corps,.42),.9),(.004,bulle(f*.5,.045*corps,.25),.35),(.062,bulle(f*1.5,.016,.5),.2))
def micro(f):return mel((0,bulle(f,.011,.3,.08,.001),.8),(0,impact(.001,5000),.12))
def clic(f=370):            # goutte ronde et franche
    return mel((0,impact(.003,2200),.45),(.001,bulle(f*.5,.05,.7),.8),(.008,bulle(f*1.5,.034,.5),.75),(.075,bulle(f*3,.018,.4),.22))
def bloup(f,d=.13):         # bulle qui remonte et perce la surface
    t=np.arange(int(d*SR))/SR;p=t/d;h=f*.45*(2.4**(p**1.3));y=np.sin(2*np.pi*np.cumsum(h)/SR)*np.sin(np.pi*p**.7)**1.2
    return mel((0,y,.8),(d*.86,goutte(f*1.35,.8),.65))
def courant(d,b=(350,1500),sommet=.5,grain=1.):   # eau qui passe : souffle filtré qui ondule + nuée de bulles
    N=int(d*SR);p=np.arange(N)/N;env=np.where(p<sommet,np.sin(np.pi/2*np.clip(p/sommet,0,1))**2,np.cos(np.pi/2*np.clip((p-sommet)/(1-sommet),0,1))**2)
    y=np.zeros((N,2))
    for c in(0,1):
        w=filtre(R.standard_normal(N),*b);o=filtre(R.standard_normal(N),None,9);w*=1+.55*o/np.abs(o).max();y[:,c]=w/np.abs(w).max()*.6
    y*=env[:,None]
    for _ in range(int(d*42*grain)):
        u=R.beta(2.4,2.4);g=np.interp(u,p[::200],env[::200])*R.uniform(.05,.22);s=bulle(R.uniform(500,2300),R.uniform(.006,.02),.4);i=int(u*N);k=min(N-i,len(s));a=R.uniform(.25,.95);y[i:i+k,0]+=s[:k]*g*a;y[i:i+k,1]+=s[:k]*g*(1.2-a)
    return y
def plouf(g=1.):            # éclaboussure : creux grave, gerbe, retombée de gouttelettes
    N=int(1.1*SR);t=np.arange(N)/SR;y=np.zeros((N,2));bas=np.sin(2*np.pi*np.cumsum(58+55*np.exp(-t/.05))/SR)*np.exp(-t/.16)*np.minimum(1,t/.003)
    for c in(0,1):
        w=filtre(R.standard_normal(N),500,5200);y[:,c]=bas*.75+w/np.abs(w).max()*.42*np.exp(-t/.11)*np.minimum(1,t/.006)
    for f,q,a in((233,.02,.6),(415,.055,.5),(622,.1,.35)):s=bulle(f,.06,.6);i=int(q*SR);y[i:i+len(s)]+=s[:,None]*a
    for _ in range(26):
        q=.1+R.exponential(.2)
        if q<.95:s=micro(note(int(R.integers(3,12))));i=int(q*SR);k=min(N-i,len(s));a=R.uniform(.2,1);y[i:i+k]+=s[:k,None]*np.array([a,1.2-a])*.3*np.exp(-q/.45)
    return y*g
S=json.load(open(F+'reperes.json'));P=S['pos'];J=[]
def px(t):return .55*(P[min(len(P)-1,max(0,int(t*60)))]-540)/540
EV=[]
def q(nom,s,t,g=1,pan=0,rev=.35):J.append((t,nom));EV.append([nom,s,t,g,pan,rev])
G=.085
for i,t in enumerate(S['FR']):q('frappe',micro(note([5,7,6,8,7,9,8,6][i%8])),t,G*.75,-.3+.6*(i%20)/19)
for t in S['CL']:q('clic',clic(330 if t==S['CL'][-1] else 392),t,G*1.6,px(t))
for k,(t,w) in enumerate(S['TI']):
    for i in range(w):q('titre',goutte(note([0,2,3,5,4][i]+(k%2),0),.8),t+.12+i*.07,G*.42,-.25+.5*i/max(1,w-1),.6)
fins={}
for i,(t,ax,fin) in enumerate(S['PO']):
    q('sortie',bloup(note([0,2,3,1,4,2,5,3][i%8]),.13),t-.02,G*1.25,np.clip((ax-540)/620,-.7,.7));fins.setdefault(round(fin,2),[]).append(ax)
for fin,XX in fins.items():
    if fin<D:
        for i,ax in enumerate(XX):q('retour',goutte(note(4-i%5,-1),.9),fin+.1+i*.045,G*.55,np.clip((ax-540)/620,-.7,.7))
der=-9
for i,(t,k) in enumerate(sorted(S['AN'])):
    if t-der<.05:continue
    der=t;q('apparition',goutte(note([1,3,2,4,0][i%5],0),.7),t+.04,G*.55,(-.25,.1,.25)[i%3],.4)
for t,d in S['EC']:q('défilement',courant(d*1.05,(300,1300),.5),t-.02,G*.85,0,.2)
for t,d,k in S['CU'][1:]:
    if d>=.6:q('curseur',courant(d,(900,2600),.55,.6),t-d,G*.26,0,.15)
CH=[t for t in S['FO'][1:]]
for i,t in enumerate(CH):
    fort=i in(1,3,len(CH)-1);q('vague',courant(.9,(240,2000),.6,1.1),t-.9*.45,G*(1.3 if fort else 1),(-.15,.15)[i%2],.3)
    if fort:q('plongeon',plouf(),t+.18,G*1.1,0,.5)
for t,d,z in S['CAM']:
    if z:q('zoom',courant(.62,(420,3400),.62,1.4),t+d*.62-.62*.62,G*1.2,0,.25);q('calage',goutte(note(0,-1),1.5),t+d*.72,G*1.2,0,.5)
SON={'goutte':lambda:goutte(note(2),1.1),'bloup':lambda:bloup(349,.2),'plouf':plouf,'clic':clic,'micro':lambda:micro(note(6))}
for n_,t in S['plus']:q(n_,SON[n_](),t,G,0,.4)
q('logo',bloup(277,.24),S['K']+.05,G*1.6,-.2,.7)
for i in range(4):q('signature',goutte(note((0,2,3,4)[i]),1),S['fin']['mots']+.12+.09*i,G*.7,-.3+.15*i,.6)
q('adresse',bloup(466,.16),S['fin']['tb']-.02,G*1.35);q('dernière goutte',goutte(note(0),1.6),AC,G*1.1,0,1.)
# petite réverbération de bassin
N=int(.9*SR);t=np.arange(N)/SR;ir=np.stack([filtre(R.standard_normal(N),350,5200) for _ in(0,1)],1)*np.exp(-t/.2)[:,None];ir[:int(.012*SR)]=0;ir/=np.sqrt((ir**2).sum(0))
# --- voix
v,sr=sf.read(F+'voix.wav');v=resample_poly(v,2,1);w=np.zeros(n);w[:min(n,len(v))]=v[:n];w=sosfiltfilt(butter(2,85,'high',fs=SR,output='sos'),w)
w=w+.38*filtre(w,2300,5200,1)+.22*filtre(w,130,260,1)
ess=filtre(w,5800,10500);e=np.sqrt(np.convolve(ess**2,np.ones(240)/240,'same'));w-=ess*np.clip((e-.03)/.05,0,.6)
def suiveur(x,a,r):
    k=48;h=np.abs(x[:len(x)//k*k]).reshape(-1,k).max(1);y=np.empty_like(h);c=0.;A,Rl=np.exp(-k/SR/a),np.exp(-k/SR/r)
    for i,q_ in enumerate(h):c=q_+(c-q_)*(A if q_>c else Rl);y[i]=c
    return np.interp(np.arange(len(x)),np.arange(len(y))*k+k/2,y)
w/=np.abs(w).max();e=suiveur(w,.004,.12);g=np.minimum(1,(np.maximum(e,1e-5)/.22)**(-.62));w*=g**.8;w/=np.sqrt((w[np.abs(w)>.03]**2).mean());w*=.2
vr=np.stack([fftconvolve(filtre(w,300,4500),ir[:,c]*np.exp(-t/.09))[:n] for c in(0,1)],1);voix=np.stack([w,w],1)+vr*.05
# --- mélange : la musique et l'eau s'écartent devant la voix
L=A['mots'];pr=np.zeros(n)
for b in L:pr[int((b['m'][0][1]-.12)*SR):int((b['fin']+.1)*SR)]=1
k=int(.22*SR);h=np.hanning(k);pr=np.clip(fftconvolve(pr,h/h.sum(),'same'),0,1)
# --- chaque geste est dosé pour ressortir de la voix et de la musique à cet instant
MU,DU=.78,.54   # niveau de la musique, retrait sous la voix
fond=(voix+mus*(MU*(1-DU*pr))[:,None]).mean(1);pas=[]
for nom,s_,t_,g_,p_,rv in EV:
    i=max(0,int(t_*SR));k=int(.12*SR) if len(s_)<.45*SR else min(len(s_),int(.9*SR));x_=(s_ if s_.ndim==1 else s_.mean(1))[:k]*g_*(1-.3*pr[min(n-1,i)]);x_=np.pad(x_,(0,k-len(x_)));y_=fond[i:i+k];h_=np.hanning(k)
    f_=np.fft.rfftfreq(k,1/SR);a_=np.abs(np.fft.rfft(x_))**2;b_=np.abs(np.fft.rfft(y_*h_,k))**2*1.6
    em=max(10*np.log10((a_[(f_>=z)&(f_<z*1.41)].sum()+1e-9)/(b_[(f_>=z)&(f_<z*1.41)].sum()+1e-7)) for z in 300*2**(np.arange(9)/2))
    dg=float(np.clip({'frappe':3,'saisie':2,'apparition':0,'curseur':-7,'défilement':-4,'vague':-3,'zoom':1,'titre':2}.get(nom,4)-em,-5,4));pas.append(dg);pose(s_,t_,g_*10**(dg/20),p_,rv)
print('réglage moyen',round(np.mean(pas),1),'dB')
fx=sec+np.stack([fftconvolve(mou[:,c],ir[:,c])[:n] for c in(0,1)],1)*.6
fx=np.tanh(fx/.6)*.6
ef=suiveur(np.abs(fx).max(1),.005,.15);gm=MU*(1-DU*pr)
fxg=1-.3*pr
fin=np.ones(n);fin[:int(.2*SR)]=np.linspace(0,1,int(.2*SR));k=int(1.6*SR);fin[-k:]=np.cos(np.linspace(0,np.pi/2,k))**1.5
mus=mus-filtre(mus,1100,3800,1)*(.42*pr)[:,None]   # la musique laisse passer les consonnes
pistes={'p-voix':voix,'p-eau':fx*fxg[:,None],'p-musique':mus*gm[:,None]};mix=sum(pistes.values())*fin[:,None]
for k,s in{**pistes,'mix':mix}.items():sf.write(F+f'{k}.wav',s.astype(np.float32),SR,subtype='FLOAT')
json.dump(sorted(J),open(F+'sons.json','w'),ensure_ascii=False)
r=lambda s:20*np.log10(np.sqrt((s**2).mean())+1e-9);V=pr>.95
print(len(J),'sons ;',{k:(round(r(s[V]),1),round(r(s[~V]),1)) for k,s in pistes.items()},'(dB pendant / hors voix)')
