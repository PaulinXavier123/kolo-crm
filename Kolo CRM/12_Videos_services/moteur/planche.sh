#!/bin/bash
# planche.sh <film> t1,t2,… sortie.jpg [colonnes] [largeur] : planche de contrôle (4 navigateurs à la fois)
cd $(dirname $0)/..; d=$(mktemp -d); python3 - "$2" <<P | xargs -P4 -I{} node moteur/rendu.js $1 images {} $d
import sys
L=sys.argv[1].split(',');n=-(-len(L)//4)
for i in range(0,len(L),n):print(','.join(L[i:i+n]))
P
n=$(ls $d | wc -l); c=${4:-10}; ffmpeg -v error -y -pattern_type glob -i "$d/*.jpg" -vf "scale=${5:-200}:-1,tile=${c}x$(( (n+c-1)/c ))" -frames:v 1 $3
