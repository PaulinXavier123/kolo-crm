#!/bin/bash
# planche.sh <film> t1,t2,… sortie.jpg [colonnes] [largeur]
cd $(dirname $0)/..; d=$(mktemp -d); IFS=, read -ra T <<<"$2"; n=${#T[@]}; for k in 0 1; do l=$(for ((i=k;i<n;i+=2)); do echo ${T[i]}; done | paste -sd,); [ -n "$l" ] && node monde/rendu.js $1 images $l $d & done; wait
C=${4:-8}; ffmpeg -v error -y -pattern_type glob -i "$d/*.jpg" -vf "scale=${5:-250}:-1,tile=${C}x$(((n+C-1)/C))" -frames:v 1 $3
