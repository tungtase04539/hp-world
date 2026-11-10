#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
# 28/10 20h: thay ui3_fix2.sh — FIX-INPUT/OUT tự chờ cờ rồi tự kiểm trình duyệt, nên lượt 2 CHỈ chạy cho nhóm chưa GO. (19h30: thay ui3_fix.sh) — tác tử lượt 1 kết thúc NO-GO vì không được mở Chrome khi đang đo (đúng cổng). Lượt 2 = kiểm chứng trên trình duyệt ngay khi đo xong, rồi gộp một lô.
cd ${HPW_REPO}
D=${HPW_WORK}/phaseD; L=$D/final_gate.log; C=$D/c2; U=$D/ui3
inmain() { git merge-base --is-ancestor $1 tonghop 2>/dev/null; }
alive() { hpw_sys count --type "node" --match "oa_codex" --match "--tag $1\s" | tr -d '\r'; }
st() { grep -o 'STATUS: [A-Z-]*' $U/$1_REPORT.md 2>/dev/null | tail -1; }
for t in FIX-INPUT FIX-OUT; do until [ "$(alive $t)" = "0" ]; do sleep 30; done; w=u3-$(echo $t | tr 'A-Z' 'a-z'); echo "$t $(st $t) commits=$(git log --oneline tonghop..$w | wc -l)" >> $L; done
until [ -f $U/PERF_QUIET_DONE ]; do sleep 30; done
echo "UI3_FIX_R2_START $(date +%H:%M)" >> $L
SCOPE="Phân tệp (3 tác tử chạy SONG SONG, không sửa tệp của nhóm khác): FIX-INPUT = js/ui/touch.js, js/ui/hud-pc.js (+ handler GET /v1/economy ở server/src nếu mục 5 cần); FIX-SET = js/ui/platform.js, js/phone/settings4.js, js/ui3/theme.js, js/map2/render.js, phaseD/rel/prod_rollback.ps1; FIX-OUT = js/brand.js, index.html, css/ui3/components.css (+ css màn tải)."
r2() { tag=$1; wt=$2; ports=$3; extra=$4; (cd $D/$wt && git merge --no-edit -q tonghop >/dev/null 2>&1)
  printf '%s\n%s\n%s\n%s\n%s\n%s\n' "MODEL: gpt-6.1-sol (suy luận cao) · BASE: nhánh $wt (đã có bản sửa lượt 1) trên tonghop $(git rev-parse --short tonghop) · Worktree $D/$wt · cổng $ports" \
  "VIỆC $tag-R2: LƯỢT 2 — KIỂM CHỨNG VÀ HOÀN TẤT bản sửa lỗi trước phát hành UI v3. Lượt 1 đã sửa mã + test đơn vị trên nhánh này (đọc ${HPW_WORK}/phaseD/ui3/${tag}_REPORT.md và git log tonghop..HEAD) nhưng CHƯA được chạy trình duyệt vì máy đang đo hiệu năng. GIỜ MÁY ĐÃ RẢNH (PERF_QUIET_DONE đã có) — KHÔNG cần chờ gì nữa. Danh sách mục: ${HPW_WORK}/phaseD/ui3/$tag.findings.json. Làm: npm ci --prefix server và --prefix tools/qa; chạy test liên quan + test mới; kiểm TỪNG mục trong Chrome thật qua tools/qa/gpulock.mjs (cảm ứng nhiều ngón bằng CDP Input.dispatchTouchEvent: giữ một điểm trên cần điều khiển/ga + chạm nút bằng điểm thứ hai, cả bàn phím Enter/Space không kích đúp); ảnh bằng chứng ngày/đêm, PC 1280×720 và cảm ứng 390×844 khi liên quan; diag lite 0 lỗi JS. Sửa mọi lỗi phát hiện, commit, git merge tonghop, chạy lại. Chủ dự án muốn NHANH TỐI ĐA: mục tiêu ≤ 30 phút, không bỏ bước kiểm nào. $extra" \
  "$SCOPE" "$(cat $U/UI3_COMMON.md)" \
  "Cập nhật ${HPW_WORK}/phaseD/ui3/${tag}_REPORT.md: giữ phần lượt 1, thêm mục 'Lượt 2' (từng id → kiểm gì, kết quả, ảnh, test). Dòng cuối: STATUS: GO hoặc STATUS: NO-GO: <mục còn lỗi>." "" > $U/$tag-R2.md
  node tools/ai/oa_codex_retry.mjs --cwd $D/$wt --tag $tag-R2 --timeout-min 90 --max-agents 14 --retries 3 --task-file $U/$tag-R2.md > $U/$tag-R2.run.json 2>&1
  echo "$tag-R2 $(st $tag) commits=$(git log --oneline tonghop..$wt | wc -l)" >> $L; }
RB="RIÊNG mục 4 (phaseD/rel/prod_rollback.ps1, chạy trên PRODUCTION khi quay lui): bản lượt 1 chạy node trên máy chủ nhà với process.env.DB_ADMIN_URL_FILE/DB_CA_FILE — trên host các biến này không chắc có (trong compose DB_CA_FILE là đường dẫn trong container /run/secrets/db_ca.crt), và nó chạy SAU khi đã dừng game: nếu lỗi thì Invoke-Checked ném và quay lui dừng giữa chừng với dịch vụ đã tắt = SẬP. Làm lại theo mẫu prod_common.ps1 dòng 76: chạy bằng Invoke-ProdCompose exec -T game node ... với DB_URL_FILE + DB_CA_FILE của chính container game (vai trò app vốn được UPDATE game.settings) SAU khi dừng cloudflared và TRƯỚC khi dừng game/auth-worker/storage-worker; câu lệnh UPDATE game.settings SET value = value - 'uiTheme' WHERE value ? 'uiTheme' (cột value jsonb); KHÔNG làm hỏng quay lui nếu bước này lỗi: bắt lỗi, Write-Warning rõ ràng rồi đi tiếp. Kiểm SQL trên Postgres thật của bộ test máy chủ (server/test/pg_run.mjs / PGlite) với hàng có và không có uiTheme; test kiểm thứ tự bước trong script. KHÔNG chạy script này với production."
need() { [ "$(st $1)" != "STATUS: GO" ]; }
need FIX-INPUT && r2 FIX-INPUT u3-fix-input 16810-16829 "" &
need FIX-SET && r2 FIX-SET u3-fix-set 16830-16849 "$RB" &
need FIX-OUT && r2 FIX-OUT u3-fix-out 16850-16869 "" &
wait
BRS=""; for t in FIX-INPUT FIX-SET FIX-OUT; do w=u3-$(echo $t | tr 'A-Z' 'a-z'); if [ "$(st $t)" = "STATUS: GO" ] && [ "$(git log --oneline tonghop..$w | wc -l)" -gt 0 ]; then BRS="$BRS $w"; else echo "UI3_FIX_HOLD $t $(st $t)" >> $L; fi; done
echo "UI3_FIX_BATCH start:$BRS" >> $L
[ -n "$BRS" ] && bash $D/merge_batch.sh UI3FIX 15990-15999 $BRS >> $C/merge_UI3FIX.log 2>&1
for b in $BRS; do inmain $b && echo "MERGED_$b" >> $L || echo "MERGE_MISSING_$b" >> $L; done
echo "UI3_FIX_DONE $(git log --oneline -1 tonghop)" >> $L
