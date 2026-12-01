#!/usr/bin/env bash
set -uo pipefail
cd "$(dirname "$0")/../.."
out="${OV8C_AUDIO_OUT:-C:/Users/Admin/hp-world-work/phaseD/qa/ov8c/audio-retry1}"
build="${OV8C_PHOCANG_DIST:-C:/Users/Admin/AppData/Local/Temp/hp-online-verify-phocang-ov8c}"
mkdir -p "$out"
node tools/qa/gpulock.mjs run -- node tools/qa/audio_release.mjs --build "$build" --port 13304 --out "$out" --mode lite-pc --roles > "$out/run.log" 2>&1
code=$?
printf '%s\n' "$code" > "$out/exit.txt"
exit "$code"
