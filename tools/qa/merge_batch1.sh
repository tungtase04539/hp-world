#!/usr/bin/env bash
set -uo pipefail
cd "$(dirname "$0")/../.."
out="C:/Users/Admin/hp-world-work/phaseD/merge-batch1-evidence"
mkdir -p "$out/quan" "$out/guide" "$out/lamps"
export QUAN_PORT=10142 QUAN_FIXTURE_PORT=10143 QUAN_OUT="$out/quan"
export HPW_GUIDE_PORT=10144 HPW_GUIDE_OUT="$out/guide" HPW_FUNCTIONAL_ONLY=1
pids=()
cleanup() { for pid in "${pids[@]}"; do kill "$pid" 2>/dev/null || true; done; }
trap cleanup EXIT
python tools/qa/fixfeet_server.py 10140 > "$out/http.log" 2>&1 & pids+=("$!")
python tools/qa/fixlamps_server.py 10141 > "$out/lamps-http.log" 2>&1 & pids+=("$!")
node tools/qa/quan_static.mjs > "$out/quan-static.log" 2>&1 & pids+=("$!")
node tools/qa/quan_fixture.mjs > "$out/quan-fixture.log" 2>&1 & pids+=("$!")
sleep 3
status=0
run() { local name="$1"; shift; "$@" > "$out/$name.log" 2>&1; local rc=$?; echo "$name exit=$rc"; if [[ "$rc" != 0 ]]; then status=1; fi; }
run diag-lite node tools/diag.mjs --port 10140 --quality lite
run diag-full node tools/diag.mjs --port 10140 --quality full
run quan-browser node tools/qa/quan_capture.mjs
run quan-inworld node tools/qa/quan_inworld.mjs
run guide node tools/qa/ld_guide_browser.mjs
run lamps-scan node tools/fixlamps_check.mjs --port 10141 --quality lite --phase merge --strict --out "$out/lamps"
exit "$status"
