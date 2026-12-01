#!/usr/bin/env bash
# Repair only the raised-arm clips, then use the requested video builder to reassemble.
set -euo pipefail
: "${HPWORLD_GPU_LOCK:?Run under gpulock igpu}"
: "${HPWORLD_GPU_LOCK_DGPU:?Run under gpulock dgpu}"
S=C:/Users/Admin/hp-world-work/char/n1_wt/tools/char/meshy
R=C:/Users/Admin/hp-world-work/meshy
BL='C:/Program Files/Blender Foundation/Blender 5.2/blender.exe'
for who in Nam Nu; do
 "$BL" -b --python-exit-code 1 --python "$S/render_anim.py" -- "$R/web/full/N1_$who.glb" "$R/video/frames_$who" --fps 30 --res 720x1080 --clips Wave,WalkHappy --keep-indices --fit > "$R/video/repair_$who.log" 2>&1
 grep -E 'RENDERED|FIT_CAMERA' "$R/video/repair_$who.log"
done
# Called only after the original full video job has exited and released its lock.
[[ -f "$R/video/make_videos_before_polish.sh" ]] || cp "$R/video/make_videos.sh" "$R/video/make_videos_before_polish.sh"
[[ -f "$R/video/render_anim_before_polish.py" ]] || cp "$R/video/render_anim.py" "$R/video/render_anim_before_polish.py"
cp "$S/make_videos.sh" "$R/video/make_videos.sh"
cp "$S/render_anim.py" "$R/video/render_anim.py"
HPW_REUSE_FRAMES=1 bash "$R/video/make_videos.sh" > "$R/video/polish_repack.log" 2>&1
