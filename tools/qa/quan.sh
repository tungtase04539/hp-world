#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
mkdir -p phaseD/ld/quan_review
node tools/qa/quan_static.mjs > phaseD/ld/quan_review/static.log 2>&1 & static=$!
node tools/qa/quan_fixture.mjs > phaseD/ld/quan_review/fixture.log 2>&1 & fixture=$!
trap 'kill "$static" "$fixture" 2>/dev/null || true' EXIT
node -e "let n=0;const f=()=>Promise.all([fetch('http://127.0.0.1:10020/tools/qa/quan.html'),fetch('http://127.0.0.1:10021/ids')]).then(r=>{if(r.some(x=>!x.ok))throw Error('not ready')}).catch(()=>{if(++n>100)process.exit(1);setTimeout(f,200)});f()"
if [[ "${QUAN_ONLY_DIAG:-0}" != "1" ]]; then
  if [[ "${QUAN_ONLY_INWORLD:-0}" != "1" && "${QUAN_SKIP_CAPTURE:-0}" != "1" ]]; then node tools/qa/quan_capture.mjs; fi
  node tools/qa/quan_inworld.mjs
  if [[ "${QUAN_ONLY_INWORLD:-0}" == "1" ]]; then exit 0; fi
  python tools/qa/quan_sheet.py
fi
if [[ "${QUAN_FULL_ONLY:-0}" != "1" ]]; then node tools/diag.mjs --port 10020 --quality lite > phaseD/ld/quan_review/diag-lite.log 2>&1; fi
node tools/diag.mjs --port 10020 --quality full > phaseD/ld/quan_review/diag-full.log 2>&1
