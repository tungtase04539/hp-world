#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
cd ${HPW_REPO}
D=${HPW_WORK}/phaseD; wt=d-gpu2
git worktree add --no-checkout $D/$wt -b gpu-2slot tonghop >/dev/null 2>&1; (cd $D/$wt && git sparse-checkout set --no-cone '/*' '!/audit/' && git checkout -q gpu-2slot)
node tools/ai/oa_codex_retry.mjs --cwd $D/$wt --tag GPU-2SLOT --timeout-min 90 --max-agents 4 --retries 2 --task-file $D/GPU2.md > $D/GPU-2SLOT.run.json 2>&1
bash $D/merge.sh gpu-2slot GPU-2SLOT 10490-10499; echo GPU2_DONE
