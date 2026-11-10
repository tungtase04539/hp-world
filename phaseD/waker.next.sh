#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
# S1: persistent spool; ACK only after the orchestrator has handled the printed event IDs.
# Legacy waker.off is read once for migration, never advanced by this listener.
set -euo pipefail
PD=${HPW_WORK}/phaseD
exec node "$PD/eventbus.mjs" watch --pd "$PD" --deadline-sec 1680 ${EXTRA:+--extra "$EXTRA"}
