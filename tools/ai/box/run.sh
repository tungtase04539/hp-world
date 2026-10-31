#!/bin/sh
# Điểm vào trong container hp-box. Mã vào là DỮ LIỆU (/in/base.tar, /in/task.md), mã ra là DỮ LIỆU.
# Mọi thứ trong hộp đều KHÔNG tin cậy với máy chủ (tác tử do relay điều khiển có thể sửa cả script này lúc chạy).
# Không có mount nào ghi được xuống đĩa máy chủ: /work, /out, /tmp là tmpfs có trần. Kết quả rời hộp DUY NHẤT qua stdout:
#   HPBOX-TAR-BEGIN\n <tar ustar của các tệp /out> HPBOX-TAR-END <n byte> <sha256>\n
# (máy chủ chặn stdout ở --max-out-mb và tự giải tar, chỉ nhận tệp thường có tên trong danh sách trắng).
set -u
OUT=/out
W=/work/repo
: > "$OUT/box.log"
exec 3>&1 1>>"$OUT/box.log" 2>&1   # fd 3 = stdout thật (kênh ra); mọi thứ khác vào box.log
log() { echo "[box $(date -u +%H:%M:%S)] $*"; }

# Giết MỌI tiến trình còn sót của tác tử (cùng uid; kill -1 trừ chính shell này và PID 1 = tini), dọn /tmp cho tar ra.
reap() { kill -9 -1 2>/dev/null; sleep 0.3; kill -9 -1 2>/dev/null; sleep 0.2; kill -9 -1 2>/dev/null; }
# Bằng chứng ngoài repo (/work/evidence của tác tử) → /out/evidence.tar.gz có trần. Máy chủ chỉ mở bằng
# `box_codex.mjs --open-evidence` (gunzip + ustar tự đọc, chỉ tệp thường + thư mục), KHÔNG BAO GIỜ tar -x.
# Chạy SAU reap (không còn tiến trình tác tử): xoá mọi mục KHÔNG phải tệp thường/thư mục (symlink — tar của Git Bash biến nó thành
# bản sao tệp máy chủ —, FIFO, socket, thiết bị), tên quá dài cho ustar (tên > 99 byte hoặc đường dẫn > 240 byte); hardlink ghi thành
# tệp thường (--hard-dereference); định dạng ustar (không pax/GNU tên dài). Quá trần (du, rồi cỡ bản nén) ⇒ bỏ, ghi lý do vào box.log.
export_evidence() {
  rm -f "$OUT/evidence.tar.gz"
  [ -d /work/evidence ] && [ ! -L /work/evidence ] || return 0
  NX=$(find /work/evidence -mindepth 1 ! -type f ! -type d -print -delete 2>/dev/null | wc -l)
  NL=$(find /work/evidence -mindepth 1 -depth -regextype posix-extended \( -regex '.*/[^/]{100,}' -o -regex '.{247,}' \) -print -exec rm -rf {} + 2>/dev/null | wc -l)
  [ "$NX$NL" = 00 ] || log "evidence: removed $NX non-regular entries (symlink/fifo/device), $NL over-long names"
  EV_MB=${BOX_EVIDENCE_MB:-300}
  RAW=$(du -sm /work/evidence 2>/dev/null | cut -f1)
  if [ "${RAW:-0}" -gt $((EV_MB * 20)) ]; then log "evidence ${RAW} MB raw > $((EV_MB * 20)) MB, dropped"; return 0; fi
  if ! tar --format=ustar --hard-dereference -czf "$OUT/evidence.tar.gz" -C /work evidence 2>>"$OUT/box.log"; then rm -f "$OUT/evidence.tar.gz"; log "evidence tar failed"; return 0; fi
  S=$(wc -c < "$OUT/evidence.tar.gz")
  if [ "$S" -gt $((EV_MB * 1048576)) ]; then rm -f "$OUT/evidence.tar.gz"; log "evidence ${S} B > ${EV_MB} MB, dropped"; else log "evidence ${S} B (raw ${RAW} MB)"; fi
}
emit() {
  reap
  find /tmp -mindepth 1 -delete 2>/dev/null
  export_evidence
  cd "$OUT" || exit 13
  set --
  for f in result.patch commits.txt codex.jsonl codex.err last.md box.log exit_code base_tree.txt evidence.tar.gz; do
    if [ -f "$f" ] && [ ! -L "$f" ]; then set -- "$@" "$f"; fi
  done
  T=/tmp/hpbox-out.tar
  tar --format=ustar --no-recursion -cf "$T" -- "$@" || : > "$T"
  N=$(wc -c < "$T"); H=$(sha256sum "$T" | cut -c1-64)
  printf 'HPBOX-TAR-BEGIN\n' >&3
  cat "$T" >&3
  printf 'HPBOX-TAR-END %s %s\n' "$N" "$H" >&3
}
fail() { log "$2"; echo "$1" > "$OUT/exit_code"; emit; exit "$1"; }

log "start model=${BOX_MODEL:-?} effort=${BOX_EFFORT:-?} timeout=${BOX_TIMEOUT_SEC:-?}s"
mkdir -p "$W" "$CODEX_HOME" || fail 10 "mkdir failed"
cd "$W" || fail 10 "cd failed"
tar -xf /in/base.tar -C "$W" || fail 10 "extract failed"
# Đính kèm ngoài repo (box_codex --attach): /work/attach/<tên>, nằm NGOÀI cây repo nên không vào result.patch.
for t in /in/attach-*.tar; do
  [ -f "$t" ] || continue
  mkdir -p /work/attach && tar --no-same-owner -xf "$t" -C /work/attach || fail 10 "attach extract failed"
  log "attach $t"
done
git init -q -b main
git config user.name "hp-box agent"
git config user.email "box@localhost"
git config core.autocrlf false
git config gc.auto 0
git config commit.gpgsign false
git config core.hooksPath /dev/null
git add -A -f && git commit -q --no-verify -m base || fail 11 "base commit failed"
BASE=$(git rev-parse HEAD)
git rev-parse 'HEAD^{tree}' > "$OUT/base_tree.txt"
log "base $BASE tree $(cat "$OUT/base_tree.txt") files $(git ls-files | wc -l)"
# Asset nặng của game (box_codex --assets lite|full): GLB/âm thanh/horizon từ commit ASSETS_SHA, đặt SAU commit gốc vào đúng chỗ
# game tìm (assets/…, assets_lite/… — đều bị .gitignore của repo bỏ qua). -k: không bao giờ đè tệp của cây. Danh sách tệp còn ghi vào
# .git/info/exclude để `git add -A` cuối lượt không gom chúng vào patch (máy chủ vẫn từ chối mọi *.glb và mọi đường dẫn asset khi nhập).
if [ -f /in/assets.tar ]; then
  tar --no-same-owner --no-same-permissions -k -xf /in/assets.tar -C "$W" || fail 10 "assets extract failed"
  mkdir -p .git/info
  tar -tf /in/assets.tar | grep -v '/$' | sed 's|^|/|' >> .git/info/exclude
  log "assets $(tar -tf /in/assets.tar | grep -vc '/$') files, $(du -scm assets_lite assets 2>/dev/null | tail -1 | cut -f1) MB in assets*/; git status lines $(git status --porcelain | wc -l)"
fi

cp /opt/box/AGENTS.md "$CODEX_HOME/AGENTS.md"
# inherit = "core": Codex 0.162 chỉ đưa HOME LOGNAME PATH SHELL USER USERNAME TMPDIR TEMP TMP cho lệnh của tác tử ⇒ ENV của ảnh
# (PW_PATH, CHROME_PATH, NODE_PATH) bị bỏ; `set` (áp SAU inherit/exclude) đặt lại đúng ba biến đó. --dry-chrome kiểm bằng
# /opt/box/env-probe.mjs --config (env dựng y hệt chính sách này). Đổi dòng set ⇒ sửa cả tests/ai/box_codex.test.mjs.
cat > "$CODEX_HOME/config.toml" <<TOML
check_for_update_on_startup = false
approval_policy = "never"
sandbox_mode = "danger-full-access"

[shell_environment_policy]
inherit = "core"
ignore_default_excludes = false
exclude = ["*KEY*", "*TOKEN*", "*SECRET*", "*PROXY*", "*proxy*"]
set = { PW_PATH = "/usr/local/lib/node_modules/playwright-core/index.mjs", CHROME_PATH = "/usr/bin/chromium", NODE_PATH = "/usr/local/lib/node_modules" }
TOML

T=${BOX_TIMEOUT_SEC:-1500}
START=$(date +%s)
: > "$OUT/codex.jsonl"; : > "$OUT/codex.err"
# Lỗi relay tạm thời (31/10: CD7 chết ở phút 212/240 vì 429 rồi 503, mất trắng bằng chứng) ⇒ chờ lùi dần rồi NỐI LẠI phiên
# (`codex exec resume --last`); tiến trình nền của tác tử vẫn chạy trong lúc chờ. Mọi lần chờ tính vào T (máy chủ giết ở T + 10 phút).
RESUME_WAIT=${BOX_RESUME_WAIT_SEC:-3600}   # tổng chờ tối đa giữa các lần nối
RESUME_BASE=${BOX_RESUME_BASE_SEC:-120}    # lần chờ đầu; nhân đôi, trần 900 s
TRANSIENT='429|Too Many Requests|status:? ?5[0-9][0-9]|5[0-9][0-9] (Service|Bad|Gateway|Internal)|[Tt]emporarily unavailable|[Oo]verloaded|stream disconnected|[Ss]tream (error|closed)|error sending request|connection (reset|closed|refused)|[Tt]imed? ?out'
left() { echo $(( T - ($(date +%s) - START) )); }
# Chạy khô kiểu nối lại (box_codex --dry-resume): lần đầu giả 429, lần nối lại commit một tệp — thử vòng nối mà không gọi relay.
fake_codex() {
  if [ "$1" = 0 ]; then
    printf '%s\n' '{"type":"turn.started"}' '{"type":"error","message":"exceeded retry limit, last status: 429 Too Many Requests"}' \
      '{"type":"turn.failed","error":{"message":"exceeded retry limit, last status: 429 Too Many Requests"}}' >> "$OUT/codex.jsonl"
    return 1
  fi
  printf 'box dry resume\n' > BOX_DRY.txt && git add BOX_DRY.txt && git commit -q --no-verify -m "box dry: nối lại"
  echo "resumed" > "$OUT/last.md"; printf '%s\n' '{"type":"turn.completed","usage":{"input_tokens":1,"output_tokens":1}}' >> "$OUT/codex.jsonl"
  return 0
}
run_codex() { # $1 = 0: lượt đầu (đề /in/task.md); khác 0: nối lại phiên gần nhất
  MODE=$1; REM=$(left)
  [ "$REM" -gt 60 ] || return 124
  if [ "${BOX_DRY:-0}" = resume ]; then fake_codex "$MODE"; return $?; fi
  set -- -c model_provider=apinew \
    -c "model_providers.apinew={name=\"apinew\",base_url=\"$BOX_BASE_URL\",wire_api=\"responses\",env_key=\"APINEW_KEY\",request_max_retries=12,stream_max_retries=12}" \
    -c "model_reasoning_effort=${BOX_EFFORT:-max}" -m "$BOX_MODEL" exec
  if [ "$MODE" = 0 ]; then
    timeout -k 30 "$REM" codex "$@" --json -o "$OUT/last.md" -C "$W" --skip-git-repo-check --dangerously-bypass-approvals-and-sandbox - \
      < /in/task.md >> "$OUT/codex.jsonl" 2>> "$OUT/codex.err" 3>&-
  else
    P="The previous turn was cut off by a transient model-API error (HTTP 429/5xx). Your background processes kept running. Continue the SAME task from where you stopped: first re-check the repository state, running processes and their outputs, then carry on. About $((REM / 60)) minutes of wall time remain; keep the task's time budget, checkpoint and report rules."
    timeout -k 30 "$REM" codex "$@" resume --last --json -o "$OUT/last.md" --skip-git-repo-check --dangerously-bypass-approvals-and-sandbox "$P" \
      < /dev/null >> "$OUT/codex.jsonl" 2>> "$OUT/codex.err" 3>&-
  fi
}
if [ "${BOX_DRY:-0}" = chrome ]; then
  # Chạy khô Chrome (box_codex --dry-chrome): không Codex, không relay — game trong Chromium SwiftShader, ngày + đêm ở điểm giữa,
  # ảnh + summary.json vào /work/evidence/shots/<tên>/ (mang ra trong evidence.tar.gz).
  log "dry chrome quality=${BOX_DRY_QUALITY:-lite}"
  mkdir -p /work/evidence/shots
  # Môi trường ĐÚNG như lệnh của tác tử (chính sách env của Codex trong config.toml ở trên): playwright-core + Chromium + NODE_PATH.
  timeout -k 10 300 node /opt/box/env-probe.mjs --config "$CODEX_HOME/config.toml" > /work/evidence/shots/env-probe.json 2>&1
  log "env-probe exit $?: $(tail -c 500 /work/evidence/shots/env-probe.json)"
  for v in day:10 night:21; do
    N=${v%%:*}; HR=${v#*:}; S0=$(date +%s)
    timeout -k 30 2700 node /opt/box/game-shot.mjs --root "$W" --name "$N" --time "$HR" --path "/index.html?quality=${BOX_DRY_QUALITY:-lite}" \
      --shots 2 --every-s 5 --font-check --timeout-s 2400 > "/work/evidence/shots/$N.stdout" 2>&1
    log "game-shot $N exit $? in $(( $(date +%s) - S0 ))s: $(tail -c 600 "/work/evidence/shots/$N.stdout")"
  done
  echo "dry chrome" > "$OUT/last.md"
  CODE=0
elif [ "${BOX_DRY:-0}" = 1 ]; then
  # Chạy khô (box_codex --dry, --network none): không gọi Codex, chỉ thử đường ống vào/ra với một thay đổi giả.
  log "dry run"
  printf 'box dry run\n' > BOX_DRY.txt && git add BOX_DRY.txt && git commit -q --no-verify -m "box dry: tệp thử"
  mkdir -p /work/evidence && printf 'dry evidence\n' > /work/evidence/dry.txt
  echo "dry" > "$OUT/last.md"
  CODE=0
else
  log "codex exec"
  ATT=0; WAITED=0
  while :; do
    N0=$(wc -l < "$OUT/codex.jsonl")
    run_codex "$ATT"; CODE=$?
    log "codex exit $CODE (attempt $ATT)"
    [ "$CODE" = 0 ] || [ "$CODE" = 124 ] || [ "$CODE" = 137 ] && break
    ERR=$( { tail -n +$((N0 + 1)) "$OUT/codex.jsonl" | grep -E '"type":"(error|turn\.failed)"' | tail -2; tail -c 2000 "$OUT/codex.err"; } 2>/dev/null)
    printf '%s' "$ERR" | grep -Eq "$TRANSIENT" || { log "non-transient failure, not resuming"; break; }
    D=$((RESUME_BASE << (ATT < 3 ? ATT : 3))); [ "$D" -gt 900 ] && D=900
    if [ $((WAITED + D)) -gt "$RESUME_WAIT" ] || [ $(( $(left) - D )) -lt 600 ] || [ "$ATT" -ge 10 ]; then log "transient failure, no budget left to resume (waited ${WAITED}s, left $(left)s)"; break; fi
    log "transient failure, resume $((ATT + 1)) after ${D}s"
    sleep "$D"; WAITED=$((WAITED + D)); ATT=$((ATT + 1))
  done
fi
log "codex final exit $CODE"
reap   # tiến trình nền của tác tử không được sống qua bước xuất

cd "$W" || fail 12 "cd work failed"
G="git -c core.hooksPath=/dev/null -c core.fsmonitor=false"
$G add -A
$G commit -q --no-verify -m "box: thay đổi chưa commit lúc kết thúc lượt" >/dev/null 2>&1 || true
$G log --reverse --format='%B%x00' "$BASE..HEAD" > "$OUT/commits.txt"
$G diff --binary --full-index --no-renames --no-ext-diff --no-textconv "$BASE" HEAD > "$OUT/result.patch"
$G diff --stat --no-renames "$BASE" HEAD | tail -1
echo "$CODE" > "$OUT/exit_code"
log "done"
emit
exit 0
