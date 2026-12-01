#!/usr/bin/env bash
set -uo pipefail
cd "$(dirname "$0")/../.."
status=0
for journey in hq bracket disband hoi; do
  node tools/qa/ov7b_clubs.mjs "$journey" || status=1
done
exit "$status"
