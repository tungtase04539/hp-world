#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
# 26/10 01h40: + S30 (truyện 30 phút + trải nghiệm). 25/10 20h: C2 chỉ chạy khi MỌI nhánh đã thật sự nằm trong tonghop (kiểm bằng git, không tin run.json) và không còn tác tử gộp.
cd ${HPW_REPO}
D=${HPW_WORK}/phaseD; W=${HPW_WORK}/phaseC/wt
BR="d-talent d-s30-story d-s30-jobs gpu-2slot d-writing pre-c2a pre-c2b pre-c2c d-npc-talk d-en-polish d-econ-bal d-sec-audit d-qasweep d-tut d-ld-guide d-ld-load d-ld-queue d-ld-home d-ld-feedback d-ld-invite d-ld-social d-ld-quan d-ld-clock d-ld-life1 d-ld-life2 d-ld-interior d-traffic fix-ride fix-lamps fix-tbc fix-lechan fix-feet"
while true; do
  miss=""; for b in $BR; do git rev-parse -q --verify refs/heads/$b >/dev/null || { miss="$miss $b(chưa có)"; continue; }; git merge-base --is-ancestor $b tonghop || miss="$miss $b"; done
  busy=$(hpw_sys count --type "node" --match "oa_codex\.mjs" --exclude "retry" --exclude "--tag EXP-" | tr -d '\r')
  echo "$(date +%H:%M) missing:[$miss] agents:$busy" > $D/final_gate.status
  [ -f $D/TALENT.done ] && [ -f $D/S30.done ] && [ -f $D/TUT.done ] && [ -f $D/C2c.go ] && [ -z "$miss" ] && [ "${busy:-1}" -eq 0 ] && [ -z "$(git -C $W status --porcelain)" ] && break
  sleep 300
done
echo "GATE_OPEN $(git -C $W log --oneline -1)"
bash $D/c2_split.sh
