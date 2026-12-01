#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
# 26/10 ~17h50: chủ dự án "Lùi sang tối mai" nếu chưa đạt HẾT ⇒ KHÔNG tắt tính năng; sửa liên tục qua đêm:
# chờ 5 việc G2 (đang chạy) → gộp → OV3 (kiểm + SỬA) → gộp → DEMO16 (16 quyết định demo: kiểm + sửa) → gộp → OV4 (kiểm + sửa) → gộp → C2-P đo hiệu năng máy yên → OV5 chốt → NIGHT_DONE
cd ${HPW_REPO}
D=${HPW_WORK}/phaseD; L=$D/final_gate.log; W=${HPW_WORK}/phaseC/wt; C=$D/c2; Q=$D/qa
mk() { git worktree add --no-checkout $D/$1 -b $1 tonghop >/dev/null 2>&1; (cd $D/$1 && git sparse-checkout set --no-cone '/*' '!/audit/' && git checkout -q $1); }
merge1() { [ "$(git log --oneline tonghop..$2 2>/dev/null | wc -l)" -gt 0 ] && bash $D/merge_batch.sh $1 $3 $2 >> $C/merge_$1.log 2>&1; git merge-base --is-ancestor $2 tonghop && echo "MERGED_$1 $(git -C $W log --oneline -1)" >> $L || echo "MERGE_MISSING_$1" >> $L; }
for t in G2-GROUP G2-TOUR G2-PLACES G2-VOICE G2-TRAFFIC; do until grep -q '"ok":' $C/$t.run.json 2>/dev/null; do sleep 60; done; echo "GATE2_BUILT $t $(grep -o '"ok":[a-z]*' $C/$t.run.json | tail -1)" >> $L; done
BRS=""; for b in g2-group g2-tour g2-places g2-voice g2-traffic; do [ "$(git log --oneline tonghop..$b 2>/dev/null | wc -l)" -gt 0 ] && BRS="$BRS $b"; done
[ -n "$BRS" ] && bash $D/merge_batch.sh GATES2 11700-11709 $BRS >> $C/merge_gates2.log 2>&1
echo "MERGED_GATES2 $(git -C $W log --oneline -1)" >> $L
ov() { n=$1; prev=$2; mk ov$n
  t=$(cat $Q/OV2.md); t=${t//ov2 (nhánh ov2)/ov$n (nhánh ov$n)}; t=${t//OV2_REPORT.md/OV${n}_REPORT.md}; t=${t//phaseD\/qa\/ov2\//phaseD\/qa\/ov$n\/}
  printf '%s\n%s\n' "$t" "LƯỢT $n (qua đêm 26→27/10; chủ dự án: chỉ mở phocang.app khi MỌI tính năng đạt — 'Lùi sang tối mai' — KHÔNG tắt tính năng để lách). Đọc báo cáo lượt trước ${HPW_WORK}/phaseD/qa/${prev}_REPORT.md + phaseD/c2/G2-*_REPORT.md + phaseD/qa/DEMO16_REPORT.md nếu có. Kiểm lại mọi mục chưa đạt + toàn bộ cổng tự động + hành trình chính; mục nào hỏng thì SỬA tận gốc trên nhánh này (mỗi gói 1 commit + test) rồi kiểm lại, lặp tới khi hết giờ. Mục chỉ kiểm được trên hạ tầng thật ghi vào danh sách kiểm 5 phút lúc mở. Dòng cuối: STATUS: GO-ONLINE (mọi mục cục bộ đạt) hoặc NO-GO-ONLINE: <mục còn lại>." > $Q/OV$n.md
  node tools/ai/oa_codex_retry.mjs --cwd $D/ov$n --tag OV$n --timeout-min 240 --max-agents 4 --retries 3 --task-file $Q/OV$n.md > $Q/OV$n.run.json 2>&1
  echo "OV$n $(grep -o '"ok":[a-z]*' $Q/OV$n.run.json | tail -1) $(grep -o 'STATUS: [A-Z-]*' $Q/OV${n}_REPORT.md 2>/dev/null | tail -1)" >> $L
  merge1 OV$n ov$n $((11760+n*10))-$((11769+n*10)); }
ov 3 OV2
mk demo16
cat > $Q/DEMO16.md <<'EOT'
MODEL: gpt-6.1-sol · BASE: tonghop mới nhất · Worktree ${HPW_WORK}/phaseD/demo16 (nhánh demo16) · cổng 11730–11749
VIỆC DEMO16: ĐỦ 16 QUYẾT ĐỊNH DEMO CỦA CHỦ DỰ ÁN trước khi mở phocang.app (tối 27/10). Đọc tài liệu quyết định demo (DEMO_DECISIONS.md trong repo/phaseD — tìm bằng rg), ${HPW_WORK}/phaseD/qa/OV2_REPORT.md
mục "16 quyết định" (đa số "chưa": Auth live/Turnstile, mobile thật/full tour, 14 ngày, offsite backup/alert/status, 4 cách tiêu tiền ledger, nhịp kinh tế, odds/pity vòng quay, …) + OV3_REPORT.md nếu có.
Mỗi quyết định: kiểm bằng test/e2e/mô phỏng (Compose cục bộ, PG17, CAPACITY=100) → thiếu thì LÀM/SỬA (mỗi gói 1 commit + test) → ghi bằng chứng; mục chỉ kiểm được trên hạ tầng thật thì viết bước kiểm cụ thể cho lúc mở.
`npm ci` (server/ + tools/qa/) trước khi test. Báo cáo ${HPW_WORK}/phaseD/qa/DEMO16_REPORT.md (bảng 16 dòng: quyết định | đạt? | bằng chứng | việc lúc mở). Luật: CLAUDE.md + KNOWLEDGE.md; không tạo tác tử con; không push/deploy; tự tắt server/Chrome/Compose. Trả lời ngắn.
EOT
node tools/ai/oa_codex_retry.mjs --cwd $D/demo16 --tag DEMO16 --timeout-min 240 --max-agents 4 --retries 3 --task-file $Q/DEMO16.md > $Q/DEMO16.run.json 2>&1
echo "DEMO16 $(grep -o '"ok":[a-z]*' $Q/DEMO16.run.json | tail -1)" >> $L
merge1 DEMO16 demo16 11750-11759
ov 4 OV3
HPW_NO_CX= node tools/ai/oa_codex_retry.mjs --cwd $W --tag C2-P2 --timeout-min 300 --max-agents 1 --retries 3 --task-file $C/C2P.md > $C/C2-P2.run.json 2>&1
echo "C2P2 $(grep -o 'STATUS: [a-z-]*' ${HPW_WORK}/phaseC/DEMO_READY.md 2>/dev/null | tail -1)" >> $L
ov 5 OV4
echo "NIGHT_DONE $(git -C $W log --oneline -1)" >> $L
