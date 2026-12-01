#!/usr/bin/env bash
set -euo pipefail
node tools/qa/gpulock.mjs run --gpu dgpu -- node tools/qa/audio_release.mjs "$@"
