#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
cd ${HPW_REPO}
D=${HPW_WORK}/phaseD; wt=pre-c2a
git worktree add --no-checkout $D/$wt -b $wt tonghop >/dev/null 2>&1; (cd $D/$wt && git sparse-checkout set --no-cone '/*' '!/audit/' && git checkout -q $wt)
node tools/ai/oa_codex_retry.mjs --cwd $D/$wt --tag PRE-C2A --timeout-min 300 --max-agents 4 --retries 2 --task-file $D/c2/PRE_C2A.md > $D/more/PRE-C2A.run.json 2>&1
bash $D/merge.sh $wt PRE-C2A 10200-10219; echo PREA_DONE
