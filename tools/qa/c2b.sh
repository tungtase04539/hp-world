#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
export HPW_FUNCTIONAL_ONLY=1
# Headless functional checks; no browser, GPU or load benchmark.
node --import ./tools/qa/c2b_ports.mjs --test --test-concurrency=1 \
  server/test/c2b_*.test.js server/test/platform_*.test.js \
  server/test/talent*.test.js server/test/resident*.test.js \
  server/test/story30_migration.test.js server/test/story2_migration.test.js
