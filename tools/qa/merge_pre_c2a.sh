#!/usr/bin/env bash
set -uo pipefail
cd "$(dirname "$0")/../.."
export HPW_FUNCTIONAL_ONLY=1 HPW_PHONE_FUNCTIONAL=1 HPW_PHONE_PORT=10200
export HPW_PHONE_OUT=C:/Users/Admin/hp-world-work/phaseD/c2/pre-c2a-evidence/phone
export PRE_C2A_CHECKS="${PRE_C2A_CHECKS:-diag-lite,diag-full,phone,phone-integration,reroute,reroute-stowed}"
node tools/qa/pre_c2a_functional.mjs
