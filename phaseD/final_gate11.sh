#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
# 26/10 02h: danh sách nhánh/mốc ĐỌC TỪ TỆP gate_branches.txt + gate_markers.txt mỗi vòng (thêm việc không cần khởi động lại cổng). 01h40: + S30 (truyện 30 phút + trải nghiệm). 25/10 20h: C2 chỉ chạy khi MỌI nhánh đã thật sự nằm trong tonghop (kiểm bằng git, không tin run.json) và không còn tác tử gộp.
cd ${HPW_REPO}
D=${HPW_WORK}/phaseD; W=${HPW_WORK}/phaseC/wt
while true; do
  BR=$(tr "
" " " < $D/gate_branches.txt); mk=""; for m in $(cat $D/gate_markers.txt); do [ -f $D/$m ] || mk="$mk $m"; done
  miss=""; for b in $BR; do git rev-parse -q --verify refs/heads/$b >/dev/null || { miss="$miss $b(chưa có)"; continue; }; git merge-base --is-ancestor $b tonghop || miss="$miss $b"; done
  busy=$(hpw_sys count --type "node" --match "oa_codex\.mjs" --exclude "retry" --exclude "--tag EXP-" | tr -d '\r')
  echo "$(date +%H:%M) missing:[$miss] markers:[$mk] agents:$busy" > $D/final_gate.status
  [ -z "$mk" ] && [ -z "$miss" ] && [ "${busy:-1}" -eq 0 ] && [ -z "$(git -C $W status --porcelain)" ] && break
  sleep 300
done
echo "GATE_OPEN $(git -C $W log --oneline -1)"
bash $D/c2_split.sh
