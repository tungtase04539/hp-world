#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
# 25/10 17h20: chờ từng job LD xong (tác tử vẫn chạy), đồng bộ nhánh (đề LD-PLAN ghi worktree ld/wt-*, runner dùng d-ld-*), soát/sửa/gộp → cờ C2.go. Bỏ PRESS (chủ dự án: tính sau).
cd ${HPW_REPO}
D=${HPW_WORK}/phaseD
flow() { # code reviewModel fixModel ports
  c=$1; lc=$(echo $c | tr A-Z a-z); wt=d-ld-$lc; alt=ld-$lc
  until grep -q '"ok":' $D/ld/LD-$c.run.json 2>/dev/null; do sleep 90; done
  echo "BUILT $c $(grep -o '"ok":[a-z]*' $D/ld/LD-$c.run.json | tail -1)"
  if git rev-parse -q --verify refs/heads/$alt >/dev/null && [ "$(git rev-list --count $wt..$alt)" -gt 0 ]; then
    if [ "$(git rev-list --count tonghop..$wt)" -eq 0 ]; then git -C $D/$wt merge -q --ff-only $alt && echo "SYNC $c ff<-$alt"; else git -C $D/$wt merge -q --no-edit $alt -m "sync $alt" && echo "SYNC $c merge<-$alt"; fi
  fi
  echo "COMMITS $c $(git rev-list --count tonghop..$wt)"
  bash $D/review_fix.sh $wt LD-$c ld/LD_$c.md $D/ld/LD_${c}_REPORT.md $2 $3 $4
  bash $D/merge.sh $wt LD-$c $4
}
flow LOAD     gpt-6.1-sol gpt-6.1-sol 9930-9939 &
flow QUEUE    gpt-6.1-sol gpt-6.1-sol 9940-9949 &
flow HOME     gpt-6.1-sol gpt-6.1-sol 10010-10019 &
flow FEEDBACK gpt-6-sol   gpt-6-sol   9970-9979 &
flow INVITE   gpt-6-sol   gpt-6-sol   9950-9959 &
flow SOCIAL   gpt-6-sol   gpt-6-sol   9960-9969 &
flow QUAN     gpt-6.1-sol gpt-6-sol   10020-10029 &
flow CLOCK    gpt-6-sol   gpt-6-sol   10030-10039 &
wait
echo LD_ALL_DONE $(git -C ${HPW_WORK}/phaseC/wt log --oneline -1)
touch $D/C2.go
