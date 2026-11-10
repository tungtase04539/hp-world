#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
cd ${HPW_REPO}
D=${HPW_WORK}/phaseD
[ -f $D/S30.done ] && { echo "S30 đã gộp — bỏ qua để không sửa kịch bản lúc đang dựng"; exit 0; }
node tools/ai/cl_api.mjs --cwd $D/story2 --task-file $D/cl/CL_VOICE.md --model opus --budget 4 --max-turns 40 --tag CL-VOICE > $D/cl/CL-VOICE.run.json 2>&1; echo CL2_DONE
