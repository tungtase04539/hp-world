#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
cd ${HPW_REPO}
until hpw_sys exists --type "node" --match "C-tonghop"; do sleep 120; done
while hpw_sys exists --type "node" --match "C-tonghop"; do sleep 120; done
D=${HPW_WORK}/phaseD
git worktree add --no-checkout $D/d-ui -b d-ui tonghop >/dev/null 2>&1; (cd $D/d-ui && git sparse-checkout set --no-cone '/*' '!/audit/' && git checkout -q d-ui)
node tools/ai/oa_codex_retry.mjs --cwd $D/d-ui --tag D12b-ui --timeout-min 480 --max-agents 4 --retries 3 --task-file $D/D12b_ui_apply.md > $D/D12b-ui.run.json 2>&1
tail -c 1500 $D/D12b-ui.run.json
