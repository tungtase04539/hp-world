#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
# 25/10 17h30: hoạt động đời thường (LIFE1, LIFE2) → soát/sửa/gộp → cờ C2b.go
cd ${HPW_REPO}
D=${HPW_WORK}/phaseD
job() { c=$1; lc=$(echo $c | tr A-Z a-z); wt=d-ld-$lc
  git worktree add --no-checkout $D/$wt -b $wt tonghop >/dev/null 2>&1; (cd $D/$wt && git sparse-checkout set --no-cone '/*' '!/audit/' && git checkout -q $wt)
  node tools/ai/oa_codex_retry.mjs --cwd $D/$wt --tag LD-$c --timeout-min 420 --max-agents 4 --retries 3 --model $2 --task-file $D/ld/LD_$c.md > $D/ld/LD-$c.run.json 2>&1
  echo "BUILT $c $(grep -o '"ok":[a-z]*' $D/ld/LD-$c.run.json | tail -1)"
  bash $D/review_fix.sh $wt LD-$c ld/LD_$c.md $D/ld/LD_${c}_REPORT.md $3 $2 $4
  bash $D/merge.sh $wt LD-$c $4; }
job LIFE1 gpt-6.1-sol gpt-6.1-sol 10050-10059 &
job LIFE2 gpt-6-sol   gpt-6.1-sol 10060-10069 &
wait; echo LIFE_DONE; touch $D/C2b.go
