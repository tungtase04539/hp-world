#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
D=${HPW_WORK}/phaseD; L=$D/final_gate.log
until grep -q "^MERGE_RELE DONE" $L; do sleep 60; done
cd ${HPW_REPO}; SHA=$(git -C ${HPW_WORK}/phaseC/wt rev-parse tonghop)
git worktree add --detach $D/perf-rele $SHA >/dev/null 2>&1
. $D/ramgate.sh; tag=PERF-RELE; R=$D/rel; mkdir -p ${HPW_WORK}/perf-rele-out; ramgate 3; echo "${tag}_START $(date +%H:%M) $SHA" >> $L
node tools/ai/oa_codex_retry.mjs --cwd $D/perf-rele --tag $tag --timeout-min 150 --max-agents 14 --retries 3 --task-file $R/$tag.md > $R/$tag.run.json 2>&1
s=$(grep -o "STATUS: [A-Z-]*" $R/${tag}_REPORT.md 2>/dev/null | tail -1); echo "$tag $s" >> $L
