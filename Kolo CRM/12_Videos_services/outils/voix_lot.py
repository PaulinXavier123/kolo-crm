"""voix_lot.py : modèle chargé une fois ; file d'attente voix-file.txt, lignes « film REF:graine ». Les fichiers déjà faits sont sautés."""
import os,time,sys,json,torch,soundfile as sf,warnings;warnings.filterwarnings('ignore')
s=open('clone2.py').read();exec(s[:s.index('D=json.load')])
torch.set_num_threads(int(os.environ.get('FILS','4')));vide=0
while vide<720:
    fait=False
    for l in open('voix-file.txt').read().split('\n'):
        if not l.strip():continue
        f,q,*sel=l.split();r,g=q.split(':');L=json.load(open(f'/home/user/kolo-videos/films/{f}/phrases.json'))['voix'];d=f'v/{f}';os.makedirs(d,exist_ok=True)
        if os.path.exists(f'{d}/ok-{r}{g}'):continue
        P=m.create_voice_clone_prompt(ref_audio=f'ref{r}.wav',ref_text=RT[r]);t=time.time();torch.manual_seed(int(g))
        w=[None]*len(L);O=sorted([int(z) for z in sel[0].split(',')] if sel else [i for i in range(len(L)) if L[i]],key=lambda i:len(L[i]))   # par paquets de longueurs proches : moins de mémoire, plus vite
        for z in range(0,len(O),7):
            I=O[z:z+7]
            with torch.inference_mode():y,sr=m.generate_voice_clone(text=[L[i] for i in I],language=['French']*len(I),voice_clone_prompt=P*len(I),max_new_tokens=200)
            for i,x in zip(I,y):w[i]=x
        for k,x in enumerate(w):
            if x is not None:sf.write(f'{d}/p-{r}{g}-{k}.wav',x,sr)
        open(f'{d}/ok-{r}{g}','w').write('');print(f,q,[round(len(x)/sr,1) for x in w if x is not None],round(time.time()-t),'s',flush=True);fait=True;break
    if fait:vide=0
    else:time.sleep(5);vide+=1
