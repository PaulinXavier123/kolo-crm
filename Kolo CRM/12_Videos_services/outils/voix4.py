"""voix3.py : comme voix2.py, mais enregistre plusieurs films en même temps (LOT). Chaque film garde une seule prise continue. Arrêt : fichier stop-voix."""
import sys,json,re,os,subprocess as sp,shutil,time
from concurrent.futures import ThreadPoolExecutor
s=open('clone2.py').read();exec(s[:s.index('D=json.load')]);torch.set_num_threads(int(os.environ.get('FILS','3')));K='/home/user/kolo-videos/films/';LOT=int(os.environ.get('LOT','6'))
ESS=[('N1',1,.7),('N1',2,.7),('N2',1,.7),('N1',3,.6)];PR={};E={};B={}
def note(f):
    n=json.load(open(K+f+'/voix-note.json'));return n,(1-n['sons'])*100+4*len(n['mal'])+max(0,n['ecart']-3)+max(0,(n['max']-n['min'])/n['vitesse']*100-12)*.4
def texte(f):
    tx=' '.join(x for x in json.load(open(K+f+'/phrases.json'))['voix'] if x);D=json.load(open('dit.json')) if os.path.exists('dit.json') else {}
    for a,b in (D.get('*',{})|D.get(f,{})).items():tx=tx.replace(a,b)
    return tx
def controle(a):
    f,w,k=a;r,g,_=ESS[k];q=sp.run(['python3','/home/user/kolo-videos/moteur/egal.py',f,w],capture_output=True,text=True)
    if q.returncode:print(f,r,g,'ERREUR',q.stderr[-300:],flush=True)
    else:
        n,c=note(f);print(f,r,g,'cout %.1f'%c,json.dumps(n,ensure_ascii=False),flush=True)
        if f not in B or c<B[f][0]:
            B[f]=(c,w)
            for x in('prise.wav','jeu-temps.json','voix-note.json'):shutil.copy(K+f+'/'+x,K+f+'/best-'+x)
        if c<3 and not n['mal']:return fin(f)
    E[f]=k+1
    if k+1>=len(ESS):fin(f)
def fin(f):
    if f not in B:open(K+f+'/voix-ok-echec','w').write('');return
    for x in('prise.wav','jeu-temps.json','voix-note.json'):shutil.copy(K+f+'/best-'+x,K+f+'/'+x)
    q=sp.run(['python3','/home/user/kolo-videos/moteur/temps.py',f],capture_output=True,text=True)
    if q.returncode:print(f,'TEMPS',q.stderr[-300:],flush=True)
    open(K+f+'/voix-ok','w').write('');print(f,'VOIX OK',B[f],q.stdout.strip(),flush=True)
P_=ThreadPoolExecutor(2)
while not os.path.exists('stop-voix'):
    F=[f for f in open('voix2-file.txt').read().split() if not os.path.exists(K+f+'/voix-ok') and not os.path.exists(K+f+'/voix-ok-echec')]
    if not F or os.path.exists('rendu-en-cours'):time.sleep(3);continue
    G=F[:LOT];K_={f:E.get(f,0) for f in G};W={f:f'une/{f}-{ESS[K_[f]][0]}{ESS[K_[f]][1]}.wav' for f in G}
    pret=[f for f in G if os.path.exists(W[f])]
    if pret:list(P_.map(controle,[(f,W[f],K_[f]) for f in pret]));continue
    t=time.time();L=[]
    for f in G:
        r=ESS[K_[f]][0];P=PR.get(r) or PR.setdefault(r,m.create_voice_clone_prompt(ref_audio=f'ref{r}.wav',ref_text=RT[r]));L.append(P[0] if isinstance(P,list) else P)
    torch.manual_seed(int(time.time()))
    open('en-lot','w').write('');os.system('pkill -STOP -f [i]cones2.py')
    with torch.inference_mode():y,sr=m.generate_voice_clone(text=[texte(f) for f in G],language=['French']*len(G),voice_clone_prompt=L,max_new_tokens=560,temperature=.7)
    for f,a in zip(G,y):sf.write(W[f],a,sr)
    os.path.exists('en-lot') and os.rename('en-lot','lot-fini');import ctypes,gc;gc.collect();ctypes.CDLL('libc.so.6').malloc_trim(0);os.system('pkill -CONT -f [i]cones2.py')
    print('LOT',[W[f][4:-4] for f in G],round(time.time()-t),'s',[round(len(a)/sr,1) for a in y],flush=True)
    list(P_.map(controle,[(f,W[f],K_[f]) for f in G]))
