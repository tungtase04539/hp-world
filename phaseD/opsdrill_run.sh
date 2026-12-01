#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
cd ${HPW_REPO}
D=${HPW_WORK}/phaseD; wt=d-opsdrill
git worktree add --no-checkout $D/$wt -b $wt tonghop >/dev/null 2>&1; (cd $D/$wt && git sparse-checkout set --no-cone '/*' '!/audit/' && git checkout -q $wt)
node tools/ai/oa_codex_retry.mjs --cwd $D/$wt --tag OPS-DRILL --timeout-min 180 --max-agents 4 --retries 3 --task-file $D/rel/OPS_DRILL.md > $D/rel/OPS-DRILL.run.json 2>&1
echo "OPS_DRILL $(grep -o '"ok":[a-z]*' $D/rel/OPS-DRILL.run.json | tail -1) commits=$(git -C $D/$wt log --oneline tonghop..$wt | wc -l)"
