#!/bin/bash
set -euo pipefail
cd C:/Users/Admin/hp-world-work/npc4/wt
R=C:/Users/Admin/hp-world-work/npc4
FF='C:/Users/Admin/AppData/Local/Microsoft/WinGet/Packages/Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe/ffmpeg-8.1.1-full_build/bin/ffmpeg.exe'
IDS=("$@")
if (( ${#IDS[@]} == 0 )); then IDS=(P2 P3); fi
for id in "${IDS[@]}"; do
 HPW_NPC4_CPU=1 node tools/npc4/blender.mjs tools/npc4/render.py "$id" motion > "$R/logs/${id}_motion.log" 2>&1
 (cd "$R/video" && "$FF" -y -loglevel error -framerate 12 -i "$R/renders/$id/motion/%04d.png" -vf "drawtext=fontfile=arial.ttf:textfile=${id}_label.txt:x=8:y=8:fontsize=13:fontcolor=white:box=1:boxcolor=black@0.5" -c:v libx264 -pix_fmt yuv420p -crf 20 "$R/video/${id}_dong_tac.mp4")
done
