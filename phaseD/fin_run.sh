#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
# 27/10 9h10: HOI-NO-GO (thiếu nội thất trụ sở, chia bảng/nhánh giao đấu, giải tán) + CONTENT-NO-GO (asset 404) → 4 việc FIN song song → gộp → FIN_MERGED
cd ${HPW_REPO}
D=${HPW_WORK}/phaseD; L=$D/final_gate.log; Q=$D/qa
mk() { git worktree add --no-checkout $D/$1 -b $1 tonghop >/dev/null 2>&1; (cd $D/$1 && git sparse-checkout set --no-cone '/*' '!/audit/' && git checkout -q $1); }
f() { t=$(cat $Q/FIN.md); t=${t//__WT__/$1}; t=${t//__TAG__/$2}; t=${t//__PORTS__/$3}; t=${t//__SCOPE__/$4}; printf '%s\n' "$t" > $Q/$2.task.md; mk $1
  node tools/ai/oa_codex_retry.mjs --cwd $D/$1 --tag $2 --timeout-min 180 --max-agents 4 --retries 3 --task-file $Q/$2.task.md > $Q/$2.run.json 2>&1
  echo "FIN_BUILT $2 $(grep -o 'STATUS: [A-Z-]*' $Q/$2_REPORT.md 2>/dev/null | tail -1) commits=$(git log --oneline tonghop..$1 | wc -l)" >> $L; }
f fin-hq FIN-HQ 12320-12339 "NỘI THẤT TRỤ SỞ HỘI: Hội có trụ sở vào được (dùng khung INTERIOR có sẵn — phòng riêng của Hội, quyền vào theo thành viên/khách mời), bố trí + trang trí theo cấp Hội (cấp 1–10 mở dần), bảng tin Hội, chỗ tụ họp; nhiều thành viên cùng phòng thấy nhau; lưu bền." &
f fin-bracket FIN-BRACKET 12340-12359 "GIAO ĐẤU HỘI CHIA BẢNG/NHÁNH: đăng ký giải Hội, chia bảng theo tầm (Tân binh/Thạo nghề/Cao thủ như thiên phú §7), xếp nhánh loại trực tiếp/vòng tròn, lịch thi, ghi kết quả từ trận thật (cờ/đá cầu/tiếp sức…), tiến nhánh, trao thưởng trang trí/công trạng đúng trần; UI xem nhánh trên PC + điện thoại." &
f fin-disband FIN-DISBAND 12360-12379 "VÒNG ĐỜI HỘI: lệnh giải tán Hội (chỉ chủ Hội, xác nhận 2 bước, thời gian chờ ngắn, xử lý quỹ/kho/trụ sở/giải đang chạy/thành viên đang online), chuyển chủ Hội, rời Hội, đuổi thành viên; nhật ký Hội; không mất dữ liệu người khác; test đua/retry." &
f fin-assets FIN-ASSETS 12380-12399 "TÀI NGUYÊN 404: tìm MỌI tệp 404 khi chạy bản dựng phát hành (buildPages site phocang + haiphong3d; quét toàn bộ tham chiếu asset trong js/content/index; chạy trình duyệt đi khắp các khu + mở mọi app/nội thất, ghi network 404), sửa tận gốc (đường dẫn, manifest, assets_lite thiếu, ASSETS_SHA, gói âm thanh), node tools/check_assets.mjs đạt, 0 lỗi 404 trên cả hai site." &
wait
BRS=""; for b in fin-hq fin-bracket fin-disband fin-assets; do [ "$(git log --oneline tonghop..$b 2>/dev/null | wc -l)" -gt 0 ] && BRS="$BRS $b"; done
[ -n "$BRS" ] && bash $D/merge_batch.sh FIN 12400-12409 $BRS >> $D/c2/merge_FIN.log 2>&1
for b in $BRS; do git merge-base --is-ancestor $b tonghop || echo "FIN_MISSING $b" >> $L; done
echo "FIN_MERGED $(git -C ${HPW_WORK}/phaseC/wt log --oneline -1)" >> $L
