#!/usr/bin/env bash
# Fallback only if WebCodecs is unavailable. Run on host with ffmpeg installed.
# Masters are already mono, 48 kHz, trimmed and loudness-matched by encode_sfx.
set -euo pipefail
audio_out="${1:?Usage: encode_host.sh /path/to/out-assets}"
for audio_master in "$audio_out"/masters/sfx-*.wav; do
  audio_id="$(basename "$audio_master" .wav)"
  mkdir -p "$audio_out/assets/audio/sfx" "$audio_out/assets_lite/audio/sfx"
  ffmpeg -nostdin -y -i "$audio_master" -map_metadata -1 -ac 1 -ar 48000 -c:a libopus -b:a 48k -vbr off -application audio -frame_duration 20 "$audio_out/assets/audio/sfx/$audio_id.ogg"
  ffmpeg -nostdin -y -i "$audio_master" -map_metadata -1 -ac 1 -ar 48000 -c:a libopus -b:a 32k -vbr off -application audio -frame_duration 20 "$audio_out/assets_lite/audio/sfx/$audio_id.ogg"
done
# Re-measure decode, generate size/hash table, then gzip delivery files. Never
# commit these blobs on the code branch or reuse a table from another encoder.
