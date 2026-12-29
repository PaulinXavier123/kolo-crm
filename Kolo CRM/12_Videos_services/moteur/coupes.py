"""coupes.py [film…] : repères de scene.js posés sur des mots coupés du texte, dans des scènes toujours à l'image"""
import re,sys,json
nz=lambda s:re.sub(r"[^a-zàâéèêëîïôùûç’'-]",'',s.lower())
films=sys.argv[1:] or [f for f in open('/tmp/claude-0/s/628525520403/scratchpad/sv/rendu-file.txt').read().split()]
for f in films:
    W=[]
    for l in open(f'films/{f}/script.txt').read().split('\n')[1:]:
        if l.count(';')<2:continue
        tout=l[0]=='#';k,_,t=l.lstrip('#').split(';',2);cut=False
        for m in re.split(r'([{}\s]+)',t):
            if '{' in m:cut=True
            if '}' in m:cut=False
            if nz(m) and not re.fullmatch(r'[{}\s|]+',m):W.append((nz(m),int(k),tout or cut,tout))
    s=open(f'films/{f}/scene.js').read();V={}
    for v,a,k,n in re.findall(r"(\w+)=w\('([^']+)',(\d)(?:,(\d))?\)",s):
        x=[z for z in W if z[0]==a and z[1]==int(k)]
        if len(x)>int(n or 0):V[v]=(a,x[int(n or 0)][2])
    morts={v for v,(a,c) in V.items() if c}
    out=[]
    for i,l in enumerate(s.split('\n'),1):
        if 'ouvre(' not in l:continue
        o=re.search(r'ouvre\(t,(\w+)',l);
        ids=set(re.findall(r'\bt[A-Z]\w*',l));m=ids&morts;vi=(ids&set(V))-morts
        dec=re.search(r'\b'+(o.group(1) if o else '')+r'=([^,;]+)',s);src=dec.group(1) if dec else ''
        scenemorte=any(x in src for x in morts)
        if scenemorte and len(vi)>0:print('SCENE PERDUE',f,i,o.group(1),src[:40],'mots vivants',[V[x][0] for x in vi])
        if m and not scenemorte:out.append((i,o and o.group(1),src[:30],[f'{x}:{V[x][0]}' for x in sorted(m)],'vivants',len(vi)))
    if out:
        print('##',f)
        for x in out:print('  ',*x)
