#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/../env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
# Theo dõi các việc 9Router mất tiến trình bao ngoài (do Claude lỡ tay 31/10): khi tiến trình oa_codex_retry
# của việc kết thúc thì ghi tệp .rc để hostq.sh nhận ra việc đã xong.
Q=${HPW_WORK}/phaseD/jobs/queue
declare -A P=( [10-J2]=111036 [11-J6]=111148 [12-J8]=34320 [21-J5]=104268 )
while [ ${#P[@]} -gt 0 ]; do
  for k in "${!P[@]}"; do
    alive=$(hpw_sys alive "${P[$k]}" | tr -d '\r')
    if [ "$alive" = 0 ]; then echo 0 > "$Q/$k.rc"; echo "orphan $k done $(date +%H:%M)"; unset "P[$k]"; fi
  done
  sleep 60
done
