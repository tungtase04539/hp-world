#!/bin/sh
# cron: 15 19 * * * /absolute/repo/server/ops/supabase-backup.sh (02:15 VN)
set -eu
umask 077
: "${BACKUP_DB_URL_FILE:?}" "${BACKUP_KEY_FILE:?}" "${DB_CA_FILE:?}" "${BACKUP_OFFSITE_DIR:?}"
# Operator mounts an external disk or off-machine filesystem here; script never creates that mount.
mountpoint -q "$BACKUP_OFFSITE_DIR" || { echo 'Off-machine backup mount is absent' >&2; exit 1; }
hp_repo=$(CDPATH= cd -- "$(dirname -- "$0")/../.." && pwd)
node "$hp_repo/server/scripts/supabase-backup.mjs" dump "$BACKUP_OFFSITE_DIR/game-$(date -u +%Y%m%dT%H%M%SZ).dump.enc"
node "$hp_repo/server/scripts/supabase-storage-backup.mjs" dump "$BACKUP_OFFSITE_DIR/storage-$(date -u +%Y%m%dT%H%M%SZ)"
