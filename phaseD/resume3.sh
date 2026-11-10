#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
# 25/10 17h (resume3 = resume2 + chờ/gộp fix-lechan trước C2): sau gộp D13b → D16 giao thông (6.1) song song FIX-FEET (6-sol) → gộp fix-feet + soát/sửa/gộp D16 → C2 độc quyền. Chạy tách rời.
cd ${HPW_REPO}
D=${HPW_WORK}/phaseD; W=${HPW_WORK}/phaseC/wt
until grep -q '"ok":' $D/M-D13b-horizon.run.json 2>/dev/null; do sleep 60; done
echo "M-D13b $(grep -o '"ok":[a-z]*' $D/M-D13b-horizon.run.json | tail -1)"
git worktree add --no-checkout $D/d-traffic -b d-traffic tonghop >/dev/null 2>&1; (cd $D/d-traffic && git sparse-checkout set --no-cone '/*' '!/audit/' && git checkout -q d-traffic)
node tools/ai/oa_codex_retry.mjs --cwd $D/d-traffic --tag D16-traffic --timeout-min 360 --max-agents 4 --retries 3 --task-file $D/D16_traffic.md > $D/D16-traffic.run.json 2>&1 &
T=$!
until [ -f $D/FIX-FEET.done ]; do sleep 60; done
echo "FIX-FEET $(grep -o '"ok":[a-z]*' $D/FIX-FEET.run.json | tail -1)"
bash $D/merge.sh fix-feet FIX-FEET 9900-9909
until [ -f $D/FIX-LC2.done ]; do sleep 60; done
echo "FIX-LC2 $(grep -o '"ok":[a-z]*' $D/FIX-LC2.run.json | tail -1)"
bash $D/merge.sh fix-lechan FIX-LECHAN 9920-9929
wait $T; echo "D16 $(grep -o '"ok":[a-z]*' $D/D16-traffic.run.json | tail -1)"
bash $D/review_fix.sh d-traffic D16-traffic D16_traffic.md $D/TRAFFIC_REPORT.md gpt-6.1-sol gpt-6.1-sol 9910-9919
bash $D/merge.sh d-traffic D16-traffic 9910-9919
echo MERGES2_DONE $(git -C $W log --oneline -1)
node tools/ai/oa_codex_retry.mjs --cwd $W --tag C2-final --timeout-min 720 --max-agents 1 --retries 3 --task-file $D/C2_final.md > ${HPW_WORK}/phaseC/C2-final.run.json 2>&1
echo "C2_DONE $(grep -o 'STATUS: [a-z-]*' ${HPW_WORK}/phaseC/DEMO_READY.md 2>/dev/null | tail -1)"
echo PIPE_DONE
