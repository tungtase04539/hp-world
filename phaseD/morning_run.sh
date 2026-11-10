#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
# 27/10 0h20: chủ dự án "tập trung làm để có thể hoàn thành để phát hành game vào trưa mai" — sau OV6: đo hiệu năng lúc máy YÊN (C2-P3) → dựng thử bản phocang cuối → MORNING_READY (Claude hỏi chủ dự án rồi mở)
cd ${HPW_REPO}
D=${HPW_WORK}/phaseD; L=$D/final_gate.log; C=$D/c2; W=${HPW_WORK}/phaseC/wt
until grep -q OV6_DONE $L 2>/dev/null; do sleep 60; done
busy() { hpw_sys count --type "node" --match "oa_codex\.mjs" --exclude "retry" | tr -d '\r'; }
for i in $(seq 1 30); do [ "$(busy)" = "0" ] && break; sleep 60; done
node tools/ai/oa_codex_retry.mjs --cwd $W --tag C2-P3 --timeout-min 150 --max-agents 1 --retries 2 --task-file $C/C2P.md > $C/C2-P3.run.json 2>&1
echo "C2P3 $(grep -o 'STATUS: [a-z-]*' ${HPW_WORK}/phaseC/DEMO_READY.md 2>/dev/null | tail -1)" >> $L
(cd $W && node tools/deploy_pages.mjs --project phocang --commit $(git rev-parse --short tonghop) --out ${HPW_WORK}/rel/dist-phocang-final --dry-run > $D/rel/final_dryrun.log 2>&1)
echo "MORNING_READY $(git -C $W log --oneline -1) dryrun=$(grep -c 'sẽ chạy' $D/rel/final_dryrun.log)" >> $L
