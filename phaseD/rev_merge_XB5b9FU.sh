#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
# merge box/XB5b9FU vào noibo dưới khoá (rev XB5b9FU)
P=${HPW_WORK}/phaseD
for i in $(seq 1 120); do mkdir $P/noibo.lockdir 2>/dev/null && break; sleep 30; done
[ -d $P/noibo.lockdir ] || { echo NOLOCK; exit 1; }
trap 'rmdir $P/noibo.lockdir' EXIT
cd $P/noibo || exit 1
git status --short | head -5
git merge --no-ff box/XB5b9FU -m "merge(XB5b9FU): hoàn thiện cổng alias+coverage dây (coverage đạt, alias còn theo dõi ở XB5b9FUFU) into noibo

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>" 2>&1 | tail -15
rc=${PIPESTATUS[0]}
if [ $rc -ne 0 ]; then git diff --name-only --diff-filter=U; git merge --abort; echo MERGE_FAIL; exit 2; fi
SHA=$(git rev-parse --short HEAD)
echo "NOIBO_MERGED XB5b9FU $SHA $(date +%H:%M)" >> $P/final_gate.log
echo "MERGED $SHA"
