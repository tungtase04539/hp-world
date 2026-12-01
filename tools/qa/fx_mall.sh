#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
if [[ -z "${HPWORLD_GPU_LOCK:-}${HPWORLD_GPU_LOCK_DGPU:-}" ]]; then
 exec node tools/qa/gpulock.mjs run -- bash tools/qa/fx_mall.sh
fi
export FIN_ASSETS_OUT="${FX_MALL_OUT:-C:/Users/Admin/hp-world-work/phaseD/qa/fx-mall/baseline}"
export FIN_ASSETS_PORT_BASE=14020 FIN_ASSETS_IMAGE=hp-fx-mall:local HPW_FUNCTIONAL_ONLY=1
if [[ "${FX_MALL_LEGACY:-0}" != 1 ]]; then
 export FIN_ASSETS_BROWSER=tools/qa/fx_mall_browser.mjs FIN_ASSETS_SAVED_SPAWN=0
fi
mkdir -p "$FIN_ASSETS_OUT"
dist="${FX_MALL_DIST:-C:/Users/Admin/AppData/Local/Temp/hp-online-verify-phocang-fx-mall}"
node tools/qa/fin_assets_static.mjs "$dist" 14020 "$FIN_ASSETS_OUT/http.json" > "$FIN_ASSETS_OUT/static.log" 2>&1 &
static=$!
cleanup(){
 if kill -0 "$static" 2>/dev/null; then
  curl --max-time 3 -fsS -X POST http://127.0.0.1:14020/__fin_assets_close >/dev/null 2>&1 || true
  kill "$static" 2>/dev/null || true
 fi
 wait "$static" 2>/dev/null || true
}
trap cleanup EXIT
for i in $(seq 1 30); do
 curl --max-time 2 -fsS http://127.0.0.1:14020/version.json >/dev/null 2>&1 && break
 kill -0 "$static"
 sleep 1
done
node tools/qa/fin_assets_compose.mjs
