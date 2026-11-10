#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
cd ${HPW_REPO}
D=${HPW_WORK}/phaseD
node tools/ai/oa_codex_retry.mjs --cwd $D/d-phone --tag D15-phone --timeout-min 480 --max-agents 4 --retries 3 --model gpt-6-sol --task-file $D/D15_phone.md > $D/D15-phone.run.json 2>&1
tail -c 1500 $D/D15-phone.run.json
