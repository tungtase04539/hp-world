#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
# 27/10 15h45: chủ dự án "máy tôi có rác gì không, dọn dẹp hết đi" — ổ C còn 14 GB.
# CHỈ gỡ worktree: (a) nhánh ĐÃ gộp vào tonghop, (b) KHÔNG nằm trong danh sách đang dùng, (c) SẠCH (git worktree remove không --force tự từ chối nếu có thay đổi chưa commit).
# Nhánh vẫn còn trong git — gỡ worktree không mất commit nào. Không đụng checkout chính, worktree tonghop, nhánh chưa gộp.
cd ${HPW_REPO}
LOG=${HPW_WORK}/phaseD/cleanup.log; : > $LOG
KEEP="^(${HPW_REPO}|${HPW_WORK}/phaseC/wt)$"
ACTIVE='/(ov7a|ov7b|ov7c|voice-redo|anticheat-log|golive-prep|testlink-mp|audio-prod|voice-on)$'
removed=0; skipped=0; kept=0
git worktree list --porcelain | awk '/^worktree /{p=substr($0,10)} /^branch /{b=substr($0,8); sub("refs/heads/","",b); print p "\t" b}' > /tmp/wt.txt
while IFS=$'\t' read -r p b; do
  pp=$(echo "$p" | sed 's#\\#/#g')
  if echo "$pp" | grep -Eq "$KEEP" || echo "$pp" | grep -Eq "$ACTIVE"; then kept=$((kept+1)); continue; fi
  if [ -n "$b" ] && git merge-base --is-ancestor "$b" tonghop 2>/dev/null; then
    if git worktree remove "$pp" >>$LOG 2>&1; then removed=$((removed+1)); echo "REMOVED $pp ($b)" >> $LOG; else skipped=$((skipped+1)); echo "SKIP-DIRTY $pp ($b)" >> $LOG; fi
  else kept=$((kept+1)); echo "KEEP-UNMERGED $pp ($b)" >> $LOG; fi
done < /tmp/wt.txt
git worktree prune >> $LOG 2>&1
echo "WORKTREES removed=$removed skipped_dirty=$skipped kept=$kept" >> $LOG
R=${HPW_WORK}/rel
for d in dry-2026-10-26T01-57-08-563Z dist dist-merge dist-solo dist-solo-stage; do [ -d "$R/$d" ] && rm -rf "$R/$d" && echo "RM_BUILD $d" >> $LOG; done
timeout 300 docker image prune -f >> $LOG 2>&1; timeout 600 docker builder prune -f >> $LOG 2>&1
echo "DOCKER pruned dangling images + build cache (volumes NOT touched)" >> $LOG
echo CLEANUP_DONE >> $LOG
