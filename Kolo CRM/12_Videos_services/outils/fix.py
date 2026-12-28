import sys,json
# fix.py <film> < lignes « ancien ⇒ nouveau »
f='/home/user/kolo-videos/films/'+sys.argv[1]+'/scene.js';s=open(f).read()
for l in sys.stdin.read().split('\n'):
    if '⇒' not in l:continue
    a,b=l.split('⇒');n=s.count(a)
    if n!=1:print('!!',n,a[:80])
    if n:s=s.replace(a,b)
open(f,'w').write(s)
