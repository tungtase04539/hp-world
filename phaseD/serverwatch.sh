#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
# serverwatch.sh — 07/11: canh máy chủ phocang-prod trong lúc demo đối tác. healthz qua tunnel hỏng 2 lần liền (cách 60 s) ⇒ ghi SERVER_DOWN
# vào final_gate.log (waker bắt), hồi lại ⇒ SERVER_UP. Không tự khởi động lại (chủ dự án quyết).
L=${HPW_WORK}/phaseD/final_gate.log; bad=0; down=0
while true; do
  if curl -s -m 15 https://play.phocang.app/healthz | grep -q '"ok":true'; then
    [ $down = 1 ] && echo "SERVER_UP phocang-prod $(date +%H:%M) (serverwatch)" >> $L; bad=0; down=0
  else
    bad=$((bad+1)); if [ $bad -ge 2 ] && [ $down = 0 ]; then down=1; echo "SERVER_DOWN phocang-prod healthz hỏng ${bad} lần liền $(date +%H:%M) (serverwatch; docker ps + docker logs phocang-prod-game-1)" >> $L; fi
  fi
  sleep 60
done
