#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
# 26/10 ~17h40: OV2 = NO-GO (lõi online đạt; thiếu nhóm/tour đủ/Trải nghiệm/nội thất chung/mic/giao thông) → 5 việc GATE2 song song → gộp → OV3 chốt (mục chưa đạt thì TẮT bằng cờ, hiện "sắp mở") → OV3_DONE
cd ${HPW_REPO}
D=${HPW_WORK}/phaseD; L=$D/final_gate.log; W=${HPW_WORK}/phaseC/wt; C=$D/c2; Q=$D/qa
busyM() { hpw_sys count --type "node" --match "oa_codex\.mjs" --match "--tag M-" | tr -d '\r'; }
until [ "$(busyM)" = "0" ] && [ ! -d $D/.merge.lock ]; do sleep 30; done
mk() { git worktree add --no-checkout $D/$1 -b $1 tonghop >/dev/null 2>&1; (cd $D/$1 && git sparse-checkout set --no-cone '/*' '!/audit/' && git checkout -q $1); }
g() { t=$(cat $C/GATE.md); t=${t//__WT__/$1}; t=${t//__TAG__/$2}; t=${t//__PORTS__/$3}; t=${t//__SCOPE__/$4}
  t=${t//online-verify\/phaseD\/qa\/ONLINE_VERIFY_REPORT.md/qa\/OV2_REPORT.md}; printf '%s\n' "$t" > $C/$2.task.md; mk $1
  node tools/ai/oa_codex_retry.mjs --cwd $D/$1 --tag $2 --timeout-min 120 --max-agents 4 --retries 3 --task-file $C/$2.task.md > $C/$2.run.json 2>&1
  echo "GATE2_BUILT $2 $(grep -o '"ok":[a-z]*' $C/$2.run.json | tail -1) commits=$(git log --oneline tonghop..$1 | wc -l)" >> $L; }
g g2-group G2-GROUP 11600-11619 "NHIỆM VỤ NHÓM ONLINE: production bootstrap thiếu talentAdapters ⇒ group_create trả 503 (OV2). Nối đúng authority/inventory/clubs transaction trong bootstrap máy chủ production, rồi replay 4 client trên Compose: tạo nhóm, đủ 4 vai, làm hết chặng, nhận thưởng chơi chung + công trạng Hội đúng một lần; học + đổi thiên phú áp ngay giữa nhiều client." &
g g2-tour G2-TOUR 11620-11639 "CHUYẾN LÀM QUEN ĐI TRỌN: điều khiển thật (không teleport) PC online + điện thoại solo đi đủ 7 điểm tới story.6.3 + bưu thiếp; sửa nguyên nhân dừng ở story.3.1 (tuyến/va chạm/replay) nếu còn; ghi thời lượng từng chương." &
g g2-places G2-PLACES 11640-11659 "TRẢI NGHIỆM + NỘI THẤT CHUNG: ≥4 loại Trải nghiệm chơi trọn có receipt/thưởng (Compose online); phòng nội thất công cộng 4 người cùng phòng thấy nhau, sức chứa + bản sao; sửa lỗi tìm thấy." &
g g2-voice G2-VOICE 11660-11679 "MIC/THOẠI: chạy SFU thoại tự host trong Compose cục bộ theo cấu hình production của repo (không dùng khoá ngoài), 2–4 client nói/nghe hai chiều (âm thanh giả lập), PTT, mute/block, reconnect, không lộ ICE host; ghi rõ cấu hình cần cho tối nay (cổng/TURN qua tunnel hay không). Nếu môi trường KHÔNG thể chạy được mic qua tunnel tối nay thì làm cờ tắt thoại an toàn (UI hiện 'sắp mở', không lỗi) và ghi rõ." &
g g2-traffic G2-TRAFFIC 11680-11699 "GIAO THÔNG D16: bài kiểm ùn xe (traffic congestion) vẫn đỏ sau GATE-TRAFFIC (đọc phaseD/c2/GATE-TRAFFIC_REPORT.md) — sửa nguyên nhân thật cho tới khi xanh, không nới ngưỡng." &
wait
BRS=""; for b in g2-group g2-tour g2-places g2-voice g2-traffic; do [ "$(git log --oneline tonghop..$b 2>/dev/null | wc -l)" -gt 0 ] && BRS="$BRS $b"; done
[ -n "$BRS" ] && bash $D/merge_batch.sh GATES2 11700-11709 $BRS >> $C/merge_gates2.log 2>&1
for b in $BRS; do git merge-base --is-ancestor $b tonghop || echo "GATES2_MISSING $b" >> $L; done
echo "MERGED_GATES2 $(git -C $W log --oneline -1)" >> $L
git worktree add --no-checkout $D/ov3 -b ov3 tonghop >/dev/null 2>&1; (cd $D/ov3 && git sparse-checkout set --no-cone '/*' '!/audit/' && git checkout -q ov3)
t=$(cat $Q/OV2.md); t=${t//ov2 (nhánh ov2)/ov3 (nhánh ov3)}; t=${t//OV2_REPORT.md/OV3_REPORT.md}; t=${t//phaseD\/qa\/ov2\//phaseD\/qa\/ov3\/}
printf '%s\n%s\n' "$t" "LƯỢT 3 — CHỐT TRƯỚC KHI MỞ (sau 5 việc G2-*): đọc ${HPW_WORK}/phaseD/qa/OV2_REPORT.md + phaseD/c2/G2-*_REPORT.md. Kiểm lại ĐÚNG các mục 'Chưa đạt' của OV2 + toàn bộ cổng tự động. Mục nào vẫn chưa đạt: TẮT bằng cờ tính năng phía máy chủ/khách (UI hiện 'Sắp mở', không lỗi, không chặn phần khác), commit + test việc tắt, và ghi danh sách tắt. STATUS: GO-ONLINE nếu lõi online đạt và mọi mục chưa đạt đã được tắt an toàn; ghi kèm 'TẮT: …'." > $Q/OV3.md
node tools/ai/oa_codex_retry.mjs --cwd $D/ov3 --tag OV3 --timeout-min 120 --max-agents 4 --retries 3 --task-file $Q/OV3.md > $Q/OV3.run.json 2>&1
echo "OV3 $(grep -o '"ok":[a-z]*' $Q/OV3.run.json | tail -1) $(grep -o 'STATUS: [A-Z-]*' $Q/OV3_REPORT.md 2>/dev/null | tail -1)" >> $L
[ "$(git log --oneline tonghop..ov3 | wc -l)" -gt 0 ] && bash $D/merge_batch.sh OV3 11710-11719 ov3 >> $C/merge_ov3.log 2>&1
echo "OV3_DONE $(git -C $W log --oneline -1)" >> $L
