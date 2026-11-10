#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
# 28/10 18h40: thay ui3_perf.sh (lỗi: nhánh u3-perf đã có từ trước nên worktree không lên tonghop mới). Máy đã yên (UI3_DONE).
# Nếu nhánh đo chỉ thêm bộ đo/báo cáo (không đụng mã chạy) → phát hành ngay tonghop hiện tại, gộp bộ đo SAU khi phát hành.
cd ${HPW_REPO}
D=${HPW_WORK}/phaseD; L=$D/final_gate.log; C=$D/c2; U=$D/ui3; wt=u3-perf2; P=$D/u3-perf2
git branch -f $wt tonghop 2>/dev/null
git worktree add --no-checkout $P $wt >/dev/null 2>&1; (cd $P && git sparse-checkout set --no-cone '/*' '!/audit/' && git checkout -q $wt)
[ "$(git -C $P rev-parse HEAD)" = "$(git rev-parse tonghop)" ] || { echo "UI3_PERF_SKIP (worktree không ở tonghop)" >> $L; exit 1; }
H1="MODEL: gpt-6.1-sol (suy luận cao) · BASE: tonghop $(git rev-parse --short tonghop) (đã có toàn bộ UI v3) · Worktree $P (nhánh $wt) · cổng 15960-15979"
H2="VIỆC UI3-PERF: ĐO + TỐI ƯU HIỆU NĂNG UI v3. Mốc so sánh = tonghop trước UI v3: commit c99e43901a804087fc96945680fae785e3615d30. Dùng tools/qa/gpulock.mjs cho mọi Chrome GPU."
printf '%s\n%s\n%s\n%s\n' "$H1" "$H2" "$(cat $U/UI3_COMMON.md)" "$(cat $U/UI3-PERF.tail.md)" > $U/UI3-PERF.md
echo "UI3_PERF_START $(date +%H:%M) base=$(git rev-parse --short tonghop)" >> $L
node tools/ai/oa_codex_retry.mjs --cwd $P --tag UI3-PERF --timeout-min 180 --max-agents 2 --retries 3 --task-file $U/UI3-PERF.md > $U/UI3-PERF.run.json 2>&1
s=$(grep -o 'STATUS: [A-Z-]*' $U/UI3-PERF_REPORT.md 2>/dev/null | tail -1); n=$(git log --oneline tonghop..$wt | wc -l)
echo "UI3-PERF $s commits=$n" >> $L
rt=$(git diff --name-only tonghop...$wt | grep -E '^(index\.html|js/|css/|assets/|fonts/|sw\.js|manifest|server/(src|Dockerfile|package|migrations)|supabase/|tools/build_pages\.mjs)' | head -1)
if [ "$s" = "STATUS: GO" ] && [ -z "$rt" ]; then
  echo "UI3_READY_TO_SHIP $(git log --oneline -1 tonghop) (nhánh đo không đổi mã chạy; gộp bộ đo sau phát hành: UI3_PERF_MERGE_DEFERRED $wt)" >> $L
elif [ "$n" -gt 0 ]; then
  bash $D/merge_batch.sh UI3PERF 15980-15989 $wt >> $C/merge_UI3PERF.log 2>&1
  git merge-base --is-ancestor $wt tonghop && echo "MERGED_UI3PERF" >> $L || echo "MERGE_MISSING_UI3PERF" >> $L
  [ "$s" = "STATUS: GO" ] && git merge-base --is-ancestor $wt tonghop && echo "UI3_READY_TO_SHIP $(git log --oneline -1 tonghop)" >> $L
fi
echo "UI3_PERF_DONE" >> $L
