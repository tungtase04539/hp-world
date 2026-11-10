#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
# chứng nhận chốt sáng 27/10: chờ NIGHT_DONE + G5.done (hạn 06h VN = 23:00 UTC) → OV6 (kiểm + sửa) → gộp → OV6_DONE
cd ${HPW_REPO}
D=${HPW_WORK}/phaseD; L=$D/final_gate.log; C=$D/c2; Q=$D/qa; W=${HPW_WORK}/phaseC/wt
until { grep -q NIGHT_DONE $L 2>/dev/null && [ -f $D/G5.done ]; } || { grep -q NIGHT_DONE $L 2>/dev/null && [ "$(date -u +%H%M)" -ge 2300 ]; }; do sleep 60; done
git worktree add --no-checkout $D/ov6 -b ov6 tonghop >/dev/null 2>&1; (cd $D/ov6 && git sparse-checkout set --no-cone '/*' '!/audit/' && git checkout -q ov6)
t=$(cat $Q/OV3.md); t=${t//ov3 (nhánh ov3)/ov6 (nhánh ov6)}; t=${t//OV3_REPORT.md/OV6_REPORT.md}; t=${t//phaseD\/qa\/ov3\//phaseD\/qa\/ov6\/}; t=${t//LƯỢT 3/LƯỢT 6}; t=${t//OV2_REPORT.md/OV5_REPORT.md}
printf '%s\n%s\n' "$t" "LƯỢT 6 = CHỨNG NHẬN CHỐT SÁNG 27/10 (đọc phaseD/c2/G5-INT_REPORT.md + OV5_REPORT.md). npm ci (server/ + tools/qa/) BẮT BUỘC. Kiểm lại toàn bộ hành trình + nhiệm vụ nhóm 4 người trọn vẹn (tools/qa/group_e2e) + mọi cổng tự động; sửa nếu còn lỗi rồi kiểm lại." > $Q/OV6.md
node tools/ai/oa_codex_retry.mjs --cwd $D/ov6 --tag OV6 --timeout-min 300 --max-agents 4 --retries 3 --task-file $Q/OV6.md > $Q/OV6.run.json 2>&1
echo "OV6 $(grep -o '"ok":[a-z]*' $Q/OV6.run.json | tail -1) $(grep -o 'STATUS: [A-Z-]*' $Q/OV6_REPORT.md 2>/dev/null | tail -1)" >> $L
[ "$(git log --oneline tonghop..ov6 | wc -l)" -gt 0 ] && bash $D/merge_batch.sh OV6 11910-11919 ov6 >> $C/merge_OV6.log 2>&1
echo "OV6_DONE $(git -C $W log --oneline -1)" >> $L
