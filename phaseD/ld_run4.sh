#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
# 25/10 18h: LD-INTERIOR sau khi gộp d-ld-home + d-ld-quan → soát/sửa/gộp → C2c.go
cd ${HPW_REPO}
D=${HPW_WORK}/phaseD
until grep -q '"ok":' $D/M-LD-HOME.run.json 2>/dev/null && grep -q '"ok":' $D/M-LD-QUAN.run.json 2>/dev/null; do sleep 120; done
wt=d-ld-interior
git worktree add --no-checkout $D/$wt -b $wt tonghop >/dev/null 2>&1; (cd $D/$wt && git sparse-checkout set --no-cone '/*' '!/audit/' && git checkout -q $wt)
node tools/ai/oa_codex_retry.mjs --cwd $D/$wt --tag LD-INTERIOR --timeout-min 480 --max-agents 4 --retries 3 --task-file $D/ld/LD_INTERIOR.md > $D/ld/LD-INTERIOR.run.json 2>&1
echo "BUILT INTERIOR $(grep -o '"ok":[a-z]*' $D/ld/LD-INTERIOR.run.json | tail -1)"
bash $D/review_fix.sh $wt LD-INTERIOR ld/LD_INTERIOR.md $D/ld/LD_INTERIOR_REPORT.md gpt-6.1-sol gpt-6.1-sol 10100-10119
bash $D/merge.sh $wt LD-INTERIOR 10100-10119
echo INTERIOR_DONE; touch $D/C2c.go
