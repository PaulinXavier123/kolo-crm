"""temps.py <film> : prise.wav + jeu-temps.json -> voix.wav, temps.json (sous-titres d'après film.json, | = coupe)"""
import sys,os,json,re,unicodedata,numpy as np,soundfile as sf
F=os.path.dirname(os.path.abspath(__file__))+'/../films/'+sys.argv[1]+'/';V=json.load(open(F+'film.json'))['voix'];T=json.load(open(F+'jeu-temps.json'));x,sr=sf.read(F+'prise.wav')
n1=lambda s:re.sub(r'[^a-z0-9]','',''.join(c for c in unicodedata.normalize('NFD',s.lower().replace('œ','oe')) if not unicodedata.combining(c)))
W=[(p['l'],n1(w),t) for p in T for w,t in p['m']];i=0;bl=[]
for l,s in enumerate(V):
    for c in s.split('|'):
        m=[]
        for w in c.split():
            if w in ':!?;':m[-1][0]+='\u00a0'+w;continue
            assert W[i][:2]==(l,n1(w)),(W[i],l,w);m.append([w,W[i][2]]);i+=1
        bl.append({'l':l,'m':m})
assert i==len(W);FV=T[-1]['fin']
for a,b in zip(bl,bl[1:]):a['fin']=b['m'][0][1]
bl[-1]['fin']=FV;D=float(np.ceil((FV+.6)/.75)*.75);DUR=40.0;D=min(D,38.25);assert FV<38.1,('voix trop longue',FV);o=np.zeros(int(DUR*sr));k=min(len(x),len(o));o[:k]=x[:k];sf.write(F+'voix.wav',o,sr)
c=[0.]+[round(next(b['m'][0][1] for b in bl if b['l']==l)-.12,3) for l in range(1,len(V))]
od=json.load(open(F+'film.json')).get('ordre');q=iter([t for *_,t in W]);od=[[w,l,1e9 if c_ else next(q)] for w,l,c_ in od] if od else None
json.dump(dict(ordre=od,mots=bl,fin=DUR,c=c,accord=D,fv=round(FV,3)),open(F+'temps.json','w'),ensure_ascii=False);print('voix',FV,'film',DUR,c)
