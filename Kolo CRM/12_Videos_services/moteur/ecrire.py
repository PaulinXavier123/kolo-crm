"""ecrire.py <film> : films/<film>/script.txt -> film.json, phrases.json (voix), jeu.json (direction).
script.txt : 1re ligne « service », puis une phrase par ligne :  bloc ; intention ; texte avec | (sous-titres) et *mots appuyés*"""
import sys,os,json,re
F=os.path.dirname(os.path.abspath(__file__))+'/../films/'+sys.argv[1]+'/';L=[l.rstrip('\n') for l in open(F+'script.txt') if l.strip()];S=L[0];P=[l.split(';',2) for l in L[1:]]
#      hauteur finale allure silence niveau
I=dict(question=(4.4,6,.98,.42,.2),complice=(5.2,-1,.97,.34,0),elan=(5.6,1,1.04,.3,.4),constat=(3.4,-3,.98,.34,0),deception=(2.2,-5,.92,.5,-.2),grave=(1.4,-6,.88,.58,0),revelation=(3.6,-3,.94,.46,.8),
 kolo=(4.6,-2,.97,.36,1),etape=(3.7,-3,1.0,.34,.2),trouvaille=(5.8,0,.95,.48,1),haleine=(4.8,6,1,.42,0),suspense=(2.6,1.5,.95,.36,-.3),joie=(6,-1,.97,.55,1),vous=(3.8,5.5,.93,.4,.2),pose=(2.8,-3,.92,.46,.1),lien=(3.7,-4,.95,.1,.4))
bl={};jeu=[];ordre=[];tx=[]
for k,(b,i,t) in enumerate(P):
    muet=b.startswith('#');b=int(b.strip('#'));i=i.strip();t=t.strip()
    for z,m_ in re.findall(r'(\{[^}]*\})|([^{}]+)',t):
        for w_ in re.sub(r'[*|{}]','',z or m_).split():
            if w_ not in ':!?;':ordre.append([w_,b,int(muet or bool(z))])
    t=re.sub(r'\s*\{[^}]*\}','',t).strip()
    if muet:tx.append('');continue
    ap=re.findall(r'\*([^*]+)\*',t);t=t.replace('*','');bl.setdefault(b,[]).append(t);net=re.sub(r'\s*\|\s*',' ',t)
    tx.append(net);r=I[i];m={w.strip(',.!?:').lower():[1.4,1.1,1.6] for a in ap for w in a.split()}
    jeu.append(dict(l=b,t=net,prise='B1',k=k,i=i,reg=r[0],fin=r[1],relief=1,allure=r[2],apres=r[3],db=r[4],mots=m))
json.dump(dict(slug=sys.argv[1],service=S,voix=[' | '.join(bl[b]) for b in sorted(bl)],ordre=ordre),open(F+'film.json','w'),ensure_ascii=False,indent=1)
json.dump(dict(slug=sys.argv[1],voix=tx),open(F+'phrases.json','w'),ensure_ascii=False)
old={j['k']:j['prise'] for j in json.load(open(F+'jeu.json'))} if '-garde' in sys.argv else {}
for j in jeu:j['prise']=old.get(j['k'],j['prise'])
json.dump(jeu,open(F+'jeu.json','w'),ensure_ascii=False,indent=1);print(S,len(jeu),'phrases',sum(len(j['t'].split()) for j in jeu),'mots')
