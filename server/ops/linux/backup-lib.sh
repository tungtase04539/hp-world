#!/usr/bin/env bash
# Requires common.sh and validated context; caller already holds operation.lock.
make_backup() {
  local stamp destination volume
  stamp=$(date -u +%Y%m%dT%H%M%S%3NZ)
  destination=$HP_BACKUP_DIR/set-$stamp
  mkdir -m 0700 "$destination.partial"
  # A failure is visible to the independent watchdog, even if game/DB are down.
  printf 'Backup in progress or failed\n' > "$HP_BACKUP_DIR/last_error.txt"
  quiet node "$repo/server/scripts/supabase-backup.mjs" dump "$destination.partial/game.dump.enc"
  quiet node "$repo/server/scripts/supabase-storage-backup.mjs" dump "$destination.partial/storage"
  quiet node "$repo/server/scripts/supabase-storage-backup.mjs" verify "$destination.partial/storage"
  volume=$(docker volume ls --quiet --filter label=com.docker.compose.project=phocang-prod --filter label=com.docker.compose.volume=gamedata)
  if [[ -n $volume ]]; then
    [[ $volume != *$'\n'* ]] || die 'Multiple production gamedata volumes'
    # Supabase provides the DB transaction snapshot. Local auxiliary files are a live tar snapshot.
    docker run --rm --network none --read-only --user 1000:1000 --cap-drop ALL \
      --mount "type=volume,source=$volume,target=/source,readonly" --entrypoint tar postgres:17 -C /source -cf - . 2>/dev/null |
      node "$kit_dir/backup-set.mjs" seal "$destination.partial/gamedata.tar.enc"
  fi
  quiet node "$kit_dir/backup-set.mjs" manifest "$destination.partial"
  quiet node "$kit_dir/backup-set.mjs" verify "$destination.partial"
  mv -- "$destination.partial" "$destination"
  # Compatible top-level freshness marker for alert-watchdog.mjs; archive stays in its complete set.
  printf 'Verified encrypted backup set\n' > "$HP_BACKUP_DIR/latest.enc"
  rm -f -- "$HP_BACKUP_DIR/last_error.txt"
  quiet node "$kit_dir/backup-set.mjs" retain "$HP_BACKUP_DIR" "$keep"
  printf 'Encrypted backup set verified: set-%s\n' "$stamp"
}
