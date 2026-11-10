#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
# 26/10 ~09h40: tận dụng hạn mức 5h 9Router trước khi reset — SEC-2 (gộp sau QA, trước phát hành online) + PERF-NEXT (nhánh riêng, gộp sau phát hành)
cd ${HPW_REPO}
D=${HPW_WORK}/phaseD; Q=$D/qa
mk() { git worktree add --no-checkout $D/$1 -b $1 tonghop >/dev/null 2>&1; (cd $D/$1 && git sparse-checkout set --no-cone '/*' '!/audit/' && git checkout -q $1); }
( mk sec2; node tools/ai/oa_codex_retry.mjs --cwd $D/sec2 --tag SEC-2 --timeout-min 240 --max-agents 4 --retries 3 --task-file $Q/SEC2.md > $Q/SEC-2.run.json 2>&1
  echo "DONE SEC-2 $(grep -o '"ok":[a-z]*' $Q/SEC-2.run.json | tail -1) commits=$(git log --oneline tonghop..sec2 | wc -l)"
  until grep -q QA_DONE $Q/qa_run.log 2>/dev/null; do sleep 120; done
  [ "$(git log --oneline tonghop..sec2 | wc -l)" -gt 0 ] && bash $D/merge_batch.sh SEC2 10820-10829 sec2
  git merge-base --is-ancestor sec2 tonghop && echo "IN sec2" || echo "MISSING sec2" ) &
( mk perf-next; node tools/ai/oa_codex_retry.mjs --cwd $D/perf-next --tag PERF-NEXT --timeout-min 300 --max-agents 4 --retries 3 --task-file $Q/PERF_NEXT.md > $Q/PERF-NEXT.run.json 2>&1
  echo "DONE PERF-NEXT $(grep -o '"ok":[a-z]*' $Q/PERF-NEXT.run.json | tail -1)" ) &
wait; echo MORE3_DONE
