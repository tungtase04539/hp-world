#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
cd ${HPW_REPO}; D=${HPW_WORK}/phaseD; A=$D/act; L=$D/final_gate.log; wt=helmet
echo "HELMET_START $(date +%H:%M)" >> $L
node tools/ai/oa_codex_retry.mjs --cwd $D/$wt --tag HELMET --timeout-min 150 --max-agents 14 --retries 3 --task-file $A/HELMET.md > $A/HELMET.run.json 2>&1
s=$(grep -o 'STATUS: [A-Z-]*' $A/HELMET_REPORT.md 2>/dev/null | tail -1); echo "HELMET $s commits=$(git log --oneline tonghop..$wt | wc -l)" >> $L
