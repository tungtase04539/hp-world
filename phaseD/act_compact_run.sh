#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
cd ${HPW_REPO}; D=${HPW_WORK}/phaseD; R=$D/act; L=$D/final_gate.log; . $D/ramgate.sh; tag=ACT-COMPACT; wt=act-compact
mkdir -p ${HPW_WORK}/act-compact-out; ramgate 3; echo "${tag}_START $(date +%H:%M)" >> $L
node tools/ai/oa_codex_retry.mjs --cwd $D/$wt --tag $tag --timeout-min 300 --max-agents 14 --retries 3 --task-file $R/$tag.md > $R/$tag.run.json 2>&1
s=$(grep -o "STATUS: [A-Z-]*" $R/${tag}_REPORT.md 2>/dev/null | tail -1); echo "$tag $s commits=$(git log --oneline 74050a34..$wt | wc -l)" >> $L
