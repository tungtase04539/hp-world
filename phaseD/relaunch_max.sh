#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
# relaunch_max.sh TAG WT TASKDIR BASE TIMEOUT_MIN REPORT_TAG — chạy tiếp tác tử ở mức max từ trạng thái worktree hiện có
TAG=$1; WT=$2; TD=$3; BASE=$4; TMO=$5; RT=${6:-$1}
cd ${HPW_REPO}; D=${HPW_WORK}/phaseD; L=$D/final_gate.log; . $D/ramgate.sh
{ echo "LƯỢT TIẾP Ở MỨC SUY LUẬN MAX (chủ dự án 29/10 \"dùng hết sang max\"). Lượt trước của việc này bị DỪNG CHỦ ĐỘNG để đổi mức suy luận, KHÔNG phải vì lỗi. TIẾP TỤC từ trạng thái hiện có: đọc 'git log --oneline $BASE..HEAD', 'git status', 'git diff' (thay đổi chưa commit của lượt trước — xem kỹ, giữ phần đúng, KHÔNG reset/stash/checkout bỏ), báo cáo nháp (nếu có) và thư mục bằng chứng; không làm lại phần đã xong và đã kiểm; làm tiếp các bước còn lại tới khi đạt hoặc hết giờ (không dừng sớm). Đề gốc bên dưới."; echo; cat $D/$TD/$TAG.md; } > $D/$TD/$TAG.max.md
ramgate 3; echo "${TAG}-MAX_START $(date +%H:%M)" >> $L
node tools/ai/oa_codex_retry.mjs --cwd $D/$WT --tag ${TAG}-MAX --timeout-min $TMO --max-agents 14 --retries 3 --task-file $D/$TD/$TAG.max.md > $D/$TD/$TAG.max.run.json 2>&1
s=$(grep -o 'STATUS: [A-Z-]*' $D/$TD/${RT}_REPORT.md 2>/dev/null | tail -1); echo "${TAG}-MAX $s commits=$(git log --oneline $BASE..$(git -C $D/$WT rev-parse --abbrev-ref HEAD) | wc -l)" >> $L
