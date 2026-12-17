#!/bin/sh
# Démarrage tout-en-un : migrations, compte initial, worker (relancé s'il s'arrête) et API.
set -eu
DATA_DIR="$(dirname "${STORAGE_DIR:-/data/storage}")"
if [ "$(id -u)" = "0" ]; then
  mkdir -p "$DATA_DIR/storage" "$DATA_DIR/backups"
  chown -R node:node "$DATA_DIR"
  exec setpriv --reuid=node --regid=node --init-groups "$0" "$@"
fi
cd /app/apps/api
echo "→ Migrations"; node --import tsx src/db/migrate.ts
if [ "${KOLO_DEMO:-false}" = "true" ]; then
  echo "→ Données de démonstration (fictives)"; node --import tsx src/db/seed.ts --demo
else
  echo "→ Organisation et compte administrateur"; node --import tsx src/db/seed.ts
fi
( while true; do node --import tsx src/workers/index.ts || echo "worker arrêté (code $?), redémarrage dans 5 s"; sleep 5; done ) &
exec node --import tsx src/server.ts
