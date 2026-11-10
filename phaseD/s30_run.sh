#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
# 26/10 ~01:40: chủ dự án đổi hướng truyện (30 phút, đời thường, nhập môn gộp chương 1, nghề tự khám phá) → 2 việc song song → soát/sửa song song → gộp chung → S30.done
cd ${HPW_REPO}
D=${HPW_WORK}/phaseD; S=$D/story30
run() { wt=$1; tag=$2; brief=$3; ports=$4
  git worktree add --no-checkout $D/$wt -b $wt tonghop >/dev/null 2>&1; (cd $D/$wt && git sparse-checkout set --no-cone '/*' '!/audit/' && git checkout -q $wt)
  node tools/ai/oa_codex_retry.mjs --cwd $D/$wt --tag $tag --timeout-min 300 --max-agents 4 --retries 3 --task-file $S/$brief.md > $S/$tag.run.json 2>&1
  echo "BUILT $tag $(grep -o '"ok":[a-z]*' $S/$tag.run.json | tail -1)"
  bash $D/review_fix.sh $wt $tag story30/$brief.md $S/${brief}_REPORT.md gpt-6.1-sol gpt-6.1-sol $ports
  echo "REVIEWED $tag"; }
run d-s30-story S30-STORY S30_STORY 10500-10519 &
run d-s30-jobs S30-JOBS S30_JOBS 10520-10539 &
wait
bash $D/merge_batch.sh S30 10540-10549 d-s30-story d-s30-jobs
for b in d-s30-story d-s30-jobs; do git merge-base --is-ancestor $b tonghop || { echo "S30_MERGE_MISSING $b"; exit 1; }; done
echo S30_DONE; touch $D/S30.done
