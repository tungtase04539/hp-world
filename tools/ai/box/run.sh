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
# Phụ thuộc npm (box_codex --deps): node_modules do máy chủ dựng TIN CẬY (box_deps.mjs: npm ci --ignore-scripts từ package-lock.json của
# base trong container dựng riêng) — /in/deps-root.tar → /work/repo/node_modules, /in/deps-server.tar → /work/repo/server/node_modules.
# Giải SAU commit gốc, -k: không đè tệp nào của cây (máy chủ đã kiểm base không theo dõi gì dưới node_modules). Ghi vào .git/info/exclude;
# `git add -A` của chính run.sh (cuối lượt, checkpoint) còn loại mọi node_modules bằng pathspec — KHÔNG lọc diff: tác tử tự commit
# node_modules thì patch vẫn chứa nó và máy chủ từ chối cả patch (đường dẫn node_modules mọi kiểu chữ + OID blob trùng tệp phụ thuộc).
# Sau khi giải: MỌI thư mục của node_modules (kể cả chính nó) chmod a-w ⇒ `npm ci` (xoá node_modules TRƯỚC khi tải — hộp không có mạng),
# `git clean -fdx`, `rm -rf` lỡ tay không xoá được gì (phản biện 31/10: npm ci trong hộp = 838 → 0 tệp, mất test cả lượt). Tệp vẫn đọc
# được; bản tar gốc chỉ đọc vẫn ở /in/deps-*.tar — AGENTS.md của phiên có lệnh khôi phục.
DEPS_NOTE=; DEPS_FIX=
for t in root server; do
  f=/in/deps-$t.tar; [ -f "$f" ] || continue
  if [ "$t" = root ]; then D="$W"; P=node_modules; R=.; else D="$W/server"; P=server/node_modules; R=server; fi
  { [ -d "$D" ] && [ ! -L "$D" ] && [ ! -e "$D/node_modules" ]; } || fail 10 "deps $t: $D missing or node_modules already present"
  tar --no-same-owner --no-same-permissions -k -xf "$f" -C "$D" || fail 10 "deps $t extract failed"
  mkdir -p .git/info && echo "/$P/" >> .git/info/exclude
  find "$D/node_modules" -type d -exec chmod a-w {} + || fail 10 "deps $t chmod failed"
  log "deps $t: $(find "$D/node_modules" -type f | wc -l) files, $(du -sm "$D/node_modules" | cut -f1) MB, $(find "$D/node_modules" -type d ! -perm -u+w | wc -l) dirs read-only"
  DEPS_NOTE="$DEPS_NOTE /work/repo/$P"
  DEPS_FIX="$DEPS_FIX\n    cd /work/repo && chmod -R u+w $P && rm -rf $P && tar --no-same-owner -xf /in/deps-$t.tar -C $R"
done
[ -n "$DEPS_NOTE" ] && log "deps git status lines $(git status --porcelain | wc -l)"
ADD_EXCL=':(exclude,glob)**/node_modules/**'

cp /opt/box/AGENTS.md "$CODEX_HOME/AGENTS.md" && chmod u+w "$CODEX_HOME/AGENTS.md"   # 14/11 §8e #115: nguồn 0444 ⇒ cp giữ 0444 ⇒ ghi chú --deps (>>) hỏng
if [ -n "$DEPS_NOTE" ]; then
  printf '\n- PHỤ THUỘC ĐÃ CÀI SẴN trong lượt này (máy chủ dựng từ package-lock.json của base, `npm ci --ignore-scripts`, Linux x64):%s.\n  Chạy test thẳng (vd `cd server && npm test` hoặc `cd server && node --test --test-concurrency=1 test/<tệp>.test.js`). TUYỆT ĐỐI KHÔNG chạy `npm install`/`npm ci`/`npm update` (hộp không có mạng; npm ci XOÁ node_modules trước khi tải). Thư mục node_modules để CHỈ ĐỌC cho khỏi xoá nhầm; công cụ cần ghi vào đó thì báo trong báo cáo.\n  node_modules hỏng/mất ⇒ khôi phục từ bản gốc chỉ đọc trong /in (rồi chạy lại test):' "$DEPS_NOTE" >> "$CODEX_HOME/AGENTS.md"
  printf "$DEPS_FIX\n" >> "$CODEX_HOME/AGENTS.md"
fi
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
TRANSIENT='[Aa]t capacity|try a different model|[Ss]erver (is )?busy|429|Too Many Requests|status:? ?5[0-9][0-9]|5[0-9][0-9] (Service|Bad|Gateway|Internal)|[Tt]emporarily unavailable|[Oo]verloaded|stream disconnected|[Ss]tream (error|closed)|error sending request|connection (reset|closed|refused)|[Tt]imed? ?out'
# Khoá hết tiền / bị từ chối (xét TRƯỚC TRANSIENT). Nguồn: Sub2API (github.com/Wei-Shaw/sub2api, KNOWLEDGE §8d "Kho khoá"):
#  middleware api_key_auth.go: 429 insufficient_quota "API key 额度已用完" (Codex ⇒ "Quota exceeded. Check your plan and billing details."),
#  403 API_KEY_EXPIRED, 403 INSUFFICIENT_BALANCE "Insufficient account balance", 429 USAGE_LIMIT_EXCEEDED "(daily|weekly|monthly) usage
#  limit exceeded", 403 SUBSCRIPTION_NOT_FOUND, 401 INVALID_API_KEY/API_KEY_DISABLED/USER_INACTIVE; gateway billingErrorDetails: 403
#  billing_error "insufficient balance" / "subscription is invalid or expired". Codex in lỗi khác 429 là "unexpected status 4xx …: <body>".
#  429 USAGE_LIMIT_EXCEEDED (thân không có error.type) bị Codex in thành "exceeded retry limit, last status: 429" = như 429 thường ⇒ vẫn là
#  transient ở đây; máy chủ hỏi /usage khi hộp báo lỗi và đổi khoá nếu khoá đã cạn — vòng chờ bên dưới thấy khoá đổi là nối lại ngay.
QUOTA='[Qq]uota exceeded|insufficient_quota|INSUFFICIENT_BALANCE|[Ii]nsufficient (account )?balance|API_KEY_QUOTA_EXHAUSTED|API_KEY_EXPIRED|API_KEY_DISABLED|INVALID_API_KEY|USER_INACTIVE|USAGE_LIMIT_EXCEEDED|(DAILY|WEEKLY|MONTHLY)_LIMIT_EXCEEDED|(daily|weekly|monthly) usage limit exceeded|SUBSCRIPTION_(INVALID|NOT_FOUND|EXPIRED|SUSPENDED)|subscription is invalid or expired|billing_error|额度已用完|已过期|unexpected status 40[123]|status:? ?40[123]|40[123] (Unauthorized|Payment Required|Forbidden)'
left() { echo $(( T - ($(date +%s) - START) )); }
# Đổi khoá nóng (box_codex/box_keys.mjs): máy chủ ghi khoá mới vào /run/boxkey/key (tmpfs của root, qua stdin docker exec). Trước MỖI lần
# (khởi) chạy Codex: lấy APINEW_KEY từ tệp đó nếu có, không thì giữ env. Chỉ ghi id = 8 hex đầu sha256(khoá), không bao giờ ghi khoá.
KEYF=/run/boxkey/key
# 05/11: khoá ĐANG DÙNG được nạp lại (cùng khoá ⇒ id không đổi) thì máy chủ "đánh thức" hộp: ghi một số mới vào WAKEF (cùng tmpfs của
# root, tác tử đọc được, không ghi được). Mốc WAKE0 lấy lúc BẮT ĐẦU mỗi lần chạy Codex ⇒ lần đánh thức tới khi Codex còn chạy, hay giữa
# lúc Codex thoát và lúc bắt đầu chờ, vẫn được tính. Trước đây hộp chỉ chờ id khoá ĐỔI ⇒ nạp lại đúng khoá thì chờ hết ngân sách rồi dừng.
WAKEF=/run/boxkey/wake
KP=${BOX_KEY_POLL_SEC:-5}
kid() { printf '%s' "$1" | sha256sum | cut -c1-8; }
load_key() { if [ -s "$KEYF" ]; then APINEW_KEY=$(cat "$KEYF"); export APINEW_KEY; fi; CUR_KID=$(kid "${APINEW_KEY:-}"); }
file_kid() { if [ -s "$KEYF" ]; then kid "$(cat "$KEYF")"; else echo "$CUR_KID"; fi; }
wake_val() { V=$(head -c 32 "$WAKEF" 2>/dev/null | tr -cd 0-9); echo "${V:-0}"; }
woken() { [ "$(wake_val)" != "$WAKE0" ]; }
wait_key() { E=$(( $(date +%s) + $1 )); while [ "$(date +%s)" -lt "$E" ]; do [ "$(file_kid)" != "$CUR_KID" ] && return 0; woken && return 0; sleep "$KP"; done; return 1; }
# Lưu mọi thay đổi chưa commit trước khi mở phiên Codex MỚI (đổi khoá mà không nối được phiên cũ) — phiên mới đọc git log để làm tiếp.
checkpoint() { ( cd "$W" && git -c core.hooksPath=/dev/null add -A -- . "$ADD_EXCL" && git -c core.hooksPath=/dev/null commit -q --no-verify -m "box: lưu tạm trước phiên mới (đổi khoá)" ) >/dev/null 2>&1 || true; }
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
# Chạy khô đổi khoá (box_codex --dry-keyswap, --network none, 3 khoá giả A/B/C, HAI lần đổi): nối lại phiên (mode 1) dưới khoá mới luôn
# giả "không nối được phiên" ⇒ run.sh mở phiên mới; dưới mỗi khoá trong BOX_DRY_QUOTA_KIDS (A rồi B) commit BOX_DRY_<id>.txt rồi trượt
# "403 INSUFFICIENT_BALANCE"; dưới khoá cuối (C) kiểm việc của A và B còn nguyên rồi commit.
fake_codex_keyswap() {
  K=$(kid "${APINEW_KEY:-}")
  if [ "$1" = 1 ]; then printf '%s\n' '{"type":"error","message":"dry: cannot resume the previous session under a new key"}' >> "$OUT/codex.jsonl"; return 1; fi
  case " ${BOX_DRY_QUOTA_KIDS:-} " in *" $K "*)
    printf 'work done under key %s\n' "$K" > "BOX_DRY_$K.txt" && git add "BOX_DRY_$K.txt" && git commit -q --no-verify -m "box dry: việc trước khi hết khoá $K"
    printf '%s\n' '{"type":"turn.started"}' '{"type":"error","message":"unexpected status 403 Forbidden: {\"code\":\"INSUFFICIENT_BALANCE\",\"message\":\"Insufficient account balance\"}"}' \
      '{"type":"turn.failed","error":{"message":"unexpected status 403 Forbidden: INSUFFICIENT_BALANCE"}}' >> "$OUT/codex.jsonl"
    return 1;;
  esac
  for Q in ${BOX_DRY_QUOTA_KIDS:-}; do [ -f "BOX_DRY_$Q.txt" ] || { log "dry keyswap: work from key $Q missing"; return 1; }; done
  printf 'box dry keyswap\n' > BOX_DRY.txt && git add BOX_DRY.txt && git commit -q --no-verify -m "box dry: đổi khoá" && log "dry keyswap commit key $K"
  echo "keyswap" > "$OUT/last.md"; printf '%s\n' '{"type":"turn.completed","usage":{"input_tokens":1,"output_tokens":1}}' >> "$OUT/codex.jsonl"
  return 0
}
ACC_PROMPT=/tmp/box-accept.md   # vòng sửa nghiệm thu (accept_flow bên dưới): lời nhắc + đầu ra accept_check
run_codex() { # $1 = 0: lượt đầu (đề /in/task.md); 1: nối lại phiên gần nhất; 2: phiên MỚI tiếp tục từ trạng thái repo (đổi khoá, không nối được)
              #      3: nối lại phiên gần nhất với lời nhắc $ACC_PROMPT (vòng sửa nghiệm thu); 4: như 3 nhưng phiên MỚI (nối lại trượt)
  MODE=$1; REM=$(left)
  [ "$REM" -gt 60 ] || return 124
  if [ "${BOX_DRY:-0}" = resume ]; then fake_codex "$MODE"; return $?; fi
  if [ "${BOX_DRY:-0}" = keyswap ]; then fake_codex_keyswap "$MODE"; return $?; fi
  set -- -c model_provider=apinew \
    -c "model_providers.apinew={name=\"apinew\",base_url=\"$BOX_BASE_URL\",wire_api=\"responses\",env_key=\"APINEW_KEY\",request_max_retries=12,stream_max_retries=12}" \
    -c "model_reasoning_effort=${BOX_EFFORT:-max}" -m "$BOX_MODEL" exec
  if [ "$MODE" = 0 ]; then
    timeout -k 30 "$REM" codex "$@" --json -o "$OUT/last.md" -C "$W" --skip-git-repo-check --dangerously-bypass-approvals-and-sandbox - \
      < /in/task.md >> "$OUT/codex.jsonl" 2>> "$OUT/codex.err" 3>&-
  elif [ "$MODE" = 2 ]; then
    { printf '%s\n\n' "NOTE FROM THE BOX: this is a NEW session that continues a task an earlier session already started. The earlier session stopped because its model-API key ran out and could not be resumed under the new key. Do NOT start over. The repository already holds the earlier session's commits (its uncommitted changes were saved in a commit named 'box: lưu tạm trước phiên mới (đổi khoá)'). First inspect: git log --oneline --stat $BASE..HEAD, git status, the task's notes/report files and /work/evidence/; then continue the task below from where it stopped. About $((REM / 60)) minutes of wall time remain; keep the task's time budget, checkpoint and report rules."; cat /in/task.md; } > /tmp/box-fresh.md
    timeout -k 30 "$REM" codex "$@" --json -o "$OUT/last.md" -C "$W" --skip-git-repo-check --dangerously-bypass-approvals-and-sandbox - \
      < /tmp/box-fresh.md >> "$OUT/codex.jsonl" 2>> "$OUT/codex.err" 3>&-
  elif [ "$MODE" = 3 ]; then
    timeout -k 30 "$REM" codex "$@" resume --last --json -o "$OUT/last.md" --skip-git-repo-check --dangerously-bypass-approvals-and-sandbox "$(cat "$ACC_PROMPT")" \
      < /dev/null >> "$OUT/codex.jsonl" 2>> "$OUT/codex.err" 3>&-
  elif [ "$MODE" = 4 ]; then
    { cat "$ACC_PROMPT"; printf '\n\nThis is a NEW session (the previous one could not be resumed). The repository holds the earlier work; inspect git log --oneline --stat %s..HEAD first. The original task follows.\n\n' "$BASE"; cat /in/task.md; } > /tmp/box-accept-fresh.md
    timeout -k 30 "$REM" codex "$@" --json -o "$OUT/last.md" -C "$W" --skip-git-repo-check --dangerously-bypass-approvals-and-sandbox - \
      < /tmp/box-accept-fresh.md >> "$OUT/codex.jsonl" 2>> "$OUT/codex.err" 3>&-
  else
    P="The previous turn was cut off by a model-API error (HTTP 429/5xx, or the API key ran out and the box switched to another key). Your background processes kept running. Continue the SAME task from where you stopped: first re-check the repository state, running processes and their outputs, then carry on. About $((REM / 60)) minutes of wall time remain; keep the task's time budget, checkpoint and report rules."
    timeout -k 30 "$REM" codex "$@" resume --last --json -o "$OUT/last.md" --skip-git-repo-check --dangerously-bypass-approvals-and-sandbox "$P" \
      < /dev/null >> "$OUT/codex.jsonl" 2>> "$OUT/codex.err" 3>&-
  fi
}
# Vòng chạy Codex có nối lại (lỗi API tạm thời / hết khoá). $1 = chế độ lần đầu: 0 = đề gốc, 3 = vòng sửa nghiệm thu. Đặt CODE.
codex_loop() {
  ATT=0; WAITED=0; MODE=${1:-0}; FRESH_KID=; SWAPPED=0   # FRESH_KID: khoá đã được mở phiên mới (mỗi khoá tối đa một lần)
  while :; do
    load_key
    WAKE0=$(wake_val)   # mốc đánh thức của lần chạy này
    log "codex start key $CUR_KID (attempt $ATT, mode $MODE)"
    N0=$(wc -l < "$OUT/codex.jsonl"); E0=$(wc -c < "$OUT/codex.err")
    run_codex "$MODE"; CODE=$?
    log "codex exit $CODE (attempt $ATT)"
    [ "$CODE" = 0 ] || [ "$CODE" = 124 ] || [ "$CODE" = 137 ] && break
    ERR=$( { tail -n +$((N0 + 1)) "$OUT/codex.jsonl" | grep -E '"type":"(error|turn\.failed)"' | tail -2; tail -c +$((E0 + 1)) "$OUT/codex.err" | tail -c 2000; } 2>/dev/null)   # chỉ phần lỗi của lần chạy NÀY
    if printf '%s' "$ERR" | grep -Eq "$QUOTA"; then CLS=quota
    elif printf '%s' "$ERR" | grep -Eq "$TRANSIENT"; then CLS=transient
    elif [ "$SWAPPED" = 1 ] && [ "$FRESH_KID" != "$CUR_KID" ] && [ "$ATT" -lt 10 ]; then
      # Nối lại phiên dưới khoá MỚI trượt vì lỗi không tạm thời ⇒ một phiên mới trong CÙNG repo (việc đã commit giữ nguyên). Được một
      # lần cho MỖI lần đổi khoá (resume trượt y hệt ở mọi lần đổi A→B→C…), không chỉ lần đầu; trần chung ATT < 10.
      log "resume under new key failed (non-transient), fresh session in the same repo (key $CUR_KID)"
      checkpoint; FRESH_KID=$CUR_KID; SWAPPED=0; MODE=2; ATT=$((ATT + 1)); continue
    elif [ "$MODE" = 3 ]; then   # vòng sửa nghiệm thu: không nối được phiên cũ ⇒ phiên mới với cùng lời nhắc (một lần)
      log "accept fix: resume failed (non-transient), fresh session with the acceptance failures"
      checkpoint; MODE=4; ATT=$((ATT + 1)); continue
    else log "non-transient failure, not resuming"; break; fi
    log "api failure class=$CLS key $CUR_KID (attempt $ATT)"   # máy chủ đếm dòng này (box_keys.mjs FAIL_PROBE_SH)
    if [ "$ATT" -ge 10 ]; then log "$CLS failure, no attempts left"; break; fi
    if [ "$(file_kid)" != "$CUR_KID" ]; then :   # máy chủ đã đổi khoá trước đó ⇒ nối lại ngay
    elif [ "$CLS" = quota ] && woken; then log "key $CUR_KID topped up (host wake), resume now"   # nạp lại khi Codex còn chạy, rồi lỗi hết tiền
    elif [ "$CLS" = quota ]; then
      B=$((RESUME_WAIT - WAITED)); L=$(( $(left) - 600 )); [ "$L" -lt "$B" ] && B=$L
      if [ "$B" -le 0 ]; then log "quota failure, no budget left to wait for a new key (waited ${WAITED}s, left $(left)s)"; break; fi
      log "quota failure, waiting up to ${B}s for a new key"
      S0=$(date +%s); wait_key "$B"; WAITED=$((WAITED + $(date +%s) - S0))
      if [ "$(file_kid)" = "$CUR_KID" ]; then
        if woken; then log "quota failure, key $CUR_KID topped up (host wake), resuming"; else log "quota failure, no new key within ${B}s"; break; fi
      fi
    else
      D=$((RESUME_BASE << (ATT < 3 ? ATT : 3))); [ "$D" -gt 900 ] && D=900
      if [ $((WAITED + D)) -gt "$RESUME_WAIT" ] || [ $(( $(left) - D )) -lt 600 ]; then log "transient failure, no budget left to resume (waited ${WAITED}s, left $(left)s)"; break; fi
      log "transient failure, resume $((ATT + 1)) after ${D}s"
      WAKE0=$(wake_val)   # đánh thức tới TRƯỚC lỗi tạm thời này (tín hiệu cũ) không được rút ngắn lần chờ lùi
      S0=$(date +%s); wait_key "$D"; WAITED=$((WAITED + $(date +%s) - S0))   # khoá đổi hoặc được nạp lại trong lúc chờ ⇒ nối lại sớm
      [ "$(file_kid)" = "$CUR_KID" ] && woken && log "transient wait cut short: key $CUR_KID topped up (host wake)"
    fi
    NK=$(file_kid)
    if [ "$NK" != "$CUR_KID" ]; then log "key changed $CUR_KID -> $NK"; SWAPPED=1; else SWAPPED=0; fi
    MODE=1; ATT=$((ATT + 1))
  done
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
elif [ "${BOX_DRY:-0}" = deps ]; then
  # Chạy khô phụ thuộc (box_codex --dry-deps, --network none): không Codex, không relay — chạy test THẬT của base bằng node_modules của
  # --deps, với env như lệnh của tác tử (core + set của config.toml). Mỗi mục "<thư mục|.>:<tệp>"; TAP ra /work/evidence/deps/.
  log "dry deps tests: ${BOX_DRY_DEPS_TESTS:-}"
  mkdir -p /work/evidence/deps
  for spec in ${BOX_DRY_DEPS_TESTS:-}; do
    D=${spec%%:*}; F=${spec#*:}; if [ "$D" = . ]; then DIR="$W"; else DIR="$W/$D"; fi
    TAP="/work/evidence/deps/$(printf '%s' "$spec" | tr '/:' '__' | sed 's/^[.]_/root_/').tap"; S0=$(date +%s)
    ( cd "$DIR" && timeout -k 10 900 env -i HOME="$HOME" PATH="$PATH" USER=agent LOGNAME=agent SHELL=/bin/sh TMPDIR=/tmp \
        PW_PATH=/usr/local/lib/node_modules/playwright-core/index.mjs CHROME_PATH=/usr/bin/chromium NODE_PATH=/usr/local/lib/node_modules \
        node --test --test-concurrency=1 --test-reporter=tap "$F" ) > "$TAP" 2>&1
    C=$?
    num() { sed -n "s/^# $1 \([0-9][0-9]*\)\$/\1/p" "$TAP" | tail -1; }
    NT=$(num tests); NP=$(num pass); NF=$(num fail)
    log "dry-deps test $spec exit $C in $(( $(date +%s) - S0 ))s tests ${NT:-0} pass ${NP:-0} fail ${NF:-0}"
  done
  # Tác tử lỡ chạy `npm ci` (đề viết cho làn máy chủ): node_modules phải còn nguyên nhờ thư mục chỉ đọc. Chạy SAU test.
  for t in root server; do
    [ -f "/in/deps-$t.tar" ] || continue
    if [ "$t" = root ]; then D="$W"; else D="$W/server"; fi
    NB=$(find "$D/node_modules" -type f | wc -l)
    ( cd "$D" && timeout -k 10 300 env -i HOME="$HOME" PATH="$PATH" USER=agent LOGNAME=agent SHELL=/bin/sh TMPDIR=/tmp \
        npm ci --no-audit --no-fund ) > "/work/evidence/deps/npm-ci-$t.log" 2>&1
    C=$?
    log "dry-deps npm-ci $t exit $C before $NB after $(find "$D/node_modules" -type f | wc -l)"
  done
  log "dry deps: test left $(git status --porcelain | wc -l) status lines (cleaned)"
  git clean -fdq; git checkout -q -- .   # bỏ tệp test sinh ra (node_modules bị ignore nên giữ nguyên)
  printf 'box dry deps\n' > BOX_DRY.txt && git add BOX_DRY.txt && git commit -q --no-verify -m "box dry: phụ thuộc"
  echo "dry deps" > "$OUT/last.md"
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
  codex_loop 0
fi
log "codex final exit $CODE"
reap   # tiến trình nền của tác tử không được sống qua bước xuất

cd "$W" || fail 12 "cd work failed"
# ---- accept begin ----
# NGHIỆM THU (08/11, chủ dự án duyệt): sau khi tác tử dừng, TRƯỚC khi xuất patch, chạy accept_check.mjs của primer (đính kèm --attach
# …/primer) trong chính hộp này, env như lệnh của tác tử (không khoá). Trượt (exit 1, có lỗi khác "uncommitted" — hộp tự commit lúc xuất)
# và còn ≥ 15 % thời gian ⇒ MỘT vòng sửa: nối lại phiên (`resume --last`, trượt thì phiên mới) với đầu ra của kiểm, rồi kiểm lại lần 2.
# Máy chủ (box_codex.mjs parseAccept) đọc các dòng "accept …" của box.log vào meta.json + tóm tắt; đầu ra đầy đủ: /work/evidence/accept/.
# Kết quả chỉ để THAM KHẢO cho soát (tác tử sửa được mọi thứ trong hộp); mã thoát của lượt (exit_code) giữ theo lượt Codex đầu.
ACC=/work/attach/primer/accept_check.mjs
ACC_DIR=/work/evidence/accept
ACC_FAILS=-
AG="git -c core.hooksPath=/dev/null -c core.fsmonitor=false"
ACC_TMPS="/tmp /work"   # nơi accept_check đặt worktree base tạm (acc-base-*): dọn nếu nó bị giết giữa chừng
ACC_HEAD=
# accept_check chạy test của nhánh NGAY TRONG cây làm việc: test ghi vào cây (tests/j12b_spots.test.mjs ghi rồi khôi phục
# js/shared/kite_spots.js…) hay bị giết giữa chừng để lại rác mà `git add -A` lúc xuất sẽ gom vào patch; tiến trình test (node --test con,
# Chromium) ở nhóm riêng nên timeout không giết hết. Trước mỗi vòng: commit phần chưa commit (bước xuất vốn cũng làm) ⇒ cây sạch. Sau vòng:
# reap rồi đưa cây về đúng commit đó (reset --hard + clean -fd, KHÔNG -x: node_modules/asset bị ignore giữ nguyên). Không có HEAD / cây
# không sạch được ⇒ không khôi phục (không bao giờ xoá việc của tác tử).
acc_pre() {
  ACC_HEAD=
  { $AG -C "$W" add -A -- . "${ADD_EXCL:-:(exclude,glob)**/node_modules/**}" && $AG -C "$W" commit -q --no-verify -m "box: thay đổi chưa commit trước nghiệm thu"; } >/dev/null 2>&1
  ACC_H=$($AG -C "$W" rev-parse -q --verify HEAD 2>/dev/null) || { log "accept: no git HEAD, tree restore off"; return 0; }
  if [ -n "$($AG -C "$W" status --porcelain --untracked-files=all 2>/dev/null | head -1)" ]; then log "accept: tree not clean before the check, tree restore off"; return 0; fi
  ACC_HEAD=$ACC_H
}
acc_post() {
  reap
  cd "$W" || fail 12 "cd work failed"
  for ACC_D in $ACC_TMPS; do rm -rf "$ACC_D"/acc-base-* 2>/dev/null; done; $AG -C "$W" worktree prune >/dev/null 2>&1
  [ -n "$ACC_HEAD" ] || return 0
  ACC_N=$($AG -C "$W" status --porcelain --untracked-files=all 2>/dev/null | wc -l); ACC_H=$($AG -C "$W" rev-parse -q --verify HEAD 2>/dev/null)
  if [ "$ACC_N" -gt 0 ] || [ "$ACC_H" != "$ACC_HEAD" ]; then
    $AG -C "$W" reset -q --hard "$ACC_HEAD" >/dev/null 2>&1; $AG -C "$W" clean -fdq >/dev/null 2>&1
    log "accept: restored the tree after the check ($ACC_N status lines$([ "$ACC_H" = "$ACC_HEAD" ] || echo ', HEAD moved'))"
  fi
}
accept_run() { # $1 = vòng (1|2). Trả mã thoát accept_check (0 đạt, 1 trượt, 2 lỗi, 124 quá giờ); 125 = bỏ qua vì hết giờ.
  R=$1; L=$(left); TO=$((L - 240)); [ "$TO" -gt "${BOX_ACCEPT_MAX_SEC:-2400}" ] && TO=${BOX_ACCEPT_MAX_SEC:-2400}
  if [ "$TO" -lt 90 ]; then log "accept round $R skipped: only ${L}s left"; return 125; fi
  mkdir -p "$ACC_DIR"; F="$ACC_DIR/round$R.txt"; S0=$(date +%s)
  ( cd "$W" && timeout -k 10 "$TO" env -i HOME="$HOME" PATH="$PATH" USER=agent LOGNAME=agent SHELL=/bin/sh TMPDIR=/tmp BOX_TAG="${BOX_TAG:-}" \
      PW_PATH=/usr/local/lib/node_modules/playwright-core/index.mjs CHROME_PATH=/usr/bin/chromium NODE_PATH=/usr/local/lib/node_modules \
      node "$ACC" --tests-timeout-sec $((TO - 30)) --out "$ACC_DIR/round$R.json" ) > "$F" 2>&1
  C=$?
  SUM=$(grep -E '^ACCEPT_SUMMARY ok=[01] status=[A-Za-z-]+ fails=[a-z_,-]+$' "$F" | tail -1)
  ST=${SUM#*status=}; ST=${ST%% *}; ACC_FAILS=${SUM#*fails=}
  [ -n "$SUM" ] || { ST=none; ACC_FAILS=-; }
  log "accept round $R exit $C status $ST fails $ACC_FAILS in $(( $(date +%s) - S0 ))s"
  return $C
}
accept_flow() {
  [ -f "$ACC" ] || { log "accept skipped: no accept_check.mjs (primer not attached)"; return 0; }
  acc_pre; accept_run 1; C=$?; acc_post   # reap TRƯỚC vòng sửa: không để test/Chromium sót sống qua phiên Codex
  [ "$C" = 1 ] || return 0
  REAL=$(printf '%s\n' "$ACC_FAILS" | tr ',' '\n' | grep -v -e '^uncommitted$' -e '^-$' -e '^$' | wc -l)
  if [ "$REAL" -eq 0 ]; then log "accept: only uncommitted changes, the box commits them at export (no fix round)"; return 0; fi
  L=$(left)
  if [ $((L * 100)) -lt $((T * 15)) ]; then log "accept fix round skipped: ${L}s left < 15% of ${T}s"; return 0; fi
  { printf '%s\n\n' "BOX ACCEPTANCE CHECK FAILED. After you stopped, the box ran \`node $ACC\` (tag ${BOX_TAG:-?}) and it failed (output below; full copy in $ACC_DIR/round1.txt). Fix these acceptance failures, then re-run accept_check (\`node $ACC --tag ${BOX_TAG:-<TAG>}\`) until it passes. If a failure cannot be fixed honestly, change the LAST line of the report to 'STATUS: NO-GO ...' or 'STATUS: PARTIAL ...' with the reason - never game the check. ACCEPT_WARN lines are not failures; files under tests_preexisting also fail on the base commit - they are NOT yours, do not fix them. The box committed your uncommitted changes as 'box: thay đổi chưa commit trước nghiệm thu', then restored the tree after the check; your background processes were stopped. Commit everything. About $((L / 60)) minutes of wall time remain; keep the task's time budget and report rules."
    echo '```'; head -c 8000 "$ACC_DIR/round1.txt"; echo; echo '```'; } > "$ACC_PROMPT"
  log "accept fix round start (left ${L}s of ${T}s)"
  FIRST_CODE=$CODE
  codex_loop 3
  log "accept fix round codex exit $CODE"
  CODE=$FIRST_CODE
  reap
  cd "$W" || fail 12 "cd work failed"
  acc_pre; accept_run 2; acc_post
  return 0
}
[ "${BOX_DRY:-0}" = 0 ] && accept_flow
# ---- accept end ----
G="git -c core.hooksPath=/dev/null -c core.fsmonitor=false"
$G add -A -- . "$ADD_EXCL"
$G commit -q --no-verify -m "box: thay đổi chưa commit lúc kết thúc lượt" >/dev/null 2>&1 || true
$G log --reverse --format='%B%x00' "$BASE..HEAD" > "$OUT/commits.txt"
$G diff --binary --full-index --no-renames --no-ext-diff --no-textconv "$BASE" HEAD > "$OUT/result.patch"
$G diff --stat --no-renames "$BASE" HEAD | tail -1
echo "$CODE" > "$OUT/exit_code"
log "done"
emit
exit 0
