#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
cd ${HPW_REPO}
D=${HPW_WORK}/phaseD
while hpw_sys exists --type "node" --match "C-tonghop"; do sleep 60; done
git worktree add --no-checkout $D/d-t11 -b d-t11 tonghop >/dev/null 2>&1; (cd $D/d-t11 && git sparse-checkout set --no-cone '/*' '!/audit/' && git checkout -q d-t11)
node tools/ai/oa_codex_retry.mjs --cwd $D/d-t11 --tag C1b-online-t11 --timeout-min 240 --max-agents 4 --retries 3 --task-file $D/C1b_online_t11.md > $D/C1b-online-t11.run.json 2>&1
tail -c 1200 $D/C1b-online-t11.run.json
