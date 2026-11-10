#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
# Pha D: D2/D3/D5 chạy ngay (cổng ≤4 tác tử); sau khi Pha C (C-tonghop) xong: D1/D4/D6 từ nhánh tonghop; rồi C2 độc quyền.
cd ${HPW_REPO}
D=${HPW_WORK}/phaseD
R() { node tools/ai/oa_codex_retry.mjs --cwd "$1" --tag "$2" --timeout-min 360 --max-agents 4 --retries 3 --task-file "$D/$3" > "$D/$2.run.json" 2>&1; echo "DONE $2 $(grep -o '"ok":[a-z]*' "$D/$2.run.json" | tail -1)"; }
R $D/d-feedback D2-feedback D2_feedback.md &
R $D/d-ops D3-ops D3_ops.md &
R $D/d-brand D5-brand D5_brand_legal.md &
wait
echo EARLY_D_DONE
# chờ Pha C bắt đầu rồi xong
until hpw_sys exists --type "node" --match "C-tonghop"; do sleep 120; done
while hpw_sys exists --type "node" --match "C-tonghop"; do sleep 120; done
for b in d-econ d-content d-devices; do git worktree add --no-checkout $D/$b -b $b tonghop >/dev/null 2>&1; (cd $D/$b && git sparse-checkout set --no-cone '/*' '!/audit/' && git checkout -q $b); done
R $D/d-econ D1-economy D1_economy.md &
R $D/d-content D4-content D4_content.md &
R $D/d-devices D6-devices D6_devices.md &
wait
echo LATE_D_DONE
until hpw_sys none --match "oa_codex|blender"; do sleep 120; done
node tools/ai/oa_codex_retry.mjs --cwd ${HPW_WORK}/phaseC/wt --tag C2-final --timeout-min 480 --max-agents 1 --retries 3 --task-file $D/C2_final.md > ${HPW_WORK}/phaseC/C2-final.run.json 2>&1
grep -o "STATUS: [a-z-]*[^\"]\{0,120\}" ${HPW_WORK}/phaseC/C2-final.run.json | tail -1
echo DEMO_PIPELINE_DONE
