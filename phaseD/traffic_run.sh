#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
# traffic_run.sh <TAG> <branch> <ports> <tail-file>
cd ${HPW_REPO}; D=${HPW_WORK}/phaseD; T=$D/traffic; L=$D/final_gate.log; . $D/ramgate.sh
tag=$1; wt=$2; ports=$3; tail=$4
git worktree add --no-checkout $D/$wt -b $wt tonghop >/dev/null 2>&1; (cd $D/$wt && git sparse-checkout set --no-cone '/*' '!/audit/' && git checkout -q $wt)
printf '%s\n%s\n%s\n' "MODEL: gpt-6.1-sol (suy luận cao) · BASE: tonghop $(git rev-parse --short tonghop) · Worktree $D/$wt (nhánh $wt) · cổng $ports" "Luật chung (CLAUDE.md + KNOWLEDGE.md; không push/deploy; npm ci --prefix server + tools/qa trước khi test; Chrome chỉ qua tools/qa/gpulock.mjs; js/mapdata.js là tệp sinh — không sửa tay; không chữ Việt trong SVG/canvas; không tên thương hiệu; mỗi gói 1 commit kèm test; KNOWLEDGE.md cập nhật cùng commit)." "$(cat $tail)" > $T/$tag.md
ramgate 4; echo "${tag}_START $(date +%H:%M)" >> $L
node tools/ai/oa_codex_retry.mjs --cwd $D/$wt --tag $tag --timeout-min 180 --max-agents 14 --retries 3 --task-file $T/$tag.md > $T/$tag.run.json 2>&1
s=$(grep -o 'STATUS: [A-Z-]*' $T/${tag}_REPORT.md 2>/dev/null | tail -1); echo "$tag $s commits=$(git log --oneline tonghop..$wt | wc -l)" >> $L
