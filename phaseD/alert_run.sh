#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
cd ${HPW_REPO}
D=${HPW_WORK}/phaseD; L=$D/final_gate.log; Q=$D/qa; wt=alert-admin
git worktree add --no-checkout $D/$wt -b $wt tonghop >/dev/null 2>&1; (cd $D/$wt && git sparse-checkout set --no-cone '/*' '!/audit/' && git checkout -q $wt)
node tools/ai/oa_codex_retry.mjs --cwd $D/$wt --tag ALERT-ADMIN --timeout-min 150 --max-agents 4 --retries 3 --task-file $Q/AUDIO_PROD.md > $Q/AUDIO-PROD.run.json 2>&1
echo "ALERT_BUILT $(grep -o "\"ok\":[a-z]*" $Q/ALERT-ADMIN.run.json | tail -1)" >> $L
bash $D/review_fix.sh $wt ALERTADMIN qa/ALERT_ADMIN.md $Q/ALERT_ADMIN_REPORT.md gpt-6.1-sol gpt-6.1-sol 12280-12299
bash $D/merge_batch.sh ALERTADMIN 12300-12309 $wt >> $D/c2/merge_ALERTADMIN.log 2>&1
git merge-base --is-ancestor $wt tonghop && echo "MERGED_ALERTADMIN" >> $L || echo "MERGE_MISSING_ALERTADMIN" >> $L
