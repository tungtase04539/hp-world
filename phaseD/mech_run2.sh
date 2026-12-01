#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
# 26/10 ~17h40: chủ dự án "Thiết kế được hay hơn càng tốt" — sau MECH-AUDIT: MECH-DESIGN (8 cải tiến + 3 cơ chế mới) → dựng SONG SONG 4 mục ưu tiên trên nhánh riêng (KHÔNG gộp tối nay; Claude gộp sau khi chủ dự án xem)
cd ${HPW_REPO}
D=${HPW_WORK}/phaseD; M=$D/mech
until grep -q '"ok":' $M/MECH-AUDIT.run.json 2>/dev/null; do sleep 60; done
node tools/ai/oa_codex_retry.mjs --cwd $D/d-mech --tag MECH-DESIGN --timeout-min 150 --max-agents 4 --retries 2 --task-file $M/MECH_DESIGN.md > $M/MECH-DESIGN.run.json 2>&1
echo "MECH_DESIGN $(grep -o '"ok":[a-z]*' $M/MECH-DESIGN.run.json | tail -1)"
# 4 mục đầu theo INDEX.md (đánh dấu làm trước) → mỗi mục một nhánh mech-build-N
mapfile -t TOP < <(ls $M/design/MECH_*.md 2>/dev/null | head -4)
n=0; for f in "${TOP[@]}"; do n=$((n+1)); wt=mech-build-$n; p=$((11500+n*20))
  git worktree add --no-checkout $D/$wt -b $wt tonghop >/dev/null 2>&1; (cd $D/$wt && git sparse-checkout set --no-cone '/*' '!/audit/' && git checkout -q $wt)
  printf 'MODEL: gpt-6.1-sol · BASE: tonghop · Worktree ${HPW_WORK}/phaseD/%s (nhánh %s — KHÔNG gộp tối nay) · cổng %s–%s\nVIỆC MECH-BUILD-%s: DỰNG đúng đặc tả %s (đọc kỹ + phaseD/mech/design/INDEX.md + KNOWLEDGE.md + UI_KIT.md). npm ci trước khi test. Test đơn vị + e2e trình duyệt (gpulock + .sh) PC + điện thoại, ảnh trước/sau → phaseD/mech/build-%s/, tests/pages + wave7 (+ tests/net, npm test máy chủ chỉ SO-9 nếu đụng máy chủ), diag lite/full 0 lỗi JS. Mỗi gói 1 commit + KNOWLEDGE §10. Báo cáo phaseD/mech/MECH_BUILD_%s_REPORT.md. Luật: CLAUDE.md + KNOWLEDGE.md; không tạo tác tử con; không push/deploy; tự tắt server/Chrome. Trả lời ngắn.\n' "$wt" "$wt" "$p" "$((p+19))" "$n" "$f" "$n" "$n" > $M/MECH-BUILD-$n.task.md
  ( node tools/ai/oa_codex_retry.mjs --cwd $D/$wt --tag MECH-BUILD-$n --timeout-min 240 --max-agents 4 --retries 3 --task-file $M/MECH-BUILD-$n.task.md > $M/MECH-BUILD-$n.run.json 2>&1
    echo "MECH_BUILD_$n $(grep -o '"ok":[a-z]*' $M/MECH-BUILD-$n.run.json | tail -1) $(basename $f)" ) &
done
wait; echo MECH_DONE
