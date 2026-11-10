#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
# merge_batch.sh <tag> <ports> <branch...> — gộp nhiều nhánh trong MỘT lượt (một lần chạy bộ test)
cd ${HPW_REPO}
D=${HPW_WORK}/phaseD; L=$D/.merge.lock; TAG=$1; PORTS=$2; shift 2; BRS="$*"
busy() { hpw_sys count --type "node" --match "oa_codex\.mjs" --match "--tag M-" --exclude "retry" | tr -d '\r'; }
until [ "$(busy)" = "0" ] && mkdir $L 2>/dev/null; do sleep 30; done
trap 'rmdir $L' EXIT
sed -e "s#__TAG__#$TAG#g; s#__BRANCHES__#$BRS#g; s#__PORTS__#$PORTS#g" $D/MERGE_BATCH_TEMPLATE.md > $D/M-$TAG.task.md
node tools/ai/oa_codex_retry.mjs --cwd ${HPW_WORK}/phaseC/wt --tag M-$TAG --timeout-min 240 --max-agents 4 --retries 3 --task-file $D/M-$TAG.task.md > $D/M-$TAG.run.json 2>&1
for b in $BRS; do git merge-base --is-ancestor $b tonghop && echo "IN $b" || echo "MISSING $b"; done
git merge-base --is-ancestor d-ld-quan tonghop && cp $D/M-$TAG.run.json $D/M-LD-QUAN.run.json
echo "BATCH_DONE $TAG $(git -C ${HPW_WORK}/phaseC/wt log --oneline -1)"
bash ${HPW_WORK}/phaseD/cleanup_work.sh >> ${HPW_WORK}/phaseD/cleanup.log 2>&1
