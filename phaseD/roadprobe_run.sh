#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
cd ${HPW_REPO}
D=${HPW_WORK}/phaseD; L=$D/final_gate.log; wt=roadprobe-fix
git worktree add --no-checkout $D/$wt -b $wt tonghop >/dev/null 2>&1; (cd $D/$wt && git sparse-checkout set --no-cone '/*' '!/audit/' && git checkout -q $wt)
node tools/ai/oa_codex_retry.mjs --cwd $D/$wt --tag ROADPROBE-FIX --timeout-min 90 --max-agents 4 --retries 2 --task-file $D/qa/ROADPROBE.md > $D/qa/ROADPROBE-FIX.run.json 2>&1
[ "$(git log --oneline tonghop..$wt | wc -l)" -gt 0 ] && bash $D/merge_batch.sh ROADPROBE 13800-13809 $wt >> $D/c2/merge_ROADPROBE.log 2>&1
git merge-base --is-ancestor $wt tonghop && echo "MERGED_ROADPROBE" >> $L || echo "MERGE_MISSING_ROADPROBE" >> $L
