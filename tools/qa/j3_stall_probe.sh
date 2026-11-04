#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
# openGame owns the GPU lock independently for every fresh browser.
node tools/qa/j3_stall_probe.mjs "$@"
