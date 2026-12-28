#!/bin/bash
# pousser.sh "message" : enregistre et envoie les deux dépôts
G="-c user.name=KoloBrandStudio -c user.email=noreply@kolobrandstudio.local"; T="Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01V9NPQnAh5SYHBG7XLFwFdd"
for d in /home/user/kolo-crm /tmp/claude-0/s/628525520403/scratchpad/ghp; do cd $d; git add -A; git $G commit -qm "$1" -m "$T"; done
for x in "/home/user/kolo-crm main main" "/tmp/claude-0/s/628525520403/scratchpad/ghp HEAD gh-pages"; do set -- $x; cd $1; git $G pull -q --rebase origin $3 && git push -q origin $2:$3; git status -sb | head -3; git log -1 --oneline; done
