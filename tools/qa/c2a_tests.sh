#!/usr/bin/env bash
set -uo pipefail
cd "$(dirname "$0")/../.."
out=${C2A_OUT:-C:/Users/Admin/hp-world-work/phaseD/c2/c2a-evidence}
mkdir -p "$out"
status=0
run(){ name="$1"; shift; if [[ -n "${PRE_C2A_TESTS:-}" && ",${PRE_C2A_TESTS}," != *",${name},"* ]]; then return; fi; "$@" > "$out/$name.log" 2>&1; rc=$?; echo "$rc" > "$out/$name.exit"; if [[ "$rc" != 0 ]]; then status=1; fi; }
root_tests=()
for file in tests/*.test.mjs; do
  case "$file" in tests/d13_tier.test.mjs|tests/ld_queue_client.test.mjs|tests/ld_queue_frontage.test.mjs|tests/ld_queue_server.test.mjs) continue;; esac
  root_tests+=("$file")
done
# Do not preload a DOM into PGlite server fixtures: it changes WASM environment detection.
run client node --import ./tools/qa/c2a_loader.mjs --test --test-concurrency=1 --test-timeout=120000 "${root_tests[@]}"
run client-server node --test --test-concurrency=1 --test-timeout=120000 tests/ld_queue_frontage.test.mjs tests/ld_queue_server.test.mjs
run client-dom node --import ./tests/net/register.mjs --test tests/d13_tier.test.mjs tests/ld_queue_client.test.mjs
run talent-unit node --import ./tools/qa/c2a_loader.mjs --test --test-concurrency=1 tests/talent/*/*.test.mjs
run pages node --test --test-concurrency=1 tests/pages/*.test.mjs tests/wave7*.test.mjs
run net node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/net/*.test.mjs
run server npm --prefix server test
run acceptance node --test tests/quest3_contract.test.mjs tests/content4.test.mjs server/test/quest3_story_runtime.test.js
run i18n node tools/check_i18n.mjs
run content node tools/qa/dot3q_content.mjs
run assets node tools/check_assets.mjs
run water node tools/waterbfs.mjs
exit "$status"
