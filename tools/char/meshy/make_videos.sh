#!/bin/bash
# Dựng PNG từng động tác (Blender, giữ khoá GPU ở ngoài) rồi ghép MP4 có chú thích tiếng Việt.
set -euo pipefail
BL="C:/Program Files/Blender Foundation/Blender 5.2/blender.exe"
FF="C:/Users/Admin/AppData/Local/Microsoft/WinGet/Packages/Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe/ffmpeg-8.1.1-full_build/bin/ffmpeg.exe"
V=C:/Users/Admin/hp-world-work/meshy/video
mkdir -p "$V"
cp -f C:/Windows/Fonts/arial.ttf "$V/arial.ttf"
declare -A VI=([Idle]="Đứng chờ" [Walk]="Đi bộ" [Run]="Chạy" [Wave]="Vẫy chào" [Phone]="Gọi điện" [SitDown]="Ngồi xuống" [Sit]="Ngồi" [Stand]="Đứng dậy")
VI[Pocket]="Đút tay túi"
VI[HairTuck]="Vén tóc"
VI[WalkHappy]="Đi vui vẻ"

declare -A LOOPS=([Run]=4 [Walk]=2 [Idle]=1)
CHARACTERS=("$@")
if (( ${#CHARACTERS[@]} == 0 )); then CHARACTERS=(Nam Nu); fi
for who in "${CHARACTERS[@]}"; do
  [[ "$who" == Nam || "$who" == Nu ]] || { echo "Expected Nam or Nu" >&2; exit 2; }
done
for who in "${CHARACTERS[@]}"; do
  F="$V/frames_$who"
  if [[ "${HPW_REUSE_FRAMES:-0}" != 1 ]]; then
    [[ "$(realpath -m "$F")" == "$(realpath -m "$V")/frames_$who" ]] || exit 2
    rm -rf "$F"; mkdir -p "$F"
    "$BL" -b --python-exit-code 1 --python "$(dirname "$0")/render_anim.py" -- "C:/Users/Admin/hp-world-work/meshy/web/full/N1_$who.glb" "$F" --fps 30 --res 720x1080 > "$V/render_$who.log" 2>&1
    grep -E "RENDERED|Error|Traceback" "$V/render_$who.log" || true
  else
    [[ -s "$F/render_summary.json" ]] || { echo "Missing rendered summary: $F" >&2; exit 2; }
  fi
  : > "$V/list_$who.txt"
  for d in "$F"/*/; do
    act=$(basename "$d" | cut -d_ -f2-)
    label="${VI[$act]:-$act} ($act)"
    printf '%s' "$label" > "$V/label_${who}_$act.txt"
    loops=$(( ${LOOPS[$act]:-1} - 1 ))
    seg="$V/seg_${who}_$act.mp4"
    (cd "$V" && "$FF" -y -loglevel error -framerate 30 -stream_loop $loops -i "$d/%04d.png" \
      -vf "drawtext=fontfile=arial.ttf:textfile=label_${who}_$act.txt:x=(w-text_w)/2:y=40:fontsize=46:fontcolor=white:box=1:boxcolor=black@0.45:boxborderw=14" \
      -c:v libx264 -pix_fmt yuv420p -crf 20 -r 30 "$seg")
    echo "file '$seg'" >> "$V/list_$who.txt"
  done
  "$FF" -y -loglevel error -f concat -safe 0 -i "$V/list_$who.txt" -c copy "$V/N1_${who}_dong_tac.mp4"
  echo "DONE $V/N1_${who}_dong_tac.mp4"
done
