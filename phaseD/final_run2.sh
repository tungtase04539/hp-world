#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
# 27/10 15h05: chủ dự án "tăng tốc độ lên tối đa" — thay final_run.sh: OV7 chia 3 phần SONG SONG (A, B ngay; C sau khi gộp âm thanh) + chuẩn bị máy chủ thật song song → gộp → C2-P4 hiệu năng (máy yên) → READY_FOR_OWNER
cd ${HPW_REPO}
D=${HPW_WORK}/phaseD; L=$D/final_gate.log; C=$D/c2; Q=$D/qa; W=${HPW_WORK}/phaseC/wt
mk() { git worktree add --no-checkout $D/$1 -b $1 tonghop >/dev/null 2>&1; (cd $D/$1 && git sparse-checkout set --no-cone '/*' '!/audit/' && git checkout -q $1); }
ov() { wt=$1; tag=$2; ports=$3; scope=$4; mk $wt
  t=$(cat $Q/OV3.md); t=${t//ov3 (nhánh ov3)/$wt (nhánh $wt)}; t=${t//OV3_REPORT.md/${tag}_REPORT.md}; t=${t//phaseD\/qa\/ov3\//phaseD\/qa\/$wt\/}; t=${t//LƯỢT 3/LƯỢT 7}; t=${t//OV2_REPORT.md/OV6_REPORT.md}; t=${t//cổng 10920–10949/cổng $ports}
  printf '%s\n%s\n' "$t" "LƯỢT 7 CHIA 3 PHẦN SONG SONG — phần $tag CHỈ kiểm + sửa: $scope. npm ci BẮT BUỘC. Đọc phaseD/qa/{OV6,HOI_QA,CONTENT_QA,FIN-*}_REPORT.md. Mục 'chủ dự án chơi thử' và 'kiểm 5 phút lúc mở' không tính chặn. Bài đo thời gian vi mô tests/net trượt khi máy bận là nhiễu — chạy lại riêng, chỉ tính nếu trượt khi máy yên." > $Q/$tag.md
  node tools/ai/oa_codex_retry.mjs --cwd $D/$wt --tag $tag --timeout-min 120 --max-agents 4 --retries 3 --task-file $Q/$tag.md > $Q/$tag.run.json 2>&1
  echo "$tag $(grep -o 'STATUS: [A-Z-]*' $Q/${tag}_REPORT.md 2>/dev/null | tail -1) commits=$(git log --oneline tonghop..$wt | wc -l)" >> $L; }
ov ov7a OV7-A 12520-12539 "hành trình người mới + chuyến làm quen 7 điểm (PC online + điện thoại), thiên phú (chọn/học/đổi áp ngay), 4 cách tiêu tiền + vòng quay, nhiệm vụ tuỳ chọn/ngày/tuần, app điện thoại, Trải nghiệm" &
ov ov7b OV7-B 12540-12559 "nhiều người: nhiệm vụ nhóm 4 người trọn vẹn (tools/qa/group_e2e), Hội đủ vòng (trụ sở, giao đấu chia bảng/nhánh, mua sắm, lịch, giải tán), chat/bạn bè/tin riêng, phòng nội thất chung, hàng chờ người thứ 101, rớt mạng/restart" &
( mk golive-prep; node tools/ai/oa_codex_retry.mjs --cwd $D/golive-prep --tag GOLIVE-PROD-PREP --timeout-min 120 --max-agents 4 --retries 3 --task-file $D/rel/GOLIVE_PROD_PREP.md > $D/rel/GOLIVE-PROD-PREP.run.json 2>&1
  echo "GOLIVE_PREP $(grep -o '"ok":[a-z]*' $D/rel/GOLIVE-PROD-PREP.run.json | tail -1)" >> $L ) &
( until grep -q -E "MERGED_AUDIOPROD|MERGE_MISSING_AUDIOPROD" $L 2>/dev/null; do sleep 30; done
  ov ov7c OV7-C 12560-12579 "bản dựng phát hành phocang: 0 lỗi 404 + 0 lỗi JS khắp các khu/app/nội thất, âm thanh phát thật (nhạc/SFX/môi trường/giọng V05–V08; V13/V14 phụ đề), nhật ký cảnh báo trang quản trị, trang quản trị trực kiểm duyệt, cẩm nang + pháp lý" ) &
wait
BRS=""; for b in ov7a ov7b ov7c; do [ "$(git log --oneline tonghop..$b 2>/dev/null | wc -l)" -gt 0 ] && BRS="$BRS $b"; done
[ -n "$BRS" ] && bash $D/merge_batch.sh OV7 12420-12429 $BRS >> $C/merge_OV7.log 2>&1
echo "MERGED_OV7 $(git -C $W log --oneline -1)" >> $L
busy() { hpw_sys count --type "node" --match "oa_codex\.mjs" --exclude "retry" --exclude "ANTICHEAT|VOICE-REDO" | tr -d '\r'; }
for i in $(seq 1 15); do [ "$(busy)" = "0" ] && break; sleep 60; done
node tools/ai/oa_codex_retry.mjs --cwd $W --tag C2-P4 --timeout-min 75 --max-agents 1 --retries 2 --task-file $C/C2P.md > $C/C2-P4.run.json 2>&1
echo "C2P4 $(grep -o 'STATUS: [a-z-]*' ${HPW_WORK}/phaseC/DEMO_READY.md 2>/dev/null | tail -1)" >> $L
echo "READY_FOR_OWNER $(git -C $W log --oneline -1)" >> $L
