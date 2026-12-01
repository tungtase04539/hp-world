#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
cd ${HPW_REPO}
D=${HPW_WORK}/phaseD; wt=d-ld-guide
git worktree add --no-checkout $D/$wt -b $wt tonghop >/dev/null 2>&1; (cd $D/$wt && git sparse-checkout set --no-cone '/*' '!/audit/' && git checkout -q $wt)
node tools/ai/oa_codex_retry.mjs --cwd $D/$wt --tag LD-GUIDE --timeout-min 300 --max-agents 4 --retries 3 --model gpt-6-sol --task-file $D/ld/LD_GUIDE.md > $D/ld/LD-GUIDE.run.json 2>&1
bash $D/review_fix.sh $wt LD-GUIDE ld/LD_GUIDE.md $D/ld/LD_GUIDE_REPORT.md gpt-6.1-sol gpt-6-sol 10120-10129
bash $D/merge.sh $wt LD-GUIDE 10120-10129
echo GUIDE_DONE
