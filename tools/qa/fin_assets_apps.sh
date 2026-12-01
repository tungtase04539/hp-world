#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
out="${FIN_ASSETS_OUT:-C:/Users/Admin/hp-world-work/phaseD/qa/fin-assets}"
pids=()
cleanup() {
 for port in 12380 12381; do curl --max-time 10 -fsS -X POST "http://127.0.0.1:$port/__fin_assets_close" >/dev/null 2>&1 || true; done
 for pid in "${pids[@]}"; do wait "$pid" 2>/dev/null || true; done
 node tools/qa/fin_assets_index.mjs
}
trap cleanup EXIT INT TERM
for site in phocang haiphong3d; do
 port=12380; [[ "$site" == haiphong3d ]] && port=12381
 node tools/qa/fin_assets_static.mjs "$out/final-$site" "$port" "$out/http-$site-apps.json" > "$out/static-$site-apps.log" 2>&1 & pids+=("$!")
 for i in $(seq 1 30); do if curl --max-time 2 -fsS "http://127.0.0.1:$port/version.json" >/dev/null; then break; fi; sleep 1; done
done
for site in phocang haiphong3d; do
 port=12380; [[ "$site" == haiphong3d ]] && port=12381
 node tools/qa/fin_assets_scan.mjs "$out/final-$site" "$port" "$out/scan-$site.json" > "$out/scan-$site.log" 2>&1
done
export FIN_ASSETS_APPS_ONLY=1 FIN_ASSETS_CASES=phocang-pc,haiphong3d-pc
node tools/qa/fin_assets_browser.mjs > "$out/browser-solo-apps.log" 2>&1
printf '{"status":"PASS","scope":"late solo apps PC on both release sites"}\n' > "$out/supplement-result.json"
