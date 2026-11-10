#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
# remerge.sh TAG… — gộp lại việc ĐÃ DUYỆT (quyết định C) mà chưa gộp vì máy chậm/hết hạn khoá (NX13 09/11, NX02/03/04/09/14 10/11).
# Mỗi tag: nhánh rev/<tag> (bản sửa của người soát) nếu có, không thì box/<tag>; khoá noibo.lockdir; xung đột ⇒ huỷ + REDO_NEEDED.
PD=${HPW_WORK}/phaseD; L=$PD/final_gate.log; R=${HPW_REPO}
for T in "$@"; do
  B=""; for c in rev/$T rv/$T box/$T; do git -C $R rev-parse --verify -q "refs/heads/$c" >/dev/null && { B=$c; break; }; done
  [ -n "$B" ] || { echo "REDO_NEEDED $T gộp lại: không thấy nhánh rev/box của $T $(date +%H:%M)" >> $L; continue; }
  for i in $(seq 1 240); do mkdir $PD/noibo.lockdir 2>/dev/null && break; sleep 30; done
  [ -d $PD/noibo.lockdir ] || { echo "REDO_NEEDED $T gộp lại: khoá bận 2 giờ $(date +%H:%M)" >> $L; continue; }
  echo "REMERGE-$T orchestrator $$ $(date +%H:%M)" > $PD/noibo.lockdir/owner
  cd $PD/noibo
  if git merge-base --is-ancestor "$B" HEAD 2>/dev/null; then echo "NOIBO_MERGED $T $(git rev-parse --short HEAD) $(date +%H:%M) (đã có sẵn trong noibo)" >> $L
  elif git merge --no-ff "$B" -m "merge($T): gộp lại sau khi đã duyệt (máy chậm/hết hạn khoá) into noibo" >/dev/null 2>&1; then
    echo "NOIBO_MERGED $T $(git rev-parse --short HEAD) $(date +%H:%M) (gộp lại $B)" >> $L
  else git merge --abort 2>/dev/null; echo "REDO_NEEDED $T gộp lại $B xung đột với noibo — cần người soát giải $(date +%H:%M)" >> $L; fi
  rm -rf $PD/noibo.lockdir
done
