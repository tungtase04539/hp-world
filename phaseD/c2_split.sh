#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
# Bước kiểm cuối chia song song: C2-A/B/C (luồng cục bộ) → gộp → C2-P độc quyền. Gọi bởi final_gate3 khi mọi nhánh đã gộp.
cd ${HPW_REPO}
D=${HPW_WORK}/phaseD
run() { wt=$1; tag=$2; model=$3
  git worktree add --no-checkout $D/$wt -b $wt tonghop >/dev/null 2>&1; (cd $D/$wt && git sparse-checkout set --no-cone '/*' '!/audit/' && git checkout -q $wt)
  node tools/ai/oa_codex_retry.mjs --cwd $D/$wt --tag $tag --timeout-min 360 --max-agents 4 --retries 3 --model $model --task-file $D/c2/${tag//-/}.md > $D/c2/$tag.run.json 2>&1
  echo "DONE $tag $(grep -o '"ok":[a-z]*' $D/c2/$tag.run.json | tail -1)"; }
run c2a C2-A gpt-6.1-sol &
run c2b C2-B gpt-6.1-sol &
run c2c C2-C gpt-6-sol &
wait
bash $D/merge_batch.sh C2ABC 10280-10289 c2a c2b c2c
echo "MERGED_C2ABC $(git -C ${HPW_WORK}/phaseC/wt log --oneline -1)"
until [ "$(hpw_sys count --type "node" --match "oa_codex\.mjs" --exclude "retry" --exclude "--tag EXP-" | tr -d '\r')" = "0" ]; do sleep 60; done
for i in $(seq 1 60); do grep -q EXP_DONE $D/exp_run.log 2>/dev/null && break; sleep 60; done   # chờ việc mở rộng (tối đa 60 phút) để đo hiệu năng sạch
HPW_NO_CX=1 node tools/ai/oa_codex_retry.mjs --cwd ${HPW_WORK}/phaseC/wt --tag C2-P --timeout-min 600 --max-agents 1 --retries 3 --task-file $D/c2/C2P.md > $D/c2/C2-P.run.json 2>&1
echo "C2_DONE $(grep -o 'STATUS: [a-z-]*' ${HPW_WORK}/phaseC/DEMO_READY.md 2>/dev/null | tail -1)"
echo PIPE_DONE
