#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
# 25/10 16h40: gộp fix-feet (đang chạy), fix-lechan (sau đèn tượng + công viên đêm), D16 (soát/sửa/gộp), các job LD (Claude tạo cờ C2.go khi gộp xong) → C2.
cd ${HPW_REPO}
D=${HPW_WORK}/phaseD; W=${HPW_WORK}/phaseC/wt
until grep -q '"ok":' $D/M-FIX-FEET.run.json 2>/dev/null; do sleep 60; done; echo "M-FIX-FEET $(grep -o '"ok":[a-z]*' $D/M-FIX-FEET.run.json | tail -1)"
until [ -f $D/FIX-LC2.done ]; do sleep 60; done; echo "LC2+PARKS $(grep -o '"ok":[a-z]*' $D/FIX-LC2.run.json | tail -1) $(grep -o '"ok":[a-z]*' $D/NIGHT-PARKS.run.json | tail -1)"
bash $D/merge.sh fix-lechan FIX-LECHAN 9920-9929
until grep -q '"ok":' $D/D16-traffic.run.json 2>/dev/null; do sleep 60; done; echo "D16 $(grep -o '"ok":[a-z]*' $D/D16-traffic.run.json | tail -1)"
bash $D/review_fix.sh d-traffic D16-traffic D16_traffic.md $D/TRAFFIC_REPORT.md gpt-6.1-sol gpt-6.1-sol 9910-9919
bash $D/merge.sh d-traffic D16-traffic 9910-9919
echo MERGES2_DONE $(git -C $W log --oneline -1)
until [ -f $D/C2.go ] && [ -f $D/C2b.go ]; do sleep 120; done
node tools/ai/oa_codex_retry.mjs --cwd $W --tag C2-final --timeout-min 720 --max-agents 1 --retries 3 --task-file $D/C2_final.md > ${HPW_WORK}/phaseC/C2-final.run.json 2>&1
echo "C2_DONE $(grep -o 'STATUS: [a-z-]*' ${HPW_WORK}/phaseC/DEMO_READY.md 2>/dev/null | tail -1)"
echo PIPE_DONE
