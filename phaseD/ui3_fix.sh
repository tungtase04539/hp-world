#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
# 28/10 19h: sửa lỗi trước phát hành UI v3 từ rà soát độc lập (PRESHIP_REVIEW.json: 3 major + 14 minor đã kiểm chứng) — 3 tác tử song song theo nhóm tệp rời nhau,
# rồi gộp một lô SAU khi đo hiệu năng xong (PERF_QUIET_DONE) để bộ test không làm nhiễu số đo.
cd ${HPW_REPO}
D=${HPW_WORK}/phaseD; L=$D/final_gate.log; C=$D/c2; U=$D/ui3
inmain() { git merge-base --is-ancestor $1 tonghop 2>/dev/null; }
mkb() { wt=$1; git worktree add --no-checkout $D/$wt -b $wt tonghop >/dev/null 2>&1; (cd $D/$wt && git sparse-checkout set --no-cone '/*' '!/audit/' && git checkout -q $wt); }
SCOPE="Phân tệp (3 tác tử chạy SONG SONG, không sửa tệp của nhóm khác): FIX-INPUT = js/ui/touch.js, js/ui/hud-pc.js (+ handler GET /v1/economy ở server/src nếu mục 5 cần); FIX-SET = js/ui/platform.js, js/phone/settings4.js, js/ui3/theme.js, js/map2/render.js; FIX-OUT = js/brand.js, index.html, css/ui3/components.css (+ css màn tải). Test mới của nhóm mình đặt tên tests/**/preship_<nhóm>*.test.mjs."
QUIET="MÁY ĐANG ĐO HIỆU NĂNG GPU (số đo phát hành): cho tới khi tệp ${HPW_WORK}/phaseD/ui3/PERF_QUIET_DONE tồn tại, CHỈ được đọc mã, sửa mã, viết test và chạy node --test trên tệp test đơn vị cụ thể không mở trình duyệt. KHÔNG mở Chrome, diag, build_pages, npm test máy chủ, npm ci cho tới lúc đó (chờ bằng vòng lặp: until [ -f .../PERF_QUIET_DONE ]; do sleep 60; done). Sau đó: npm ci --prefix server + tools/qa, chạy test liên quan, kiểm trong Chrome thật qua tools/qa/gpulock.mjs (ảnh bằng chứng ngày/đêm; PC 1280×720 và cảm ứng 390×844 khi liên quan), diag lite 0 lỗi JS."
runfix() { tag=$1; wt=$2; ports=$3; mkb $wt
  printf '%s\n%s\n%s\n%s\n%s\n%s\n' "MODEL: gpt-6.1-sol (suy luận cao) · BASE: tonghop $(git rev-parse --short tonghop) (đã có toàn bộ UI v3, chuẩn bị phát hành) · Worktree $D/$wt (nhánh $wt) · cổng $ports" \
  "VIỆC $tag: SỬA LỖI TRƯỚC PHÁT HÀNH UI v3. Danh sách lỗi đã được một tác tử phản biện độc lập kiểm chứng (JSON có id, file:line, bằng chứng, ảnh hưởng, cách sửa gợi ý): ${HPW_WORK}/phaseD/ui3/$tag.findings.json. Sửa TẤT CẢ các mục, đúng gốc rễ, bằng cách nhỏ nhất đúng; trước khi sửa tự xác nhận từng mục ở mã thật (mục nào sai thì ghi rõ lý do, không sửa bừa). Không đổi giao diện đã duyệt (màu, bố cục, chữ) ngoài đúng chỗ lỗi. Mỗi mục có test hồi quy node --test chứng minh lỗi cũ và bản sửa; cảm ứng nhiều ngón kiểm bằng CDP Input.dispatchTouchEvent trong Chrome thật (giữ một điểm trên cần điều khiển/ga + chạm nút bằng điểm thứ hai). Trước khi kết thúc: git merge tonghop rồi chạy lại test liên quan." \
  "$SCOPE" "$QUIET" "$(cat $U/UI3_COMMON.md)" \
  "Báo cáo ${HPW_WORK}/phaseD/ui3/${tag}_REPORT.md: từng mục (id) → đã xác nhận gì, sửa gì, tệp, test, bằng chứng. Dòng cuối: STATUS: GO hoặc STATUS: NO-GO: <mục chưa sửa>." > $U/$tag.md
  node tools/ai/oa_codex_retry.mjs --cwd $D/$wt --tag $tag --timeout-min 150 --max-agents 14 --retries 3 --task-file $U/$tag.md > $U/$tag.run.json 2>&1
  s=$(grep -o 'STATUS: [A-Z-]*' $U/${tag}_REPORT.md 2>/dev/null | tail -1); echo "$tag $s commits=$(git log --oneline tonghop..$wt | wc -l)" >> $L; }
echo "UI3_FIX_START $(date +%H:%M) base=$(git rev-parse --short tonghop)" >> $L
runfix FIX-INPUT u3-fix-input 16810-16829 & runfix FIX-SET u3-fix-set 16830-16849 & runfix FIX-OUT u3-fix-out 16850-16869 &
wait
until [ -f $U/PERF_QUIET_DONE ]; do sleep 60; done
BRS=""; for b in u3-fix-input u3-fix-set u3-fix-out; do [ "$(git log --oneline tonghop..$b | wc -l)" -gt 0 ] && BRS="$BRS $b"; done
echo "UI3_FIX_BATCH start:$BRS" >> $L
[ -n "$BRS" ] && bash $D/merge_batch.sh UI3FIX 15990-15999 $BRS >> $C/merge_UI3FIX.log 2>&1
for b in $BRS; do inmain $b && echo "MERGED_$b" >> $L || echo "MERGE_MISSING_$b" >> $L; done
echo "UI3_FIX_DONE $(git log --oneline -1 tonghop)" >> $L
