#!/bin/bash
# seg.sh <film> <début>… : refait seulement ces morceaux puis remonte le film (voix en pause)
O=/tmp/claude-0/s/628525520403/scratchpad/sv; cd /home/user/kolo-videos; f=$1; shift; 
for a in "$@"; do while [ $(jobs -rp | wc -l) -ge 4 ]; do sleep .5; done; mv films/$f/rendu/$a.mp4 $O/vieux/$f-$a.mp4; b=$(awk -v a=$a '$2==a{print $3}' films/$f/rendu/plan.txt); (node monde/rendu.js $f film $a $b films/$f/rendu/tmp-$a.mp4 && mv films/$f/rendu/tmp-$a.mp4 films/$f/rendu/$a.mp4) & done; wait
bash monde/finir.sh $f film; echo SEG FINI
