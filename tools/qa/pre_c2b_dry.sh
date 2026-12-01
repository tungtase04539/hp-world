#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
hp_fixture=$(mktemp)
trap 'rm -f -- "$hp_fixture"' EXIT
printf 'TRUST_PROXY=none\nTUNNEL_TOKEN=fixture-only\n' > "$hp_fixture"
hp_file="$hp_fixture"
if command -v cygpath >/dev/null 2>&1; then hp_file=$(cygpath -m "$hp_fixture"); fi
export HP_RUNTIME_ENV="$hp_file" HP_GAME_DB_FILE="$hp_file" HP_DB_CA_FILE="$hp_file"
export HP_SUPABASE_CONFIG_FILE="$hp_file" HP_STORAGE_KEY_FILE="$hp_file" HP_TUNNEL_TOKEN_FILE="$hp_file"
export HP_VAPID_KEY_FILE="$hp_file" HP_VOICE_KEY_FILE="$hp_file"
bash server/ops/vps-supabase.sh --dry-run
