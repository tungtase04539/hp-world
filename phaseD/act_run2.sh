#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
# 29/10: sau ACT-OVERLAY (lớp giữa màn hình + cờ tướng) → ACT-STYLE (áp thiết kế các hoạt động khác) trên cùng nhánh → gộp 1 lô (bộ test đầy đủ).
cd ${HPW_REPO}; D=${HPW_WORK}/phaseD; A=$D/act; L=$D/final_gate.log; C=$D/c2
until grep -q "^ACT_DONE" $L; do sleep 60; done
s1=$(grep -o 'STATUS: [A-Z-]*' $A/ACT-OVERLAY_REPORT.md 2>/dev/null | tail -1)
[ "$s1" = "STATUS: GO" ] || { echo "ACT_STYLE_HOLD (ACT-OVERLAY $s1)" >> $L; exit 1; }
wt=act-style; git branch $wt act-overlay 2>/dev/null; git worktree add --no-checkout $D/$wt $wt >/dev/null 2>&1; (cd $D/$wt && git sparse-checkout set --no-cone '/*' '!/audit/' && git checkout -q $wt && git merge --no-edit -q tonghop >/dev/null 2>&1)
printf '%s\n%s\n%s\n%s\n' "MODEL: gpt-6.1-sol (suy luận cao) · BASE: nhánh act-overlay (đã có lớp hoạt động + cờ tướng) · Worktree $D/$wt (nhánh $wt) · cổng 16940-16979" "Luật chung UI v3 (đọc kỹ):" "$(cat $D/ui3/UI3_COMMON.md)" "$(cat $A/ACT-STYLE.tail.md)" > $A/ACT-STYLE.md
echo "ACT_STYLE_START $(date +%H:%M)" >> $L
node tools/ai/oa_codex_retry.mjs --cwd $D/$wt --tag ACT-STYLE --timeout-min 180 --max-agents 14 --retries 3 --task-file $A/ACT-STYLE.md > $A/ACT-STYLE.run.json 2>&1
s2=$(grep -o 'STATUS: [A-Z-]*' $A/ACT-STYLE_REPORT.md 2>/dev/null | tail -1); echo "ACT-STYLE $s2 commits=$(git log --oneline tonghop..$wt | wc -l)" >> $L
[ "$s2" = "STATUS: GO" ] || { echo "ACT_MERGE_HOLD (ACT-STYLE $s2)" >> $L; exit 1; }
bash $D/merge_batch.sh ACTB 15990-15999 $wt >> $C/merge_ACTB.log 2>&1
git merge-base --is-ancestor $wt tonghop && echo "ACT_MERGED $(git log --oneline -1 tonghop)" >> $L || echo "ACT_MERGE_MISSING" >> $L
