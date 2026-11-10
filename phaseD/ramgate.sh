source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
# ramgate: wait until at least ${1:-4} GB RAM is free before starting a new agent (this machine also runs the production server).
# Disk rule (owner, 30/10): when C: has under 30 GB free, run cleanup_work.sh; while under 15 GB, do not start a new agent.
ramgate() { local need=${1:-4}; local D=${HPW_WORK}/phaseD
  while true; do
    local disk=$(hpw_sys disk-free-gb "$HPW_WORK" | tr -d '\r')
    [ "${disk:-0}" -lt 30 ] && bash $D/cleanup_work.sh >> $D/cleanup.log 2>&1 && disk=$(hpw_sys disk-free-gb "$HPW_WORK" | tr -d '\r')
    local f=$(hpw_sys free-mb | tr -d '\r')
    [ "${f:-0}" -ge "$need" ] && [ "${disk:-0}" -ge 15 ] && return 0; sleep 30; done; }
