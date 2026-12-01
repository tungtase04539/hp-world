#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
cd ${HPW_REPO}
D=${HPW_WORK}/phaseD
run() { wt=$1; tag=$2; f=$3; model=$4; merge=$5; ports=$6
  git worktree add --no-checkout $D/$wt -b $wt tonghop >/dev/null 2>&1; (cd $D/$wt && git sparse-checkout set --no-cone '/*' '!/audit/' && git checkout -q $wt)
  node tools/ai/oa_codex_retry.mjs --cwd $D/$wt --tag $tag --timeout-min 300 --max-agents 4 --retries 2 --model $model --task-file $f > $D/more/$tag.run.json 2>&1
  echo "DONE $tag $(grep -o '"ok":[a-z]*' $D/more/$tag.run.json | tail -1)"
  [ "$merge" = "yes" ] && bash $D/merge.sh $wt $tag $ports && echo "MERGED $tag"; }
run pre-c2b PRE-C2B $D/c2/PRE_C2B.md gpt-6.1-sol yes 10220-10239 &
run pre-c2c PRE-C2C $D/c2/PRE_C2C.md gpt-6.1-sol yes 10240-10259 &
run d-expand EXP-INT $D/exp/EXP_INT.md gpt-6.1-sol no 10360-10369 &
run d-exp-life EXP-LIFE $D/exp/EXP_LIFE.md gpt-6.1-sol no 10370-10379 &
wait; echo MORE2_DONE
