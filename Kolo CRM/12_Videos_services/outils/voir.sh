#!/bin/bash
# voir.sh <film>… : planche complète (fin de chaque sous-titre) -> sv/vu-<film>.jpg, en parallèle
O=/tmp/claude-0/s/628525520403/scratchpad/sv; cd /home/user/kolo-videos
for f in "$@"; do (T=$(python3 -c "
import json;D=json.load(open('films/$f/temps.json'));L=sorted({round(b['fin']-.15,2) for b in D['mots']}|{round((b['m'][0][1]+b['fin'])/2,2) for b in D['mots'] if b['fin']-b['m'][0][1]>1.3});print(','.join(map(str,L)))")
 timeout 80 node moteur/vues.js $O/vu-$f.jpg $f:$T | sed "s/^/$f /") & done; wait
