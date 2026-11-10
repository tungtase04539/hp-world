#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
# merge.sh <branch> <tag> <ports> — gộp tuần tự vào tonghop (khoá thư mục), gpt-6.1-sol
cd ${HPW_REPO}
D=${HPW_WORK}/phaseD; L=$D/.merge.lock
until mkdir $L 2>/dev/null; do sleep 60; done
trap 'rmdir $L' EXIT
sed -e "s#__TAG__#$2#g; s#__BRANCH__#$1#g; s#__PORTS__#$3#g" $D/MERGE_TEMPLATE.md > $D/M-$2.task.md
node tools/ai/oa_codex_retry.mjs --cwd ${HPW_WORK}/phaseC/wt --tag M-$2 --timeout-min 180 --max-agents 4 --retries 3 --task-file $D/M-$2.task.md > $D/M-$2.run.json 2>&1
echo "MERGED $2 $(grep -o '"ok":[a-z]*' $D/M-$2.run.json | tail -1) $(git -C ${HPW_WORK}/phaseC/wt log --oneline -1)"
