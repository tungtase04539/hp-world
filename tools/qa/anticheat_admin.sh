#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
node tools/qa/gpulock.mjs run -- node tools/qa/anticheat_admin.mjs
