#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
cd ${HPW_REPO}
until hpw_sys exists --type "node" --match "C-tonghop"; do sleep 120; done
while hpw_sys exists --type "node" --match "C-tonghop"; do sleep 120; done
D=${HPW_WORK}/phaseD
git worktree add --no-checkout $D/d-db -b d-db tonghop >/dev/null 2>&1; (cd $D/d-db && git sparse-checkout set --no-cone '/*' '!/audit/' && git checkout -q d-db)
node tools/ai/oa_codex_retry.mjs --cwd $D/d-db --tag D14-supabase-db --timeout-min 480 --max-agents 4 --retries 3 --task-file $D/D14_supabase_db.md > $D/D14-supabase-db.run.json 2>&1
tail -c 1500 $D/D14-supabase-db.run.json
