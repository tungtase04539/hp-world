#!/usr/bin/env bash
set -uo pipefail
cd "$(dirname "$0")/../.."
export HPW_FUNCTIONAL_ONLY=1
node tools/qa/pre_c2a_flows.mjs
