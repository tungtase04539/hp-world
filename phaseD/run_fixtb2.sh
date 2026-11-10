#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
cd ${HPW_REPO}; D=${HPW_WORK}/phaseD
until grep -q '"ok":' $D/FIX-TB.run.json 2>/dev/null; do sleep 120; done
node tools/ai/oa_codex_retry.mjs --cwd $D/d-fixtb --tag FIX-TB2 --timeout-min 240 --max-agents 4 --retries 3 --model gpt-6-sol --task-file $D/FIXTB2.md > $D/FIX-TB2.run.json 2>&1; tail -c 900 $D/FIX-TB2.run.json
