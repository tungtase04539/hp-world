#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
# 26/10 ~09h35: chủ dự án "Tất cả tài khoản ở 9router 2 tiếng nữa reset 5h rồi, mạnh lên" — 3 việc chơi thử + sửa nhỏ, 1 việc mở rộng thành phố (nhánh riêng). Gộp QA SAU PIPE_DONE (C2-P dùng worktree tonghop).
cd ${HPW_REPO}
D=${HPW_WORK}/phaseD; Q=$D/qa
mk() { git worktree add --no-checkout $D/$1 -b $1 ${2:-tonghop} >/dev/null 2>&1; (cd $D/$1 && git sparse-checkout set --no-cone '/*' '!/audit/' && git checkout -q $1); }
q() { wt=$1; tag=$2; ports=$3; focus=$4
  sed -e "s#__WT__#$wt#g" -e "s#__TAG__#$tag#g" -e "s#__PORTS__#$ports#g" -e "s#__FOCUS__#$focus#" $Q/QA_PLAY.md > $Q/$tag.task.md
  mk $wt; node tools/ai/oa_codex_retry.mjs --cwd $D/$wt --tag $tag --timeout-min 240 --max-agents 4 --retries 3 --task-file $Q/$tag.task.md > $Q/$tag.run.json 2>&1
  echo "DONE $tag $(grep -o '"ok":[a-z]*' $Q/$tag.run.json | tail -1) commits=$(git log --oneline tonghop..$wt | wc -l)"; }
q qa-pc QA-PC 10700-10719 "MÁY TÍNH 1366×768 và 1920×1080, chuột + bàn phím, bản ONLINE chạy máy chủ cục bộ (PGlite) — tiến độ lưu máy chủ." &
q qa-mobile QA-MOBILE 10720-10739 "ĐIỆN THOẠI 390×844 và 360×740 dọc + ngang, cảm ứng, bản CHƠI MỘT MÌNH công khai (đúng chế độ link thử) — tiến độ lưu trình duyệt; kiểm cả máy yếu TIER thấp." &
q qa-mp QA-MP 10740-10759 "NHIỀU NGƯỜI: 3–4 client cùng máy chủ cục bộ — thấy nhau, chat, kết bạn, Hội, nhiệm vụ nhóm đủ vai + thưởng chơi chung, phòng nội thất chung, thoại cơ bản; một client rớt mạng rồi vào lại." &
( B=tonghop; git rev-parse -q --verify refs/heads/d-expand >/dev/null && B=d-expand; mk d-expand2 $B
  node tools/ai/oa_codex_retry.mjs --cwd $D/d-expand2 --tag EXP-NEXT --timeout-min 300 --max-agents 4 --retries 3 --task-file $D/exp/EXP_NEXT.md > $D/exp/EXP-NEXT.run.json 2>&1
  echo "DONE EXP-NEXT $(grep -o '"ok":[a-z]*' $D/exp/EXP-NEXT.run.json | tail -1)" ) &
wait
until grep -q PIPE_DONE $D/final_gate.log 2>/dev/null; do sleep 120; done
BRS=""; for b in qa-pc qa-mobile qa-mp; do [ "$(git log --oneline tonghop..$b | wc -l)" -gt 0 ] && BRS="$BRS $b"; done
[ -n "$BRS" ] && bash $D/merge_batch.sh QAPLAY 10780-10789 $BRS
for b in $BRS; do git merge-base --is-ancestor $b tonghop && echo "IN $b" || echo "MISSING $b"; done
echo QA_DONE
