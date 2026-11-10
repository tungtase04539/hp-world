#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
cd ${HPW_REPO}
D=${HPW_WORK}/phaseD; wt=d-tut
git worktree add --no-checkout $D/$wt -b $wt tonghop >/dev/null 2>&1; (cd $D/$wt && git sparse-checkout set --no-cone '/*' '!/audit/' && git checkout -q $wt)
node tools/ai/oa_codex_retry.mjs --cwd $D/$wt --tag TUT-A --timeout-min 360 --max-agents 4 --retries 3 --task-file $D/tut/TUT_A.md > $D/tut/TUT-A.run.json 2>&1
echo "TUT-A $(grep -o '"ok":[a-z]*' $D/tut/TUT-A.run.json | tail -1)"
BR="d-qasweep d-ld-guide d-ld-load d-ld-queue d-ld-home d-ld-feedback d-ld-invite d-ld-social d-ld-quan d-ld-clock d-ld-life1 d-ld-life2 d-ld-interior d-traffic fix-ride fix-lamps fix-tbc fix-lechan fix-feet"
while true; do miss=""; for b in $BR; do git rev-parse -q --verify refs/heads/$b >/dev/null && git merge-base --is-ancestor $b tonghop || miss="$miss $b"; done; [ -z "$miss" ] && break; echo "$(date +%H:%M) tut waits:$miss" > $D/tut/tut_wait.status; sleep 300; done
git -C $D/$wt merge -q --no-edit tonghop -m "d-tut: sync tonghop before TUT-B" || echo "SYNC CONFLICT — TUT-B sẽ giải"
node tools/ai/oa_codex_retry.mjs --cwd $D/$wt --tag TUT-B --timeout-min 420 --max-agents 4 --retries 3 --task-file $D/tut/TUT_B.md > $D/tut/TUT-B.run.json 2>&1
echo "TUT-B $(grep -o '"ok":[a-z]*' $D/tut/TUT-B.run.json | tail -1)"
bash $D/review_fix.sh $wt TUT tut/TUT_B.md $D/tut/TUT_B_REPORT.md gpt-6.1-sol gpt-6.1-sol 10130-10139
bash $D/merge.sh $wt TUT 10130-10139
echo TUT_DONE
