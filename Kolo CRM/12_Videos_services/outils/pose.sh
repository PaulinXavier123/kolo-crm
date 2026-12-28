#!/bin/bash
# pose.sh <film> < corps : assemble la scène, vérifie les mots, fabrique la planche
cd /home/user/kolo-videos; SV=/tmp/claude-0/s/628525520403/scratchpad/sv; f=$1
{ read -r l1; { echo "$l1"; cat $SV/H2.txt; cat; echo "};"; } > films/$f/scene.js; }
bash $SV/mots.sh $f; bash monde/tout.sh $f $f 150 2>&1 | grep -v "images" | tail -8
