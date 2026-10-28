#!/usr/bin/env bash
source "$(dirname -- "$0")/common.sh"
parse_args "$@"
if ! $execute; then
  plan 'match installed --release-sha; docker compose phocang-prod ps; healthcheck.mjs + build + DB migrations; public health unless --private-only'
  exit 0
fi
lock_ops
match_active
load_context
image=$(docker inspect --format '{{.Image}}' "$(active_container)")
select_image "$release_sha" "$image"
"${compose[@]}" ps
private_health
if ! $private_only; then public_health; fi
printf 'Health/build verified: %s\n' "$release_sha"
