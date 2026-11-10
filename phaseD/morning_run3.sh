#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
# 27/10 7h20: thay morning_run2 — HOI-QA (đang chạy) + CONTENT-QA (song song) → gộp → C2-P3 đo hiệu năng máy YÊN → dựng thử phocang cuối → MORNING_READY
cd ${HPW_REPO}
D=${HPW_WORK}/phaseD; L=$D/final_gate.log; C=$D/c2; Q=$D/qa; W=${HPW_WORK}/phaseC/wt
until grep -q '"ok":' $Q/HOI-QA.run.json 2>/dev/null; do sleep 60; done
echo "HOI_QA $(grep -o 'STATUS: [A-Z-]*' $Q/HOI_QA_REPORT.md 2>/dev/null | tail -1)" >> $L
[ "$(git log --oneline tonghop..hoi-qa | wc -l)" -gt 0 ] && bash $D/merge_batch.sh HOIQA 12160-12169 hoi-qa >> $C/merge_HOIQA.log 2>&1
git merge-base --is-ancestor hoi-qa tonghop && echo "MERGED_HOIQA $(git -C $W log --oneline -1)" >> $L || echo "MERGE_MISSING_HOIQA" >> $L
until grep -q -E "MERGED_CONTENTQA|MERGE_MISSING_CONTENTQA" $L 2>/dev/null; do sleep 60; done
busy() { hpw_sys count --type "node" --match "oa_codex\.mjs" --exclude "retry" | tr -d '\r'; }
for i in $(seq 1 20); do [ "$(busy)" = "0" ] && break; sleep 60; done
node tools/ai/oa_codex_retry.mjs --cwd $W --tag C2-P3 --timeout-min 120 --max-agents 1 --retries 2 --task-file $C/C2P.md > $C/C2-P3.run.json 2>&1
echo "C2P3 $(grep -o 'STATUS: [a-z-]*' ${HPW_WORK}/phaseC/DEMO_READY.md 2>/dev/null | tail -1)" >> $L
(cd $W && node tools/deploy_pages.mjs --project phocang --commit $(git rev-parse --short tonghop) --out ${HPW_WORK}/rel/dist-phocang-final --dry-run > $D/rel/final_dryrun.log 2>&1)
echo "MORNING_READY $(git -C $W log --oneline -1)" >> $L
