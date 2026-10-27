#!/usr/bin/env bash
set -uo pipefail
cd "$(dirname "$0")/../.."
export FIN_ASSETS_OUT="${OV9C_OUT:-C:/Users/Admin/hp-world-work/phaseD/qa/ov9c/browser}"
export FIN_ASSETS_PORT_BASE=13780 FIN_ASSETS_IMAGE=hp-ov9c:local HPW_FUNCTIONAL_ONLY=1
phocang="${OV9C_PHOCANG_DIST:-C:/Users/Admin/AppData/Local/Temp/hp-online-verify-phocang-ov9c}"
solo="${OV9C_SOLO_DIST:-C:/Users/Admin/AppData/Local/Temp/hp-online-verify-haiphong3d-ov9c}"
out="$FIN_ASSETS_OUT"
mkdir -p "$out"
for dist in "$phocang" "$solo"; do
 [[ -f "$dist.build.json" && -f "$dist/version.json" ]] || { echo "Missing Pages build: $dist" >&2; exit 1; }
done
pids=()
cleanup(){
 for i in "${!pids[@]}"; do
  if kill -0 "${pids[$i]}" 2>/dev/null; then
   curl --max-time 3 -fsS -X POST "http://127.0.0.1:$((13780+i))/__fin_assets_close" >/dev/null 2>&1 || true
   kill "${pids[$i]}" 2>/dev/null || true
  fi
  wait "${pids[$i]}" 2>/dev/null || true
 done
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
node tools/qa/fin_assets_static.mjs "$phocang" 13780 "$out/http-phocang.json" > "$out/static-phocang.log" 2>&1 & pids+=("$!")
node tools/qa/fin_assets_static.mjs "$solo" 13781 "$out/http-haiphong3d.json" > "$out/static-haiphong3d.log" 2>&1 & pids+=("$!")
for port in 13780 13781; do
 ready=0
 for i in $(seq 1 30); do
  if curl --max-time 2 -fsS "http://127.0.0.1:$port/version.json" >/dev/null 2>&1; then ready=1; break; fi
  for pid in "${pids[@]}"; do kill -0 "$pid" 2>/dev/null || exit 1; done
  sleep 1
 done
 [[ "$ready" == 1 ]] || exit 1
done
failed=0
gpu(){
 # Reuse an inherited wrapper; nesting CLI wrappers would replace its owner PID.
 if [[ -n "${HPWORLD_GPU_LOCK:-}${HPWORLD_GPU_LOCK_DGPU:-}" ]]; then "$@"
 else node tools/qa/gpulock.mjs run -- "$@"; fi
}
run(){
 local label="$1"; shift
 if [[ -n "${OV9C_JOBS:-}" && ",${OV9C_JOBS}," != *",${label},"* ]]; then return; fi
 "$@" > "$out/$label.log" 2>&1
 local code=$?
 printf '%s %s\n' "$label" "$code" | tee -a "$out/exits.txt"
 if [[ "$code" != 0 ]]; then failed=1; fi
}
run scan-phocang node tools/qa/fin_assets_scan.mjs "$phocang" 13780 "$out/scan-phocang.json"
run scan-haiphong3d node tools/qa/fin_assets_scan.mjs "$solo" 13781 "$out/scan-haiphong3d.json"
export FIN_ASSETS_CASES=phocang-pc,phocang-phone,haiphong3d-pc,haiphong3d-phone
run assets-solo gpu node tools/qa/fin_assets_browser.mjs
export FIN_ASSETS_BARE_URL=1
run assets-compose gpu node tools/qa/fin_assets_compose.mjs
run audio gpu node tools/qa/audio_release.mjs --build "$phocang" --port 13784 --out "$out/audio" --roles
export HPW_GUIDE_PORT=13785 HPW_GUIDE_ALL_VIEWPORTS=1 HPW_GUIDE_DIST="$phocang" HPW_GUIDE_OUT="$out/guide"
run guide gpu node tools/qa/ld_guide_browser.mjs
export HPW_GUIDE_DIST="$solo" HPW_GUIDE_OUT="$out/guide-haiphong3d"
run guide-haiphong3d gpu node tools/qa/ld_guide_browser.mjs
export ALERT_QA_PORT_BASE=13786 ALERT_QA_OUT="$out/admin" ALERT_QA_MODERATION=1
run admin gpu node tools/qa/alert_admin.mjs
exit "$failed"
