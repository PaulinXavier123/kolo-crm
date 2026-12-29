#!/bin/bash
# miroir.sh : copie les sources de la série dans le dépôt (jamais la voix, la musique ni les médias d'origine)
K=/home/user/kolo-videos; D="/home/user/kolo-crm/Kolo CRM/12_Videos_services"; S=/tmp/claude-0/s/628525520403/scratchpad/sv
mkdir -p "$D/monde" "$D/moteur" "$D/outils"
cp -r $K/monde/*.js $K/monde/*.sh $K/monde/*.html $K/monde/*.py "$D/monde/"
cp $K/moteur/*.py $K/moteur/*.js $K/moteur/*.sh $K/moteur/*.html "$D/moteur/"
for f in $K/films/*/; do n=$(basename $f); [ -f $f/script.txt ] || continue; mkdir -p "$D/films/$n"; for x in script.txt scene.js; do [ -f $f/$x ] && cp $f/$x "$D/films/$n/"; done; done
cd $S; cp catalogue.py publier.py pousser.sh ctrl.sh mots.sh pose.sh fix.py chaine.sh regie.py voix_lot.py voixfin.sh urls.py tele.py miroir.sh H2.txt rendu-file.txt voix4.py voix3.py voir.sh seg.sh noir.py att.sh livre.sh couches.py "$D/outils/"
