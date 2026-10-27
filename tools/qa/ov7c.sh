#!/usr/bin/env bash
set -uo pipefail
cd "$(dirname "$0")/../.."
export FIN_ASSETS_OUT="${OV7C_OUT:-C:/Users/Admin/hp-world-work/phaseD/qa/ov7c}"
export FIN_ASSETS_PORT_BASE=12564 FIN_ASSETS_IMAGE=hp-ov7c:local HPW_FUNCTIONAL_ONLY=1
out="$FIN_ASSETS_OUT"
phocang="C:/Users/Admin/AppData/Local/Temp/hp-online-verify-phocang${OV7C_BUILD_SUFFIX:-}"
solo="C:/Users/Admin/AppData/Local/Temp/hp-online-verify-haiphong3d${OV7C_BUILD_SUFFIX:-}"
mkdir -p "$out"
pids=()
cleanup(){
 for port in 12564 12565; do curl --max-time 10 -fsS -X POST "http://127.0.0.1:$port/__fin_assets_close" >/dev/null 2>&1 || true; done
 for pid in "${pids[@]}"; do wait "$pid" 2>/dev/null || true; done
}
trap cleanup EXIT INT TERM
run(){
 local label="$1"; shift
 if [[ -n "${OV7C_JOBS:-}" && ",${OV7C_JOBS}," != *",${label},"* ]]; then return; fi
 "$@" > "$out/$label.log" 2>&1
 local code=$?
 printf '%s %s\n' "$label" "$code" | tee -a "$out/exits.txt"
}
node tools/qa/fin_assets_static.mjs "$phocang" 12564 "$out/http-phocang.json" > "$out/static-phocang.log" 2>&1 & pids+=("$!")
node tools/qa/fin_assets_static.mjs "$solo" 12565 "$out/http-haiphong3d.json" > "$out/static-haiphong3d.log" 2>&1 & pids+=("$!")
for port in 12564 12565; do for i in $(seq 1 30); do if curl --max-time 2 -fsS "http://127.0.0.1:$port/version.json" >/dev/null; then break; fi; sleep 1; done; done
run scan-phocang node tools/qa/fin_assets_scan.mjs "$phocang" 12564 "$out/scan-phocang.json"
run scan-haiphong3d node tools/qa/fin_assets_scan.mjs "$solo" 12565 "$out/scan-haiphong3d.json"
export FIN_ASSETS_CASES=phocang-pc,phocang-phone
run assets-solo node tools/qa/fin_assets_browser.mjs
run assets-compose node tools/qa/fin_assets_compose.mjs
run audio node tools/qa/audio_release.mjs --build "$phocang" --port 12568 --out "$out/audio" --roles
export HPW_GUIDE_PORT=12569 HPW_GUIDE_ALL_VIEWPORTS=1 HPW_GUIDE_DIST="$phocang" HPW_GUIDE_OUT="$out/guide"
run guide node tools/qa/ld_guide_browser.mjs
export ALERT_QA_PORT_BASE=12570 ALERT_QA_OUT="$out/admin" ALERT_QA_MODERATION=1
run admin node tools/qa/alert_admin.mjs
