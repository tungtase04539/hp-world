#!/usr/bin/env bash
# Sourced only. Never source/eval compose.env or runtime.env.
set -Eeuo pipefail
umask 077
kit_dir=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)
repo=/srv/phocang/repo
private=/etc/phocang
execute=false
explicit_dry=false
release_sha=''
image_tar=''
private_only=false
backup_set=''
keep=14
die() { printf '%s\n' "$*" >&2; exit 1; }
parse_args() {
  while (($#)); do
    case "$1" in
      --dry-run) explicit_dry=true ;;
      --execute-production) execute=true ;;
      --release-sha|--repo|--config-dir|--image-tar|--backup-set|--keep)
        (($# >= 2)) && [[ -n $2 && $2 != --* ]] || die 'Missing option value'
        case "$1" in
          --release-sha) release_sha=$2 ;; --repo) repo=$2 ;; --config-dir) private=$2 ;;
          --image-tar) image_tar=$2 ;; --backup-set) backup_set=$2 ;; --keep) keep=$2 ;;
        esac
        shift ;;
      --private-only) private_only=true ;;
      *) die 'Unknown option' ;;
    esac
    shift
  done
  ! $execute || ! $explicit_dry || die 'Choose --dry-run or --execute-production'
  if $execute; then
    [[ $release_sha =~ ^[a-f0-9]{40}$ ]] || die '--execute-production requires full --release-sha'
    [[ ${HPW_NO_DEPLOY:-0} != 1 && ${HPW_NO_PROD:-0} != 1 ]] || die 'Production execution forbidden in this environment'
  fi
  [[ $keep =~ ^[1-9][0-9]*$ ]] || die '--keep must be positive'
}
plan() { printf 'DRY RUN: %s\n' "$@"; }
quiet() { "$@" >/dev/null 2>&1 || { printf 'Command failed: %s (output suppressed)\n' "$1" >&2; return 1; }; }
resolve_release() {
  local tip
  tip=$(git -C "$repo" rev-parse --verify 'tonghop^{commit}')
  [[ $tip == "$release_sha" ]] || die '--release-sha must match local tonghop; refresh preparation'
}
lock_ops() {
  [[ -d $private && ! -L $private ]] || die 'Private directory missing or symlinked'
  exec 9>"$private/operation.lock"
  flock -n 9 || die 'Another production operation is running'
}
load_context() {
  export HP_PROD_ROOT=$private
  export HP_PROD_COMPOSE=$repo/server/docker-compose.prod.yml
  export HP_PROD_OVERRIDE=$repo/server/ops/linux/compose.linux.yml
  quiet node "$kit_dir/config.mjs" check "$private" "$repo"
  local line key value
  while IFS= read -r line || [[ -n $line ]]; do
    line=${line%$'\r'}
    [[ -z $line || $line == \#* ]] && continue
    if [[ $line =~ ^([A-Z_]+)=\'([/a-zA-Z0-9_.-]+)\'$ ]]; then
      key=${BASH_REMATCH[1]}; value=${BASH_REMATCH[2]}
      case "$key" in
        HP_*|DB_ADMIN_URL_FILE|DB_ROLE_URL_FILE|DB_CA_FILE|BACKUP_DB_URL_FILE|BACKUP_KEY_FILE|SUPABASE_CONFIG_FILE|SUPABASE_SERVICE_ROLE_FILE|SUPABASE_PRIVATE_BUCKET) export "$key=$value" ;;
        *) die 'Unsupported compose.env variable' ;;
      esac
    else die 'Invalid compose.env; regenerate path-only configuration'; fi
  done < "$private/compose.env"
  # Never allow a native-client override for remote production backups.
  export PG_BIN_DIR='' BACKUP_OFFSITE_DIR=$HP_BACKUP_DIR
  compose=(docker compose --project-name phocang-prod --env-file "$private/compose.env"
    --file "$HP_PROD_COMPOSE" --file "$HP_PROD_OVERRIDE" --profile tunnel)
}
select_image() { export HPMP_BUILD=$1 HPMP_IMAGE=$2; }
active_container() {
  docker ps -aq --filter label=com.docker.compose.project=phocang-prod --filter label=com.docker.compose.service=game
}
match_active() {
  local id build
  id=$(active_container)
  [[ -n $id && $id != *$'\n'* ]] || die 'Expected exactly one game container'
  build=$(docker inspect --format '{{index .Config.Labels "org.opencontainers.image.revision"}}' "$id")
  [[ $build == "$release_sha" ]] || die '--release-sha does not match installed game'
}
stop_service() {
  local ids
  local -a containers
  ids=$(docker ps -q --filter label=com.docker.compose.project=phocang-prod --filter "label=com.docker.compose.service=$1") || return
  if [[ -n $ids ]]; then
    mapfile -t containers <<< "$ids"
    quiet docker stop --time 45 "${containers[@]}"
  fi
}
private_health() {
  quiet "${compose[@]}" exec -T game node /app/server/ops/healthcheck.mjs || return
  quiet "${compose[@]}" exec -T game node --input-type=module -e '
    const r=await fetch("http://127.0.0.1:9100/healthz",{signal:AbortSignal.timeout(4000)});
    const h=await r.json(); if(!r.ok||!h.ok||h.build!==process.env.HPMP_BUILD)process.exit(1);
    const {createDb}=await import("./src/db/db.js");
    const {verifyMigrations}=await import("./src/db/migrate.js");
    const db=await createDb({driver:"pg",schema:"game",urlFile:process.env.DB_URL_FILE,caFile:process.env.DB_CA_FILE,poolMax:1,backgroundOnly:true});
    try{await verifyMigrations(db);}finally{await db.close();}'
}
public_health() {
  quiet node "$kit_dir/public-health.mjs" "$HPMP_BUILD"
}
save_state() {
  quiet node "$kit_dir/state.mjs" save "$private" "$HPMP_BUILD" "$HPMP_IMAGE" "$old_build" "$old_image" "$old_tunnel" "$completed"
}
