#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
# 27/10 4h40: OV6 NO-GO (giọng NPC chờ duyệt, Hội chưa nghiệm thu hết, chủ dự án chơi thử) → HOI-QA ‖ VOICE-AUDITION → gộp HOI → C2-P3 đo hiệu năng máy yên → dựng thử phocang cuối → MORNING_READY
cd ${HPW_REPO}
D=${HPW_WORK}/phaseD; L=$D/final_gate.log; C=$D/c2; Q=$D/qa; W=${HPW_WORK}/phaseC/wt
mk() { git worktree add --no-checkout $D/$1 -b $1 tonghop >/dev/null 2>&1; (cd $D/$1 && git sparse-checkout set --no-cone '/*' '!/audit/' && git checkout -q $1); }
until grep -q OV6_DONE $L 2>/dev/null; do sleep 30; done
( mk hoi-qa; node tools/ai/oa_codex_retry.mjs --cwd $D/hoi-qa --tag HOI-QA --timeout-min 180 --max-agents 4 --retries 3 --task-file $Q/HOI_QA.md > $Q/HOI-QA.run.json 2>&1
  echo "HOI_QA $(grep -o 'STATUS: [A-Z-]*' $Q/HOI_QA_REPORT.md 2>/dev/null | tail -1)" >> $L
  [ "$(git log --oneline tonghop..hoi-qa | wc -l)" -gt 0 ] && bash $D/merge_batch.sh HOIQA 12160-12169 hoi-qa >> $C/merge_HOIQA.log 2>&1
  git merge-base --is-ancestor hoi-qa tonghop && echo "MERGED_HOIQA" >> $L ) &
( mk voice-aud; node tools/ai/oa_codex_retry.mjs --cwd $D/voice-aud --tag VOICE-AUDITION --timeout-min 90 --max-agents 4 --retries 2 --task-file $Q/VOICE_AUDITION.md > $Q/VOICE-AUDITION.run.json 2>&1
  echo "VOICE_AUDITION $(grep -o '"ok":[a-z]*' $Q/VOICE-AUDITION.run.json | tail -1)" >> $L ) &
wait
node tools/ai/oa_codex_retry.mjs --cwd $W --tag C2-P3 --timeout-min 120 --max-agents 1 --retries 2 --task-file $C/C2P.md > $C/C2-P3.run.json 2>&1
echo "C2P3 $(grep -o 'STATUS: [a-z-]*' ${HPW_WORK}/phaseC/DEMO_READY.md 2>/dev/null | tail -1)" >> $L
(cd $W && node tools/deploy_pages.mjs --project phocang --commit $(git rev-parse --short tonghop) --out ${HPW_WORK}/rel/dist-phocang-final --dry-run > $D/rel/final_dryrun.log 2>&1)
echo "MORNING_READY $(git -C $W log --oneline -1)" >> $L
