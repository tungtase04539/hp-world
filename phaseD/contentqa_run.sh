#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
cd ${HPW_REPO}
D=${HPW_WORK}/phaseD; L=$D/final_gate.log; Q=$D/qa; wt=content-qa
git worktree add --no-checkout $D/$wt -b $wt tonghop >/dev/null 2>&1; (cd $D/$wt && git sparse-checkout set --no-cone '/*' '!/audit/' && git checkout -q $wt)
node tools/ai/oa_codex_retry.mjs --cwd $D/$wt --tag CONTENT-QA --timeout-min 180 --max-agents 4 --retries 3 --task-file $Q/CONTENT_QA.md > $Q/CONTENT-QA.run.json 2>&1
echo "CONTENT_QA $(grep -o 'STATUS: [A-Z-]*' $Q/CONTENT_QA_REPORT.md 2>/dev/null | tail -1)" >> $L
[ "$(git log --oneline tonghop..$wt | wc -l)" -gt 0 ] && bash $D/merge_batch.sh CONTENTQA 12200-12209 $wt >> $D/c2/merge_CONTENTQA.log 2>&1
git merge-base --is-ancestor $wt tonghop && echo "MERGED_CONTENTQA" >> $L || echo "MERGE_MISSING_CONTENTQA" >> $L
