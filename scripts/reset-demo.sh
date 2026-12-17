#!/usr/bin/env bash
# Réinitialise la base de DÉVELOPPEMENT avec le jeu de démonstration. Refuse de s'exécuter en production.
set -euo pipefail
[ "${NODE_ENV:-development}" = "production" ] && { echo "Refusé : NODE_ENV=production"; exit 1; }
DB_URL="${DATABASE_URL:-postgres://kolo:kolo_dev_pw@localhost:5432/kolo_crm}"
psql "$DB_URL" -v ON_ERROR_STOP=1 -q -c "drop schema public cascade; create schema public; create extension if not exists pg_trgm; create extension if not exists citext; create extension if not exists pgcrypto;"
redis-cli -u "${REDIS_URL:-redis://localhost:6379}" flushdb >/dev/null
cd "$(dirname "$0")/../apps/api" && npx tsx src/db/migrate.ts && npx tsx src/db/seed.ts --demo
