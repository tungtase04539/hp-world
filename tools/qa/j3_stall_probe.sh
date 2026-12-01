#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
# Use one adapter per invocation so the outer lock also covers launch/teardown.
node tools/qa/gpulock.mjs run --gpu "${HPW_GPU:-igpu}" -- node tools/qa/j3_stall_probe.mjs --gpus "${HPW_GPU:-igpu}" "$@"
