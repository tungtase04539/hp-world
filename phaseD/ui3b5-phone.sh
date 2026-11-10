#!/usr/bin/env bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
set -euo pipefail
cd ${HPW_WORK}/phaseC/wt
export UI3_PHONE_A_PORT=15956
node tools/qa/ui3_qphone_a.mjs ${HPW_WORK}/rel/dist-merge ${HPW_WORK}/phaseD/ui3b5-phone > ${HPW_WORK}/phaseD/ui3b5-phone-browser.log 2>&1