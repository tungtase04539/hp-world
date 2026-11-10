#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/../phaseD/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
[ "$HPW_LOCAL_MAC" != 1 ] || { echo "macq: local hostq owns CODEX=mac jobs"; exit 0; }
set -euo pipefail
KIT=$(cd "$(dirname "$0")" && pwd -P)
# Disabled until the owner/orchestrator enables the accepted Mac lane.
[ -e "$KIT/../phaseD/mac.enabled" ] || exit 0
[ -f "$KIT/macq.config.json" ] || { echo 'macq: missing macq.config.json' >&2; exit 1; }
# Finite run, restart from the orchestrator's existing watchdog. Remote jobs survive it.
exec node "$KIT/macq.mjs" loop --config "$KIT/macq.config.json" --deadline-sec 86400
