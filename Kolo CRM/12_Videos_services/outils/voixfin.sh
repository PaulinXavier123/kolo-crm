#!/bin/bash
# voixfin.sh <film> [k=prise …] : choix, direction, minutage, bilan
S=/tmp/claude-0/s/628525520403/scratchpad/sv; Q=$S/../tts/qw/bin/python; M=/home/user/kolo-videos/moteur; cd $S; f=$1; shift
# 45 s au plus : la voix finit avant 42,8 s ; au besoin on resserre de 6 % maximum
ajuste(){ for v in "1 .8" "1.02 .74" "1.04 .68" "1.06 .62" "1.08 .56"; do set -- $v; D=$(VITE=$1 SIL=$2 $Q $M/jeu.py $f v/$f p | tail -1); echo "allure x$1 silences $2 $D"; python3 -c "import sys;sys.exit(float('$D'.split()[1])>42.8)" && return 0; done; echo TROP LONG; return 0; }
$Q jugev.py $f "$@" && ajuste && $Q $M/temps.py $f && $Q - $f <<'P'
import sys,json;sys.path.insert(0,'/home/user/kolo-videos/moteur');from debit import syl
F='/home/user/kolo-videos/films/'+sys.argv[1]+'/';D=json.load(open(F+'jeu.json'));T=json.load(open(F+'jeu-temps.json'))
print('syll/s',[round(syl(d['t'])/(t['fin']-t['m'][0][1]),1) for d,t in zip(D,T)],'global',round(sum(syl(d['t']) for d in D)/T[-1]['fin'],2))
P
