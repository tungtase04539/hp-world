#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
cd ${HPW_REPO}
D=${HPW_WORK}/phaseD
node tools/ai/oa_codex_retry.mjs --cwd $D/d-db --tag D14b-db-fix --timeout-min 300 --max-agents 4 --retries 3 --task-file $D/D14b_db_fix.md > $D/D14b-db-fix.run.json 2>&1
tail -c 1500 $D/D14b-db-fix.run.json
