#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
# 25/10 20h: C2 chỉ chạy khi MỌI nhánh đã thật sự nằm trong tonghop (kiểm bằng git, không tin run.json) và không còn tác tử gộp.
cd ${HPW_REPO}
D=${HPW_WORK}/phaseD; W=${HPW_WORK}/phaseC/wt
BR="d-qasweep d-tut d-ld-guide d-ld-load d-ld-queue d-ld-home d-ld-feedback d-ld-invite d-ld-social d-ld-quan d-ld-clock d-ld-life1 d-ld-life2 d-ld-interior d-traffic fix-ride fix-lamps fix-tbc fix-lechan fix-feet"
while true; do
  miss=""; for b in $BR; do git rev-parse -q --verify refs/heads/$b >/dev/null || { miss="$miss $b(chưa có)"; continue; }; git merge-base --is-ancestor $b tonghop || miss="$miss $b"; done
  busy=$(hpw_sys count --type "node" --match "oa_codex\.mjs" --exclude "retry" | tr -d '\r')
  echo "$(date +%H:%M) missing:[$miss] agents:$busy" > $D/final_gate.status
  [ -f $D/TUT.done ] && [ -f $D/C2c.go ] && [ -z "$miss" ] && [ "${busy:-1}" -eq 0 ] && [ -z "$(git -C $W status --porcelain)" ] && break
  sleep 300
done
echo "GATE_OPEN $(git -C $W log --oneline -1)"
node tools/ai/oa_codex_retry.mjs --cwd $W --tag C2-final --timeout-min 720 --max-agents 1 --retries 3 --task-file $D/C2_final.md > ${HPW_WORK}/phaseC/C2-final.run.json 2>&1
echo "C2_DONE $(grep -o 'STATUS: [a-z-]*' ${HPW_WORK}/phaseC/DEMO_READY.md 2>/dev/null | tail -1)"
echo PIPE_DONE
