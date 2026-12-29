#!/bin/bash
# livre.sh n:film:nom… : contrôle, copie pour envoi, mise en ligne
cd /tmp/claude-0/s/628525520403/scratchpad/sv; N=""
for x in "$@"; do IFS=: read n f m <<< "$x"; echo "== $n $f"; timeout 60 bash ctrl.sh $f; cp /home/user/kolo-videos/films/$f/$f.mp4 ../envoi/Kolo-video-$(printf %02d $n)-$m.mp4; N="$N $n"; done
[ -n "$NP" ] || { python3 publier.py $N && bash miroir.sh && bash pousser.sh "Vidéos$N : 40 s, voix à vitesse uniforme"; }
