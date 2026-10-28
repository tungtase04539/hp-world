#!/usr/bin/env bash
source "$(dirname -- "$0")/common.sh"
parse_args "$@"
if ! $execute; then
  plan 'match installed --release-sha; encrypted Supabase game pg_dump + private Storage snapshot + gamedata tar; AES-GCM + SHA256 verify; atomically publish set; keep N complete sets (default 14)'
  exit 0
fi
lock_ops
match_active
load_context
source "$kit_dir/backup-lib.sh"
make_backup
