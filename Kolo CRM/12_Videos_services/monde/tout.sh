#!/bin/bash
# tout.sh <film> nom : une image à la fin de chaque sous-titre
cd $(dirname $0)/..; [ -f films/$1/voix-ok ] || { python3 moteur/faux.py $1; python3 moteur/temps.py $1; }
T=$(python3 -c "
import json;D=json.load(open('films/$1/temps.json'));L=[round(b['fin']-.12,2) for b in D['mots']]+[D['fin']-.3];print(','.join(map(str,L)))"); bash monde/vue.sh $1 $T $2 11 ${3:-170}
