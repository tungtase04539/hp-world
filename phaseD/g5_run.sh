#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
# 26/10 ~22h20: chủ dự án "dùng nguồn local 9router mạnh lên" — nhiệm vụ nhóm chia 4 việc SONG SONG (suy luận cao) → G5-INT ghép + e2e 4 trình duyệt (tối đa 3 lượt sửa) → soát/sửa → gộp → G5.done
cd ${HPW_REPO}
D=${HPW_WORK}/phaseD; L=$D/final_gate.log; C=$D/c2; W=${HPW_WORK}/phaseC/wt
mk() { git worktree add --no-checkout $D/$1 -b $1 g4-group >/dev/null 2>&1; (cd $D/$1 && git sparse-checkout set --no-cone '/*' '!/audit/' && git checkout -q $1); }
g() { t=$(cat $C/G5.md); t=${t//__WT__/$1}; t=${t//__TAG__/$2}; t=${t//__PORTS__/$3}; t=${t//__SCOPE__/$4}; printf '%s\n' "$t" > $C/$2.task.md; mk $1
  node tools/ai/oa_codex_retry.mjs --cwd $D/$1 --tag $2 --timeout-min 240 --max-agents 4 --retries 3 --task-file $C/$2.task.md > $C/$2.run.json 2>&1
  echo "G5_BUILT $2 $(grep -o '"ok":[a-z]*' $C/$2.run.json | tail -1) commits=$(git log --oneline g4-group..$1 | wc -l)" >> $L; }
g g5-auth G5-AUTH 11920-11939 "AUTHORITY: triển khai production authority.step/completion cho MỌI loại chặng của cả 4 nhiệm vụ nhóm (vị trí STATE + epoch, checkpoint, nấu/timing, giao hàng xe, cue biểu diễn, ảnh D4, manh mối…) bằng dịch vụ gốc của máy chủ; mỗi vai do đúng người giữ vai; idempotent reqId; quá hạn/thoát giữa chừng theo spec. Test đơn vị + tích hợp PGlite: ca trung thực, ca gian lận (làm hộ vai, giả vị trí, replay), đua." &
g g5-inv G5-INV 11940-11959 "INVENTORY: inventory.reserve/consume/release trên kho thật trong transaction, khoá theo thứ tự UUID tài khoản, hoàn phần chưa dùng khi huỷ/quá hạn, không nhân đồ khi retry/hai tab/hai tiến trình; rà migration 201 (chưa áp production). Test PGlite + PG17 (Compose) cho đua và rollback." &
g g5-xp G5-XP 11960-11979 "XP & THƯỞNG: CORE verifyFact xử lý talent_group; nối adapter phân đoạn XP (loại khoảng AFK) cho phút chơi nhóm; thưởng chơi chung theo số người (+20/35/50%), cùng Hội +25%, đủ vai +25%, trần +100%; công trạng/điểm Hội đúng trần; đúng một lần qua retry/restart (outbox). Test đầy đủ." &
g g5-e2e G5-E2E 11980-11999 "E2E HARNESS: viết bộ chạy chấp nhận tools/qa/group_e2e (Compose production-like NODE_ENV=production + CAPACITY=100 + 4 trình duyệt thật qua gpulock + .sh): đăng nhập 4 người → kết bạn/nhóm → group_create 200 → mỗi người nhận đúng vai → làm hết chặng ≥1 nhiệm vụ (tham số hoá cả 4) → nhận thưởng + công trạng đúng một lần → tải lại/restart giữ kết quả; xuất JSON + ảnh. Chạy thử trên nhánh này (có thể đỏ ở bước chưa làm — ghi rõ bước nào)." &
wait
git worktree add --no-checkout $D/g5-int -b g5-int g4-group >/dev/null 2>&1; (cd $D/g5-int && git sparse-checkout set --no-cone '/*' '!/audit/' && git checkout -q g5-int)
cat > $C/G5-INT.task.md <<'EOT'
MODEL: gpt-6.1-sol (suy luận cao) · Worktree ${HPW_WORK}/phaseD/g5-int (nhánh g5-int từ g4-group) · cổng 12000–12019
VIỆC G5-INT: GHÉP + CHỨNG MINH NHIỆM VỤ NHÓM CHẠY THẬT. `npm ci --prefix server` + `npm ci --prefix tools/qa` TRƯỚC (bắt buộc). git merge lần lượt g5-auth, g5-inv, g5-xp, g5-e2e (giải xung đột theo hợp đồng production.js + TALENT_API),
rồi chạy tools/qa/group_e2e (Compose production-like + 4 trình duyệt) — LẶP sửa → chạy lại tới khi XANH: group_create 200, đủ vai, xong ≥1 nhiệm vụ (tốt nhất cả 4), thưởng + công trạng đúng một lần, restart giữ kết quả;
npm test máy chủ (chỉ SO-9) + tests/net + test talent xanh. Đọc báo cáo phaseD/c2/G5-*_REPORT.md. Mỗi gói 1 commit + KNOWLEDGE §10. Báo cáo ${HPW_WORK}/phaseD/c2/G5-INT_REPORT.md
(dòng cuối "STATUS: GROUP-GO" kèm đường dẫn JSON/ảnh e2e xanh, hoặc "STATUS: GROUP-NO-GO: <bước đỏ + lý do>"). Luật: CLAUDE.md + KNOWLEDGE.md; không tạo tác tử con; không push/deploy; tự tắt server/Chrome/Compose. Trả lời ngắn.
EOT
for a in 1 2 3; do
  node tools/ai/oa_codex_retry.mjs --cwd $D/g5-int --tag G5-INT-$a --timeout-min 240 --max-agents 4 --retries 2 --task-file $C/G5-INT.task.md > $C/G5-INT-$a.run.json 2>&1
  s=$(grep -o 'STATUS: GROUP-[A-Z-]*' $C/G5-INT_REPORT.md 2>/dev/null | tail -1); echo "G5_INT_$a $s" >> $L
  [ "$s" = "STATUS: GROUP-GO" ] && break
done
bash $D/review_fix.sh g5-int G5INT c2/G5-INT.task.md $C/G5-INT_REPORT.md gpt-6.1-sol gpt-6.1-sol 12000-12019
until grep -q -E "^C2P2|NIGHT_DONE" $L 2>/dev/null; do sleep 60; done
bash $D/merge_batch.sh G5GROUP 12020-12029 g5-int >> $C/merge_G5GROUP.log 2>&1
git merge-base --is-ancestor g5-int tonghop && { echo "MERGED_G5GROUP $(git -C $W log --oneline -1)" >> $L; touch $D/G5.done; } || echo "MERGE_MISSING_G5GROUP" >> $L
