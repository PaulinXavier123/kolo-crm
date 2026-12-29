#!/bin/bash
# att.sh <secondes> <motif> : attend un motif dans les journaux
cd /tmp/claude-0/s/628525520403/scratchpad/sv; F=$(( $(date +%s)+$1 )); while [ $(date +%s) -lt $F ]; do grep -qE "$2" chaine3.log voix4.log && break; sleep 3; done; tail -2 chaine3.log | cut -c1-140; grep -E "OK|LOT|ERREUR" voix4.log | tail -12 | cut -c1-200; for f in $(tail -1 chaine3.log | awk '{print $2}'); do echo $f $(ls /home/user/kolo-videos/films/$f/rendu 2>/dev/null | grep -vc tmp); done; date -u +%T
