#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
# One wake, durable pending delivery. A crash/closed output pipe cannot ACK it.
set -euo pipefail
PD=${HPW_WORK}/phaseD
exec node "$PD/eventbus.mjs" watch --pd "$PD" --once --deadline-sec 1680 ${EXTRA:+--extra "$EXTRA"}
