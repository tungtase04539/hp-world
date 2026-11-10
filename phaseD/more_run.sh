#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
# 25/10 22h45: 6 việc thêm trên luồng cục bộ. 4 việc gộp trước demo (gộp tuần tự sau khi xong), 2 việc mở rộng nhánh riêng.
cd ${HPW_REPO}
D=${HPW_WORK}/phaseD
run() { wt=$1; tag=$2; f=$3; model=$4; merge=$5; ports=$6
  git worktree add --no-checkout $D/$wt -b $wt tonghop >/dev/null 2>&1; (cd $D/$wt && git sparse-checkout set --no-cone '/*' '!/audit/' && git checkout -q $wt)
  node tools/ai/oa_codex_retry.mjs --cwd $D/$wt --tag $tag --timeout-min 240 --max-agents 4 --retries 2 --model $model --task-file $D/more/$f > $D/more/$tag.run.json 2>&1
  echo "DONE $tag $(grep -o '"ok":[a-z]*' $D/more/$tag.run.json | tail -1)"
  [ "$merge" = "yes" ] && bash $D/merge.sh $wt $tag $ports && echo "MERGED $tag"; }
run d-npc-talk  NPC-TALK  NPC_TALK.md  gpt-6.1-sol yes 10300-10309 &
run d-en-polish EN-POLISH EN_POLISH.md gpt-6-sol   yes 10310-10319 &
run d-econ-bal  ECON-BAL  ECON_BAL.md  gpt-6.1-sol yes 10320-10329 &
run d-sec-audit SEC-AUDIT SEC_AUDIT.md gpt-6.1-sol yes 10330-10339 &
run d-exp-facade EXP-FACADE EXP_FACADE.md gpt-6-sol no 10340-10349 &
run d-exp-lm    EXP-LM    EXP_LM.md    gpt-6-sol   no 10350-10359 &
wait; echo MORE_DONE
