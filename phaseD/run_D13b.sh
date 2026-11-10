#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
cd ${HPW_REPO}
D=${HPW_WORK}/phaseD
node tools/ai/oa_codex_retry.mjs --cwd $D/d-horizon --tag D13b-horizon --timeout-min 600 --max-agents 4 --retries 3 --task-file $D/D13b_horizon.md > $D/D13b-horizon.run.json 2>&1
tail -c 1500 $D/D13b-horizon.run.json
