#!/bin/bash
set -euo pipefail
cd C:/Users/Admin/hp-world-work/npc4/wt
BL='C:/Program Files/Blender Foundation/Blender 5.2/blender.exe'
FF='C:/Users/Admin/AppData/Local/Microsoft/WinGet/Packages/Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe/ffmpeg-8.1.1-full_build/bin/ffmpeg.exe'
R=C:/Users/Admin/hp-world-work/npc4
mkdir -p "$R/logs" "$R/video"
cp C:/Windows/Fonts/arial.ttf "$R/video/arial.ttf"
node tools/npc4/assemble.mjs
for id in P1 P2 P3 P4 P5 P6; do
  [[ -f "$R/${id}_merged.glb" ]] || continue
  if [[ "$id" == P5 && ! -f "$R/receipts/P5_youth_work/result.json" ]]; then continue; fi
  if [[ ! -f "$R/${id}_export.json" ]]; then
    node tools/npc4/blender.mjs tools/npc4/export.py "$id" > "$R/logs/${id}_export.log" 2>&1
  fi
  for mode in still motion; do
    [[ -f "$R/renders/$id/${mode}_done" ]] && continue
    if [[ "${HPW_NPC4_CPU:-0}" == 1 ]]; then
      node tools/npc4/blender.mjs tools/npc4/render.py "$id" "$mode" > "$R/logs/${id}_${mode}.log" 2>&1
    else
      node tools/qa/gpulock.mjs run --gpu dgpu -- node tools/npc4/blender.mjs tools/npc4/render.py "$id" "$mode" > "$R/logs/${id}_${mode}.log" 2>&1
    fi
    touch "$R/renders/$id/${mode}_done"
  done
  [[ -f "$R/video/${id}_dong_tac.mp4" ]] && continue
  printf "%s" "$id - occupation motion / complementary action" > "$R/video/${id}_label.txt"
  (cd "$R/video" && "$FF" -y -loglevel error -framerate 12 -i "$R/renders/$id/motion/%04d.png" -vf "drawtext=fontfile=arial.ttf:textfile=${id}_label.txt:x=8:y=8:fontsize=13:fontcolor=white:box=1:boxcolor=black@0.5" -c:v libx264 -pix_fmt yuv420p -crf 20 "$R/video/${id}_dong_tac.mp4")
done
