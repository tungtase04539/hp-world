#!/usr/bin/env bash
set -euo pipefail
node tools/qa/audio_b3.mjs --port 12240 --quality full --out ../audio_qa/full
HPW_QA_EXTRA='&weather=showers' node tools/diag.mjs --port 12240 --quality full > ../audio_qa/diag_full.log 2>&1
