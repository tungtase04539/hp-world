#!/usr/bin/env bash
source "$(dirname -- "$0")/common.sh"
parse_args "$@"
if ! $execute; then
  plan 'verify --release-sha matches tonghop; lock /etc/phocang/operation.lock' \
    'export committed build inputs; build or docker load hpworld-game:prod-<sha>; verify image revision' \
    'prod-compose-check.mjs + prod-secrets-check.mjs; read-only migration preview' \
    'encrypted DB/Storage/gamedata backup and integrity verification' \
    'stop cloudflared, auth-worker, storage-worker, game; apply forward migrations' \
    'start game/auth-worker/storage-worker; healthcheck.mjs + exact build + verifyMigrations' \
    'unless --private-only: start cloudflared and verify public health; failure restores previous image'
  exit 0
fi
resolve_release
lock_ops
load_context
select_image "$release_sha" "hpworld-game:prod-$release_sha"
release=/srv/phocang/releases/$release_sha
if [[ ! -f $release/.ready ]]; then
  [[ ! -e $release ]] || die 'Partial release exists; inspect it before retrying'
  mkdir -p "$release"
  git -C "$repo" archive "$release_sha" server js content/dot3q content/tour content/talent css/talent.css assets/talent | tar -xf - -C "$release"
  (cd "$release/server" && quiet npm ci --ignore-scripts --no-audit --no-fund)
  touch "$release/.ready"
fi
if [[ -n $image_tar ]]; then
  quiet docker load --input "$image_tar"
else
  quiet docker build --file "$release/server/Dockerfile" --build-arg "HPMP_BUILD=$release_sha" \
    --label "org.opencontainers.image.revision=$release_sha" --tag "$HPMP_IMAGE" "$release"
fi
label=$(docker image inspect --format '{{index .Config.Labels "org.opencontainers.image.revision"}}' "$HPMP_IMAGE")
[[ $label == "$release_sha" ]] || die 'Image revision does not match --release-sha'
quiet "${compose[@]}" config --quiet
quiet node "$repo/server/ops/prod-compose-check.mjs"
quiet node "$repo/server/ops/prod-secrets-check.mjs"
quiet node "$release/server/scripts/supabase-provision.mjs" --dry-run
source "$kit_dir/backup-lib.sh"
make_backup
old_image=''; old_build=''; old_tunnel=false; completed=false; touched=false
id=$(active_container)
if [[ -n $id ]]; then
  [[ $id != *$'\n'* ]] || die 'Multiple production game containers'
  old_image=$(docker inspect --format '{{.Image}}' "$id")
  old_build=$(docker inspect --format '{{index .Config.Labels "org.opencontainers.image.revision"}}' "$id")
  [[ $old_build =~ ^[a-f0-9]{40}$ && $old_image =~ ^sha256:[a-f0-9]{64}$ ]] || die 'Cannot verify previous image/build'
  quiet docker tag "$old_image" "hpworld-game:rollback-$(date -u +%Y%m%dT%H%M%SZ)"
fi
if [[ -n $(docker ps -q --filter label=com.docker.compose.project=phocang-prod --filter label=com.docker.compose.service=cloudflared) ]]; then old_tunnel=true; fi
rollback() {
  stop_service cloudflared || return 1
  [[ -n $old_image ]] || return 1
  # Preserve the Windows rollback compatibility cleanup; failure cannot block recovery.
  quiet "${compose[@]}" exec -T game node --input-type=module -e '
    const {createDb}=await import("./src/db/db.js");
    const db=await createDb({driver:"pg",schema:"game",urlFile:process.env.DB_URL_FILE,caFile:process.env.DB_CA_FILE,poolMax:1,backgroundOnly:true,statementTimeoutMs:15000});
    try{await db.query("UPDATE game.settings SET value = value - $$uiTheme$$ WHERE value ? $$uiTheme$$");}finally{await db.close();}' || printf 'uiTheme cleanup unavailable; continuing recovery\n' >&2
  quiet "${compose[@]}" stop auth-worker storage-worker game || return 1
  select_image "$old_build" "$old_image"
  quiet "${compose[@]}" up --detach --no-build --force-recreate --wait --wait-timeout 180 game auth-worker storage-worker || return 1
  private_health || return 1
  if $old_tunnel; then
    quiet "${compose[@]}" up --detach --no-build cloudflared || return 1
    public_health || return 1
  fi
  completed=true
  save_state || return 1
  printf 'Previous image restored; forward schema retained\n' >&2
}
on_error() {
  trap - ERR INT TERM
  if $touched; then
    if ! rollback; then
      stop_service cloudflared || true
      printf 'Recovery incomplete; ingress closed. Inspect locally before reopening.\n' >&2
    fi
  fi
  exit 1
}
trap on_error ERR INT TERM
save_state
touched=true
quiet "${compose[@]}" stop cloudflared
quiet "${compose[@]}" stop auth-worker storage-worker game
quiet node "$release/server/scripts/supabase-provision.mjs"
quiet "${compose[@]}" up --detach --no-build --wait --wait-timeout 180 game auth-worker storage-worker
private_health
if ! $private_only; then
  quiet "${compose[@]}" up --detach --no-build cloudflared
  public_health
fi
completed=true
save_state
if ! $private_only; then touch "$private/monitor.enabled"; fi
trap - ERR INT TERM
printf 'Production release healthy: %s (private-only=%s)\n' "$HPMP_BUILD" "$private_only"
