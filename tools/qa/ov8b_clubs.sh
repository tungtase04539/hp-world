#!/usr/bin/env bash
set -uo pipefail
cd "$(dirname "$0")/../.."
status=0
for journey in hq bracket relay disband hoi; do
  if [[ -n "${OV8B_ATTEMPT:-}" ]]; then
    OV8B_CLUB_OUT="$PWD/phaseD/qa/ov8b/$journey-$OV8B_ATTEMPT" node tools/qa/ov8b_clubs.mjs "$journey" || status=1
  else
    node tools/qa/ov8b_clubs.mjs "$journey" || status=1
  fi
done
exit "$status"
