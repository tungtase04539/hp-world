#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
cd ${HPW_REPO}
D=${HPW_WORK}/phaseD; L=$D/final_gate.log; Q=$D/qa; wt=voice-redo
B=voice-on; [ "$(git log --oneline voice-on..audio-prod 2>/dev/null | wc -l)" -gt 0 ] && B=audio-prod
git worktree add --no-checkout $D/$wt -b $wt $B >/dev/null 2>&1; (cd $D/$wt && git sparse-checkout set --no-cone '/*' '!/audit/' && git checkout -q $wt)
node tools/ai/oa_codex_retry.mjs --cwd $D/$wt --tag VOICE-REDO --timeout-min 150 --max-agents 4 --retries 3 --task-file $Q/VOICE_REDO.md > $Q/VOICE-REDO.run.json 2>&1
echo "VOICE_REDO $(grep -o '"ok":[a-z]*' $Q/VOICE-REDO.run.json | tail -1) base=$B" >> $L
