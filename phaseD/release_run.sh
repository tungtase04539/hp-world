#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
# 26/10 ~09h15: chủ dự án "Triển khai tốc độ lên, khi nào phát hành được" — thay c2_split: gộp c2a → (link thử) → C2-FIX + GOLIVE-INFRA song song (OPS-DRILL đang chạy) → gộp → C2-P hiệu năng → PIPE_DONE
cd ${HPW_REPO}
D=${HPW_WORK}/phaseD; L=$D/final_gate.log; W=${HPW_WORK}/phaseC/wt
mk() { git worktree add --no-checkout $D/$1 -b $1 tonghop >/dev/null 2>&1; (cd $D/$1 && git sparse-checkout set --no-cone '/*' '!/audit/' && git checkout -q $1); }
bash $D/merge_batch.sh C2ABC 10280-10289 c2a c2b c2c >> $D/c2/merge_c2abc.log 2>&1
for b in c2a c2b c2c; do git merge-base --is-ancestor $b tonghop || { echo "C2ABC_MISSING $b" >> $L; exit 1; }; done
echo "MERGED_C2ABC $(git -C $W log --oneline -1)" >> $L
( mk c2fix; node tools/ai/oa_codex_retry.mjs --cwd $D/c2fix --tag C2-FIX --timeout-min 300 --max-agents 4 --retries 3 --task-file $D/c2/C2FIX.md > $D/c2/C2-FIX.run.json 2>&1
  echo "C2FIX_BUILT $(grep -o '"ok":[a-z]*' $D/c2/C2-FIX.run.json | tail -1)" >> $L ) &
( mk d-golive; node tools/ai/oa_codex_retry.mjs --cwd $D/d-golive --tag GOLIVE-INFRA --timeout-min 180 --max-agents 4 --retries 3 --task-file $D/rel/GOLIVE_INFRA.md > $D/rel/GOLIVE-INFRA.run.json 2>&1
  echo "GOLIVE_BUILT $(grep -o '"ok":[a-z]*' $D/rel/GOLIVE-INFRA.run.json | tail -1)" >> $L ) &
wait
until grep -q '"ok":' $D/rel/OPS-DRILL.run.json 2>/dev/null; do sleep 60; done
BRS=""; for b in c2fix d-golive d-opsdrill; do [ "$(git log --oneline tonghop..$b 2>/dev/null | wc -l)" -gt 0 ] && BRS="$BRS $b"; done
[ -n "$BRS" ] && bash $D/merge_batch.sh FIXGO 10690-10699 $BRS >> $D/c2/merge_fixgo.log 2>&1
for b in $BRS; do git merge-base --is-ancestor $b tonghop || echo "FIXGO_MISSING $b" >> $L; done
echo "MERGED_FIXGO $(git -C $W log --oneline -1)" >> $L
HPW_NO_CX=1 node tools/ai/oa_codex_retry.mjs --cwd $W --tag C2-P --timeout-min 600 --max-agents 1 --retries 3 --task-file $D/c2/C2P.md > $D/c2/C2-P.run.json 2>&1
echo "C2_DONE $(grep -o 'STATUS: [a-z-]*' ${HPW_WORK}/phaseC/DEMO_READY.md 2>/dev/null | tail -1)" >> $L
echo PIPE_DONE >> $L
