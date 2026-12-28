#!/bin/bash
# mots.sh <film> : vérifie d'un coup tous les w('mot',bloc,n) de la scène contre la minuterie provisoire
cd /home/user/kolo-videos; python3 - $1 <<'P'
import re,json,sys
f='films/'+sys.argv[1]
s=open(f+'/scene.js').read();t=open(f+'/script.txt').read().split('\n')[1:]
B={}
for l in t:
    if l.count(';')<2:continue
    b,_,x=l.split(';',2);b=b.strip('#');B.setdefault(int(b),[]).extend(re.sub(r"[*|{}]",'',x).lower().split())
n=lambda m:m.strip('.,;:!?…«»')
for m,b,k in re.findall(r"\bw\('([^']+)',(\d)(?:,(\d))?\)",s):
    c=[x for x in B[int(b)] if n(x)==m]
    if len(c)<=int(k or 0):print('ABSENT',m,b,k,[x for x in B[int(b)] if m[:4] in x])
P
