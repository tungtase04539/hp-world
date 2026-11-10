#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
# 26/10 ~19h50: dựng 4 thiết kế cơ chế ưu tiên (thư mục design ở d-mech đã chép sang phaseD/mech/design) — nhánh riêng, KHÔNG gộp tới khi chủ dự án xem
cd ${HPW_REPO}
D=${HPW_WORK}/phaseD; M=$D/mech
n=4; for f in $M/design/MECH_05_*.md $M/design/MECH_06_*.md $M/design/MECH_07_*.md $M/design/MECH_08_*.md; do n=$((n+1)); wt=mech-build-$n; p=$((11500+n*20))
  git worktree add --no-checkout $D/$wt -b $wt tonghop >/dev/null 2>&1; (cd $D/$wt && git sparse-checkout set --no-cone '/*' '!/audit/' && git checkout -q $wt)
  printf 'MODEL: gpt-6.1-sol · BASE: tonghop · Worktree '"${HPW_WORK}"'/phaseD/%s (nhánh %s — KHÔNG gộp tối nay) · cổng %s–%s\nVIỆC MECH-BUILD-%s: DỰNG đúng đặc tả %s (đọc kỹ + '"${HPW_WORK}"'/phaseD/mech/design/INDEX.md + MECH_AUDIT_REPORT.md + KNOWLEDGE.md + UI_KIT.md). Ưu tiên chất lượng cảm giác chơi (tín hiệu/phản hồi rõ, nhịp hay). npm ci (server/ + tools/qa/) trước khi test. Test đơn vị + e2e trình duyệt (gpulock + .sh) PC + điện thoại, ảnh trước/sau → '"${HPW_WORK}"'/phaseD/mech/build-%s/ + index.html, tests/pages + wave7 (+ tests/net, npm test máy chủ chỉ SO-9 nếu đụng máy chủ), diag lite/full 0 lỗi JS. Mỗi gói 1 commit + KNOWLEDGE §10. Báo cáo '"${HPW_WORK}"'/phaseD/mech/MECH_BUILD_%s_REPORT.md. Luật: CLAUDE.md + KNOWLEDGE.md; không tạo tác tử con; không push/deploy; tự tắt server/Chrome. Trả lời ngắn.\n' "$wt" "$wt" "$p" "$((p+19))" "$n" "$f" "$n" "$n" > $M/MECH-BUILD-$n.task.md
  ( node tools/ai/oa_codex_retry.mjs --cwd $D/$wt --tag MECH-BUILD-$n --timeout-min 300 --max-agents 4 --retries 3 --task-file $M/MECH-BUILD-$n.task.md > $M/MECH-BUILD-$n.run.json 2>&1
    echo "MECH_BUILD_$n $(grep -o '"ok":[a-z]*' $M/MECH-BUILD-$n.run.json | tail -1) $(basename $f)" ) &
done
wait; echo MECH_BUILDS_DONE
