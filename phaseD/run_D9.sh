#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
# Chờ Pha C (C-tonghop) chạy xong rồi làm D9 từ nhánh tonghop (song song D1/D4/D6 của run_D.sh); C2 sẽ chờ tới khi không còn tác tử.
cd ${HPW_REPO}
until hpw_sys exists --type "node" --match "C-tonghop"; do sleep 120; done
while hpw_sys exists --type "node" --match "C-tonghop"; do sleep 120; done
D=${HPW_WORK}/phaseD
git worktree add --no-checkout $D/d-auth -b d-auth tonghop >/dev/null 2>&1; (cd $D/d-auth && git sparse-checkout set --no-cone '/*' '!/audit/' && git checkout -q d-auth)
node tools/ai/oa_codex_retry.mjs --cwd $D/d-auth --tag D9-auth --timeout-min 360 --max-agents 4 --retries 3 --task-file $D/D9_auth.md > $D/D9-auth.run.json 2>&1
tail -c 1500 $D/D9-auth.run.json
