#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
cd ${HPW_REPO}
D=${HPW_WORK}/phaseD; L=$D/final_gate.log; Q=$D/qa; wt=anticheat-log
git worktree add --no-checkout $D/$wt -b $wt tonghop >/dev/null 2>&1; (cd $D/$wt && git sparse-checkout set --no-cone '/*' '!/audit/' && git checkout -q $wt)
node tools/ai/oa_codex_retry.mjs --cwd $D/$wt --tag ANTICHEAT-LOG --timeout-min 240 --max-agents 4 --retries 3 --task-file $Q/ANTICHEAT_LOG.md > $Q/ANTICHEAT-LOG.run.json 2>&1
echo "ANTICHEAT_BUILT $(grep -o 'STATUS: [A-Z-]*' $Q/ANTICHEAT_LOG_REPORT.md 2>/dev/null | tail -1)" >> $L
bash $D/review_fix.sh $wt ANTICHEAT qa/ANTICHEAT_LOG.md $Q/ANTICHEAT_LOG_REPORT.md gpt-6.1-sol gpt-6.1-sol 12460-12479
echo "ANTICHEAT_READY (chờ Claude quyết gộp)" >> $L
