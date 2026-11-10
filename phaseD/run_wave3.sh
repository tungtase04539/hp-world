#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
# 25/10: soát→sửa→gộp cho các nhánh đợt 2 (GPT), gộp tuần tự qua khoá
D=${HPW_WORK}/phaseD
C() { bash $D/review_fix.sh "$1" "$2" "$3" "$4" "$5" "$6" "$7"; bash $D/merge.sh "$8" "$2" "$7"; }
C d-t11      C1b-online-t11 C1b_online_t11.md $D/d-t11/phaseD/C1B_REPORT.md               gpt-6.1-sol gpt-6.1-sol 9740-9749 d-t11 &
C d-econ     D1-economy     D1_economy.md     $D/d-econ/docs/economy/README.md            gpt-6.1-sol gpt-6.1-sol 9700-9709 d-econ &
C d-club     D10-hoi        D10_hoi.md        $D/d-club/docs/D10_CLUB.md                  gpt-6.1-sol gpt-6.1-sol 9730-9739 d-club &
C d-platform D11-platform   D11_platform.md   $D/d-platform/docs/demo/D11_PLATFORM.md     gpt-6.1-sol gpt-6-sol   9760-9769 d-platform &
C d-content  D4-content     D4_content.md     $D/d-content/docs/D4_QA.md                  gpt-6-sol   gpt-6-sol   9710-9719 d-content &
wait; echo WAVE3_DONE
