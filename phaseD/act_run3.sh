#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
# 29/10 00:35: thay act_run2.sh — chủ dự án "tăng tốc tối đa": ACT-STYLE tách 2 tác tử song song (A: life.js, B: life2.js) trên nền act-overlay, rồi gộp 1 lô.
cd ${HPW_REPO}; D=${HPW_WORK}/phaseD; A=$D/act; L=$D/final_gate.log; C=$D/c2; . $D/ramgate.sh
st() { grep -o 'STATUS: [A-Z-]*' $A/$1_REPORT.md 2>/dev/null | tail -1; }
until grep -q "^ACT_DONE" $L; do sleep 60; done
[ "$(st ACT-OVERLAY)" = "STATUS: GO" ] || { echo "ACT_STYLE_HOLD (ACT-OVERLAY $(st ACT-OVERLAY))" >> $L; exit 1; }
run() { tag=$1; wt=$2; grp=$3; ports=$4; git branch $wt act-overlay 2>/dev/null; git worktree add --no-checkout $D/$wt $wt >/dev/null 2>&1; (cd $D/$wt && git sparse-checkout set --no-cone '/*' '!/audit/' && git checkout -q $wt && git merge --no-edit -q tonghop >/dev/null 2>&1)
  printf '%s\n%s\n%s\n%s\n%s\n' "MODEL: gpt-6.1-sol (suy luận cao) · BASE: nhánh act-overlay (đã có lớp hoạt động + cờ tướng) · Worktree $D/$wt (nhánh $wt) · cổng $ports" "Luật chung UI v3 (đọc kỹ):" "$(cat $D/ui3/UI3_COMMON.md)" "$(sed -e "s#__TAG__#$tag#g; s#__GROUP__#$grp#g" $A/ACT-STYLE-AB.base.md)" "$(sed -e "s#__TAG__#$tag#g" $A/ACT-STYLE-AB.scope.md)" > $A/$tag.md
  ramgate 4; echo "${tag}_START $(date +%H:%M)" >> $L
  node tools/ai/oa_codex_retry.mjs --cwd $D/$wt --tag $tag --timeout-min 180 --max-agents 14 --retries 3 --task-file $A/$tag.md > $A/$tag.run.json 2>&1
  echo "$tag $(st $tag) commits=$(git log --oneline act-overlay..$wt | wc -l)" >> $L; }
run ACT-STYLE-A act-style-a A 16940-16959 & sleep 90; run ACT-STYLE-B act-style-b B 16960-16979 &
wait
BRS=""; for t in A B; do w=act-style-$(echo $t | tr A-Z a-z); [ "$(st ACT-STYLE-$t)" = "STATUS: GO" ] && BRS="$BRS $w" || echo "ACT_STYLE_HOLD ACT-STYLE-$t $(st ACT-STYLE-$t)" >> $L; done
[ -z "$BRS" ] && BRS=act-overlay
echo "ACT_BATCH start:$BRS" >> $L
bash $D/merge_batch.sh ACTB 15990-15999 $BRS >> $C/merge_ACTB.log 2>&1
for b in $BRS; do git merge-base --is-ancestor $b tonghop && echo "MERGED_$b" >> $L || echo "MERGE_MISSING_$b" >> $L; done
echo "ACT_MERGED $(git log --oneline -1 tonghop)" >> $L
