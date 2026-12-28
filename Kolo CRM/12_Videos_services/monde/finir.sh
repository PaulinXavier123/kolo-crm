#!/bin/bash
# finir.sh <film> son|images|film
cd $(dirname $0)/..; f=films/$1; PAR=${PAR:-4}
case $2 in
son) node monde/rendu.js $1 compte $f/reperes.json && python3 monde/son.py $1 || exit 1
 I=$(ffmpeg -hide_banner -nostats -i $f/mix.wav -af ebur128 -f null - 2>&1 | grep 'I:' | tail -1 | grep -o '\-[0-9.]*'); G=$(python3 -c "print(-14-($I)+0.6)")
 ffmpeg -v error -y -i $f/mix.wav -af "volume=${G}dB,aresample=192000,alimiter=limit=0.8:attack=3:release=60:level=0,aresample=48000" -c:a pcm_s24le $f/master.wav
 ffmpeg -hide_banner -nostats -i $f/master.wav -af ebur128=peak=true -f null - 2>&1 | grep -E 'I:|LRA:|Peak:' | tail -3 | tr '\n' ' ';;
images) mkdir -p $f/rendu
 python3 - $1 > $f/rendu/plan.txt <<P
import json,sys
r=json.load(open('films/'+sys.argv[1]+'/reperes.json'));N=r['N'];n=[r['n'][min(i//3,len(r['n'])-1)]+.3 for i in range(N)];T=sum(n);K=24;c=[0];s=0
for i,x in enumerate(n):
    s+=x
    if s>=T*len(c)/K and len(c)<K:c.append(i+1)
c.append(N)
for a,b in zip(c,c[1:]):print(sys.argv[1],a,b)
P
 un(){ read n a b <<<"$1"; o=films/$n/rendu/$a.mp4; [ -f $o ] || { node monde/rendu.js $n film $a $b films/$n/rendu/tmp-$a.mp4 && mv films/$n/rendu/tmp-$a.mp4 $o; }; }; export -f un
 xargs -P$PAR -d '\n' -I{} bash -c 'un "{}"' < $f/rendu/plan.txt; echo FINI;;
film) bash moteur/finir.sh $1 film;;
esac
