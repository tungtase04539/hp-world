#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
# 25/10: chạy lại các việc đang chờ bằng cổng THEO MODEL (oa_codex_retry 6c9417b1): gpt-6.1-sol tối đa 4, gpt-6-sol tối đa 4.
cd ${HPW_REPO}
D=${HPW_WORK}/phaseD
R() { node tools/ai/oa_codex_retry.mjs --cwd "$D/$1" --tag "$2" --timeout-min "$4" --max-agents 4 --retries 3 --model "$5" --task-file "$D/$3" > "$D/$2.run.json" 2>&1; echo "DONE $2 $(grep -o '"ok":[a-z]*' "$D/$2.run.json" | tail -1)"; }
R d-devices  D6-devices      D6_devices.md      360 gpt-6-sol &
R d-platform D11-platform    D11_platform.md    480 gpt-6-sol &
R d-t11      C1b-online-t11  C1b_online_t11.md  240 gpt-6.1-sol &
R d-econ     D1-economy      D1_economy.md      360 gpt-6.1-sol &
R d-content  D4-content      D4_content.md      360 gpt-6.1-sol &
R d-club     D10-hoi         D10_hoi.md         480 gpt-6.1-sol &
wait
echo WAVE2_DONE
