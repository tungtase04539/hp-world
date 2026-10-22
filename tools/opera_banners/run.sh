#!/bin/bash
# Đo lại 4 băng/biển chữ trên nhahat.glb → js/opera_banners_data.js (chạy khi đổi assets/nhahat.glb hoặc assets_lite/nhahat.glb).
# bash tools/opera_banners/run.sh [thư_mục_làm_việc]   — cần node + python (numpy, pillow, opencv-python).
set -e
REPO="$(cd "$(dirname "$0")/../.." && pwd)"
T="$REPO/tools/opera_banners"
W="${1:-$REPO/../hp-world-work/opera_banners}"
mkdir -p "$W"; cd "$W"
node "$T/glbdump.mjs" "$REPO/assets/nhahat.glb" full
node "$T/glbdump.mjs" "$REPO/assets_lite/nhahat.glb" lite
for d in full lite; do
  ZMAX=0.36 python "$T/ortho.py" $d 0.0005 -0.52 -0.30 -0.13 0.21 leftc &
  ZMAX=0.36 python "$T/ortho.py" $d 0.0005 0.31 0.54 -0.13 0.21 rightc &
  python "$T/ortho.py" $d 0.0005 -0.33 0.34 -0.13 -0.01 main &
  python "$T/ortho.py" $d 0.0005 -0.17 0.17 0.32 0.41 attic &
done
wait
python "$T/ortho.py" full 0.0015 -0.96 0.96 -0.41 0.41 front
python "$T/measure.py"
python "$T/gen.py" "$REPO/js/opera_banners_data.js"
