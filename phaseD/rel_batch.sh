#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
# 29/10: gộp MỘT lô mọi nhánh đợt này khi xong: act-style-a + act-style-b (có act-overlay), helmet, traffic-logic (có traffic-heads).
cd ${HPW_REPO}; D=${HPW_WORK}/phaseD; L=$D/final_gate.log; C=$D/c2
until grep -q "^ACT_STYLE_DONE" $L && grep -q "^TRAFFIC-LOGIC STATUS" $L; do sleep 60; done
pick() { grep -o 'STATUS: [A-Z-]*' $1 2>/dev/null | tail -1; }
BRS=""
[ "$(pick $D/act/ACT-STYLE-A_REPORT.md)" = "STATUS: GO" ] && BRS="$BRS act-style-a" || echo "REL_HOLD act-style-a" >> $L
[ "$(pick $D/act/ACT-STYLE-B_REPORT.md)" = "STATUS: GO" ] && BRS="$BRS act-style-b" || echo "REL_HOLD act-style-b" >> $L
[ -z "$(echo $BRS | grep act-style)" ] && BRS="$BRS act-overlay"
BRS="$BRS helmet"   # chức năng GO; hiệu năng đo lại lúc máy yên sau gộp
[ "$(pick $D/traffic/TRAFFIC-LOGIC_REPORT.md)" = "STATUS: GO" ] && BRS="$BRS traffic-logic" || echo "REL_HOLD traffic-logic" >> $L
echo "REL_BATCH start:$BRS $(date +%H:%M)" >> $L
bash $D/merge_batch.sh RELB 15990-15999 $BRS >> $C/merge_RELB.log 2>&1
for b in $BRS; do git merge-base --is-ancestor $b tonghop && echo "MERGED_$b" >> $L || echo "MERGE_MISSING_$b" >> $L; done
echo "REL_MERGED $(git log --oneline -1 tonghop) $(date +%H:%M)" >> $L
