#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
# 28/10: bước HIỆU NĂNG riêng của UI v3 — chạy SAU KHI 3 phần kiểm GO, lúc máy YÊN (không còn tác tử khác).
cd ${HPW_REPO}
D=${HPW_WORK}/phaseD; L=$D/final_gate.log; C=$D/c2; U=$D/ui3
busy() { hpw_sys count --type "node" --match "oa_codex\.mjs" --exclude "retry" | tr -d '\r'; }
until grep -q -E "^UI3_DONE" $L; do sleep 120; done
grep -q "^UI3_GO" $L || { echo "UI3_PERF_SKIP (chưa UI3_GO)" >> $L; exit 0; }
until grep -q -E "^UI3_QONLINE_DONE" $L; do sleep 60; done; [ -f $U/go/Q-ONLINE ] || { echo "UI3_PERF_SKIP (Q-ONLINE chưa GO)" >> $L; exit 0; }
until [ "$(busy)" = "0" ]; do sleep 60; done
wt=u3-perf; git worktree add --no-checkout $D/$wt -b $wt tonghop >/dev/null 2>&1; (cd $D/$wt && git sparse-checkout set --no-cone '/*' '!/audit/' && git checkout -q $wt)
H1="MODEL: gpt-6.1-sol (suy luận cao) · BASE: tonghop mới nhất (đã có UI v3) · Worktree $D/$wt (nhánh $wt) · cổng 15960-15979"
H2="VIỆC UI3-PERF: ĐO + TỐI ƯU HIỆU NĂNG UI v3 lúc MÁY YÊN (không có tác tử nào khác chạy; vẫn dùng tools/qa/gpulock.mjs). Mốc so sánh = tonghop trước UI v3: commit c99e43901a804087fc96945680fae785e3615d30."
printf '%s\n%s\n%s\n%s\n' "$H1" "$H2" "$(cat $U/UI3_COMMON.md)" "$(cat $U/UI3-PERF.tail.md)" > $U/UI3-PERF.md
node tools/ai/oa_codex_retry.mjs --cwd $D/$wt --tag UI3-PERF --timeout-min 180 --max-agents 2 --retries 3 --task-file $U/UI3-PERF.md > $U/UI3-PERF.run.json 2>&1
s=$(grep -o 'STATUS: [A-Z-]*' $U/UI3-PERF_REPORT.md 2>/dev/null | tail -1); echo "UI3-PERF $s commits=$(git log --oneline tonghop..$wt | wc -l)" >> $L
[ "$(git log --oneline tonghop..$wt | wc -l)" -gt 0 ] && bash $D/merge_batch.sh UI3PERF 15980-15989 $wt >> $C/merge_UI3PERF.log 2>&1
git merge-base --is-ancestor $wt tonghop && echo "MERGED_UI3PERF" >> $L || echo "MERGE_MISSING_UI3PERF" >> $L
[ "$s" = "STATUS: GO" ] && echo "UI3_READY_TO_SHIP $(git log --oneline -1 tonghop)" >> $L
echo "UI3_PERF_DONE" >> $L
