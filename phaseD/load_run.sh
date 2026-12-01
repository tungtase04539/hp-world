#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
# 26/10 ~11h55: dùng hạn mức 9Router còn dư — đo tải máy chủ (cần cho mở online tối nay) + mở rộng thành phố bước tiếp (nhánh riêng)
cd ${HPW_REPO}
D=${HPW_WORK}/phaseD
mk() { git worktree add --no-checkout $D/$1 -b $1 ${2:-tonghop} >/dev/null 2>&1; (cd $D/$1 && git sparse-checkout set --no-cone '/*' '!/audit/' && git checkout -q $1); }
( mk d-loadtest; node tools/ai/oa_codex_retry.mjs --cwd $D/d-loadtest --tag LOAD-TEST --timeout-min 240 --max-agents 4 --retries 3 --task-file $D/rel/LOAD_TEST.md > $D/rel/LOAD-TEST.run.json 2>&1
  echo "LOAD_TEST $(grep -o '"ok":[a-z]*' $D/rel/LOAD-TEST.run.json | tail -1) commits=$(git log --oneline tonghop..d-loadtest | wc -l)" ) &
( sed -e 's#d-expand2 (nhánh d-expand2)#d-expand3 (nhánh d-expand3)#' -e 's#BASE: nhánh mở rộng mới nhất (d-expand nếu có, nếu không thì tonghop)#BASE: nhánh d-expand2 (bước trước đã xong, đọc EXP_NEXT_REPORT.md)#' -e 's#EXP_NEXT_REPORT.md (đã làm#EXP_NEXT2_REPORT.md (đã làm#' -e 's#cổng 10760–10779#cổng 11200–11219#' $D/exp/EXP_NEXT.md > $D/exp/EXP_NEXT2.md
  mk d-expand3 d-expand2; node tools/ai/oa_codex_retry.mjs --cwd $D/d-expand3 --tag EXP-NEXT2 --timeout-min 300 --max-agents 4 --retries 3 --task-file $D/exp/EXP_NEXT2.md > $D/exp/EXP-NEXT2.run.json 2>&1
  echo "EXP_NEXT2 $(grep -o '"ok":[a-z]*' $D/exp/EXP-NEXT2.run.json | tail -1)" ) &
wait; echo LOAD_RUN_DONE
