#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
# 28/10 20h15: ui3_final.sh (thay ui3_fix3.sh) — đo xong lúc 20:12 (32/32 ô; hồi quy: màn Bản đồ điện thoại igpu-t1/t2).
# Lượt 2 FIX-INPUT/FIX-SET chạy NGAY; FIX-OUT tự kiểm (lượt 2 chỉ khi chưa GO); UI3-PERF-MAP sửa hồi quy Bản đồ song song;
# gộp 1 lô; rồi đo lại ô map trên tonghop khi máy yên.
cd ${HPW_REPO}
D=${HPW_WORK}/phaseD; L=$D/final_gate.log; C=$D/c2; U=$D/ui3
inmain() { git merge-base --is-ancestor $1 tonghop 2>/dev/null; }
st() { grep -o 'STATUS: [A-Z-]*' $U/$1_REPORT.md 2>/dev/null | tail -1; }
alive() { hpw_sys count --type "node" --match "oa_codex" --match "--tag $1\s" | tr -d '\r'; }
echo "UI3_FINAL_START $(date +%H:%M)" >> $L
SCOPE="Phân tệp (4 tác tử chạy SONG SONG, không sửa tệp của nhóm khác): FIX-INPUT = js/ui/touch.js, js/ui/hud-pc.js, js/map2/index.js (chỉ phần nhãn rẽ của mục 16); FIX-SET = js/ui/platform.js, js/phone/settings4.js, js/ui3/theme.js, js/map2/render.js (chỉ phần cache bảng màu của mục 14), phaseD/rel/prod_rollback.ps1; FIX-OUT = js/brand.js, index.html, css/ui3/components.css (+ css màn tải); UI3-PERF-MAP = hiệu năng màn Bản đồ trong điện thoại (mã/CSS Bản đồ điện thoại và phần còn lại của js/map2/)."
r2() { tag=$1; wt=$2; ports=$3; extra=$4; (cd $D/$wt && git merge --no-edit -q tonghop >/dev/null 2>&1)
  printf '%s\n%s\n%s\n%s\n%s\n' "MODEL: gpt-6.1-sol (suy luận cao) · BASE: nhánh $wt (đã có bản sửa lượt 1) trên tonghop $(git rev-parse --short tonghop) · Worktree $D/$wt · cổng $ports" \
  "VIỆC $tag-R2: LƯỢT 2 — KIỂM CHỨNG VÀ HOÀN TẤT bản sửa lỗi trước phát hành UI v3. Lượt 1 đã sửa mã + test đơn vị trên nhánh này (đọc ${HPW_WORK}/phaseD/ui3/${tag}_REPORT.md và git log tonghop..HEAD) nhưng CHƯA được chạy trình duyệt vì máy đang đo hiệu năng. GIỜ ĐÃ ĐO XONG (PERF_QUIET_DONE đã có) — KHÔNG chờ gì nữa; vài tác tử khác cũng đang kiểm trình duyệt song song qua gpulock. Danh sách mục: ${HPW_WORK}/phaseD/ui3/$tag.findings.json. Làm: npm ci --prefix server và --prefix tools/qa; chạy test liên quan + test mới; kiểm TỪNG mục trong Chrome thật qua tools/qa/gpulock.mjs (cảm ứng nhiều ngón bằng CDP Input.dispatchTouchEvent: giữ một điểm trên cần điều khiển/ga + chạm nút bằng điểm thứ hai; bàn phím Enter/Space không kích đúp); ảnh bằng chứng ngày/đêm, PC 1280×720 và cảm ứng 390×844 khi liên quan; diag lite 0 lỗi JS. Sửa mọi lỗi phát hiện, commit, git merge tonghop, chạy lại. Chủ dự án muốn NHANH TỐI ĐA: mục tiêu ≤ 30 phút, không bỏ bước kiểm nào. $extra" \
  "$SCOPE" "$(cat $U/UI3_COMMON.md)" \
  "Cập nhật ${HPW_WORK}/phaseD/ui3/${tag}_REPORT.md: giữ phần lượt 1, thêm mục 'Lượt 2' (từng id → kiểm gì, kết quả, ảnh, test). Dòng cuối: STATUS: GO hoặc STATUS: NO-GO: <mục còn lỗi>." > $U/$tag-R2.md
  node tools/ai/oa_codex_retry.mjs --cwd $D/$wt --tag $tag-R2 --timeout-min 90 --max-agents 14 --retries 3 --task-file $U/$tag-R2.md > $U/$tag-R2.run.json 2>&1
  echo "$tag-R2 $(st $tag) commits=$(git log --oneline tonghop..$wt | wc -l)" >> $L; }
RB="RIÊNG mục 4 (phaseD/rel/prod_rollback.ps1, chạy trên PRODUCTION khi quay lui): bản lượt 1 chạy node trên máy chủ nhà với process.env.DB_ADMIN_URL_FILE/DB_CA_FILE — trên host các biến này không chắc có (trong compose DB_CA_FILE là đường dẫn trong container /run/secrets/db_ca.crt), và nó chạy SAU khi đã dừng game: nếu lỗi thì Invoke-Checked ném và quay lui dừng giữa chừng với dịch vụ đã tắt = SẬP. Làm lại theo mẫu prod_common.ps1 dòng 76: chạy bằng Invoke-ProdCompose exec -T game node ... với DB_URL_FILE + DB_CA_FILE của chính container game (vai trò app vốn được UPDATE game.settings) SAU khi dừng cloudflared và TRƯỚC khi dừng game/auth-worker/storage-worker; câu lệnh UPDATE game.settings SET value = value - 'uiTheme' WHERE value ? 'uiTheme' (cột value jsonb); KHÔNG làm hỏng quay lui nếu bước này lỗi: bắt lỗi, Write-Warning rõ ràng rồi đi tiếp. Kiểm SQL trên Postgres thật của bộ test máy chủ (server/test/pg_run.mjs / PGlite) với hàng có và không có uiTheme; test kiểm thứ tự bước trong script. KHÔNG chạy script này với production."
MAPTASK="VIỆC UI3-PERF-MAP: SỬA HỒI QUY HIỆU NĂNG màn Bản đồ trong điện thoại. Số đo A/B 5 cặp xen kẽ (mốc c99e4390 vs UI v3, bộ đo tools/qa/ui3_perf_ab.mjs; báo cáo ${HPW_WORK}/phaseD/ui3/UI3-PERF_REPORT_FULL.md, dữ liệu ${HPW_WORK}/phaseD/ui3/ui3-perf/final/): ô map chậm ở igpu-t1 (p95 18,66→22,64 ms, CI95 Δ [3,0; 5,0]) và igpu-t2 (19,24→22,92 ms); đồng thời Layout/s 7,6→16,4 và 11→27,5, RecalcStyle ms/s 11→53 và 15→73 (dgpu-t3 tương tự). Các ô khác trong nhiễu. Tìm NGUYÊN NHÂN GỐC (CPU profile / Performance trace trong Chrome thật qua gpulock: đọc bố cục mỗi khung — ghi rồi đọc clientWidth/getBoundingClientRect, re-render DOM theo nhịp, animation CSS trên cây lớn, backdrop-filter/bóng trên lớp phủ bản đồ, invalidation style toàn cây) và TỐI ƯU mà KHÔNG đổi hình ảnh đã duyệt (so ảnh trước/sau ngày + đêm). Tự kiểm bằng SỐ ĐẾM Layout/RecalcStyle mỗi giây và thời lượng recalc (CDP Performance.getMetrics) trước/sau — ít nhạy nhiễu; KHÔNG chạy phép đo A/B 5 cặp (Claude chạy khi máy yên sau khi gộp). Máy có 2–3 tác tử khác đang kiểm trình duyệt song song. Commit kèm test node --test chặn tái phát (ví dụ: không đọc bố cục trong vòng cập nhật; giới hạn số lần ghi DOM mỗi khung). Không sửa tệp nhóm khác ngoài phạm vi bản đồ. Trước khi kết thúc: git merge tonghop u3-fix-set u3-fix-input rồi chạy lại test. Chủ dự án muốn NHANH TỐI ĐA: mục tiêu ≤ 40 phút."
pmap() { git branch u3-perf-map tonghop 2>/dev/null; git worktree add --no-checkout $D/u3-perf-map u3-perf-map >/dev/null 2>&1
  (cd $D/u3-perf-map && git sparse-checkout set --no-cone '/*' '!/audit/' && git checkout -q u3-perf-map && git merge --no-edit -q u3-fix-set u3-fix-input >/dev/null 2>&1)
  printf '%s\n%s\n%s\n%s\n%s\n' "MODEL: gpt-6.1-sol (suy luận cao) · BASE: tonghop + bản sửa lượt 1 của u3-fix-set và u3-fix-input · Worktree $D/u3-perf-map (nhánh u3-perf-map) · cổng 15960-15979" "$MAPTASK" "$SCOPE" "$(cat $U/UI3_COMMON.md)" \
  "Báo cáo ${HPW_WORK}/phaseD/ui3/UI3-PERF-MAP_REPORT.md: nguyên nhân, sửa gì, số đếm trước/sau, ảnh so sánh. Dòng cuối: STATUS: GO hoặc STATUS: NO-GO: <lý do>." > $U/UI3-PERF-MAP.md
  node tools/ai/oa_codex_retry.mjs --cwd $D/u3-perf-map --tag UI3-PERF-MAP --timeout-min 90 --max-agents 14 --retries 3 --task-file $U/UI3-PERF-MAP.md > $U/UI3-PERF-MAP.run.json 2>&1
  echo "UI3-PERF-MAP $(st UI3-PERF-MAP) commits=$(git log --oneline tonghop..u3-perf-map | wc -l)" >> $L; }
out() { until [ "$(alive FIX-OUT)" = "0" ]; do sleep 30; done; echo "FIX-OUT $(st FIX-OUT) commits=$(git log --oneline tonghop..u3-fix-out | wc -l)" >> $L
  [ "$(st FIX-OUT)" = "STATUS: GO" ] || r2 FIX-OUT u3-fix-out 16850-16869 ""; }
r2 FIX-INPUT u3-fix-input 16810-16829 "" &
r2 FIX-SET u3-fix-set 16830-16849 "$RB" &
out &
pmap &
wait
BRS=""; for p in FIX-INPUT:u3-fix-input FIX-SET:u3-fix-set FIX-OUT:u3-fix-out UI3-PERF-MAP:u3-perf-map; do t=${p%%:*}; w=${p#*:}
  if [ "$(st $t)" = "STATUS: GO" ] && [ "$(git log --oneline tonghop..$w | wc -l)" -gt 0 ]; then BRS="$BRS $w"; else echo "UI3_FIX_HOLD $t $(st $t)" >> $L; fi; done
echo "UI3_FIX_BATCH start:$BRS" >> $L
[ -n "$BRS" ] && bash $D/merge_batch.sh UI3FIX 15990-15999 $BRS >> $C/merge_UI3FIX.log 2>&1
for b in $BRS; do inmain $b && echo "MERGED_$b" >> $L || echo "MERGE_MISSING_$b" >> $L; done
echo "UI3_FIX_DONE $(git log --oneline -1 tonghop)" >> $L
# đo lại ô map trên tonghop đã gộp, máy yên (không còn tác tử)
O2=$U/ui3-perf/mapfix; mkdir -p $O2; [ -d $O2/baseline-c99e4390 ] || mv $U/ui3-perf/final/baseline-c99e4390 $O2/
cd ${HPW_WORK}/phaseC/wt
for ln in igpu-t1 igpu-t2 dgpu-t3; do node tools/qa/ui3_perf_ab.mjs --lane $ln --only map --out $O2 > $O2/$ln.log 2>&1; done
node tools/qa/ui3_perf_ab.mjs --report --out $O2 > $O2/report.log 2>&1; cp $U/ui3-perf/UI3-PERF_REPORT.md $U/UI3-PERF_REPORT_MAP.md
echo "UI3_MAP_MEASURED $(date +%H:%M) $(grep -o 'Hồi quy còn lại:.*' $U/UI3-PERF_REPORT_MAP.md | head -1)" >> $L
