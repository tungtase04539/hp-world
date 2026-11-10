#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
# 25/10 17h: các job học Little DaNang (5 job LD-PLAN + HOME/QUAN/CLOCK theo chủ dự án + PRESS) → soát/sửa/gộp → cờ C2.go. Chạy tách rời.
cd ${HPW_REPO}
D=${HPW_WORK}/phaseD
job() { # code model reviewModel ports
  c=$1; lc=$(echo $c | tr A-Z a-z); wt=d-ld-$lc
  git worktree add --no-checkout $D/$wt -b $wt tonghop >/dev/null 2>&1; (cd $D/$wt && git sparse-checkout set --no-cone '/*' '!/audit/' && git checkout -q $wt)
  node tools/ai/oa_codex_retry.mjs --cwd $D/$wt --tag LD-$c --timeout-min 420 --max-agents 4 --retries 3 --model $2 --task-file $D/ld/LD_$c.md > $D/ld/LD-$c.run.json 2>&1
  echo "BUILT $c $(grep -o '"ok":[a-z]*' $D/ld/LD-$c.run.json | tail -1)"
  if [ "$c" != "PRESS" ]; then
    bash $D/review_fix.sh $wt LD-$c ld/LD_$c.md $D/ld/LD_${c}_REPORT.md $3 $2 $4
    bash $D/merge.sh $wt LD-$c $4
  fi
}
job LOAD     gpt-6.1-sol gpt-6.1-sol 9930-9939 &
job QUEUE    gpt-6.1-sol gpt-6.1-sol 9940-9949 &
job HOME     gpt-6.1-sol gpt-6.1-sol 10010-10019 &
job FEEDBACK gpt-6-sol   gpt-6-sol   9970-9979 &
job INVITE   gpt-6-sol   gpt-6-sol   9950-9959 &
job SOCIAL   gpt-6-sol   gpt-6-sol   9960-9969 &
job QUAN     gpt-6-sol   gpt-6.1-sol 10020-10029 &
job CLOCK    gpt-6-sol   gpt-6-sol   10030-10039 &
job PRESS    gpt-6-sol   gpt-6-sol   10040-10049 &
wait
echo LD_ALL_DONE $(git -C ${HPW_WORK}/phaseC/wt log --oneline -1)
touch $D/C2.go
