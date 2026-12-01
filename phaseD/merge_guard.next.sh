#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
# S2: observation only. A process-name match is never authority to create/delete a merge lock.
set -eu
D="$HPW_PD"
while [ ! -f "$D/PIPE_STOP" ]; do
  if [ -d "$D/noibo.lockdir" ] && [ ! -f "$D/noibo.lockdir/owner.json" ]; then
    printf '%s legacy merge lock has no owner; inspect it, never age-delete it\n' "$(date -u +%FT%TZ)" >> "$D/merge_guard.log"
  fi
  sleep 60
done
