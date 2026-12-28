"""voix.py <film> : prise.wav -> voix calée sur la musique, temps.js (sous-titres et chapitres). Sans argument de plus : JI=.12 JL=.2"""
import sys,json,re,unicodedata,difflib,numpy as np,soundfile as sf,os
F=os.path.dirname(os.path.abspath(__file__))+'/../films/'+sys.argv[1]+'/';T=json.load(open(F+'film.json'))['voix'];NL=len(T);PA={int(k):v for k,v in json.load(open(F+'film.json')).get('pauses',{}).items()};JI,JL=(float(a) for a in sys.argv[2:4]) if len(sys.argv)>3 else (.12,.2);LIB='-l' in sys.argv
n1=lambda s:re.sub(r'[^a-z0-9]','',''.join(c for c in unicodedata.normalize('NFD',s.lower().replace('œ','oe')) if not unicodedata.combining(c)))
def mots(j):
    r=[]
    for k,t in zip(j['tok'],j['ts']):
        if k[0] in ' ▁' or not r:r.append([k.strip(' ▁'),t])
        else:r[-1][0]+=k
    return r
x,sr=sf.read(F+'prise.wav');j=json.load(open(F+'prise.json'));A=[(n1(m).replace('4','quatre'),t) for m,t in mots(j)];A=[a for a in A if a[0]]
W=[(l,k,w) for l,s in enumerate(T) for k,c in enumerate(s.split('|')) for w in c.split() if w not in ':!?;'];B=[n1(w) for *_,w in W]
tm=[None]*len(W)
for o,a0,a1,b0,b1 in difflib.SequenceMatcher(None,[a[0] for a in A],B,autojunk=False).get_opcodes():
    if o=='equal':
        for q in range(a1-a0):tm[b0+q]=A[a0+q][1]
    elif o=='replace':
        for q in range(b1-b0):tm[b0+q]=float(np.interp(q/(b1-b0),np.arange(a1-a0+1)/(a1-a0),[A[z][1] for z in range(a0,a1)]+[A[a1][1] if a1<len(A) else len(x)/sr-.3]))
I=[i for i,v in enumerate(tm) if v is not None];tm=[float(np.interp(i,I,[tm[q] for q in I])) for i in range(len(W))]
h=int(.01*sr);e=np.array([np.sqrt((x[i:i+h]**2).mean()) for i in range(0,len(x)-h,h)]);e=np.convolve(e,np.ones(3)/3,'same');b=e<.022*np.percentile(e,99)
SO={int(k):x_ for k,x_ in json.load(open(F+'film.json')).get('souffles',{}).items()};sil=[];i=0
while i<len(b):
    if b[i]:
        k=i
        while k<len(b) and b[k]:k+=1
        if k-i>=8 or i==0 or k==len(b):sil.append([i*.01,k*.01])
        i=k
    else:i+=1
# un mot qui suit un silence commence à la fin de ce silence
for i in range(len(tm)):
    c=[s for s in sil if s[0]-.1<=tm[i]<=s[1]+.14]
    if c:tm[i]=c[-1][1]
for i in range(1,len(tm)):
    if tm[i]<tm[i-1]+.07:
        z=next((k for k in range(i+1,len(tm)) if tm[k]>tm[i-1]+.14),i+1);tm[i]=tm[i-1]+max(.07,(tm[min(z,len(tm)-1)]-tm[i-1])/(z-i+1))
deb=[next(i for i,w in enumerate(W) if w[0]==l) for l in range(NL)]
y=[];pos=[];t=.12;cur=sil[0][1]-.02;carte=[];C=[]
fin=sil[-1][0]+.1
for s,z in [q for q in sil[1:-1]]+[[fin,fin]]:
    g=min(.05,(z-s)/2);y.append((t,x[int(cur*sr):int((s+g)*sr)]));carte.append((cur,s+g,t));t+=s+g-cur;cur=z-g
    if z==fin:break
    l=next((l for l in range(1,NL) if abs(tm[deb[l]]-z)<.02),None);gap=(min(z-s,JL)+PA.get(l-1,0) if l else min(z-s,JI))-2*g;gap=max(gap,0)+SO.get(next((i for i in range(len(tm)) if abs(tm[i]-z)<.02),-1),0)
    if l and not LIB:
        cib=np.ceil((t+gap+g-.12-.05)/.375)*.375   # la phrase démarre juste après un demi-temps
        gap=cib+.12-t-g
        if l==NL-1:gap=max(gap,0)
    t+=gap
def pn(u):
    for a,b_,c in carte:
        if u<=b_:return c+max(0,u-a)
    return t
N=[round(pn(v),3) for v in tm];FV=t
D=(np.ceil((FV+.6)/.75)*.75 if LIB else np.ceil((FV+.05)/3)*3);DUR=round(D+1.8,2);o=np.zeros(int(DUR*sr))
for a,z in y:
    z=z.copy();q=int(.006*sr);z[:q]*=np.linspace(0,1,q);z[-q:]*=np.linspace(1,0,q);k=int(a*sr);o[k:k+len(z)]+=z[:len(o)-k]
print('fin voix %.2f accord %d'%(FV,D))
if '-e' in sys.argv:sys.exit()
sf.write(F+'voix.wav',o,sr)
bl=[];it=iter(range(len(W)))
for l,s in enumerate(T):
    for c in s.split('|'):
        m=[]
        for w in c.split():
            if w in ':!?;':m[-1][0]+='\u00a0'+w
            else:m.append([w,N[next(it)]])
        bl.append({'l':l,'m':m})
for a,b_ in zip(bl,bl[1:]):a['fin']=b_['m'][0][1]
bl[-1]['fin']=FV
c=[0.]+[round(float(N[deb[l]]-.12),3) for l in range(1,NL)];R=dict(fin=float(DUR),c=c,accord=float(D),fv=round(float(FV),3))
open(F+'temps.js','w').write('const MOTS='+json.dumps(bl,ensure_ascii=False)+',A='+json.dumps(R)+';');json.dump(dict(mots=bl,**R),open(F+'temps.json','w'),ensure_ascii=False)
print('durée',DUR,'voix',round(FV,2),'chapitres',c);print(' '.join(f"{w[0]}@{w[1]:.2f}" for b_ in bl for w in b_['m']))
