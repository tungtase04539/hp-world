#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
out="${FIN_ASSETS_OUT:-C:/Users/Admin/hp-world-work/phaseD/qa/fin-assets}"
mkdir -p "$out"
pids=()
cleanup() {
 for port in 12380 12381; do curl --max-time 10 -fsS -X POST "http://127.0.0.1:$port/__fin_assets_close" >/dev/null 2>&1 || true; done
 for pid in "${pids[@]}"; do wait "$pid" 2>/dev/null || true; done
 if [[ -f "$out/.active-compose.json" ]]; then
  project=$(python -c 'import json,sys; print(json.load(open(sys.argv[1]))["project"])' "$out/.active-compose.json")
  compose=$(python -c 'import json,sys; print(json.load(open(sys.argv[1]))["compose"])' "$out/.active-compose.json")
  docker compose -p "$project" -f "$compose" down --volumes --remove-orphans >/dev/null 2>&1 || true
 fi
 node tools/qa/fin_assets_index.mjs
}
trap cleanup EXIT INT TERM
node tools/qa/fin_assets_static.mjs "$out/final-phocang" 12380 "$out/http-phocang.json" > "$out/static-phocang.log" 2>&1 & pids+=("$!")
node tools/qa/fin_assets_static.mjs "$out/final-haiphong3d" 12381 "$out/http-haiphong3d.json" > "$out/static-haiphong3d.log" 2>&1 & pids+=("$!")
for port in 12380 12381; do for i in $(seq 1 30); do if curl --max-time 2 -fsS "http://127.0.0.1:$port/version.json" >/dev/null; then break; fi; sleep 1; done; done
node tools/qa/fin_assets_scan.mjs "$out/final-phocang" 12380 "$out/scan-phocang.json" > "$out/scan-phocang.log" 2>&1
node tools/qa/fin_assets_scan.mjs "$out/final-haiphong3d" 12381 "$out/scan-haiphong3d.json" > "$out/scan-haiphong3d.log" 2>&1
node tools/qa/fin_assets_browser.mjs > "$out/browser-solo.log" 2>&1
node tools/qa/fin_assets_compose.mjs > "$out/compose.log" 2>&1
export HPW_FUNCTIONAL_ONLY=1 HPW_QA_EXTRA='&assetsrc=pages'
for port in 12380 12381; do for quality in lite full; do node tools/diag.mjs --port "$port" --quality "$quality" --server off > "$out/diag-$port-$quality.log" 2>&1; done; done
printf '{"status":"PASS","scope":"release scans, solo and online browsers, four diag modes"}\n' > "$out/suite-result.json"
