#!/bin/bash
# finir.sh <film> son|images|film
cd $(dirname $0)/..; f=films/$1
case $2 in
son) python3 moteur/son.py $1 || exit 1
 I=$(ffmpeg -hide_banner -nostats -i $f/mix.wav -af ebur128 -f null - 2>&1 | grep 'I:' | tail -1 | grep -o '\-[0-9.]*'); G=$(python3 -c "print(-14-($I)+0.6)")
 ffmpeg -v error -y -i $f/mix.wav -af "volume=${G}dB,aresample=192000,alimiter=limit=0.8:attack=3:release=60:level=0,aresample=48000" -c:a pcm_s24le $f/master.wav
 ffmpeg -hide_banner -nostats -i $f/master.wav -af ebur128=peak=true -f null - 2>&1 | grep -E 'I:|LRA:|Peak:' | tail -3 | tr '\n' ' ';;
images) mkdir -p $f/rendu
 python3 - $1 > $f/rendu/plan.txt <<P
import json,sys
n=json.load(open('films/'+sys.argv[1]+'/reperes.json'))['n'];T=sum(n);K=12;c=[0];s=0
for i,x in enumerate(n):
    s+=x
    if s>=T*len(c)/K and len(c)<K:c.append(i+1)
c.append(len(n))
for a,b in zip(c,c[1:]):print(sys.argv[1],a,b)
P
 un(){ read n a b <<<"$1"; o=films/$n/rendu/$a.mp4; [ -f $o ] || { node moteur/rendu.js $n film $a $b films/$n/rendu/tmp-$a.mp4 && mv films/$n/rendu/tmp-$a.mp4 $o; }; }; export -f un
 xargs -P4 -d '\n' -I{} bash -c 'un "{}"' < $f/rendu/plan.txt; echo FINI;;
film) D=$(python3 -c "import json;print(json.load(open('$f/temps.json'))['fin'])"); N=$(python3 -c "print(round($D*60))")
 awk -v p=$PWD '{print "file \047" p "/films/" $1 "/rendu/" $2 ".mp4\047"}' $f/rendu/plan.txt > $f/rendu/liste.txt
 ffmpeg -v error -y -f concat -safe 0 -i $f/rendu/liste.txt -i $f/master.wav -vf "tpad=stop_mode=clone:stop_duration=3,format=yuv420p" -frames:v $N -c:v libx264 -preset slow -crf 20 -maxrate 9M -bufsize 14M -profile:v high -g 120 -colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv -c:a aac -b:a 192k -ar 48000 -t $D -movflags +faststart $f/$1.mp4
 for L in .7 .6 .5; do # le pic après encodage doit rester sous -1 dB
  K=$(ffmpeg -hide_banner -nostats -i $f/$1.mp4 -vn -af ebur128=peak=true -f null - 2>&1 | grep Peak: | tail -1 | grep -o '[-0-9.]*' | head -1); python3 -c "import sys;sys.exit(0 if $K>-1 else 1)" || break
  ffmpeg -v error -y -i $f/$1.mp4 -i $f/master.wav -map 0:v -map 1:a -c:v copy -af "aresample=192000,alimiter=limit=$L:attack=3:release=60:level=0,aresample=48000" -c:a aac -b:a 192k -ar 48000 -t $D -movflags +faststart $f/pic-$1.mp4 && mv $f/pic-$1.mp4 $f/$1.mp4; echo "pic $K -> limite $L"
 done
 ffprobe -v error -show_entries stream=codec_name,width,height,r_frame_rate,nb_frames,duration -of csv=p=0 $f/$1.mp4; ls -la $f/$1.mp4;;
esac
