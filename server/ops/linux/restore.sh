#!/usr/bin/env bash
source "$(dirname -- "$0")/common.sh"
# DB restore intentionally inherits the D14 local/disposable guard; production Supabase recovery is provider-managed.
target_db=''; restore_production=false
args=()
while (($#)); do
  if [[ $1 == --restore-production-data ]]; then restore_production=true; shift
  elif [[ $1 == --target-db-file ]]; then (($#>=2)) || die 'Missing --target-db-file'; target_db=$2; shift 2
  else args+=("$1"); shift; fi
done
parse_args "${args[@]}"
if ! $execute; then
  plan 'verify entire --backup-set SHA256/AES-GCM and Storage before SQL; backup current data' \
    'default drill: restore to local disposable --target-db-file (RESTORE_DISPOSABLE=yes)' \
    'explicit --restore-production-data: stop ingress/workers/game; transactional pg_restore --clean; reapply D14 RLS/grants/migrations; private health before reopening' \
    'Storage bytes verified; restoring to an empty bucket is a separate provider recovery operation'
  exit 0
fi
[[ -n $backup_set ]] || die 'Require --backup-set'
if $restore_production; then
  [[ -z $target_db ]] || die 'Choose production restore or disposable target'
else
  [[ -n $target_db && ${RESTORE_DISPOSABLE:-} == yes ]] || die 'Drill requires --target-db-file and RESTORE_DISPOSABLE=yes'
fi
lock_ops
match_active
load_context
# All target validation occurs before backup or spawning a restore client.
if ! $restore_production; then quiet node "$kit_dir/restore-target.mjs" "$target_db" "$BACKUP_DB_URL_FILE"; fi
quiet node "$kit_dir/backup-set.mjs" verify "$backup_set"
quiet node "$repo/server/scripts/supabase-storage-backup.mjs" verify "$backup_set/storage"
source "$kit_dir/backup-lib.sh"
make_backup
if $restore_production; then
  image=$(docker inspect --format '{{.Image}}' "$(active_container)")
  select_image "$release_sha" "$image"
  was_tunnel=false
  [[ -z $(docker ps -q --filter label=com.docker.compose.project=phocang-prod --filter label=com.docker.compose.service=cloudflared) ]] || was_tunnel=true
  restore_error() {
    trap - ERR INT TERM
    stop_service cloudflared || true
    printf 'Restore failed; ingress stays closed. Use the pre-restore backup set.\n' >&2
    exit 1
  }
  trap restore_error ERR INT TERM
  quiet "${compose[@]}" stop cloudflared
  quiet "${compose[@]}" stop auth-worker storage-worker game
  quiet node "$kit_dir/restore-production.mjs" "$backup_set/game.dump.enc" --allow-production-game-restore
  quiet node "$repo/server/scripts/supabase-provision.mjs"
  quiet "${compose[@]}" up --detach --no-build --wait --wait-timeout 180 game auth-worker storage-worker
  private_health
  if $was_tunnel; then quiet "${compose[@]}" up --detach --no-build cloudflared; public_health; fi
  trap - ERR INT TERM
  printf 'Production game schema restored; Storage verified and local gamedata retained\n'
  exit 0
fi
export BACKUP_DB_URL_FILE=$target_db
quiet node "$repo/server/scripts/supabase-backup.mjs" restore "$backup_set/game.dump.enc"
if [[ -f $backup_set/gamedata.tar.enc ]]; then
  # Validate that the auxiliary archive can be read; never overwrite a live game volume during a drill.
  node "$kit_dir/backup-set.mjs" open "$backup_set/gamedata.tar.enc" | tar -tf - >/dev/null
fi
printf 'Disposable DB restore and auxiliary archive validation complete; production unchanged\n'
