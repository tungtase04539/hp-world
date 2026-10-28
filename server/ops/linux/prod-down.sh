#!/usr/bin/env bash
source "$(dirname -- "$0")/common.sh"
parse_args "$@"
if ! $execute; then
  plan 'match installed --release-sha; stop cloudflared FIRST, then auth-worker/storage-worker/game; retain containers, gamedata, backups and Supabase data'
  exit 0
fi
# Emergency shutdown works without compose.env or secret files.
lock_ops
match_active
rm -f -- "$private/monitor.enabled"
stop_service cloudflared
for service in auth-worker storage-worker game; do stop_service "$service"; done
printf 'Ingress and game stopped; data retained\n'
