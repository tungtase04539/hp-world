#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
# 26/10 ~21h30: nhiệm vụ nhóm production (lỗi chặn cuối) → soát/sửa 1 lượt → gộp SAU khi C2-P2 xong (C2-P2 chạy trong worktree tonghop) → OV6 chốt sáng 27/10
cd ${HPW_REPO}
D=${HPW_WORK}/phaseD; L=$D/final_gate.log; C=$D/c2; Q=$D/qa; W=${HPW_WORK}/phaseC/wt; wt=g4-group
git worktree add --no-checkout $D/$wt -b $wt tonghop >/dev/null 2>&1; (cd $D/$wt && git sparse-checkout set --no-cone '/*' '!/audit/' && git checkout -q $wt)
node tools/ai/oa_codex_retry.mjs --cwd $D/$wt --tag G4-GROUP --timeout-min 420 --max-agents 4 --retries 3 --task-file $C/G4_GROUP.md > $C/G4-GROUP.run.json 2>&1
echo "G4_BUILT $(grep -o '"ok":[a-z]*' $C/G4-GROUP.run.json | tail -1) $(grep -o 'STATUS: [A-Z-]*' $C/G4-GROUP_REPORT.md 2>/dev/null | tail -1)" >> $L
bash $D/review_fix.sh $wt G4GROUP c2/G4_GROUP.md $C/G4-GROUP_REPORT.md gpt-6.1-sol gpt-6.1-sol 11880-11899
until grep -q -E "^C2P2|NIGHT_DONE" $L 2>/dev/null; do sleep 60; done
bash $D/merge_batch.sh G4GROUP 11900-11909 $wt >> $C/merge_G4GROUP.log 2>&1
git merge-base --is-ancestor $wt tonghop && echo "MERGED_G4GROUP $(git -C $W log --oneline -1)" >> $L || echo "MERGE_MISSING_G4GROUP" >> $L
until grep -q NIGHT_DONE $L 2>/dev/null; do sleep 60; done
git worktree add --no-checkout $D/ov6 -b ov6 tonghop >/dev/null 2>&1; (cd $D/ov6 && git sparse-checkout set --no-cone '/*' '!/audit/' && git checkout -q ov6)
t=$(cat $Q/OV3.md); t=${t//ov3 (nhánh ov3)/ov6 (nhánh ov6)}; t=${t//OV3_REPORT.md/OV6_REPORT.md}; t=${t//phaseD\/qa\/ov3\//phaseD\/qa\/ov6\/}; t=${t//LƯỢT 3/LƯỢT 6}; t=${t//OV2_REPORT.md/OV5_REPORT.md}
printf '%s\n%s\n' "$t" "LƯỢT 6 = CHỨNG NHẬN CHỐT SÁNG 27/10 sau G4-GROUP (đọc phaseD/c2/G4-GROUP_REPORT.md). Kiểm lại toàn bộ hành trình + nhiệm vụ nhóm 4 người trọn vẹn + cổng tự động; sửa nếu còn lỗi." > $Q/OV6.md
node tools/ai/oa_codex_retry.mjs --cwd $D/ov6 --tag OV6 --timeout-min 240 --max-agents 4 --retries 3 --task-file $Q/OV6.md > $Q/OV6.run.json 2>&1
echo "OV6 $(grep -o '"ok":[a-z]*' $Q/OV6.run.json | tail -1) $(grep -o 'STATUS: [A-Z-]*' $Q/OV6_REPORT.md 2>/dev/null | tail -1)" >> $L
[ "$(git log --oneline tonghop..ov6 | wc -l)" -gt 0 ] && bash $D/merge_batch.sh OV6 11910-11919 ov6 >> $C/merge_OV6.log 2>&1
echo "OV6_DONE $(git -C $W log --oneline -1)" >> $L
