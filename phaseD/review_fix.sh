#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
# review_fix.sh <worktree-dir-name> <tag> <brief.md> <report-path> <model-review> <model-fix> <ports>
cd ${HPW_REPO}
D=${HPW_WORK}/phaseD; WT=$D/$1; TAG=$2
BR=$(git -C $WT rev-parse --abbrev-ref HEAD)
sub() { sed -e "s#__TAG__#$TAG#g; s#__BRANCH__#$BR#g; s#__WT__#$WT#g; s#__BRIEF__#$D/$3#g; s#__REPORT__#$4#g; s#__PORTS__#$7#g" "$5" > "$6"; }
sub "$1" "$TAG" "$3" "$4" $D/REVIEW_TEMPLATE.md $D/R-$TAG.task.md "$7"
[ -n "$EXTRA" ] && [ -f "$EXTRA" ] && { printf "
PHÁT HIỆN GIAO DIỆN CỦA CLAUDE (đã xem ảnh phone_review) — ĐƯA NGUYÊN VÀO REVIEW dưới dạng HIGH, kèm phát hiện của bạn:
"; cat "$EXTRA"; } >> $D/R-$TAG.task.md
node tools/ai/oa_codex_retry.mjs --cwd $WT --tag R-$TAG --timeout-min 120 --max-agents 4 --retries 3 --model "$5" --task-file $D/R-$TAG.task.md > $D/R-$TAG.run.json 2>&1
if grep -q "KẾT LUẬN: CẦN SỬA" $D/REVIEW_$TAG.md 2>/dev/null; then
  sub "$1" "$TAG" "$3" "$4" $D/FIX_TEMPLATE.md $D/F-$TAG.task.md "$7"
  node tools/ai/oa_codex_retry.mjs --cwd $WT --tag F-$TAG --timeout-min 240 --max-agents 4 --retries 3 --model "$6" --task-file $D/F-$TAG.task.md > $D/F-$TAG.run.json 2>&1
  echo "FIXED $TAG $(grep -o '"ok":[a-z]*' $D/F-$TAG.run.json | tail -1)"
else echo "REVIEW $TAG: $(grep -o 'KẾT LUẬN: [A-ZĐƯỢỘẦẾÁ ]*' $D/REVIEW_$TAG.md 2>/dev/null | tail -1)"; fi
