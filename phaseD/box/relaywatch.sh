#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/../env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
# Canh relay apinew: không kết nối được 2 lần liên tiếp → tạo queue/PAUSE (nội dung "relay") + ghi RELAY_DOWN;
# kết nối lại được → chỉ gỡ PAUSE nếu do mình tạo (nội dung "relay") + ghi RELAY_UP. Không đụng PAUSE do việc khác tạo.
Q=${HPW_WORK}/phaseD/box/queue; L=${HPW_WORK}/phaseD/final_gate.log
fails=0; down=0
while :; do
  # 01/11 14h: apinew.top có 2 IP đã kiểm (DNS lại trỏ 103.77.209.160) — sống nếu MỘT trong hai trả lời (khớp BOX_PIN_IP của proxy)
  code=000; for ip in 103.77.209.160 2.28.232.102; do c=$(curl -s -o /dev/null -w "%{http_code}" --max-time 20 --resolve apinew.top:443:$ip https://apinew.top/v1/models); if [ "$c" != "000" ] && [ "${c:0:1}" != "5" ]; then code=$c; break; fi; code=$c; done
  if [ "$code" = "000" ] || [ "${code:0:1}" = "5" ]; then fails=$((fails+1)); else fails=0; fi
  if [ $fails -ge 2 ] && [ $down = 0 ]; then
    down=1; [ -e "$Q/PAUSE" ] || echo relay > "$Q/PAUSE"; echo "RELAY_DOWN $(date +%H:%M) http=$code" >> $L
  fi
  if [ $fails = 0 ] && [ $down = 1 ]; then
    down=0; [ "$(cat "$Q/PAUSE" 2>/dev/null)" = relay ] && rm -f -- "$Q/PAUSE"; echo "RELAY_UP $(date +%H:%M) http=$code" >> $L
  fi
  sleep 60
done
