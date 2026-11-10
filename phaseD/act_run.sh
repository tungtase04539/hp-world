#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
cd ${HPW_REPO}; D=${HPW_WORK}/phaseD; A=$D/act; L=$D/final_gate.log; wt=act-overlay
echo "ACT_START $(date +%H:%M)" >> $L
node tools/ai/oa_codex_retry.mjs --cwd $D/$wt --tag ACT-OVERLAY --timeout-min 180 --max-agents 14 --retries 3 --task-file $A/ACT-OVERLAY.md > $A/ACT-OVERLAY.run.json 2>&1
s=$(grep -o 'STATUS: [A-Z-]*' $A/ACT-OVERLAY_REPORT.md 2>/dev/null | tail -1); echo "ACT-OVERLAY $s commits=$(git log --oneline tonghop..$wt | wc -l)" >> $L
echo "ACT_DONE" >> $L
