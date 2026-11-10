#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
# 26/10 ~10h: thay release_run2 — chờ FIX-BUILD/SERVER/CONTENT + GOLIVE (đang chạy) → gộp FIXGO → chờ TOUR.done + HUD.done (hạn 16h30 VN = 09:30 UTC) → MERGED_ALL → C2-P → PIPE_DONE
cd ${HPW_REPO}
D=${HPW_WORK}/phaseD; L=$D/final_gate.log; W=${HPW_WORK}/phaseC/wt; C=$D/c2
for f in $C/FIX-BUILD.run.json $C/FIX-SERVER.run.json $C/FIX-CONTENT.run.json $D/rel/GOLIVE-INFRA.run.json; do until grep -q '"ok":' $f 2>/dev/null; do sleep 60; done; done
for t in FIX-BUILD FIX-SERVER FIX-CONTENT; do echo "FIX_BUILT $t $(grep -o '"ok":[a-z]*' $C/$t.run.json | tail -1)" >> $L; done
BRS=""; for b in fix-build fix-server fix-content d-golive d-opsdrill sec2 qa-mobile; do [ "$(git log --oneline tonghop..$b 2>/dev/null | wc -l)" -gt 0 ] && BRS="$BRS $b"; done
[ -n "$BRS" ] && bash $D/merge_batch.sh FIXGO 10690-10699 $BRS >> $C/merge_fixgo.log 2>&1
for b in $BRS; do git merge-base --is-ancestor $b tonghop || echo "FIXGO_MISSING $b" >> $L; done
echo "MERGED_FIXGO $(git -C $W log --oneline -1)" >> $L
until { [ -f $D/TOUR.done ] && [ -f $D/HUD.done ] && [ -f $D/BUILDGUARD.done ]; } || [ "$(date -u +%H%M)" -ge 0930 ]; do sleep 60; done
echo "MERGED_ALL $(git -C $W log --oneline -1) tour=$([ -f $D/TOUR.done ] && echo y || echo n) hud=$([ -f $D/HUD.done ] && echo y || echo n)" >> $L
HPW_NO_CX=1 node tools/ai/oa_codex_retry.mjs --cwd $W --tag C2-P --timeout-min 600 --max-agents 1 --retries 3 --task-file $C/C2P.md > $C/C2-P.run.json 2>&1
echo "C2_DONE $(grep -o 'STATUS: [a-z-]*' ${HPW_WORK}/phaseC/DEMO_READY.md 2>/dev/null | tail -1)" >> $L
echo PIPE_DONE >> $L
