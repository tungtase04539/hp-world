#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
# 26/10 ~09h50: chủ dự án muốn phocang.app tối nay là bản ĐẦY ĐỦ (online) — chứng nhận online chạy SONG SONG với C2-P (worktree riêng), gộp sửa sau PIPE_DONE.
cd ${HPW_REPO}
D=${HPW_WORK}/phaseD; L=$D/final_gate.log; Q=$D/qa
until grep -q MERGED_FIXGO $L 2>/dev/null; do sleep 60; done
git worktree add --no-checkout $D/online-verify -b online-verify tonghop >/dev/null 2>&1; (cd $D/online-verify && git sparse-checkout set --no-cone '/*' '!/audit/' && git checkout -q online-verify)
node tools/ai/oa_codex_retry.mjs --cwd $D/online-verify --tag ONLINE-VERIFY --timeout-min 300 --max-agents 4 --retries 3 --task-file $Q/ONLINE_VERIFY.md > $Q/ONLINE-VERIFY.run.json 2>&1
echo "ONLINE_VERIFY $(grep -o '"ok":[a-z]*' $Q/ONLINE-VERIFY.run.json | tail -1) $(grep -o 'STATUS: [A-Z-]*' $Q/ONLINE_VERIFY_REPORT.md 2>/dev/null | tail -1)" >> $L
until grep -q PIPE_DONE $L 2>/dev/null; do sleep 60; done
[ "$(git log --oneline tonghop..online-verify | wc -l)" -gt 0 ] && bash $D/merge_batch.sh OVERIFY 10950-10959 online-verify
git merge-base --is-ancestor online-verify tonghop && echo "OVERIFY_MERGED $(git -C ${HPW_WORK}/phaseC/wt log --oneline -1)" >> $L || echo "OVERIFY_NOT_MERGED" >> $L
