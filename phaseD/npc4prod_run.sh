#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
# 26/10 ~02h: bật người dân kiểu mới (npc4) ở bản chính → soát/sửa → gộp → NPC4.done
cd ${HPW_REPO}
D=${HPW_WORK}/phaseD; N=$D/npc4prod; wt=d-npc4-prod
git worktree add --no-checkout $D/$wt -b $wt tonghop >/dev/null 2>&1; (cd $D/$wt && git sparse-checkout set --no-cone '/*' '!/audit/' && git checkout -q $wt)
node tools/ai/oa_codex_retry.mjs --cwd $D/$wt --tag NPC4-PROD --timeout-min 300 --max-agents 4 --retries 3 --task-file $N/NPC4_PROD.md > $N/NPC4-PROD.run.json 2>&1
echo "BUILT NPC4-PROD $(grep -o '"ok":[a-z]*' $N/NPC4-PROD.run.json | tail -1)"
bash $D/review_fix.sh $wt NPC4PROD npc4prod/NPC4_PROD.md $N/NPC4_PROD_REPORT.md gpt-6.1-sol gpt-6.1-sol 10560-10579
bash $D/merge.sh $wt NPC4PROD 10560-10579
git merge-base --is-ancestor $wt tonghop && { echo NPC4_DONE; touch $D/NPC4.done; } || echo NPC4_MERGE_MISSING
