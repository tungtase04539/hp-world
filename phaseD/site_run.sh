#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
cd ${HPW_REPO}
D=${HPW_WORK}/phaseD; L=$D/final_gate.log; wt=site-online
git worktree add --no-checkout $D/$wt -b $wt tonghop >/dev/null 2>&1; (cd $D/$wt && git sparse-checkout set --no-cone '/*' '!/audit/' && git checkout -q $wt)
node tools/ai/oa_codex_retry.mjs --cwd $D/$wt --tag SITE-ONLINE --timeout-min 120 --max-agents 4 --retries 3 --task-file $D/rel/SITE_ONLINE.md > $D/rel/SITE-ONLINE.run.json 2>&1
echo "SITE_BUILT $(grep -o '"ok":[a-z]*' $D/rel/SITE-ONLINE.run.json | tail -1) commits=$(git log --oneline tonghop..$wt | wc -l)" >> $L
until grep -q OV2_DONE $L 2>/dev/null; do sleep 30; done
bash $D/merge_batch.sh SITE 11420-11429 $wt
git merge-base --is-ancestor $wt tonghop && { echo "SITE_MERGED $(git -C ${HPW_WORK}/phaseC/wt log --oneline -1)" >> $L; touch $D/SITE.done; } || echo SITE_NOT_MERGED >> $L
