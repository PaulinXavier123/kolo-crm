#!/bin/bash
# vue.sh <film> t1,t2,… nom [colonnes] [largeur] : planche courte, erreurs lisibles
cd $(dirname $0)/..; [ -f films/$1/temps.json ] || { echo pas de minutage; exit 1; }
timeout 70 bash monde/planche.sh $1 $2 /tmp/claude-0/s/628525520403/scratchpad/sv/$3.jpg ${4:-8} ${5:-230} 2>&1 | grep -E 'ERR|scene.js|ECH|CONS|images|ABS' | cut -c1-260 | head -8
