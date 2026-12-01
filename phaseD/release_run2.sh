#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
# 26/10 ~09h40: thay release_run.sh — C2-FIX tách 4 việc SONG SONG theo phạm vi + GOLIVE-INFRA → gộp chung (kèm d-opsdrill, sec2, qa-mobile) → C2-P → PIPE_DONE
cd ${HPW_REPO}
D=${HPW_WORK}/phaseD; L=$D/final_gate.log; W=${HPW_WORK}/phaseC/wt; C=$D/c2
mk() { git worktree add --no-checkout $D/$1 -b $1 tonghop >/dev/null 2>&1; (cd $D/$1 && git sparse-checkout set --no-cone '/*' '!/audit/' && git checkout -q $1); }
busyM() { hpw_sys count --type "node" --match "oa_codex\.mjs" --match "--tag M-" | tr -d '\r'; }
until git merge-base --is-ancestor c2a tonghop && git merge-base --is-ancestor c2b tonghop && git merge-base --is-ancestor c2c tonghop && [ "$(busyM)" = "0" ] && [ ! -d $D/.merge.lock ]; do sleep 30; done
grep -q MERGED_C2ABC $L || echo "MERGED_C2ABC $(git -C $W log --oneline -1)" >> $L
f() { wt=$1; tag=$2; ports=$3; scope=$4
  sed -e "s#__WT__#$wt#g" -e "s#__TAG__#$tag#g" -e "s#__PORTS__#$ports#g" -e "s#__SCOPE__#$scope#" $C/FIXP.md > $C/$tag.task.md
  mk $wt; node tools/ai/oa_codex_retry.mjs --cwd $D/$wt --tag $tag --timeout-min 240 --max-agents 4 --retries 3 --task-file $C/$tag.task.md > $C/$tag.run.json 2>&1
  echo "FIX_BUILT $tag $(grep -o '"ok":[a-z]*' $C/$tag.run.json | tail -1) commits=$(git log --oneline tonghop..$wt | wc -l)" >> $L; }
f fix-story FIX-STORY 10840-10859 "TRUYỆN + NHẬP MÔN CHƠI ĐƯỢC LIỀN MẠCH: truyện V2 bản ONLINE không tiến sau mở truyện ở story.1.1 (QA-PC), thẻ ngồi sau xe #rideCard không hiện (rideAsk), tàn dư nhập môn 58 bước cũ (moto-ride, keys) phải gỡ/tắt hẳn vì nhập môn đã gộp vào chương 1, thời lượng truyện (đo lại, mục tiêu ~26–32 phút; không đổi câu chữ), mọi mục C2-A về truyện/nhập môn/giao thông. Đi trọn 6 chương ONLINE + SOLO bằng e2e tới story.6.3." &
f fix-build FIX-BUILD 10860-10879 "DỰNG BẢN ONLINE + TÀI SẢN: guard js/demo_content_online.js chặn vì 10 chuỗi nguồn Google — THAY bằng chữ tự viết hoặc gỡ (không thêm vào danh sách acknowledged), assets_lite/horizon/-2_2.bin.gz 404 và mọi thiếu tài sản lite, check_assets, buildPages online + solo cho haiphong3d và phocang.app (không deploy), mục C2-C về quyền tài sản/nguồn." &
f fix-server FIX-SERVER 10880-10899 "MÁY CHỦ: mọi mục máy chủ/retention/race còn mở trong C2-B (trừ việc của chủ dự án), giới hạn tốc độ, xoá tài khoản, outbox, quota; chạy lại npm test máy chủ + tests/net đầy đủ." &
f fix-content FIX-CONTENT 10900-10919 "NỘI DUNG & GIAO DIỆN: mục C2-C về tuổi 16+/chữ EN/nội dung, lỗi giao diện từ QA-MOBILE (chữ tràn/che, nút cảm ứng, màn ngang), cẩm nang + trang pháp lý khớp tính năng đã gộp. KHÔNG sửa câu chữ truyện chính (bản chốt)." &
( mk d-golive; node tools/ai/oa_codex_retry.mjs --cwd $D/d-golive --tag GOLIVE-INFRA --timeout-min 180 --max-agents 4 --retries 3 --task-file $D/rel/GOLIVE_INFRA.md > $D/rel/GOLIVE-INFRA.run.json 2>&1
  echo "GOLIVE_BUILT $(grep -o '"ok":[a-z]*' $D/rel/GOLIVE-INFRA.run.json | tail -1)" >> $L ) &
wait
BRS=""; for b in fix-story fix-build fix-server fix-content d-golive d-opsdrill sec2 qa-mobile; do [ "$(git log --oneline tonghop..$b 2>/dev/null | wc -l)" -gt 0 ] && BRS="$BRS $b"; done
[ -n "$BRS" ] && bash $D/merge_batch.sh FIXGO 10690-10699 $BRS >> $C/merge_fixgo.log 2>&1
for b in $BRS; do git merge-base --is-ancestor $b tonghop || echo "FIXGO_MISSING $b" >> $L; done
echo "MERGED_FIXGO $(git -C $W log --oneline -1)" >> $L
HPW_NO_CX=1 node tools/ai/oa_codex_retry.mjs --cwd $W --tag C2-P --timeout-min 600 --max-agents 1 --retries 3 --task-file $C/C2P.md > $C/C2-P.run.json 2>&1
echo "C2_DONE $(grep -o 'STATUS: [a-z-]*' ${HPW_WORK}/phaseC/DEMO_READY.md 2>/dev/null | tail -1)" >> $L
echo PIPE_DONE >> $L
