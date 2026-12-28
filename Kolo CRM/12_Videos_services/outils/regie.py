"""regie.py : après chaque prise B, refait seulement les phrases faibles avec la référence A (puis B:2), choisit, dirige, minute ; pose films/<f>/voix-ok"""
import os,re,subprocess as sp,time
K='/home/user/kolo-videos/films/'
def notes(f):
    r=sp.run(['../tts/qw/bin/python','jugev.py',f],capture_output=True,text=True);L=re.findall(r'^(\d+) \w+ note ([\d.]+) débit ([\d.]+) mots ([\d.]+)',r.stdout,re.M)
    return [(int(k),float(n),float(w)) for k,n,_,w in L],r
while not os.path.exists('stop-chaine'):
    Q=[l for l in open('voix-file.txt').read().split('\n') if l.strip()];F=list(dict.fromkeys(l.split()[0] for l in Q))
    for f in F:
        if os.path.exists(K+f+'/voix-ok') or os.path.exists(K+f+'/voix-ok-echec'):continue
        M=[l.split()[1].replace(':','') for l in Q if l.split()[0]==f]
        if not all(os.path.exists(f'v/{f}/ok-{m}') for m in M):continue
        L,r=notes(f)
        if not L:print(f,'ERREUR',r.stderr[-300:],flush=True);time.sleep(20);continue
        seuil,nxt=((5.5,'A:1') if 'A1' not in M else (9,'B:2') if 'B2' not in M else (99,None))
        bad=[k for k,n,w in L if n>seuil or w<.93]
        if nxt and bad:
            Q=[l for l in open('voix-file.txt').read().split('\n') if l.strip()];i=max(j for j,l in enumerate(Q) if l.split()[0]==f);Q.insert(i+1,f'{f} {nxt} '+','.join(map(str,bad)));open('voix-file.txt','w').write('\n'.join(Q)+'\n');print(f,'à refaire',nxt,bad,flush=True);break
        r=sp.run(['./voixfin.sh',f],capture_output=True,text=True).stdout;print(f,'VOIX OK',max(n for _,n,_ in L),min(w for *_,w in L),[l for l in r.split('\n') if re.match('allure|syll|voix|TROP',l)][-4:],flush=True)
        if 'syll/s' in r and 'TROP' not in r:open(K+f+'/voix-ok','w').write('')
    time.sleep(4)
