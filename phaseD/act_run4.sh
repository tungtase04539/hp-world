#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
# 29/10 01:45: thay act_run3.sh — B lượt 1 NO-GO do Chrome không lên (thiếu RAM) → chạy B-R2 kiểm chứng ngay; chờ A; gộp A+B một lô.
cd ${HPW_REPO}; D=${HPW_WORK}/phaseD; A=$D/act; L=$D/final_gate.log; C=$D/c2; . $D/ramgate.sh
st() { grep -o 'STATUS: [A-Z-]*' $A/$1_REPORT.md 2>/dev/null | tail -1; }
alive() { hpw_sys count --type "node" --match "oa_codex" --match "--tag $1\s" | tr -d '\r'; }
( wt=act-style-b; printf '%s\n%s\n%s\n' "MODEL: gpt-6.1-sol (suy luận cao) · Worktree $D/$wt (nhánh $wt) · cổng 16960-16979" "$(cat $A/ACT-STYLE-B.md)" "$(cat $A/ACT-STYLE-B-R2.extra.md)" > $A/ACT-STYLE-B-R2.md
  ramgate 4; echo "ACT-STYLE-B-R2_START $(date +%H:%M)" >> $L
  node tools/ai/oa_codex_retry.mjs --cwd $D/$wt --tag ACT-STYLE-B-R2 --timeout-min 120 --max-agents 14 --retries 3 --task-file $A/ACT-STYLE-B-R2.md > $A/ACT-STYLE-B-R2.run.json 2>&1
  echo "ACT-STYLE-B-R2 $(st ACT-STYLE-B) commits=$(git log --oneline act-overlay..$wt | wc -l)" >> $L ) &
( until [ "$(alive ACT-STYLE-A)" = "0" ]; do sleep 30; done; echo "ACT-STYLE-A $(st ACT-STYLE-A) commits=$(git log --oneline act-overlay..act-style-a | wc -l)" >> $L ) &
wait
echo "ACT_STYLE_DONE A=$(st ACT-STYLE-A) B=$(st ACT-STYLE-B)" >> $L
