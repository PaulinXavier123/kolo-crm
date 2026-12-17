#!/usr/bin/env bash
# Copie hors site des sauvegardes chiffrées (exigence « copies géographiquement séparées »).
# À planifier sur le serveur (cron toutes les 15 min pour viser le RPO) :
#   */15 * * * *  /opt/kolo-crm/infra/backup-offsite.sh >> /var/log/kolo-backup.log 2>&1
# Destination : tout stockage S3 compatible (variables BACKUP_S3_URI, AWS_* ou rclone).
# Les fichiers sont déjà chiffrés (AES-256-GCM) avant de quitter le serveur.
set -euo pipefail
SRC="${BACKUP_DIR:-/var/lib/docker/volumes/kolo-crm_backups/_data}"
DEST="${BACKUP_S3_URI:?définir BACKUP_S3_URI, ex. s3://kolo-sauvegardes/crm}"
KEEP_DAYS="${BACKUP_KEEP_DAYS:-30}"
if command -v aws >/dev/null; then aws s3 sync "$SRC" "$DEST" --only-show-errors
elif command -v rclone >/dev/null; then rclone copy "$SRC" "$DEST"
else echo "Ni aws ni rclone installés" >&2; exit 1; fi
find "$SRC" -name '*.dump.enc' -mtime "+$KEEP_DAYS" -delete
echo "$(date -Is) copie hors site OK"
