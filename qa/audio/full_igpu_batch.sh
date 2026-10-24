#!/usr/bin/env bash
set -euo pipefail
node tools/qa/audio_b3.mjs --port 9936 --quality full --out ../audio_qa/full
HPW_QA_EXTRA='&audioPilot=1&weather=showers' node tools/diag.mjs --port 9936 --quality full > ../audio_qa/diag_full.log 2>&1
