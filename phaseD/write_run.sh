#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
cd ${HPW_REPO}
D=${HPW_WORK}/phaseD; wt=d-writing
git worktree add --no-checkout $D/$wt -b $wt tonghop >/dev/null 2>&1; (cd $D/$wt && git sparse-checkout set --no-cone '/*' '!/audit/' && git checkout -q $wt)
node tools/ai/oa_codex_retry.mjs --cwd $D/$wt --tag WRITE-A --timeout-min 300 --max-agents 4 --retries 2 --task-file $D/writing/WRITE_A.md > $D/writing/WRITE-A.run.json 2>&1
bash $D/review_fix.sh $wt WRITE-A writing/WRITE_A.md $D/writing/WRITE_A_REPORT.md gpt-6.1-sol gpt-6.1-sol 10380-10389
bash $D/merge.sh $wt WRITE-A 10380-10389; echo WRITE_DONE
