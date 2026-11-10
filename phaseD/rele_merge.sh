#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
cd ${HPW_REPO}; D=${HPW_WORK}/phaseD; L=$D/.merge.lock
until mkdir $L 2>/dev/null; do sleep 30; done; trap 'rmdir $L' EXIT
node tools/ai/oa_codex_retry.mjs --cwd ${HPW_WORK}/phaseC/wt --tag M-RELE --timeout-min 240 --max-agents 4 --retries 3 --task-file $D/M-RELE.task.md > $D/M-RELE.run.json 2>&1
for b in lean-hud phone-tray; do git merge-base --is-ancestor $b tonghop && echo "IN $b" || echo "MISSING $b"; done
echo "BATCH_DONE RELE $(git -C ${HPW_WORK}/phaseC/wt log --oneline -1)"
echo "MERGE_RELE DONE $(date +%H:%M)" >> $D/final_gate.log
bash $D/cleanup_work.sh >> $D/cleanup.log 2>&1
