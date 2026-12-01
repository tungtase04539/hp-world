#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
cd ${HPW_REPO}
D=${HPW_WORK}/phaseD; T=$D/talent
( cd $T && [ -d .git ] || (git init -q && git -c user.email=hp@local -c user.name=hp commit -q --allow-empty -m init) )
node tools/ai/oa_codex_retry.mjs --cwd $T --tag TAL-SPEC --timeout-min 120 --max-agents 4 --retries 2 --task-file $T/TAL_SPEC.md > $T/TAL-SPEC.run.json 2>&1
echo "TAL_SPEC_DONE $(grep -o '"ok":[a-z]*' $T/TAL-SPEC.run.json | tail -1)"
