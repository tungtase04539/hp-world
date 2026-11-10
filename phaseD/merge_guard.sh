#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
# Giữ .merge.lock khi CÓ tác tử gộp (oa_codex --tag M-*) đang chạy — chặn 2 lần gộp chồng nhau (25/10: M-LD-FEEDBACK và M-LD-CLOCK chạy cùng lúc).
D="$HPW_PD"; L=$D/.merge.lock
while [ ! -f $D/PIPE_STOP ]; do
  n=$(hpw_sys count --type "node" --match "oa_codex\.mjs" --match "--tag M-" --exclude "retry" | tr -d '\r')
  if [ "${n:-0}" -gt 0 ] && [ ! -d $L ]; then mkdir $L 2>/dev/null && echo "$(date +%H:%M) re-held lock (M agents: $n)" >> $D/merge_guard.log; fi
  sleep 10
done
