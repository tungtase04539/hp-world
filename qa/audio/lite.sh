#!/usr/bin/env bash
set -euo pipefail
node tools/qa/audio_b3.mjs --port 12240 --quality lite --out ../audio_qa/lite
HPW_QA_EXTRA='&weather=showers' node tools/diag.mjs --port 12240 --quality lite > ../audio_qa/diag_lite.log 2>&1
