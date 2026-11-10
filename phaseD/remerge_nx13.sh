#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
# Gộp lại box/NX13 (người soát đã duyệt, 0 phát hiện, hết 60 phút chờ khoá) khi noibo.lockdir rảnh. 09/11.
PD=${HPW_WORK}/phaseD; L=$PD/final_gate.log; T=NX13
for i in $(seq 1 360); do mkdir $PD/noibo.lockdir 2>/dev/null && break; sleep 30; done
[ -d $PD/noibo.lockdir ] || { echo "REDO_NEEDED $T khoá gộp vẫn bận sau 3 giờ $(date +%H:%M)" >> $L; exit 1; }
echo "$T remerge $$ $(date +%H:%M)" > $PD/noibo.lockdir/owner
cd $PD/noibo
if git merge --no-ff box/$T -m "merge($T): gộp lại sau khi chờ khoá (đã duyệt, 0 phát hiện) into noibo" >/dev/null 2>&1; then
  echo "NOIBO_MERGED $T $(git rev-parse --short HEAD) $(date +%H:%M) (gộp lại sau chờ khoá)" >> $L
else
  git merge --abort 2>/dev/null; echo "REDO_NEEDED $T xung đột khi gộp lại box/$T — cần người soát giải $(date +%H:%M)" >> $L
fi
rm -rf $PD/noibo.lockdir
