#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
# 27/10 22h: bỏ rào chắn giữa các phần — MỖI PHẦN (A, A2, B, C) TỰ LẶP: kiểm + sửa → gộp → tới khi phần đó GO (tối đa 6 lượt); cả 4 GO → đo hiệu năng máy yên → ALL_GO.
cd ${HPW_REPO}
D=${HPW_WORK}/phaseD; L=$D/final_gate.log; C=$D/c2; Q=$D/qa; W=${HPW_WORK}/phaseC/wt; G=$D/partgo; mkdir -p $G; rm -f $G/*
mk() { git worktree add --no-checkout $D/$1 -b $1 tonghop >/dev/null 2>&1; (cd $D/$1 && git sparse-checkout set --no-cone '/*' '!/audit/' && git checkout -q $1); }
merge1() { [ "$(git log --oneline tonghop..$1 2>/dev/null | wc -l)" -gt 0 ] && bash $D/merge_batch.sh $2 $3 $1 >> $C/merge_$2.log 2>&1; git merge-base --is-ancestor $1 tonghop && echo "MERGED_$2" >> $L || echo "MERGE_MISSING_$2" >> $L; }
SA="chuyến làm quen 7 điểm tới story.6.3 + bưu thiếp trên PC ONLINE — điều khiển thật, không teleport; hành trình người mới; sổ tay sau khi tải lại đúng"
SA2="điện thoại (touch, 390×844) chuyến làm quen đủ 7 điểm + tem lưu bền; thiên phú (chọn/học/đổi áp ngay); 4 cách tiêu tiền + vòng quay; 63 nhiệm vụ tuỳ chọn + ngày/tuần; app điện thoại; Trải nghiệm"
SB="nhiều người: nhiệm vụ nhóm 4 vai TRỌN VẸN kèm thưởng + công trạng (tools/qa/group_e2e), trụ sở Hội + phòng nội thất chung kể cả rớt mạng/vào lại, Hội đủ vòng, chat/bạn bè, hàng chờ 101, khởi động lại máy chủ giữ dữ liệu"
SC="bản dựng phocang: 0 lỗi 404 + 0 lỗi JS khắp khu/app/nội thất, âm thanh phát thật, nhật ký cảnh báo + trang quản trị, cẩm nang + pháp lý"
loop() { p=$1; scope=$2; start=$3; lp=${p,,}
  for r in $(seq $start $((start+5))); do
    wt=ov${r}${lp}; tag=OV${r}-$p; case $p in A2) off=20;; B) off=40;; C) off=60;; *) off=0;; esac; base=$((13000+(r%10)*80+off)); mk $wt
    t=$(cat $Q/OV3.md); t=${t//ov3 (nhánh ov3)/$wt (nhánh $wt)}; t=${t//OV3_REPORT.md/${tag}_REPORT.md}; t=${t//phaseD\/qa\/ov3\//phaseD\/qa\/$wt\/}; t=${t//LƯỢT 3/LƯỢT $r}; t=${t//cổng 10920–10949/cổng $base–$((base+19))}
    printf '%s\n%s\n' "$t" "LƯỢT $r — PHẦN $p (qua đêm 27→28/10; chủ dự án: CHỈ mở khi chứng nhận ĐẠT HẾT). Phạm vi: $scope. QUAN TRỌNG: STATUS phần này CHỈ xét phạm vi trên — khu vực khác do phần khác chứng nhận; KHÔNG ghi NO-GO vì thiếu bằng chứng ngoài phạm vi. npm ci BẮT BUỘC. Đọc báo cáo phần $p các lượt trước (${HPW_WORK}/phaseD/qa/OV*-${p}_REPORT.md mới nhất) — làm ĐÚNG mục còn 'chưa đạt/chưa đủ bằng chứng': SỬA nếu là lỗi game; nếu lỗi do bộ chạy thử (kẹt đường của bot, chờ sai nhịp) thì SỬA bộ chạy thử cho chắc rồi chạy lại; tạo bằng chứng chạy thật (JSON + ảnh) cho từng mục. Không dừng ở 'chưa đủ bằng chứng'. Bài đo thời gian vi mô: chạy lại riêng lúc máy yên. Dòng cuối STATUS: GO-ONLINE hoặc NO-GO-ONLINE: <mục còn lại>." > $Q/$tag.md
    node tools/ai/oa_codex_retry.mjs --cwd $D/$wt --tag $tag --timeout-min 200 --max-agents 4 --retries 3 --task-file $Q/$tag.md > $Q/$tag.run.json 2>&1
    s=$(grep -o 'STATUS: [A-Z-]*' $Q/${tag}_REPORT.md 2>/dev/null | tail -1); echo "$tag $s commits=$(git log --oneline tonghop..$wt | wc -l)" >> $L
    merge1 $wt $(echo $tag | tr -d '-') $((13600+(r%10)*40+off/2))-$((13609+(r%10)*40+off/2))
    [ "$s" = "STATUS: GO-ONLINE" ] && { touch $G/$p; echo "PART_GO $p round=$r" >> $L; return; }
  done; echo "PART_GAVEUP $p" >> $L; }
# gộp ngay những gì vòng 8 đã sửa (A, A2, C)
BR=""; for b in ov8a ov8a2 ov8c; do [ "$(git log --oneline tonghop..$b 2>/dev/null | wc -l)" -gt 0 ] && BR="$BR $b"; done
[ -n "$BR" ] && bash $D/merge_batch.sh OV8AC 12990-12999 $BR >> $C/merge_OV8AC.log 2>&1; echo "MERGED_OV8AC $(git -C $W log --oneline -1)" >> $L
loop A "$SA" 9 & loop A2 "$SA2" 9 & loop C "$SC" 9 &
( until grep -q '"ok":' $Q/OV8-B.run.json 2>/dev/null; do sleep 60; done; s=$(grep -o 'STATUS: [A-Z-]*' $Q/OV8-B_REPORT.md 2>/dev/null | tail -1); echo "OV8-B $s" >> $L
  merge1 ov8b OV8B 12970-12979; if [ "$s" = "STATUS: GO-ONLINE" ]; then touch $G/B; echo "PART_GO B round=8" >> $L; else loop B "$SB" 9; fi ) &
wait
if [ -f $G/A ] && [ -f $G/A2 ] && [ -f $G/B ] && [ -f $G/C ]; then
  node tools/ai/oa_codex_retry.mjs --cwd $W --tag C2-PFIN --timeout-min 75 --max-agents 1 --retries 2 --task-file $C/C2P.md > $C/C2-PFIN.run.json 2>&1
  echo "ALL_GO perf=$(grep -o 'STATUS: [a-z-]*' ${HPW_WORK}/phaseC/DEMO_READY.md 2>/dev/null | tail -1) $(git -C $W log --oneline -1)" >> $L
fi
echo "LOOP_DONE" >> $L
