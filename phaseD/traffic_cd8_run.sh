#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
cd ${HPW_REPO}; D=${HPW_WORK}/phaseD; T=$D/traffic; L=$D/final_gate.log; . $D/ramgate.sh; tag=TRAFFIC-CD8; wt=traffic-cd
mkdir -p ${HPW_WORK}/traffic-cd-out/cd8; ramgate 3; echo "${tag}_START $(date +%H:%M)" >> $L
node tools/ai/oa_codex_retry.mjs --cwd $D/$wt --tag $tag --timeout-min 300 --max-agents 14 --retries 3 --task-file $T/$tag.md > $T/$tag.run.json 2>&1
s=$(grep -o "STATUS: [A-Z-]*" $T/${tag}_REPORT.md 2>/dev/null | tail -1); echo "$tag $s commits=$(git log --oneline 0af73d66..traffic-cd8 | wc -l)" >> $L
