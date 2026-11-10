#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
# 26/10: chủ dự án chọn ghép C2+C3; kịch bản do Claude viết (TRUYEN_V2.md + V2_READY) → chờ S30 gộp → GPT dựng → soát/sửa → gộp → STORY2.done
cd ${HPW_REPO}
D=${HPW_WORK}/phaseD; S=$D/story2
until [ -f $S/V2_READY ] && [ -s $S/TRUYEN_V2.md ]; do sleep 60; done; echo V2_READY
until [ -f $D/S30.done ]; do sleep 120; done; echo S30_IN
wt=d-story2
git worktree add --no-checkout $D/$wt -b $wt tonghop >/dev/null 2>&1; (cd $D/$wt && git sparse-checkout set --no-cone '/*' '!/audit/' && git checkout -q $wt)
node tools/ai/oa_codex_retry.mjs --cwd $D/$wt --tag STORY2-IMPL --timeout-min 300 --max-agents 4 --retries 3 --task-file $S/IMPL.md > $S/STORY2-IMPL.run.json 2>&1
echo "BUILT STORY2-IMPL $(grep -o '"ok":[a-z]*' $S/STORY2-IMPL.run.json | tail -1)"
bash $D/review_fix.sh $wt STORY2 story2/IMPL.md $S/STORY2_IMPL_REPORT.md gpt-6.1-sol gpt-6.1-sol 10600-10619
bash $D/merge.sh $wt STORY2 10600-10619
git merge-base --is-ancestor $wt tonghop && { echo STORY2_DONE; touch $D/STORY2.done; } || echo STORY2_MERGE_MISSING
