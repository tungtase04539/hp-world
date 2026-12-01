#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
D=${HPW_WORK}/phaseD
until grep -q '"ok":' $D/M-FIX-LECHAN.run.json 2>/dev/null && [ ! -d $D/.merge.lock ] && ! grep -q '^D16 ' $D/resume5.log; do sleep 30; done
hpw_sys kill-match --type "bash" --match "resume5\.sh"
nohup "$HPW_BASH" "$HPW_PD/resume6.sh" > "$HPW_PD/resume6.log" 2> "$HPW_PD/resume6.err" < /dev/null &
echo SWAPPED >> $D/resume5.log
