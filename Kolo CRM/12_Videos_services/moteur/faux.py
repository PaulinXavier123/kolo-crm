"""faux.py <film> : minutage provisoire (sans voix) pour régler les images avant l'enregistrement -> jeu-temps.json"""
import sys,os,json
H=os.path.dirname(os.path.abspath(__file__));sys.path.insert(0,H);from debit import syl
F=H+'/../films/'+sys.argv[1]+'/';T=[];p=.12
for d in json.load(open(F+'jeu.json')):
    m=[]
    for w in [w for w in d['t'].split() if any(c.isalnum() for c in w)]:m.append([w,round(p,3)]);p+=max(1,syl(w))/4.4+(.14 if w[-1] in ',.!?:' else 0)
    T.append(dict(l=d['l'],m=m,fin=round(p,3)));p+=d['apres']*.8
k=37.6/T[-1]['fin']
for d in T:d['m']=[[w,round(a*k,3)] for w,a in d['m']];d['fin']=round(d['fin']*k,3)
p*=k
json.dump(T,open(F+'jeu-temps.json','w'),ensure_ascii=False)
import numpy as np,soundfile as sf;sf.write(F+'prise.wav',np.zeros(int((p+.1)*24000)),24000)
