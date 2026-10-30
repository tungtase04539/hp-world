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
emit() {
  reap
  find /tmp -mindepth 1 -delete 2>/dev/null
  cd "$OUT" || exit 13
  set --
  for f in result.patch commits.txt codex.jsonl codex.err last.md box.log exit_code base_tree.txt; do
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

cp /opt/box/AGENTS.md "$CODEX_HOME/AGENTS.md"
cat > "$CODEX_HOME/config.toml" <<TOML
check_for_update_on_startup = false
approval_policy = "never"
sandbox_mode = "danger-full-access"

[shell_environment_policy]
inherit = "core"
ignore_default_excludes = false
exclude = ["*KEY*", "*TOKEN*", "*SECRET*", "*PROXY*", "*proxy*"]
TOML

T=${BOX_TIMEOUT_SEC:-1500}
if [ "${BOX_DRY:-0}" = 1 ]; then
  # Chạy khô (box_codex --dry, --network none): không gọi Codex, chỉ thử đường ống vào/ra với một thay đổi giả.
  log "dry run"
  printf 'box dry run\n' > BOX_DRY.txt && git add BOX_DRY.txt && git commit -q --no-verify -m "box dry: tệp thử"
  echo "dry" > "$OUT/last.md"; : > "$OUT/codex.jsonl"; : > "$OUT/codex.err"
  CODE=0
else
log "codex exec"
timeout -k 30 "$T" codex \
  -c model_provider=apinew \
  -c "model_providers.apinew={name=\"apinew\",base_url=\"$BOX_BASE_URL\",wire_api=\"responses\",env_key=\"APINEW_KEY\"}" \
  -c "model_reasoning_effort=${BOX_EFFORT:-max}" \
  -m "$BOX_MODEL" \
  exec --json -o "$OUT/last.md" -C "$W" --skip-git-repo-check --dangerously-bypass-approvals-and-sandbox - \
  < /in/task.md > "$OUT/codex.jsonl" 2> "$OUT/codex.err" 3>&-
CODE=$?
fi
log "codex exit $CODE"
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
