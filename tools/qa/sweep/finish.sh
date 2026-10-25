#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../../.."
out="${SWEEP_OUT:-C:/Users/Admin/hp-world-work/phaseD/qasweep}"
SWEEP_PORT=10151 SWEEP_TRAFFIC_REV=a25587e7 bash tools/qa/sweep/run.sh review --phase before > "$out/review-before.log" 2>&1
SWEEP_PORT=10151 bash tools/qa/sweep/run.sh review --phase after > "$out/review-after.log" 2>&1
if [[ -f "$out/uv-targets.json" ]]; then SWEEP_PORT=10151 bash tools/qa/sweep/run.sh review --points "$out/uv-targets.json" > "$out/review-uv.log" 2>&1; fi
SWEEP_PORT=10153 bash tools/qa/sweep/run.sh live > "$out/live.log" 2>&1
SWEEP_PORT=10152 bash tools/qa/sweep/run.sh diag
SWEEP_PORT=10152 bash tools/qa/sweep/run.sh tour
python tools/qa/sweep/analyze.py "$out" > "$out/analysis.log" 2>&1
node tools/qa/sweep/signs.mjs "$out" > "$out/signs.log" 2>&1
echo 'sweep finish checks complete'
