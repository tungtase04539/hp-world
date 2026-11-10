#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
cd ${HPW_REPO}
D=${HPW_WORK}/phaseD; wt=d-mech
git worktree add --no-checkout $D/$wt -b $wt tonghop >/dev/null 2>&1; (cd $D/$wt && git sparse-checkout set --no-cone '/*' '!/audit/' && git checkout -q $wt)
node tools/ai/oa_codex_retry.mjs --cwd $D/$wt --tag MECH-AUDIT --timeout-min 120 --max-agents 4 --retries 2 --task-file $D/mech/MECH_AUDIT.md > $D/mech/MECH-AUDIT.run.json 2>&1
echo "MECH_AUDIT $(grep -o '"ok":[a-z]*' $D/mech/MECH-AUDIT.run.json | tail -1)"
