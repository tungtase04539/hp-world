#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
cd ${HPW_REPO}
D=${HPW_WORK}/phaseD; L=$D/final_gate.log; wt=n1-preload
git worktree add --no-checkout $D/$wt -b $wt tonghop >/dev/null 2>&1; (cd $D/$wt && git sparse-checkout set --no-cone '/*' '!/audit/' && git checkout -q $wt)
node tools/ai/oa_codex_retry.mjs --cwd $D/$wt --tag N1-PRELOAD --timeout-min 300 --max-agents 4 --retries 3 --task-file $D/qa/N1_PRELOAD.md > $D/qa/N1-PRELOAD.run.json 2>&1
echo "N1PRE_BUILT $(grep -o "\"ok\":[a-z]*" $D/qa/N1-PRELOAD.run.json | tail -1)" >> $L
bash $D/review_fix.sh $wt N1PRE qa/N1_PRELOAD.md $D/qa/N1_PRELOAD_REPORT.md gpt-6.1-sol gpt-6.1-sol 12100-12119
until grep -q -E "^C2P2|NIGHT_DONE" $L 2>/dev/null; do sleep 60; done
bash $D/merge_batch.sh N1PRE 12120-12129 $wt >> $D/c2/merge_N1PRE.log 2>&1
git merge-base --is-ancestor $wt tonghop && echo "MERGED_N1PRE" >> $L || echo "MERGE_MISSING_N1PRE" >> $L
