#!/usr/bin/env bash
set -uo pipefail
cd "$(dirname "$0")/../.."
node tools/build_pages.mjs --out C:/Users/Admin/hp-world-work/phaseD/c2/pre-c2a-evidence/solo-site --json > C:/Users/Admin/hp-world-work/phaseD/c2/pre-c2a-evidence/solo-build.log 2>&1 || exit $?
node tools/qa/pre_c2a_solo.mjs
