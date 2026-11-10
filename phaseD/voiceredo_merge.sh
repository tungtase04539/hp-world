#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
cd ${HPW_REPO}
D=${HPW_WORK}/phaseD; L=$D/final_gate.log
until grep -q "^VOICE_REDO" $L 2>/dev/null; do sleep 60; done
until grep -q -E "MERGED_AUDIOPROD|MERGE_MISSING_AUDIOPROD" $L 2>/dev/null; do sleep 60; done
[ "$(git log --oneline tonghop..voice-redo | wc -l)" -gt 0 ] && bash $D/merge_batch.sh VOICEREDO 12440-12449 voice-redo >> $D/c2/merge_VOICEREDO.log 2>&1
git merge-base --is-ancestor voice-redo tonghop && echo "MERGED_VOICEREDO" >> $L || echo "MERGE_MISSING_VOICEREDO" >> $L
