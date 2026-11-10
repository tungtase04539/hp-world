#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
# 26/10 ~20h: chủ dự án "Tốc độ lên" — thay release_run6: DEMO16 chạy SONG SONG với OV3 (đang chạy) → gộp cả hai → OV4 ‖ C2-P2 không được (C2-P2 cần máy yên) ⇒ OV4 → C2-P2 → OV5 → NIGHT_DONE
cd ${HPW_REPO}
D=${HPW_WORK}/phaseD; L=$D/final_gate.log; W=${HPW_WORK}/phaseC/wt; C=$D/c2; Q=$D/qa
mk() { git worktree add --no-checkout $D/$1 -b $1 tonghop >/dev/null 2>&1; (cd $D/$1 && git sparse-checkout set --no-cone '/*' '!/audit/' && git checkout -q $1); }
merge1() { [ "$(git log --oneline tonghop..$2 2>/dev/null | wc -l)" -gt 0 ] && bash $D/merge_batch.sh $1 $3 $2 >> $C/merge_$1.log 2>&1; git merge-base --is-ancestor $2 tonghop && echo "MERGED_$1 $(git -C $W log --oneline -1)" >> $L || echo "MERGE_MISSING_$1" >> $L; }
( mk demo16; node tools/ai/oa_codex_retry.mjs --cwd $D/demo16 --tag DEMO16 --timeout-min 240 --max-agents 4 --retries 3 --task-file $Q/DEMO16.md > $Q/DEMO16.run.json 2>&1
  echo "DEMO16 $(grep -o '"ok":[a-z]*' $Q/DEMO16.run.json | tail -1)" >> $L ) &
until grep -q '"ok":' $Q/OV3.run.json 2>/dev/null; do sleep 60; done
echo "OV3 $(grep -o '"ok":[a-z]*' $Q/OV3.run.json | tail -1) $(grep -o 'STATUS: [A-Z-]*' $Q/OV3_REPORT.md 2>/dev/null | tail -1)" >> $L
merge1 OV3 ov3 11790-11799
wait
merge1 DEMO16 demo16 11750-11759
ov() { n=$1; prev=$2; mk ov$n
  t=$(cat $Q/OV3.md); t=${t//ov3 (nhánh ov3)/ov$n (nhánh ov$n)}; t=${t//OV3_REPORT.md/OV${n}_REPORT.md}; t=${t//phaseD\/qa\/ov3\//phaseD\/qa\/ov$n\/}; t=${t//LƯỢT 3/LƯỢT $n}; t=${t//OV2_REPORT.md/${prev}_REPORT.md}
  printf '%s\n' "$t" > $Q/OV$n.md
  node tools/ai/oa_codex_retry.mjs --cwd $D/ov$n --tag OV$n --timeout-min 240 --max-agents 4 --retries 3 --task-file $Q/OV$n.md > $Q/OV$n.run.json 2>&1
  echo "OV$n $(grep -o '"ok":[a-z]*' $Q/OV$n.run.json | tail -1) $(grep -o 'STATUS: [A-Z-]*' $Q/OV${n}_REPORT.md 2>/dev/null | tail -1)" >> $L
  merge1 OV$n ov$n $((11760+n*10))-$((11769+n*10)); }
ov 4 OV3
node tools/ai/oa_codex_retry.mjs --cwd $W --tag C2-P2 --timeout-min 300 --max-agents 1 --retries 3 --task-file $C/C2P.md > $C/C2-P2.run.json 2>&1
echo "C2P2 $(grep -o 'STATUS: [a-z-]*' ${HPW_WORK}/phaseC/DEMO_READY.md 2>/dev/null | tail -1)" >> $L
ov 5 OV4
echo "NIGHT_DONE $(git -C $W log --oneline -1)" >> $L
