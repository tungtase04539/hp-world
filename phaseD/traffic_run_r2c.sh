#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
cd ${HPW_REPO}; D=${HPW_WORK}/phaseD; T=$D/traffic; L=$D/final_gate.log; . $D/ramgate.sh; tag=TRAFFIC-LOGIC-R2C; wt=traffic-logic-c
printf '%s\n%s\n%s\n\n%s\n\n%s\n' "MODEL: gpt-6.1-sol (suy luận cao) · BASE: nhánh $wt (đã có 5b809c50 + 5223c1c7, tiếp tục trên đó) · Worktree $D/$wt (nhánh $wt)" "Luật chung (CLAUDE.md + KNOWLEDGE.md; không push/deploy; npm ci --prefix server + tools/qa trước khi test; Chrome chỉ qua tools/qa/gpulock.mjs; js/mapdata.js là tệp sinh — không sửa tay; không chữ Việt trong SVG/canvas; không tên thương hiệu; mỗi gói 1 commit kèm test; KNOWLEDGE.md cập nhật cùng commit; không tạo tác tử con; không đụng worktree traffic-logic, traffic-logic-b, traffic-logic-c của người khác)." "$(cat $T/TRAFFIC-LOGIC.tail.md)" "$(cat $T/TRAFFIC-LOGIC-R2.extra.md)" "$(cat $T/R2C.focus.md)" > $T/$tag.md
ramgate 3; echo "${tag}_START $(date +%H:%M)" >> $L
node tools/ai/oa_codex_retry.mjs --cwd $D/$wt --tag $tag --timeout-min 240 --max-agents 14 --retries 3 --task-file $T/$tag.md > $T/$tag.run.json 2>&1
s=$(grep -o 'STATUS: [A-Z-]*' $T/${tag}_REPORT.md 2>/dev/null | tail -1); echo "$tag $s commits=$(git log --oneline tonghop..$wt | wc -l)" >> $L
