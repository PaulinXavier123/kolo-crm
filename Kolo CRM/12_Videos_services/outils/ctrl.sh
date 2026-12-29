#!/bin/bash
# ctrl.sh <film> : contrôle du MP4 fini (durée, noir, figé, volume) + planche 20 vues
F=/home/user/kolo-videos/films/$1/$1.mp4; D=$(ffprobe -v error -show_entries format=duration -of csv=p=0 $F)
(ffmpeg -hide_banner -nostats -i $F -vf "scale=270:-2,blackdetect=d=0.25:pix_th=0.05,freezedetect=n=0.0004:d=1.6" -an -f null - 2>&1 | grep -E 'black_start|freeze_(start|dur)' | cut -c1-120)&
(ffmpeg -hide_banner -nostats -i $F -vn -af ebur128=peak=true -f null - 2>&1 | grep -E '^ +(I|Peak):')&
(ffmpeg -v error -y -i $F -vf "fps=30/$D,scale=170:-2,tile=15x2" -frames:v 1 fin-$1.jpg)&
(python3 noir.py $F)&
wait; ffprobe -v error -show_entries stream=codec_name,width,height,r_frame_rate:format=duration,size -of csv=p=0 $F
