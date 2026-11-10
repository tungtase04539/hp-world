#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
# 26/10 ~10h20: bản dựng tonghop bị bộ chặn từ chối (chữ "Google" ở giao diện đăng nhập + 'ws' trong supabase) → sửa sau MERGED_FIXGO, gộp ngay (trước MERGED_ALL nếu kịp) → BUILDGUARD.done
cd ${HPW_REPO}
D=${HPW_WORK}/phaseD; L=$D/final_gate.log; wt=buildguard
until grep -q MERGED_FIXGO $L 2>/dev/null; do sleep 60; done
git worktree add --no-checkout $D/$wt -b $wt tonghop >/dev/null 2>&1; (cd $D/$wt && git sparse-checkout set --no-cone '/*' '!/audit/' && git checkout -q $wt)
node tools/ai/oa_codex_retry.mjs --cwd $D/$wt --tag BUILD-GUARD --timeout-min 120 --max-agents 4 --retries 3 --task-file $D/c2/BUILDGUARD.md > $D/c2/BUILD-GUARD.run.json 2>&1
echo "BUILDGUARD_BUILT $(grep -o '"ok":[a-z]*' $D/c2/BUILD-GUARD.run.json | tail -1)" >> $L
grep -q MERGED_ALL $L && { until grep -q PIPE_DONE $L 2>/dev/null; do sleep 60; done; }
bash $D/merge_batch.sh BUILDGUARD 11170-11179 $wt
git merge-base --is-ancestor $wt tonghop && { echo "BUILDGUARD_MERGED" >> $L; touch $D/BUILDGUARD.done; } || echo BUILDGUARD_NOT_MERGED >> $L
