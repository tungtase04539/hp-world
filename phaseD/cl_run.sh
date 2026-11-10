#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
# 26/10 ~02h15: tiêu nốt tín dụng Claude Console (~10 USD còn lại): 2 việc soát chữ bằng Opus, mỗi việc ≤ 3,5 USD.
cd ${HPW_REPO}
D=${HPW_WORK}/phaseD
node tools/ai/cl_api.mjs --cwd $D --task-file $D/cl/CL_STORY.md --model opus --budget 3.5 --max-turns 40 --tag CL-STORY > $D/cl/CL-STORY.run.json 2>&1 &
node tools/ai/cl_api.mjs --cwd $D --task-file $D/cl/CL_TALENT.md --model opus --budget 3.5 --max-turns 40 --tag CL-TALENT > $D/cl/CL-TALENT.run.json 2>&1 &
wait; echo CL_DONE
