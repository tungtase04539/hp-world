#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/../env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
for _hpw_arg in "$@"; do
  case "$_hpw_arg" in --dry) export HPW_DRY_RUN=1 HPW_ONCE=1;; --once) export HPW_ONCE=1;; esac
done
# hostq.sh — hàng đợi việc làn 9Router (cx/gpt-6-astra(max), máy thật). Chạy nền: bash hostq.sh
# Mỗi việc là một tệp queue/NN-ID.job (đọc bằng source, chỉ Claude viết):
#   ID=J2  BASE=3df64070  TIMEOUT=240  NEED_MB=3000  GPU=0  AFTER=''   (AFTER = regex phải có trong final_gate.log)
# Việc chạy trong worktree jobs/wt/<ID> trên nhánh fix/<ID> (cắt từ BASE), qua tools/ai/oa_codex_retry.mjs với đề jobs/<ID>.md.
# Luật:
#   - Chạy tối đa MAX_JOBS việc cùng lúc, trong đó tối đa 1 việc GPU (Chrome có GPU vẫn phải qua gpulock).
#   - RAM trống >= NEED_MB + 3000. Giữa hai lần khởi động cách nhau ít nhất GAP_S giây.
#   - Dừng khi có cờ queue/PAUSE.
#   - Nhật ký ghi vào final_gate.log (HOSTQ_*).
[ "${HPW_DRY_RUN:-0}" != 1 ] || exec node "$HPW_SCRIPT_PD/hostq_dry.mjs"
J="$HPW_PD/jobs"; Q=$J/queue; W=$J/wt; L="$HPW_PD/final_gate.log"
PD="$HPW_PD"
# On the Mac every host job is local, including CODEX=mac and capability jobs.
is_mac(){ [ "$HPW_LOCAL_MAC" = 1 ] && return 1; [ -e "$PD/mac.enabled" ] || return 1; local req="${REQUIRES,,}"; req="${req//[[:space:]]/,}"; [ "${CODEX:-}" = mac ] || [[ ",$req," =~ ,(blender|gpu|safari|webkit), ]]; }
cap=$(node --input-type=module -e 'import {pathToFileURL} from "node:url"; const {capacity}=await import(pathToFileURL(process.env.HPW_SCRIPT_PD+"/ops2_lane.mjs")); console.log(capacity(process.env.HPW_PD).host.slots)' 2>/dev/null)
[ -n "$cap" ] || echo "HOSTQ_WARN capacity unreadable (lanes_capacity.json/ops2_lane.mjs), fallback MAX_JOBS=${MAX_JOBS:-4} $(date +%H:%M)" >> $L
MAX_JOBS=${MAX_JOBS:-${cap:-4}}; GAP_S=${GAP_S:-240}
# Backfill is a separate canary, disabled by default to preserve the disabled-lane baseline.
declare -A ramSince
HOST_BACKFILL=${HOST_BACKFILL:-0}; RAM_AGE_S=${RAM_AGE_S:-900}
mkdir -p "$Q" "$W" ${HPW_WORK}/jobs-out
avail(){ hpw_sys free-mb 2>/dev/null | tr -d '\r'; }
echo "HOSTQ_UP $(date +%H:%M) max=$MAX_JOBS" >> $L
last=0
while :; do
  for r in "$Q"/*.running; do
    [ -e "$r" ] || continue; b=${r%.running}
    ID=; CODEX=; GPU=0; REQUIRES=; MAC_ATTACH=; source "$r"
    is_mac && continue
    if [ -e "$b.rc" ]; then
      st=$(grep -o "STATUS: [A-Z-]*" ${HPW_WORK}/jobs-out/$ID/${ID}_REPORT.md 2>/dev/null | tail -1)
      # 06/11 (§8e #39): báo cáo không ở jobs-out ⇒ thiếu STATUS ⇒ advwatch tưởng việc bị ngắt và mở việc tiếp nối <ID>c (P0_G15ac chạy lại P0).
      # Lấy thêm từ docs/<ID>_REPORT.md trong worktree rồi từ dòng STATUS cuối của log việc.
      [ -n "$st" ] || st=$(grep -o "STATUS: [A-Z-]*" ${HPW_WORK}/phaseD/jobs/wt/$ID/docs/${ID}_REPORT.md 2>/dev/null | tail -1)
      [ -n "$st" ] || st=$(grep -ao "STATUS: [A-Z-]*" "$b.log" 2>/dev/null | tail -1)
      echo "HOSTQ_DONE $ID rc=$(cat "$b.rc") $st $(date +%H:%M)" >> $L; mv "$r" "$b.done"
    fi
  done
  if [ -e "$Q/PAUSE" ]; then [ "${HPW_ONCE:-0}" = 1 ] && break; sleep 60; continue; fi
  # 05/11: làn x20 (CODEX=x20, ChatGPT Pro) có ô RIÊNG = cap của x20_pace.json — không tính vào MAX_JOBS (trước đó 6 việc 9Router chiếm hết
  # 8 ô, SPEC_XB8 trên x20 phải chờ trong khi x20 đang chậm nhịp tuần).
  nRun=0; nGpu=0; nX20=0
  for r in "$Q"/*.running; do [ -e "$r" ] || continue; GPU=0; CODEX=; REQUIRES=; MAC_ATTACH=; source "$r"; is_mac && continue; if [ "$CODEX" = x20 ]; then nX20=$((nX20+1)); else nRun=$((nRun+1)); fi; [ "$GPU" = 1 ] && nGpu=$((nGpu+1)); done
  x20cap=$(grep -oE '"cap": *[0-9]+' ${HPW_WORK}/phaseD/x20_pace.json 2>/dev/null | grep -oE '[0-9]+$'); x20cap=${x20cap:-1}
  now=$(date +%s)
  if { [ $nRun -lt $MAX_JOBS ] || [ $nX20 -lt $x20cap ]; } && [ $((now - last)) -ge $GAP_S ]; then
    a=$(avail)   # đo RAM MỘT lần mỗi vòng để giữ đúng thứ tự hàng đợi
    for j in $(ls "$Q"/*.job 2>/dev/null | sort); do
      ID=; BASE=; TIMEOUT=; NEED_MB=; GPU=0; AFTER=; KEEP_AUDIT=0; MODEL=; CODEX=; REQUIRES=; MAC_ATTACH=; source "$j"
      is_mac && continue
      [ -n "$ID" ] && [ -n "$BASE" ] && [ -n "$TIMEOUT" ] && [ -f "$J/$ID.md" ] || { echo "HOSTQ_BAD $(basename "$j")" >> $L; mv "$j" "$j.bad"; continue; }
      [ -n "$AFTER" ] && ! grep -qE "$AFTER" $L && continue
      if [ "$HPW_LOCAL_MAC" = 1 ]; then
        account=$(node "$HPW_SCRIPT_PD/env.mjs" --account "${CODEX:-mac}" 2>> "$L") || continue
        if [ "$account" = "$HPW_CODEX_HOME" ]; then CODEX=mac; MODEL=${MODEL#cx/}; MODEL=${MODEL%(max)}; fi
      else
        account="$HPW_CODEX_CX"
      fi
      # 05/11: 9Router tắt (lanes.json cx_off=true, do q9watch tự đặt khi cạn) ⇒ việc cx/* chạy x20 (bỏ "cx/" và "(max)"); ghi đè vào tệp việc
      # để phần đếm ô x20 thấy đúng. Bài học: 6 đặc tả + 2 công cụ chờ 9Router cạn tuần ~40 phút không ai biết.
      # 06/11: cả việc KHÔNG ghi MODEL/CODEX (làn mặc định = 9Router; vd việc "chạy tiếp" do advwatch tạo) cũng chuyển — SPEC_G4c treo 70 phút
      if [ "$HPW_LOCAL_MAC" != 1 ] && [ "$CODEX" != x20 ] && grep -q '"cx_off": *true' ${HPW_CODEX_CX}/lanes.json 2>/dev/null; then
        MODEL=${MODEL#cx/}; MODEL=${MODEL%(max)}; MODEL=${MODEL:-gpt-6.1-sol}; CODEX=x20; printf "MODEL='%s'\nCODEX=x20   # 9Router tắt ⇒ x20 (hostq %s)\n" "$MODEL" "$(date +%H:%M)" >> "$j"
      fi
      if [ "$CODEX" = x20 ]; then [ $nX20 -lt $x20cap ] || continue; else [ $nRun -lt $MAX_JOBS ] || continue; fi
      # AN TOÀN (31/10): mã do relay (hộp apinew) viết CHƯA qua Claude soát KHÔNG được chạy trên máy thật.
      # Từ chối nền là box/* hoặc nền có commit của hộp chưa nằm trong noibo/tonghop.
      if [ "${HPW_DRY_RUN:-0}" = 1 ]; then
        echo "HOSTQ_DRY $ID CODEX=${CODEX:-mac} GPU=$GPU" >> "$L"
        continue
      fi
      unrev=$(cd ${HPW_REPO} && { case "$BASE" in box/*) echo box-branch;; esac; git log --format='%an %ae' "$BASE" --not refs/heads/noibo refs/heads/tonghop 2>/dev/null | grep -ciE 'hp-box|box@localhost'; })
      if [ "$unrev" != "0" ]; then echo "HOSTQ_REFUSED $ID base=$BASE (mã relay chưa soát — chạy ở hàng hộp)" >> $L; mv "$j" "$j.refused"; continue; fi
      [ "$GPU" = 1 ] && [ $nGpu -ge "$HPW_MAC_GPU_SLOTS" ] && continue
      M=3000; [ "$GPU" = 1 ] || M=1500   # 08/11: việc không GPU (đặc tả, kiểm đặc tả) nhẹ — biên 1,5 GB
      if ! { [ -n "$a" ] && [ "$a" -ge $(( ${NEED_MB:-3000} + M )) ]; }; then
        [ "$HOST_BACKFILL" = 1 ] || break
        # Unknown RAM is never treated as spare capacity. An aged large job reserves the next free RAM.
        [ -n "$a" ] || break
        [ -n "${ramSince[$j]:-}" ] || ramSince[$j]=$now
        age=$((now - ramSince[$j]))
        echo "RAM_BLOCKED $ID freeMB=$a reservedMB=$M requiredMB=${NEED_MB:-3000} ageS=$age $(date +%H:%M)" >> "$L"
        [ "$age" -lt "$RAM_AGE_S" ] || break
        continue
      fi
      unset 'ramSince[$j]'
      b=${j%.job}; mv "$j" "$b.running" || continue   # OPS2 review: claim lost (another queue runner took it) ⇒ never launch untracked
      echo "HOSTQ_START $ID $(date +%H:%M) availMB=$a gpu=$GPU" >> $L
      (
        cd "$HPW_REPO" || exit 1
        [ -d "$W/$ID" ] || git worktree add -b "fix/$ID" "$W/$ID" "$BASE" > "$b.wt.log" 2>&1 || { echo 2 > "$b.rc"; exit 2; }
        # bỏ audit/ (1,8 GB ảnh đối chiếu) trừ khi việc cần: KEEP_AUDIT=1 trong tệp .job
        [ "${KEEP_AUDIT:-0}" = 1 ] || git -C "$W/$ID" sparse-checkout set --no-cone '/*' '!/audit/' >> "$b.wt.log" 2>&1
        mkdir -p ${HPW_WORK}/jobs-out/$ID
        CODEX_HOME="$account" HP_CODEX_HOME="$account" HPW_CODEX_LANE="${CODEX:-mac}" timeout "$((TIMEOUT * 60 + 60))" node "$HPW_REPO/tools/ai/oa_codex_retry.mjs" --cwd "$W/$ID" --tag "$ID" --timeout-min "$TIMEOUT" --max-agents 14 --retries 3 --task-file "$J/$ID.md" ${MODEL:+--model "$MODEL"} > "$b.log" 2>&1
        echo $? > "$b.rc"
      ) &
      last=$now; break
    done
  fi
  n=0; for f in "$Q"/*.job "$Q"/*.running; do
    [ -e "$f" ] || continue
    CODEX=; GPU=0; REQUIRES=; MAC_ATTACH=; source "$f"
    is_mac && continue
    n=$((n+1))
  done
  [ $n -gt 0 ] || { echo "HOSTQ_EMPTY $(date +%H:%M)" >> $L; exit 0; }
  [ "${HPW_ONCE:-0}" = 1 ] && break
  sleep 60
done
