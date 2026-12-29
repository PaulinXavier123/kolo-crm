#!/bin/bash
# chaine.sh : rend les films de rendu-file.txt un par un ; met la voix en pause pendant l'image. Un film est rendu si films/<f>/voix-ok existe.
S=/tmp/claude-0/s/628525520403/scratchpad/sv; K=/home/user/kolo-videos; cd $K
while [ ! -f $S/stop-chaine ]; do n=0
 for f in $(cat $S/rendu-file.txt); do F=films/$f; [ -f $F/$f.mp4 ] && [ -f $F/rendu-ok ] && continue; [ -f $F/voix-ok ] && [ -f $F/vu-ok ] || continue
  n=1; echo "$(date -u +%T) $f début"; touch $S/rendu-en-cours; while [ -f $S/en-lot ] && pgrep -f 'bin/python voix4.py' >/dev/null; do sleep 2; done; P=""
  I=$(pgrep -f "bin/python icones2.py"); [ -n "$I" ] && kill -CONT $I
  bash monde/finir.sh $f son > $F/son.log 2>&1; PAR=4 bash monde/finir.sh $f images > $F/images.log 2>&1
  if [ $(ls $F/rendu/*.mp4 2>/dev/null | grep -vc tmp-) = $(wc -l < $F/rendu/plan.txt) ]; then bash monde/finir.sh $f film > $F/film.log 2>&1 && touch $F/rendu-ok; echo "$(date -u +%T) $f FINI $(tail -1 $F/film.log)"; else echo "$(date -u +%T) $f ECHEC"; tail -3 $F/images.log; mv $F/voix-ok $F/voix-ok-echec; fi
  [ -n "$P" ] && kill -CONT $P; I=$(pgrep -f "bin/python icones2.py"); [ -n "$P" ] && [ -n "$I" ] && kill -STOP $I; break
 done; [ $n = 0 ] && { mv $S/rendu-en-cours $S/rendu-fini 2>/dev/null; sleep 4; }; done
