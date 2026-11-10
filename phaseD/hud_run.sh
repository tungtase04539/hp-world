#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
# 26/10 ~10h: chủ dự án "Cập nhật ui hud nữa nhỉ" — HUD-V2 → soát/sửa 1 lần → gộp SAU PIPE_DONE (C2-P dùng worktree tonghop) → HUD.done
cd ${HPW_REPO}
D=${HPW_WORK}/phaseD; L=$D/final_gate.log; Q=$D/qa; wt=hud-v2
git worktree add --no-checkout $D/$wt -b $wt tonghop >/dev/null 2>&1; (cd $D/$wt && git sparse-checkout set --no-cone '/*' '!/audit/' && git checkout -q $wt)
node tools/ai/oa_codex_retry.mjs --cwd $D/$wt --tag HUD-V2 --timeout-min 300 --max-agents 4 --retries 3 --task-file $Q/HUD_V2.md > $Q/HUD-V2.run.json 2>&1
echo "HUD_BUILT $(grep -o '"ok":[a-z]*' $Q/HUD-V2.run.json | tail -1)" >> $L
bash $D/review_fix.sh $wt HUDV2 qa/HUD_V2.md $Q/HUD_V2_REPORT.md gpt-6.1-sol gpt-6.1-sol 10960-10979
until grep -q PIPE_DONE $L 2>/dev/null; do sleep 60; done
bash $D/merge_batch.sh HUDV2 10980-10989 $wt
git merge-base --is-ancestor $wt tonghop && { echo "HUD_MERGED $(git -C ${HPW_WORK}/phaseC/wt log --oneline -1)" >> $L; touch $D/HUD.done; } || echo HUD_NOT_MERGED >> $L
