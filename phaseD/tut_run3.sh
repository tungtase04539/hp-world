#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
# chờ THẬT SỰ xong: không gian bên trong (C2c.go), quét lỗi (QASWEEP_DONE), gộp chung (BATCH_DONE) → TUT-B → soát/sửa/gộp → TUT.done
cd ${HPW_REPO}
D=${HPW_WORK}/phaseD; wt=d-tut
until [ -f $D/C2c.go ] && grep -q QASWEEP_DONE $D/qasweep_run.log 2>/dev/null && grep -q BATCH_DONE $D/merge_batch1.log 2>/dev/null && [ ! -d $D/.merge.lock ]; do sleep 120; done
git -C $D/$wt merge -q --no-edit tonghop -m "d-tut: sync tonghop before TUT-B" || echo "SYNC CONFLICT — TUT-B sẽ giải"
node tools/ai/oa_codex_retry.mjs --cwd $D/$wt --tag TUT-B --timeout-min 420 --max-agents 4 --retries 3 --task-file $D/tut/TUT_B.md > $D/tut/TUT-B.run.json 2>&1
echo "TUT-B $(grep -o '"ok":[a-z]*' $D/tut/TUT-B.run.json | tail -1)"
bash $D/review_fix.sh $wt TUT tut/TUT_B.md $D/tut/TUT_B_REPORT.md gpt-6.1-sol gpt-6.1-sol 10130-10139
bash $D/merge.sh $wt TUT 10130-10139
echo TUT_DONE; touch $D/TUT.done
