#!/usr/bin/env bash
set -uo pipefail
cd "$(dirname "$0")/../.."
export HPW_FUNCTIONAL_ONLY=1 HPW_PHONE_FUNCTIONAL=1
node tools/qa/c2a_browser.mjs
