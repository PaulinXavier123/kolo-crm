"""ed.py <film> : remplacements lus sur l'entrée, un par bloc « avant\n=>\naprès » séparés par une ligne %%"""
import sys
f=sys.argv[1];p=f if f.endswith('.js') else f'films/{f}/scene.js';s=open(p).read()
for b in sys.stdin.read().strip('\n').split('\n%%\n'):
    a,c=b.split('\n=>\n') if '\n=>\n' in b else b.split(' => ')
    n=s.count(a)
    if n!=1:print('!!',f,n,a[:70]);continue
    s=s.replace(a,c)
open(p,'w').write(s)
