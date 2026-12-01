#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
# 28/10 19h05: đo hiệu năng toàn ma trận bằng bộ đo của UI3-PERF (tác tử dừng sớm ở 1/32 ô). Mã chạy = 08531dd7 (nhánh u3-perf2 chỉ thêm bộ đo).
# Các tác tử sửa lỗi chỉ được mở Chrome/diag sau khi có ui3/PERF_QUIET_DONE.
D=${HPW_WORK}/phaseD; L=$D/final_gate.log; U=$D/ui3; O=$U/ui3-perf/final; P=$D/u3-perf2
cd $P; echo "UI3_PERF_MEASURE_START $(date +%H:%M)" >> $L
node tools/qa/ui3_perf_ab.mjs --calibrate --out $O > $O/calibrate.log 2>&1
if node -e "process.exit(require('$O/parallel-calibration.json').allowed?0:1)" 2>/dev/null; then M=parallel; node tools/qa/ui3_perf_ab.mjs --evidence --parallel --out $O > $O/evidence.log 2>&1
else M=serial; node tools/qa/ui3_perf_ab.mjs --evidence --out $O > $O/evidence.log 2>&1; fi
echo "evidence exit=$?" >> $O/evidence.log
node tools/qa/ui3_perf_ab.mjs --report --out $O > $O/report.log 2>&1
touch $U/PERF_QUIET_DONE; echo "UI3_PERF_MEASURED $(date +%H:%M) mode=$M" >> $L
