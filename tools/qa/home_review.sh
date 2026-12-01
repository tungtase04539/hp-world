#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
node tools/qa/home_review_runner.mjs
