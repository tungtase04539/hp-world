#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
# 26/10 ~15h40: ONLINE-VERIFY = NO-GO → 4 việc GATE song song → gộp → OV2 chứng nhận lại (tập trung mục chưa đạt) → GO/NO-GO
cd ${HPW_REPO}
D=${HPW_WORK}/phaseD; L=$D/final_gate.log; W=${HPW_WORK}/phaseC/wt; C=$D/c2; Q=$D/qa
busyM() { hpw_sys count --type "node" --match "oa_codex\.mjs" --match "--tag M-" | tr -d '\r'; }
until grep -q -E "OVERIFY_MERGED|OVERIFY_NOT_MERGED" $L 2>/dev/null && grep -q QA_DONE $Q/qa_run.log 2>/dev/null && [ "$(busyM)" = "0" ] && [ ! -d $D/.merge.lock ]; do sleep 30; done
echo "BASE_READY $(git -C $W log --oneline -1)" >> $L
mk() { git worktree add --no-checkout $D/$1 -b $1 tonghop >/dev/null 2>&1; (cd $D/$1 && git sparse-checkout set --no-cone '/*' '!/audit/' && git checkout -q $1); }
g() { t=$(cat $C/GATE.md); t=${t//__WT__/$1}; t=${t//__TAG__/$2}; t=${t//__PORTS__/$3}; t=${t//__SCOPE__/$4}; printf '%s\n' "$t" > $C/$2.task.md; mk $1
  node tools/ai/oa_codex_retry.mjs --cwd $D/$1 --tag $2 --timeout-min 150 --max-agents 4 --retries 3 --task-file $C/$2.task.md > $C/$2.run.json 2>&1
  echo "GATE_BUILT $2 $(grep -o '"ok":[a-z]*' $C/$2.run.json | tail -1) commits=$(git log --oneline tonghop..$1 | wc -l)" >> $L; }
g gate-content GATE-CONTENT 11300-11319 "CỔNG NỘI DUNG ĐỎ: root content4 (3 lỗi), discover vị trí music-opera (1), dot3q_story (2), npc_talk binding (1), story2 (4) — hợp đồng cũ (truyện V2/S30) lệch chuyến làm quen mới: cập nhật/thay test theo TOUR_CONTRACT + nội dung tour hiện có, gỡ test riêng của truyện V2 đã bỏ (thay bằng test tương đương cho tour), sửa dữ liệu nếu dữ liệu sai thật." &
g gate-traffic GATE-TRAFFIC 11320-11339 "GIAO THÔNG D16: bài kiểm ùn xe (traffic congestion) không đạt — tìm nguyên nhân thật (đèn, ưu tiên giao lộ, xe kẹt, spawn), sửa để xe chạy liền mạch vẫn dừng đèn đỏ/đúng chiều/một chiều, đo lại theo đúng bài kiểm + ảnh 3 giao lộ đông; không nới ngưỡng." &
g gate-journey GATE-JOURNEY 11340-11359 "HÀNH TRÌNH CHUYẾN LÀM QUEN ONLINE + ĐIỆN THOẠI: bot/ người chơi bị kẹt cạnh xe trên đường tới story.3.1 (sửa nguyên nhân: tuyến đi bộ/va chạm xe đỗ/NPC, không chỉ sửa harness), đi trọn 7 điểm tới story.6.3 + bưu thiếp trên PC ONLINE và điện thoại SOLO, máy quay giới thiệu/sổ tem/thẻ Bạn có biết?/quán ăn trong nhà chạy đúng; học + đổi thiên phú áp ngay trong app; lỗi js/talent/group/view.js (mountGroup) ghi trong báo cáo." &
g gate-multi GATE-MULTI 11360-11379 "NHIỀU NGƯỜI (máy chủ Compose cục bộ, 4 client): nhiệm vụ nhóm đủ vai + thưởng chơi chung/Hội ghi đúng, phòng nội thất chung nhiều người (thấy nhau, sức chứa, bản sao), ≥4 loại Trải nghiệm có người khác cùng chỗ, mic hai chiều qua SFU cục bộ (hoặc ghi rõ giới hạn môi trường + cách kiểm khi mở thật), rớt mạng/vào lại; sửa lỗi tìm thấy." &
wait
BRS=""; for b in gate-content gate-traffic gate-journey gate-multi; do [ "$(git log --oneline tonghop..$b 2>/dev/null | wc -l)" -gt 0 ] && BRS="$BRS $b"; done
[ -n "$BRS" ] && bash $D/merge_batch.sh GATES 11380-11389 $BRS >> $C/merge_gates.log 2>&1
for b in $BRS; do git merge-base --is-ancestor $b tonghop || echo "GATES_MISSING $b" >> $L; done
echo "MERGED_GATES $(git -C $W log --oneline -1)" >> $L
git worktree add --no-checkout $D/ov2 -b ov2 tonghop >/dev/null 2>&1; (cd $D/ov2 && git sparse-checkout set --no-cone '/*' '!/audit/' && git checkout -q ov2)
t=$(cat $Q/ONLINE_VERIFY.md); t=${t//online-verify (nhánh online-verify)/ov2 (nhánh ov2)}; t=${t//ONLINE_VERIFY_REPORT.md/OV2_REPORT.md}; t=${t//phaseD\/qa\/online-verify\//phaseD\/qa\/ov2\/}
printf '%s\n%s\n' "$t" "LƯỢT 2 (sau 4 việc GATE): đọc báo cáo lượt 1 ${HPW_WORK}/phaseD/online-verify/phaseD/qa/ONLINE_VERIFY_REPORT.md + phaseD/c2/GATE-*_REPORT.md; CHỈ kiểm lại mục chưa đạt/chưa có bằng chứng + toàn bộ cổng tự động + hành trình chính đủ 7 điểm; mục cấu hình hạ tầng thật (Auth thật, TLS/tunnel, SFU thật, storage, VAPID, backup ngoài máy) ghi rõ 'kiểm lúc mở' kèm danh sách kiểm 5 phút — không tính là NO-GO nếu mọi thứ cục bộ đạt. Ghi báo cáo vào ${HPW_WORK}/phaseD/qa/OV2_REPORT.md (đường tuyệt đối)." > $Q/OV2.md
node tools/ai/oa_codex_retry.mjs --cwd $D/ov2 --tag OV2 --timeout-min 150 --max-agents 4 --retries 3 --task-file $Q/OV2.md > $Q/OV2.run.json 2>&1
echo "OV2 $(grep -o '"ok":[a-z]*' $Q/OV2.run.json | tail -1) $(grep -o 'STATUS: [A-Z-]*' $Q/OV2_REPORT.md 2>/dev/null | tail -1)" >> $L
[ "$(git log --oneline tonghop..ov2 | wc -l)" -gt 0 ] && bash $D/merge_batch.sh OV2 11390-11399 ov2 >> $C/merge_ov2.log 2>&1
echo "OV2_DONE $(git -C $W log --oneline -1)" >> $L
