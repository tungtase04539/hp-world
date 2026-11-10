#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
# 25/10 chiều: chạy lại pipeline sau khi tiến trình điều phối dừng. Chạy TÁCH RỜI (Start-Process) để không chết theo phiên Claude.
cd ${HPW_REPO}
D=${HPW_WORK}/phaseD
fixc() { node tools/ai/oa_codex_retry.mjs --cwd $D/$1 --tag F-$2-cont --timeout-min 180 --max-agents 4 --retries 3 --model gpt-6.1-sol --task-file $D/F-$2.cont.task.md > $D/F-$2.run.json 2>&1; echo "FIXDONE $2 $(grep -o '"ok":[a-z]*' $D/F-$2.run.json | tail -1)"; }
fixc d-club D10-hoi &
P1=$!
fixc d-horizon D13b-horizon &
P2=$!
for x in "d-phone D15-phone 9860-9869" "d-t11 C1b-online-t11 9740-9749" "d-econ D1-economy 9700-9709" "d-platform D11-platform 9760-9769" "rel2 REL2-livefix 9750-9759"; do set -- $x; bash $D/merge.sh $1 $2 $3; done
wait $P1; bash $D/merge.sh d-club D10-hoi 9730-9739
wait $P2; bash $D/merge.sh d-horizon D13b-horizon 9790-9799
echo MERGES_DONE $(git -C ${HPW_WORK}/phaseC/wt log --oneline -1)
node tools/ai/oa_codex_retry.mjs --cwd ${HPW_WORK}/phaseC/wt --tag C2-final --timeout-min 720 --max-agents 1 --retries 3 --task-file $D/C2_final.md > ${HPW_WORK}/phaseC/C2-final.run.json 2>&1
echo "C2_DONE $(grep -o 'STATUS: [a-z-]*' ${HPW_WORK}/phaseC/DEMO_READY.md 2>/dev/null | tail -1)"
echo PIPE_DONE
