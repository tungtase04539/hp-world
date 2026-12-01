#!/usr/bin/env bash
# Invoke this script through the commands below, from C:/Users/Admin/hp-world.
# node --import file:///C:/Users/Admin/hp-world-work/meshy/fast_gpu_queue.mjs tools/qa/gpulock.mjs run --gpu dgpu -- node --import file:///C:/Users/Admin/hp-world-work/meshy/fast_gpu_queue.mjs tools/qa/gpulock.mjs run --gpu igpu -- bash C:/Users/Admin/hp-world-work/char/n1_wt/tools/char/meshy/polish_commands.sh export
# node --import file:///C:/Users/Admin/hp-world-work/meshy/fast_gpu_queue.mjs tools/qa/gpulock.mjs run --gpu dgpu -- node --import file:///C:/Users/Admin/hp-world-work/meshy/fast_gpu_queue.mjs tools/qa/gpulock.mjs run --gpu igpu -- bash C:/Users/Admin/hp-world-work/char/n1_wt/tools/char/meshy/polish_commands.sh compare
# node --import file:///C:/Users/Admin/hp-world-work/meshy/fast_gpu_queue.mjs tools/qa/gpulock.mjs run --gpu dgpu -- node --import file:///C:/Users/Admin/hp-world-work/meshy/fast_gpu_queue.mjs tools/qa/gpulock.mjs run --gpu igpu -- bash C:/Users/Admin/hp-world-work/char/n1_wt/tools/char/meshy/polish_commands.sh videos
# Replace videos with all to run final comparisons and videos together.
# The all mode renders matched comparisons then videos in one locked batch.
set -euo pipefail
: "${HPWORLD_GPU_LOCK:?Run through gpulock igpu}"
: "${HPWORLD_GPU_LOCK_DGPU:?Run through gpulock dgpu}"
BL='C:/Program Files/Blender Foundation/Blender 5.2/blender.exe'
S=C:/Users/Admin/hp-world-work/char/n1_wt/tools/char/meshy
R=C:/Users/Admin/hp-world-work/meshy
case "${1:-}" in
 repair)
  bash "$S/polish_video_repair.sh"
  ;;
 all)
  bash "$0" compare
  python "$S/polish_compare.py"
  bash "$0" videos
  ;;
 export)
  "$BL" -b --python-exit-code 1 --python "$S/export.py" -- female > "$R/out/polish_export.log" 2>&1
  ;;
 compare)
  "$BL" -b --python-exit-code 1 --python "$S/polish_render.py" -- "$R/web/full/N1_Nam_v3.glb" "$R/web/full/N1_Nam.glb" "$R/web/full/N1_Nu_v3.glb" "$R/web/full/N1_Nu.glb" "$R/out/polish_compare" > "$R/out/polish_compare.log" 2>&1
  ;;
 videos)
  bash "$R/video/make_videos.sh" > "$R/video/polish_video.log" 2>&1
  ;;
 *) echo 'Expected repair|all|export|compare|videos' >&2; exit 2;;
esac
