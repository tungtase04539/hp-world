#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
export TOUR_QA_OUT=C:/Users/Admin/hp-world-work/phaseD/c2/g2-tour-evidence
export TOUR_HTTP_PORT=${TOUR_HTTP_PORT:-11620} TOUR_GAME_PORT=11621 TOUR_ADMIN_PORT=11622 TOUR_TEST_PORT=11624
export HPW_FUNCTIONAL_ONLY=1
mkdir -p "$TOUR_QA_OUT"
if [[ "${1:-}" == tests ]]; then exec bash tools/qa/tour_content_tests.sh; fi
python tools/qa/fixfeet_server.py "$TOUR_HTTP_PORT" > "$TOUR_QA_OUT/http-$TOUR_HTTP_PORT.log" 2>&1 &
pid=$!
trap 'kill "$pid" 2>/dev/null || true' EXIT INT TERM
sleep 2
if [[ "${1:-}" == diag ]]; then
 status=0
 for quality in lite full; do node tools/diag.mjs --port "$TOUR_HTTP_PORT" --quality "$quality" > "$TOUR_QA_OUT/diag-$quality.log" 2>&1 || status=1; done
 exit "$status"
fi
node tools/qa/tour_content_real.mjs "$@" > "$TOUR_QA_OUT/real-${TOUR_RUN_LABEL:-g2}.log" 2>&1
