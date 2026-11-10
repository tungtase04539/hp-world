#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
# 26/10 0h: chữ tự nhiên — W-ADAPT (song song) + WRITE-A → soát/sửa 3 vòng (chủ dự án: "duyệt nhiều lần") → gộp.
cd ${HPW_REPO}
D=${HPW_WORK}/phaseD; W=$D/writing; wt=d-writing
( cd $W && [ -d .git ] || (git init -q && git -c user.email=hp@local -c user.name=hp commit -q --allow-empty -m init) )
node tools/ai/oa_codex_retry.mjs --cwd $W --tag W-ADAPT --timeout-min 60 --max-agents 4 --retries 2 --task-file $W/W_ADAPT.md > $W/W-ADAPT.run.json 2>&1 &
until grep -q '"ok":' $W/WRITE-A.run.json 2>/dev/null; do sleep 60; done
wait
for n in 1 2 3; do
  sed -e "s#__N__#$n#g" $W/W_REVIEW.md > $W/W-REVIEW-$n.task.md
  node tools/ai/oa_codex_retry.mjs --cwd $D/$wt --tag W-REVIEW-$n --timeout-min 90 --max-agents 4 --retries 2 --task-file $W/W-REVIEW-$n.task.md > $W/W-REVIEW-$n.run.json 2>&1
  grep -q "KẾT LUẬN: ĐẠT" $W/W_REVIEW_$n.md 2>/dev/null && { echo "ROUND $n ĐẠT"; break; }
  sed -e "s#__N__#$n#g" $W/W_FIX.md > $W/W-FIX-$n.task.md
  node tools/ai/oa_codex_retry.mjs --cwd $D/$wt --tag W-FIX-$n --timeout-min 120 --max-agents 4 --retries 2 --task-file $W/W-FIX-$n.task.md > $W/W-FIX-$n.run.json 2>&1
  echo "ROUND $n FIXED"
done
bash $D/merge.sh $wt WRITE-A 10380-10389; echo WRITE_DONE
