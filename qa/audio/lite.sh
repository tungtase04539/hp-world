#!/usr/bin/env bash
set -euo pipefail
node tools/qa/audio_b3.mjs --port 9934 --quality lite --out ../audio_qa/lite
HPW_QA_EXTRA='&audioPilot=1&weather=showers' node tools/diag.mjs --port 9934 --quality lite > ../audio_qa/diag_lite.log 2>&1
