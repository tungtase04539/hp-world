#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/../env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
# boxq.sh — hàng đợi việc hộp apinew (astra). Chạy nền: bash boxq.sh
# Mỗi việc là một tệp queue/NN-TAG.job (đọc bằng `source`, chỉ Claude viết):
#   NEED_MB=8192            # bằng --memory của hộp (MB)
#   CPUS=12                 # bằng --cpus
#   WAIT_LOG='^TRAFFIC-RELG STATUS'   # (tuỳ chọn) chờ dòng này trong final_gate.log
#   ARGS=(--repo ... --tag ... )      # đối số cho tools/ai/box_codex.mjs
# Luật:
#   - Không khởi động gì khi có cờ BOXFIX_HOLD hoặc cờ queue/PAUSE.
#   - Tổng --memory các hộp đang chạy + việc mới <= BUDGET_MB, vì máy ảo Docker chỉ có 15 GB.
#   - Tổng CPU <= CPU_MAX. RAM trống của máy thật >= NEED_MB/2 + 3000 (hộp lớn dần, không chiếm hết trần ngay).
#   - Giữa hai lần khởi động cách nhau ít nhất GAP_S giây, để RAM của hộp trước kịp hiện ra.
#   - Việc chạy theo thứ tự tên tệp. Một việc chưa đủ điều kiện không chặn việc sau, nếu việc sau đủ.
# Trạng thái: .job → .running → .done (kèm .log và .rc). Nhật ký: final_gate.log (BOXQ_*).
D=${HPW_WORK}/phaseD/box; Q=${BOXQ_DIR:-$D/queue}; L=${HPW_WORK}/phaseD/final_gate.log
BUDGET_MB=${BUDGET_MB:-13312}; CPU_MAX=${CPU_MAX:-20}; GAP_S=${GAP_S:-300}
mkdir -p "$Q"
avail(){ hpw_sys free-mb 2>/dev/null | tr -d '\r'; }
# 01/11: máy ảo Docker đã giữ sẵn ~14,4/15,2 GB của máy thật (WSL không trả lại), nên hộp mới ăn vào RAM TRONG máy ảo,
# máy thật chỉ mất thêm tối đa phần còn lại tới trần. Cổng mới: RAM trống trong máy ảo >= NEED + VM_RESERVE (chừa cho
# container soát) VÀ RAM trống máy thật >= HOST_FLOOR. Cổng cũ (NEED/2 + 3000 trên máy thật) chặn oan khi máy ảo đầy sẵn.
VM_RESERVE=${VM_RESERVE:-2500}; HOST_FLOOR=${HOST_FLOOR:-1500}
vmavail(){ docker run --rm --network none --memory 64m --entrypoint sh hp-box:1 -c "awk '/MemAvailable/{print int(\$2/1024)}' /proc/meminfo" 2>/dev/null | tr -d '\r'; }
echo "BOXQ_UP $(date +%H:%M) budget=${BUDGET_MB}MB cpu=${CPU_MAX}" >> $L
last=0
while :; do
  # thu dọn việc đã xong
  for r in "$Q"/*.running; do
    [ -e "$r" ] || continue; b=${r%.running}
    if [ -e "$b.rc" ]; then
      st=$(tail -c 4000 "$b.log" 2>/dev/null | grep -oE '"ok":(true|false)' | tail -1)
      echo "BOXQ_DONE $(basename "$b") rc=$(cat "$b.rc") $st $(date +%H:%M)" >> $L
      mv "$r" "$b.done"
    fi
  done
  if [ -e ${HPW_WORK}/box/BOXFIX_HOLD ] || [ -e "$Q/PAUSE" ] || [ -e "$D/queue/PAUSE" ]; then sleep 60; continue; fi
  usedM=0; usedC=0
  for r in $(ls "$Q"/*.running "$D"/queue/*.running 2>/dev/null | sort -u); do
    [ -e "$r" ] || continue
    usedM=$((usedM + $(bash -c "source '$r'; echo \$NEED_MB"))); usedC=$((usedC + $(bash -c "source '$r'; echo \$CPUS")))
  done
  now=$(date +%s)
  if [ $((now - last)) -ge $GAP_S ]; then
    a=$(avail); v=$(vmavail)   # đo RAM MỘT lần mỗi vòng để giữ đúng thứ tự hàng đợi
    for j in $(ls "$Q"/*.job 2>/dev/null | sort); do
      NEED_MB=; CPUS=; WAIT_LOG=; ARGS=(); source "$j"
      [ -n "$NEED_MB" ] && [ -n "$CPUS" ] && [ ${#ARGS[@]} -gt 0 ] || { echo "BOXQ_BAD $(basename "$j")" >> $L; mv "$j" "$j.bad"; continue; }
      [ -n "$WAIT_LOG" ] && ! grep -qE "$WAIT_LOG" $L && continue
      [ $((usedM + NEED_MB)) -le $BUDGET_MB ] || continue
      [ $((usedC + CPUS)) -le $CPU_MAX ] || continue
      [ -n "$a" ] && [ -n "$v" ] && [ "$a" -ge $HOST_FLOOR ] && [ "$v" -ge $((NEED_MB + VM_RESERVE)) ] || break   # việc đầu chưa đủ RAM thì chờ, không nhảy cóc
      b=${j%.job}; mv "$j" "$b.running"
      echo "BOXQ_START $(basename "$b") $(date +%H:%M) availMB=$a vmMB=$v usedMB=$usedM" >> $L
      ( cd ${HPW_REPO} && NODE_OPTIONS="--import file:///${HPW_WORK}/astra-cmp/pin.mjs" node tools/ai/box_codex.mjs "${ARGS[@]}" > "$b.log" 2>&1; echo $? > "$b.rc" ) &
      last=$now; break
    done
  fi
  # thoát khi không còn gì chờ hoặc đang chạy
  n=0; for f in "$Q"/*.job "$Q"/*.running; do [ -e "$f" ] && n=$((n+1)); done
  [ $n -gt 0 ] || [ -n "$BOXQ_STAY" ] || { echo "BOXQ_EMPTY $(date +%H:%M)" >> $L; exit 0; }   # 04/11: BOXQ_STAY=1 = chạy mãi (fix rounds/việc mới tới bất cứ lúc nào)
  sleep 60
done
