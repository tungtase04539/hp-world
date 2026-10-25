#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
out="C:/Users/Admin/hp-world-work/phaseD/c2/pre-c2c-evidence"
mkdir -p "$out"
node tools/pre_c2c_content.mjs > "$out/content.json"
node tools/check_brand.mjs > "$out/brand.log"
node --test tests/content4.test.mjs tests/solo_public.test.mjs tests/demo_feedback.test.mjs tests/d5_brand.test.mjs tests/wave7_signs.test.mjs tests/audio.test.mjs tests/npc4_audio.test.mjs > "$out/regression.log" 2>&1
HPW_FUNCTIONAL_ONLY=1 HPW_GUIDE_PORT=10240 HPW_GUIDE_OUT="$out/guide" HPW_GPU=igpu node tools/qa/gpulock.mjs run -- node tools/qa/ld_guide_browser.mjs > "$out/browser.log" 2>&1
