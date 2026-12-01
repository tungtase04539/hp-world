#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
# 27/10 22h30: chủ dự án "sáng mai phải đạt, bằng mọi cách đáp ứng chất lượng".
# (1) 5 việc SỬA tận gốc song song (FX-*), gộp ngay khi xong; (2) 4 phần chứng nhận tự lặp theo qa/CERT_RULES.md (cổng tự động chỉ phần C);
# (3) cả 4 GO → FINAL-REG trên tonghop cuối (cổng + 1 chuyến PC + 1 nhóm 4 vai) → hiệu năng máy yên → ALL_GO.
cd ${HPW_REPO}
D=${HPW_WORK}/phaseD; L=$D/final_gate.log; C=$D/c2; Q=$D/qa; W=${HPW_WORK}/phaseC/wt; G=$D/partgo; mkdir -p $G; rm -f $G/*
mk() { git worktree add --no-checkout $D/$1 -b $1 tonghop >/dev/null 2>&1; (cd $D/$1 && git sparse-checkout set --no-cone '/*' '!/audit/' && git checkout -q $1); }
merge1() { [ "$(git log --oneline tonghop..$1 2>/dev/null | wc -l)" -gt 0 ] && bash $D/merge_batch.sh $2 $3 $1 >> $C/merge_$2.log 2>&1; git merge-base --is-ancestor $1 tonghop && echo "MERGED_$2" >> $L || echo "MERGE_MISSING_$2" >> $L; }
running() { hpw_sys count --type "bash" --match "$1" | tr -d '\r'; }
RULES=$(cat $Q/CERT_RULES.md)
HDR="MODEL: gpt-6.1-sol (suy luận cao) · BASE: tonghop mới nhất · Luật: CLAUDE.md + KNOWLEDGE.md; không tạo tác tử con; không push/deploy; npm ci BẮT BUỘC; Chrome WebGL qua tools/qa/gpulock.mjs; dọn Compose/Chrome của mình khi xong."
fx() { n=$1; ports=$2; mports=$3; what=$4; wt=fx-${n,,}; tag=FX-$n; mk $wt
  printf '%s\n%s\n%s\n' "$HDR · Worktree $D/$wt (nhánh $wt) · cổng $ports" "VIỆC $tag — SỬA TẬN GỐC: $what
Tái hiện bằng chạy thật trước, tìm nguyên nhân gốc, sửa (mỗi gói 1 commit + test hồi quy), rồi chạy lại đúng kịch bản hỏng cho tới khi đạt ≥2 lần liên tiếp. KHÔNG tắt tính năng, KHÔNG nới ngưỡng, KHÔNG skip test. Báo cáo $Q/${tag}_REPORT.md (nguyên nhân gốc, sửa gì, bằng chứng JSON/ảnh ở $Q/$wt/). Dòng cuối: STATUS: FIXED hoặc STATUS: NOT-FIXED: <lý do>." "Bối cảnh chứng nhận (tham khảo): $RULES" > $Q/$tag.md
  node tools/ai/oa_codex_retry.mjs --cwd $D/$wt --tag $tag --timeout-min 150 --max-agents 4 --retries 3 --task-file $Q/$tag.md > $Q/$tag.run.json 2>&1
  echo "$tag $(grep -o 'STATUS: [A-Z-]*' $Q/${tag}_REPORT.md 2>/dev/null | tail -1) commits=$(git log --oneline tonghop..$wt | wc -l)" >> $L
  merge1 $wt FX$n $mports; }
SA="xem DANH SÁCH phần A trong luật bên dưới (PC online)"; SA2="xem DANH SÁCH phần A2 (điện thoại)"; SB="xem DANH SÁCH phần B (nhiều người)"; SC="xem DANH SÁCH phần C (bản dựng + vận hành + TOÀN BỘ cổng tự động)"
loop() { p=$1; scope=$2; start=$3; lp=${p,,}
  for r in $(seq $start $((start+5))); do
    wt=ov${r}${lp}; tag=OV${r}-$p; case $p in A2) off=20;; B) off=40;; C) off=60;; *) off=0;; esac; base=$((13000+(r%10)*80+off)); mk $wt
    t=$(cat $Q/OV3.md); t=${t//ov3 (nhánh ov3)/$wt (nhánh $wt)}; t=${t//OV3_REPORT.md/${tag}_REPORT.md}; t=${t//phaseD\/qa\/ov3\//phaseD\/qa\/$wt\/}; t=${t//LƯỢT 3/LƯỢT $r}; t=${t//cổng 10920–10949/cổng $base–$((base+19))}
    printf '%s\n%s\n%s\n' "$t" "LƯỢT $r — PHẦN $p. Phạm vi: $scope. LUẬT DƯỚI ĐÂY THAY cho mọi chỉ dẫn mâu thuẫn ở trên (đặc biệt: cổng tự động toàn bộ CHỈ phần C; mục hạ tầng thật / chơi thử của chủ dự án KHÔNG chặn). STATUS chỉ xét DANH SÁCH phần $p. Đọc báo cáo phần $p lượt trước mới nhất (${HPW_WORK}/phaseD/qa/OV*-${p}_REPORT.md) và báo cáo FX-* nếu có — làm ĐÚNG mục còn thiếu. Dòng cuối STATUS: GO-ONLINE hoặc NO-GO-ONLINE: <mục còn lại>." "$RULES" > $Q/$tag.md
    node tools/ai/oa_codex_retry.mjs --cwd $D/$wt --tag $tag --timeout-min 200 --max-agents 4 --retries 3 --task-file $Q/$tag.md > $Q/$tag.run.json 2>&1
    s=$(grep -o 'STATUS: [A-Z-]*' $Q/${tag}_REPORT.md 2>/dev/null | tail -1); echo "$tag $s commits=$(git log --oneline tonghop..$wt | wc -l)" >> $L
    merge1 $wt $(echo $tag | tr -d '-') $((13600+(r%10)*40+off/2))-$((13609+(r%10)*40+off/2))
    [ "$s" = "STATUS: GO-ONLINE" ] && { touch $G/$p; echo "PART_GO $p round=$r" >> $L; return; }
  done; echo "PART_GAVEUP $p" >> $L; }
# việc SỬA không phụ thuộc lượt 8 A/C: chạy ngay
fx GROUP 14000-14019 14300-14309 "nhiệm vụ nhóm trên Compose production trả group_create 503 (G2/GATE-MULTI, xem $Q/OV8-C_REPORT.md và các báo cáo G2-*/OV7-B/OV8-B). Nhiệm vụ nhóm 4 vai phải tạo/nhận/hoàn thành + thưởng + công trạng qua tools/qa/group_e2e trên Compose production." &
fx MALL 14020-14039 14310-14319 "vào phòng nội thất/trung tâm thương mại online trên Compose production dừng ở 'production mall join': snapshot phòng undefined ($Q/OV8-C_REPORT.md). Phòng nội thất chung nhiều người (≥2 client) phải vào/thấy nhau/rời/vào lại kể cả rớt mạng." &
fx ROUTE 14040-14059 14320-14329 "chuyến làm quen trên PC online, điều khiển thật, bị kẹt đường ở story.4.3 ($Q/OV8-A_REPORT.md mục 'Sửa lỗi'). Xác định kẹt do hình va chạm/đường đi của GAME (người chơi thật cũng kẹt → sửa game: va chạm, mũi tên/đường dẫn hướng) hay do bộ lái của bot (sửa planner trong tools/qa). Sau sửa: bot đi trọn MỌI chặng giữa 7 điểm không kẹt trên PC và điện thoại (xuất bảng thời gian từng chặng)." &
fx NET 14060-14079 14330-14339 "cổng tự động 'net' trượt 1/470 (xem $Q/OV8-A_REPORT.md và $Q/ov8a2/gates/net.log). Tìm bài trượt, tìm nguyên nhân (race/thời gian/thứ tự), sửa cho TẤT ĐỊNH (sửa mã nếu lỗi thật, sửa test nếu test phụ thuộc thời gian máy) — chạy cổng net 5 lần liên tiếp đều xanh, kể cả khi máy bận. Đồng thời chạy lại PG full sau sửa SO-1 cho xanh." &
# chờ việc gộp lượt 8 (A, A2, C) đang chạy dở xong, gộp nốt nếu còn thiếu
while [ "$(running 'merge_batch.sh OV8AC')" != "0" ]; do sleep 30; done
BR=""; for b in ov8a ov8a2 ov8c; do [ "$(git log --oneline tonghop..$b 2>/dev/null | wc -l)" -gt 0 ] && BR="$BR $b"; done
[ -n "$BR" ] && bash $D/merge_batch.sh OV8AC2 12980-12989 $BR >> $C/merge_OV8AC.log 2>&1; echo "MERGED_OV8AC $(git -C $W log --oneline -1)" >> $L
fx NOTE 14080-14099 14340-14349 "sau khi tải lại giữa chuyến làm quen, sổ tay/tem/bước chọn cảnh bị mount bất đồng bộ reset (race) — $Q/OV8-A_REPORT.md dòng 'pc-final'. Tiến độ, sổ tay, tem phải đúng ngay sau tải lại, cả PC và điện thoại, cả khi mạng chậm (throttle)." &
loop A "$SA" 9 & loop A2 "$SA2" 9 & loop C "$SC" 9 &
( until grep -q '"ok":' $Q/OV8-B.run.json 2>/dev/null; do sleep 60; done; s=$(grep -o 'STATUS: [A-Z-]*' $Q/OV8-B_REPORT.md 2>/dev/null | tail -1); echo "OV8-B $s" >> $L
  merge1 ov8b OV8B 12970-12979; if [ "$s" = "STATUS: GO-ONLINE" ]; then touch $G/B; echo "PART_GO B round=8" >> $L; else loop B "$SB" 9; fi ) &
wait
if [ -f $G/A ] && [ -f $G/A2 ] && [ -f $G/B ] && [ -f $G/C ]; then
  for k in 1 2; do wt=final-reg$k; tag=FINAL-REG$k; mk $wt
    printf '%s\n%s\n%s\n' "$HDR · Worktree $D/$wt (nhánh $wt) · cổng 14400-14439" "VIỆC $tag — HỒI QUY CUỐI trên tonghop đã gộp mọi phần (4 phần đều đã GO riêng). Chạy: TOÀN BỘ cổng tự động; 1 chuyến làm quen PC online trọn vẹn tới bưu thiếp; 1 nhiệm vụ nhóm 4 vai trọn vẹn + thưởng; quét 0 lỗi 404/JS bản phocang. Hỏng → SỬA tận gốc + chạy lại. Báo cáo $Q/${tag}_REPORT.md, dòng cuối STATUS: GO-ONLINE hoặc NO-GO-ONLINE: <mục>." "$RULES" > $Q/$tag.md
    node tools/ai/oa_codex_retry.mjs --cwd $D/$wt --tag $tag --timeout-min 180 --max-agents 4 --retries 3 --task-file $Q/$tag.md > $Q/$tag.run.json 2>&1
    s=$(grep -o 'STATUS: [A-Z-]*' $Q/${tag}_REPORT.md 2>/dev/null | tail -1); echo "$tag $s" >> $L; merge1 $wt FINALREG$k 14450-14459
    [ "$s" = "STATUS: GO-ONLINE" ] && break; done
  if [ "$s" = "STATUS: GO-ONLINE" ]; then
    node tools/ai/oa_codex_retry.mjs --cwd $W --tag C2-PFIN --timeout-min 75 --max-agents 1 --retries 2 --task-file $C/C2P.md > $C/C2-PFIN.run.json 2>&1
    echo "ALL_GO perf=$(grep -o 'STATUS: [a-z-]*' ${HPW_WORK}/phaseC/DEMO_READY.md 2>/dev/null | tail -1) $(git -C $W log --oneline -1)" >> $L
  fi
fi
echo "LOOP_DONE" >> $L
