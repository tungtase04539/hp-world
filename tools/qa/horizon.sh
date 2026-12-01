#!/bin/bash
set -euo pipefail
cd "${BASH_SOURCE[0]%/*}/../.."
export HORIZON_PORT=${HORIZON_PORT:-9793}
python -m http.server "$HORIZON_PORT" --bind 127.0.0.1 >../horizon-server.log 2>&1 &
server=$!
trap 'kill "$server" 2>/dev/null || true' EXIT
sleep 1
for quality in ${HORIZON_QUALITIES:-lite full}; do
  for phase in ${HORIZON_PHASES:-before after}; do
    node tools/qa/horizon.mjs "$phase" "$quality"
  done
  if [[ "${HORIZON_OBLIQUE:-0}" == 1 ]]; then
    if [[ ! -f "../horizon-results/${HPW_GPU:-igpu}-$quality-before-oblique/measurements.json" ]]; then
      HORIZON_VIEWS=oblique node tools/qa/horizon.mjs before-oblique "$quality"
    fi
    HORIZON_VIEWS=oblique node tools/qa/horizon.mjs after-oblique "$quality"
    if [[ ! -f "../horizon-results/${HPW_GPU:-igpu}-$quality-before-night/measurements.json" ]]; then
      HORIZON_VIEWS=night node tools/qa/horizon.mjs before-night "$quality"
    fi
    HORIZON_VIEWS=night node tools/qa/horizon.mjs after-night "$quality"
  fi
done
if [[ "${HORIZON_VERIFY:-0}" == 1 ]]; then
  node tools/diag.mjs --port "$HORIZON_PORT" --quality full >../horizon-diag-full.log 2>&1
  node tools/diag.mjs --port "$HORIZON_PORT" --quality lite >../horizon-diag-lite.log 2>&1
  node tools/tour.mjs --port "$HORIZON_PORT" --out ../horizon-tour >../horizon-tour.log 2>&1
fi
