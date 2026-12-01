#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
cd ${HPW_REPO}
D=${HPW_WORK}/phaseD
run() { wt=$1; tag=$2; f=$3
  git worktree add --no-checkout $D/$wt -b $wt tonghop >/dev/null 2>&1; (cd $D/$wt && git sparse-checkout set --no-cone '/*' '!/audit/' && git checkout -q $wt)
  node tools/ai/oa_codex_retry.mjs --cwd $D/$wt --tag $tag --timeout-min 300 --max-agents 4 --retries 2 --model gpt-6.1-sol --task-file $D/exp/$f > $D/exp/$tag.run.json 2>&1; echo "DONE $tag"; }
run d-exp-data EXP-DATA EXP_DATA.md &
run d-exp-engine EXP-ENGINE EXP_ENGINE.md &
wait; echo EXP_DONE
