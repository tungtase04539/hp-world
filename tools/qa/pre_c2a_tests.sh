#!/usr/bin/env bash
set -uo pipefail
cd "$(dirname "$0")/../.."
out=C:/Users/Admin/hp-world-work/phaseD/c2/pre-c2a-evidence
mkdir -p "$out"
run(){ name="$1"; shift; "$@" > "$out/$name.log" 2>&1; echo $? > "$out/$name.exit"; }
run client node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/*.test.mjs
run pages node --test --test-concurrency=1 tests/pages/*.test.mjs tests/wave7*.test.mjs
run net node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/net/*.test.mjs
run server npm --prefix server test
run acceptance node --test tests/quest3_contract.test.mjs
run i18n node tools/check_i18n.mjs
run content node tools/qa/dot3q_content.mjs
run assets node tools/check_assets.mjs
run water node tools/waterbfs.mjs
