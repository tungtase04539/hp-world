#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
# 27/10 9h15: chờ FIN + AUDIO + ALERT gộp → OV7 chứng nhận chốt (kiểm + sửa) → gộp → C2-P4 đo hiệu năng MÁY YÊN → dựng thử phocang → READY_FOR_OWNER
cd ${HPW_REPO}
D=${HPW_WORK}/phaseD; L=$D/final_gate.log; C=$D/c2; Q=$D/qa; W=${HPW_WORK}/phaseC/wt
until grep -q FIN_MERGED $L && grep -q -E "MERGED_AUDIOPROD|MERGE_MISSING_AUDIOPROD" $L && grep -q -E "MERGED_ALERTADMIN|MERGE_MISSING_ALERTADMIN" $L; do sleep 60; done
git worktree add --no-checkout $D/ov7 -b ov7 tonghop >/dev/null 2>&1; (cd $D/ov7 && git sparse-checkout set --no-cone '/*' '!/audit/' && git checkout -q ov7)
t=$(cat $Q/OV3.md); t=${t//ov3 (nhánh ov3)/ov7 (nhánh ov7)}; t=${t//OV3_REPORT.md/OV7_REPORT.md}; t=${t//phaseD\/qa\/ov3\//phaseD\/qa\/ov7\/}; t=${t//LƯỢT 3/LƯỢT 7}; t=${t//OV2_REPORT.md/OV6_REPORT.md}
printf '%s\n%s\n' "$t" "LƯỢT 7 = CHỨNG NHẬN CHỐT TRƯỚC KHI MỞ (27/10). npm ci BẮT BUỘC. Đọc phaseD/qa/{OV6,HOI_QA,CONTENT_QA,FIN-*,AUDIO_PROD,ALERT_ADMIN}_REPORT.md. Kiểm nhanh mà đủ: hành trình người mới + chuyến làm quen 7 điểm, nhiệm vụ nhóm 4 người, Hội (trụ sở, giao đấu chia nhánh, giải tán), thiên phú, 4 cách tiêu tiền, âm thanh phát thật (nhạc/SFX/giọng/môi trường), nhật ký cảnh báo trang quản trị, 0 lỗi 404 + 0 lỗi JS trên bản dựng phocang, mọi cổng tự động. Sửa nếu còn lỗi. Mục 'chủ dự án chơi thử' và 'kiểm 5 phút lúc mở' KHÔNG tính chặn ở lượt này." > $Q/OV7.md
node tools/ai/oa_codex_retry.mjs --cwd $D/ov7 --tag OV7 --timeout-min 150 --max-agents 4 --retries 3 --task-file $Q/OV7.md > $Q/OV7.run.json 2>&1
echo "OV7 $(grep -o 'STATUS: [A-Z-]*' $Q/OV7_REPORT.md 2>/dev/null | tail -1)" >> $L
[ "$(git log --oneline tonghop..ov7 | wc -l)" -gt 0 ] && bash $D/merge_batch.sh OV7 12420-12429 ov7 >> $C/merge_OV7.log 2>&1
busy() { hpw_sys count --type "node" --match "oa_codex\.mjs" --exclude "retry" | tr -d '\r'; }
for i in $(seq 1 20); do [ "$(busy)" = "0" ] && break; sleep 60; done
node tools/ai/oa_codex_retry.mjs --cwd $W --tag C2-P4 --timeout-min 120 --max-agents 1 --retries 2 --task-file $C/C2P.md > $C/C2-P4.run.json 2>&1
echo "C2P4 $(grep -o 'STATUS: [a-z-]*' ${HPW_WORK}/phaseC/DEMO_READY.md 2>/dev/null | tail -1)" >> $L
(cd $W && node tools/deploy_pages.mjs --project phocang --commit $(git rev-parse --short tonghop) --out ${HPW_WORK}/rel/dist-phocang-final --dry-run > $D/rel/final_dryrun.log 2>&1)
echo "READY_FOR_OWNER $(git -C $W log --oneline -1)" >> $L
