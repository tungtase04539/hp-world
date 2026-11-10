#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
# 27/10 18h05: chủ dự án "Chờ chứng nhận đạt hết" — vòng tự động qua đêm: mỗi vòng 3 phần A/B/C SONG SONG (kiểm + SỬA tới khi đạt) → gộp → nếu cả 3 GO thì đo hiệu năng máy yên → ALL_GO; tối đa 5 vòng.
cd ${HPW_REPO}
D=${HPW_WORK}/phaseD; L=$D/final_gate.log; C=$D/c2; Q=$D/qa; W=${HPW_WORK}/phaseC/wt
mk() { git worktree add --no-checkout $D/$1 -b $1 tonghop >/dev/null 2>&1; (cd $D/$1 && git sparse-checkout set --no-cone '/*' '!/audit/' && git checkout -q $1); }
part() { r=$1; p=$2; scope=$3; wt=ov${r}${p,,}; tag=OV${r}-$p; mk $wt
  case $p in A2) off=20;; B) off=40;; C) off=60;; *) off=0;; esac; base=$((12600+r*80+off)); [ "$p" = A2 ] && wt=ov${r}a2
  t=$(cat $Q/OV3.md); t=${t//ov3 (nhánh ov3)/$wt (nhánh $wt)}; t=${t//OV3_REPORT.md/${tag}_REPORT.md}; t=${t//phaseD\/qa\/ov3\//phaseD\/qa\/$wt\/}; t=${t//LƯỢT 3/LƯỢT $r}; t=${t//cổng 10920–10949/cổng $base–$((base+19))}
  printf '%s\n%s\n' "$t" "LƯỢT $r (qua đêm 27→28/10; chủ dự án: CHỈ mở khi chứng nhận ĐẠT HẾT). Phần $p: $scope. QUAN TRỌNG: STATUS của phần này CHỈ xét phạm vi trên — các khu vực khác do phần khác (A, A2, B, C) chứng nhận song song; KHÔNG ghi NO-GO vì thiếu bằng chứng ngoài phạm vi. npm ci BẮT BUỘC. Đọc báo cáo phần $p các lượt trước (phaseD/qa/OV7-${p}_REPORT.md và OV*-${p}_REPORT.md mới nhất) — làm ĐÚNG các mục còn 'chưa đạt/chưa đủ bằng chứng': SỬA nếu là lỗi, và TẠO BẰNG CHỨNG chạy thật (e2e trình duyệt thật, JSON + ảnh) cho từng mục. Không dừng ở 'chưa đủ bằng chứng' — viết harness còn thiếu và chạy tới khi có kết quả rõ. Bài đo thời gian vi mô: chạy lại riêng lúc máy yên trước khi kết luận. Dòng cuối STATUS: GO-ONLINE hoặc NO-GO-ONLINE: <mục còn lại>." > $Q/$tag.md
  node tools/ai/oa_codex_retry.mjs --cwd $D/$wt --tag $tag --timeout-min 180 --max-agents 4 --retries 3 --task-file $Q/$tag.md > $Q/$tag.run.json 2>&1
  echo "$tag $(grep -o 'STATUS: [A-Z-]*' $Q/${tag}_REPORT.md 2>/dev/null | tail -1) commits=$(git log --oneline tonghop..$wt | wc -l)" >> $L; }
SA="chuyến làm quen 7 điểm tới story.6.3 + bưu thiếp trên PC ONLINE — điều khiển thật, không teleport; hành trình người mới"
SA2="điện thoại (touch, 390×844) chuyến làm quen đủ 7 điểm; thiên phú (chọn/học/đổi áp ngay); 4 cách tiêu tiền + vòng quay; nhiệm vụ tuỳ chọn/ngày/tuần; app điện thoại; Trải nghiệm"
SB="nhiều người: nhiệm vụ nhóm 4 vai TRỌN VẸN kèm thưởng + công trạng (tools/qa/group_e2e), trụ sở Hội + phòng nội thất chung kể cả rớt mạng/vào lại, Hội đủ vòng, chat/bạn bè, hàng chờ 101; bài roadprobe phải đạt ngưỡng lúc máy yên (sửa hiệu năng nếu thật sự chậm)"
SC="bản dựng phocang: 0 lỗi 404 + 0 lỗi JS khắp khu/app/nội thất, âm thanh phát thật, nhật ký cảnh báo + trang quản trị, cẩm nang + pháp lý"
for t in OV8-A2 OV8-B; do until grep -q '"ok":' $Q/$t.run.json 2>/dev/null; do sleep 60; done; echo "$t $(grep -o 'STATUS: [A-Z-]*' $Q/${t}_REPORT.md 2>/dev/null | tail -1)" >> $L; done
BR8=""; for p in a a2 b c; do [ "$(git log --oneline tonghop..ov8$p 2>/dev/null | wc -l)" -gt 0 ] && BR8="$BR8 ov8$p"; done
[ -n "$BR8" ] && bash $D/merge_batch.sh OV8 12980-12989 $BR8 >> $C/merge_OV8.log 2>&1
echo "MERGED_OV8 $(git -C $W log --oneline -1)" >> $L
for r in 9 10 11 12 13; do
  part $r A "$SA" & part $r A2 "$SA2" & part $r B "$SB" & part $r C "$SC" & wait
  BRS=""; for p in a a2 b c; do [ "$(git log --oneline tonghop..ov$r$p 2>/dev/null | wc -l)" -gt 0 ] && BRS="$BRS ov$r$p"; done
  [ -n "$BRS" ] && bash $D/merge_batch.sh OV$r $((12900+r*10))-$((12909+r*10)) $BRS >> $C/merge_OV$r.log 2>&1
  echo "MERGED_OV$r $(git -C $W log --oneline -1)" >> $L
  ok=$(grep -c -E "^OV$r-(A|A2|B|C) STATUS: GO-ONLINE" $L)
  if [ "$ok" = "4" ]; then
    node tools/ai/oa_codex_retry.mjs --cwd $W --tag C2-P$r --timeout-min 75 --max-agents 1 --retries 2 --task-file $C/C2P.md > $C/C2-P$r.run.json 2>&1
    echo "ALL_GO round=$r perf=$(grep -o 'STATUS: [a-z-]*' ${HPW_WORK}/phaseC/DEMO_READY.md 2>/dev/null | tail -1) $(git -C $W log --oneline -1)" >> $L
    break
  fi
done
echo "LOOP_DONE" >> $L
