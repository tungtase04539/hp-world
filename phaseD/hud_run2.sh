#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
# 26/10 ~10h: thay hud_run.sh — HUD-V2 (đang chạy) → soát/sửa → gộp NGAY sau MERGED_FIXGO (trước C2-P); nếu C2-P đã bắt đầu thì chờ PIPE_DONE → HUD.done
cd ${HPW_REPO}
D=${HPW_WORK}/phaseD; L=$D/final_gate.log; Q=$D/qa; wt=hud-v2
until grep -q '"ok":' $Q/HUD-V2.run.json 2>/dev/null; do sleep 60; done
echo "HUD_BUILT $(grep -o '"ok":[a-z]*' $Q/HUD-V2.run.json | tail -1)" >> $L
bash $D/review_fix.sh $wt HUDV2 qa/HUD_V2.md $Q/HUD_V2_REPORT.md gpt-6.1-sol gpt-6.1-sol 10960-10979
until grep -q MERGED_FIXGO $L 2>/dev/null; do sleep 60; done
grep -q MERGED_ALL $L && { until grep -q PIPE_DONE $L 2>/dev/null; do sleep 60; done; }
bash $D/merge_batch.sh HUDV2 10980-10989 $wt
git merge-base --is-ancestor $wt tonghop && { echo "HUD_MERGED $(git -C ${HPW_WORK}/phaseC/wt log --oneline -1)" >> $L; touch $D/HUD.done; } || echo HUD_NOT_MERGED >> $L
