#!/usr/bin/env bash
# Run from char-n1; generated assets, keys and API ledger stay outside Git.
set -euo pipefail
python tools/char/meshy/prepare.py
node tools/char/meshy/pipeline.mjs generate
# Visually review actual A/B renders and write external meshy/selection.json first.
node tools/char/meshy/pipeline.mjs animate
for sex in male female; do
  node tools/qa/gpulock.mjs run --gpu dgpu -- node tools/char/meshy/export.mjs "$sex"
done
python tools/char/meshy/bone_map.py
node tools/char/meshy/validate.mjs
node tools/char/meshy/render_selected.mjs
python tools/char/meshy/compare.py
python tools/char/meshy/compare.py --animation
node tools/qa/gpulock.mjs run --gpu dgpu -- node tools/char/meshy/preview.mjs
node tools/qa/gpulock.mjs run --gpu igpu -- node tools/char/meshy/preview.mjs
node tools/char/meshy/audit.mjs
# preview.mjs closes its browser and server in finally; ports limited to 9560-9579.
