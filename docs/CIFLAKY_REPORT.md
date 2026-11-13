# CIFLAKY — điều tra CI dùng chung container (2026-11-13)

BASE: `582fba50008b8b711f462eeca026bcf8a7595b94`. Node v24.21.0; Linux, CPU quota 8, RAM 10 GiB. Bắt đầu 16:34:05 UTC. Bằng chứng `/work/evidence/`; báo cáo trong repo và evidence có cùng byte. Không dùng mạng/cài gói/browser/GPU/tác tử con.

Kết quả cập nhật 2026-11-13T19:15:30.237840+00:00. NO-GO: hai cổng latency chỉ đạt 17/20 solo, nên không đề xuất serialOnly. Stress/hồi quy chưa đủ điều kiện chấp nhận; mọi kết quả âm được giữ nguyên.

`require("uWebSockets.js")` không nạp được (`transport.txt`); TRANSPORT=auto dùng ws. Các kết quả box không đại diện lane uWS native. Đã đọc CLAUDE.md và KNOWLEDGE §8e; §8e ở snapshot là mục thời tiết, không có bảng CI/flaky như mô tả nhiệm vụ.

## Điều kiện và bằng chứng nền

- Đủ 12 REQUIRES trên `git show BASE:path`: `requires.json`. Raw census đúng lệnh yêu cầu: `census.txt` (1481 hit/595 file); inventory từng file/co-writer: `census_resources.json`, phân tích các file đích: `census_resources.md`.
- Stress BASE đúng args/cwd CI, 8 lanes ×3: `stress/base/config.json`, `results.ndjson`, `summary.json`. Hai gbre timeout 900 s; một lỗi slice 386,89 ms. Không OOM trong giai đoạn này.
- Đối chứng RSS hog: BASE nx80/nx82 đều trượt; sau sửa đều pass, container vẫn >6656 MiB. `stress/{red,fixed}/memory-results.ndjson`. Negative control tiêm VmRSS vượt ngân sách vào con thật vì RAM hộp không đủ cho cả sibling hog lẫn con >6,5 GiB: cả hai runner vẫn bắt, child exit 0 (`stress/fixed/tree-negative/summary.json`).
- nx102 polluter: lần đầu dưới tải timeout 15 s (giữ log), lần kiểm soát sau trượt chính xác assert shared-dir; bản sửa pass. Polluter được tạo sau spawn, ổn định trước snapshot của test và bị xoá finally.
- Guard v3 đỏ trên BASE (1 pass/2 fail, 872 ms), xanh sau sửa (3/3, 773 ms): `stress/red/guard-v3.tap`, `stress/fixed-guard-v3.tap`. Không cần network/deps ngoài Node. Guard từ chối mutable roots, spread ghi đè và tập PID tự nhận từ toàn cgroup.

- GBRE full solo pass trong 804326 ms: async/sync đều 86799087 byte, SHA-256 `706aa2b3e376e3a3f560480d0e17bf8ab666b2e1f7b06c730fe14cb5279ea3b2`; 6298840 slices, busyMs 363804,396. Thread CPU probe 0,643 ms (`stress/solo-gbre/`). BASE với 7 busy loops timeout 900108 ms; log giữ nguyên. Lượt busy có overlap selector/hồi quy, ghi rõ ở metadata.
- ai33 tự nhiên dưới 8 busy loops: 30/30 pass (`stress/red/ai33-load-results.ndjson`). Repro có barrier I/O vẫn đỏ tất định trên BASE; không dùng 30 pass để bác bỏ race.

- Guard net group dưới 7 busy loops + GBRE: 3/3, wrapper 1122 ms (`regression/guard-net-under-load.json`). Raw per-file control records là nguồn quyết định; wrapper phase2 của BASE busy trả 0 dù hàng con có timedOut/SIGKILL (`phase2-wrapper-note.json`), không tính đó là pass.

- Stress final đã có OOM thật: cgroup memory.peak chạm memory.max10737418240 byte, oom_kill4 ở mẫu18:19:46UTC. GBRE r1/r2 báo workerSIGKILL, outer Node exit1/signalnull; không phải timeout900s. `stress/final/oom-first.json` và các TAP giữ bằng chứng. Không giảm lane, sửa budget hoặc loại failure.

## Theo file

| File | Nguyên nhân và co-writer | Sửa / phân loại | Bằng chứng | BASE pass/total; p50/max | Final pass/total; p50/max |
|---|---|---|---|---|---|
| tests/nx80_queue_fixture_isolation.test.mjs + fixtures/nx80/runner.mjs | Container memory.current gồm toàn bộ CI; fixture con exit 0, RSS <=1298,68 MiB nhưng container peak 6767,52–8812,68 MiB. Mọi lane là co-writer. | FIXED: peak tổng RSS của cây đã theo dõi; cgroup chỉ enforce khi cgroup.procs là tập con; giữ raw diagnostics/OOM. | `stress/base/; nx80-retained/mismatch-summary.json; stress/fixed/memory-results.ndjson; stress/fixed/tree-negative/summary.json` | 0/3; 115510/116014 ms | 19/20; 87261/110963 ms |
| tests/nx82_gfx_contract_fixture_lifetime.test.mjs + fixtures/nx82/consumer_runner.mjs | Cùng lỗi phạm vi cgroup; các worker thread nằm trong RSS của process, contention fixture được tính cùng cây thuộc sở hữu. | FIXED: tổng VmRSS, ghi cgroupShared và sole-tenant peak; mọi trường cũ giữ nguyên, ngân sách 6656 MiB. | `stress/red/nx82-hog.tap; stress/fixed/nx82-hog.tap; stress/fixed/tree-negative/summary.json` | 0/3; 247345/248137 ms | 15/20; 343935/396077 ms |
| server/test/nx102_route_census.test.js | Assert toàn thư mục fixtures bắt tmp-* hợp lệ của nx170/196/197/203. Bản thân test alias cũng tạo tmp-* tại đó. | FIXED: mọi invocation có mkdtemp root riêng/finally; test setup kiểm root của mình rỗng và shared fixtures không có entry mới. | `stress/red-solo/nx102-polluter.tap; stress/fixed/nx102-polluter.tap; regression/a5-server.log` | 0/3; 405324/414105 ms | 1/20; 310723/387127 ms |
| tests/gfx_gbre_world.test.mjs | Guard 300 ms dùng wall clock trong bài byte parity, nên descheduling làm slice trượt. Co-runners là mọi lane CPU. | FIXED phạm vi clock: now = thread CPU, probe <=1 ms, fallback process CPU; giữ default 300 và hai worldSource/full JSON oracle; thêm slices>0. SERIAL_PROPOSED chỉ timeout host 1200 s, không serialOnly. | `stress/base/tests__gfx_gbre_world.test.mjs.r02.tap; cpu-clock.json; stress/solo-gbre/` | 0/3; 900015/900068 ms | 1/20; 693859/900033 ms |
| tests/j13b_ai.test.mjs | Wall gate chủ đích; stress làm trượt nhưng solo cũng trượt, nên chưa chứng minh chỉ do lane CI. | UNRESOLVED (NO-GO): chưa đủ điều kiện FIXED/SERIAL_PROPOSED; policy byte-identical. | `stress/base/; stress/solo/; scheduler-solo.json` | 1/3; 54227/58534 ms | 4/20; 43936/53865 ms |
| server/test/safety_filter.test.js | BASE dùng process.cpuUsage (khác mô tả wall). Bao gồm công việc compiler/GC nền của cùng process; solo cũng trượt. | UNRESOLVED (NO-GO): chưa đủ điều kiện FIXED/SERIAL_PROPOSED; giữ clock/1 ms/0,3 ms/5 batch/200 junk. | `stress/base/; stress/solo/; safety-profile/; scheduler-solo.json` | 2/3; 4536/5494 ms | 17/20; 3662/5207 ms |
| tests/ai/ai33.test.mjs | create thứ nhất mở/truncate tasks/<id>.json ngoài admission lock; create thứ hai đọc JSON chưa có byte trước khi check concurrency. Sandbox riêng, test cases await tuần tự; repro không patch timer. | PRODUCT_BUG ở tools/ai/ai33.mjs (read-only); chỉ xuất proposal patch, không serial/flaky. | `ai33_repro.mjs; stress/red/ai33-deterministic.log; patches/ai33.patch; regression/ai33-proposal.json` | 3/3; 3645/5091 ms | 20/20; 1916/4081 ms |

Các helper census tại `server/test/nx170_actor_gate.test.js`, `nx196_platform_gate.test.js`, `nx197_social_gate.test.js`, `nx203_safety_routes.test.js` đều FIXED về quyền sở hữu scratch: mkdtemp `nx102-<test>-` trong OS tmp hoặc parent evidence được caller cấp, từ chối parent nằm trong reviewed fixtures (kể cả qua symlink), xoá finally. Giữ các env override và toàn bộ assertion nghiệp vụ. Co-writers trên BASE là năm file census, không phải các reader JSON. Product `server/scripts/route_census.mjs` giữ nguyên.

## Cổng latency và serialOnly

| File | Solo đã hoàn tất | Kết luận |
|---|---|---|
| tests/j13b_ai.test.mjs | 17/20; 34736/45193 ms | Không đạt 20/20; không đủ điều kiện serialOnly |
| server/test/safety_filter.test.js | 17/20; 3288/5887 ms | Không đạt 20/20; không đủ điều kiện serialOnly |

CPU pressure trong cgroup lúc snapshot solo gần 0; không suy ra được nguyên nhân chỉ là contention từ CI. Diagnostic original/warm-junk có thêm instrument nên không phải gate chính thức; warm thêm đúng một junk không giải quyết p99 (`safety-profile/`). Không áp dụng thay đổi warm-up hoặc thêm attempt.

Đề xuất hiện tại (`serial.proposal.json`):

```json
{
  "serialOnly": [],
  "timeoutS": {
    "tests/gfx_gbre_world.test.mjs": 1200
  },
  "detail": {
    "tests/gfx_gbre_world.test.mjs": "SERIAL_PROPOSED (timeout only, no serialOnly entry). Corrected full byte-parity file passed solo in804326ms, p50=max804326ms (stress/solo-gbre/summary.json and TAP SHA/byte diagnostics); BASE8-lane attempts include two900s timeouts. Propose a reviewed1200s host envelope, never shrink work. The test currently has its own900000ms deadline, retained unchanged by this job: changing only the host cap does not extend that internal deadline. This is a proposal with that explicit limitation, not an applied acceptance bypass. Deliberate latency gates j13b and safety_filter each passed17/20solo, so neither qualifies for serialOnly; ai33 is PRODUCT_BUG and has no serial/flaky entry."
  }
}
```

Không có serial/flaky entry cho ai33. Patch proposal chuyển task JSON publication vào cùng admission lock; đã apply và kiểm trong bản copy ngoài repo, source sản phẩm trong repo giữ nguyên (`protected.json`, `regression/ai33-proposal.json`). Repro BASE pause đúng giữa open/truncate và write; positive proposal control release writer sau khi lời gọi thứ hai đã queue. Lần đầu thiếu lệnh patch đã được sửa bằng git apply; log inconclusive ban đầu được giữ và không dùng làm bằng chứng patch đạt.

## Hồi quy / việc còn lại

- A5 root: exit 1, 16 pass/3 fail; ba tên lỗi và miss `tests/pages/txp2c_modules.test.mjs: pinned Git input` giống BASE, không có tên mới (`regression/a5-root-comparison.json`).
- A5 server: candidate exit 1, 60 pass/8 fail/0 cancelled; BASE cùng lệnh exit 1, 55 pass/10 fail/3 cancelled. Tất cả tám tên lỗi candidate có trên BASE, không có tên lỗi mới (`regression/a5-server-comparison.json`). BASE còn năm tên lỗi timeout/shared-dir mà candidate đã qua. Lỗi nghiệp vụ gồm new-gap `off POST /v1/friends/redeem burst`, `goals/shop4` burst_setup_failure detail 23 và ratchet; không đổi assertion/allowance để làm xanh.
- Selection exact `--base --json --no-cache` ở `selection.json` mở FULL do helper memory mới có 52 dependent tests (>40). `selection-affected.json/txt` giữ đúng 80 file reach/stem trước FULL; áp list đó chọn 97 file gồm scanner consumers (`selection-executed.json`). Không chạy FULL có browser. Lượt `--run` này timeout 1800 s (SIGKILL), chỉ khởi chạy nhóm root+net; không có dòng TEST_SELECT pass cuối và không nhận 97 file là đã qua. E10/NX20/NX225 pin và NX79 đều có tên lỗi tương ứng trên BASE; đối chiếu NX79 ở `regression/selection-nx79-comparison.json`. Đây là A5 chưa hoàn tất.
- A3 GBRE có 7 busy loops: cả BASE và candidate đều bị host kill ở 900 s; candidate 900151 ms (`stress/fixed/gbre-load-results.ndjson`). CPU-clock sửa đúng scope của slice guard nhưng chưa đạt lệnh đầy đủ trong timeout. Selector dưới co-load cho phép hoàn tất byte parity ở 1137252 ms, không thay thế lần A3 bị timeout. A4 combined changed-root concurrency 8 đã đạt19/19, exit0, 762295ms (`regression/a4-mixed.json/log`); GBRE byte parity đầy đủ vẫn trùng SHA/bytes. Stress final8×20 bắt đầu18:07:35UTC sau khi mixed đã kết thúc, không overlap hồi quy. Chưa có file nào đủ điều kiện loại bằng serialOnly.
- `scope-check.json`, `protected.json`: trong WRITE_SET, không tạo ci/, runtime/product read-only giữ nguyên, fixtures sạch tại checkpoint. `assert_diff.txt` giải thích thay đổi assert; code commits `cd50d84`, `a809154`, `2d61de2`; `freeze.json` lưu hash từng code file trước T+95.

## Stress cuối và giới hạn chấp nhận

Lệnh: `timeout -k 5 4200 /usr/local/bin/node /work/evidence/stress.mjs --label final --lanes 8 --rounds 20 --files tests/nx80_queue_fixture_isolation.test.mjs tests/nx82_gfx_contract_fixture_lifetime.test.mjs server/test/nx102_route_census.test.js tests/gfx_gbre_world.test.mjs tests/j13b_ai.test.mjs server/test/safety_filter.test.js tests/ai/ai33.test.mjs`.

Bắt đầu `2026-11-13T18:07:35.981Z`, kết thúc `2026-11-13T19:15:02.397Z`; exit `1`, signal `None`. Có 8 lane, kế hoạch 20 vòng/file, không loại file bằng serialOnly. p50/max trong bảng chính tính trên mọi lượt hoàn tất, kể cả failure/timeout; mẫu chưa hoàn tất không được tính là pass.

| File | Pass/total (kế hoạch 20) | Timeout file 900 s | Signal |
|---|---:|---:|---|
| tests/nx80_queue_fixture_isolation.test.mjs | 19/20 | 0 | {"outer": {}, "failedWorkerRuns": {}} |
| tests/nx82_gfx_contract_fixture_lifetime.test.mjs | 15/20 | 0 | {"outer": {}, "failedWorkerRuns": {"SIGKILL": 2}} |
| server/test/nx102_route_census.test.js | 1/20 | 0 | {"outer": {}, "failedWorkerRuns": {"SIGKILL": 1}} |
| tests/gfx_gbre_world.test.mjs | 1/20 | 4 | {"outer": {"SIGKILL": 4}, "failedWorkerRuns": {"SIGKILL": 15}} |
| tests/j13b_ai.test.mjs | 4/20 | 0 | {"outer": {}, "failedWorkerRuns": {}} |
| server/test/safety_filter.test.js | 17/20 | 0 | {"outer": {}, "failedWorkerRuns": {}} |
| tests/ai/ai33.test.mjs | 20/20 | 0 | {"outer": {}, "failedWorkerRuns": {}} |

Lượt changed-root concurrency 8: exit `0`, signal `None`, duration `762295` ms (`regression/a4-mixed.json/log`). Không coi guard qua trước là toàn bộ nhóm qua.

Metadata lúc stress bắt đầu: phase2Complete=True, mixedComplete=True. Các job còn overlap nếu có được giữ trong metadata; không sửa số đếm để loại tải bất lợi.

Harness dùng hàng đợi FIFO với 8 lane; các vòng của cùng file có thể chồng nhau. Snapshot `stress/final/scheduler-snapshot.json` ghi 4 lượt GBRE đang chạy đồng thời. Giữ nguyên lịch chạy và mọi failure; không suy kết quả container 10 GiB này thành kết quả CI 24 GiB. `nx80-retained/archive-index.json` liệt kê các fixture đã lưu, gồm cả negative control có chủ đích; chỉ `stress/final/results.ndjson` quyết định số đếm acceptance.

Signal và error marker trong TAP chỉ phục vụ đối chiếu, có thể nằm trong bằng chứng fixture lồng nhau. Không kết luận OOM chỉ từ chuỗi SIGKILL; dùng memory.events của container cùng kết quả/lifecycle tiến trình con. Bảng signal tách outer process khỏi các failed run có worker marker.

Cgroup cuối: memory.events delta `{"low": 0, "high": 0, "max": 20186, "oom": 1128, "oom_kill": 20, "oom_group_kill": 0}`; sampled memory.current max `10507845632` byte. Cgroup memory.peak đã chạm memory.max 10737418240 byte (10 GiB); đợt oom_kill đầu ghi lúc18:19:46UTC (`stress/final/oom-first.json`). Các worker SIGKILL được đếm riêng với outer Node exit1/signalnull, không làm mất tín hiệu con trong bảng. Đây là toàn container, chỉ dùng diagnostic về tải/thiếu RAM; không đổi budget fixture. OOM/oom_kill checks của fixture giữ nguyên. `stress/final/container.ndjson` và `container-summary.json` là mẫu 10 s, không nhận là peak RSS chính xác.

GBRE vòng 20 pass trong 867687 ms: async/sync đều 86799087 byte và SHA-256 `706aa2b3e376e3a3f560480d0e17bf8ab666b2e1f7b06c730fe14cb5279ea3b2`; 6299329 slices, busyMs 415619,728, thread CPU resolution 0,997 ms (`stress/final/tests__gfx_gbre_world.test.mjs.r20.tap`). Không failed run cuối nào có marker `cgroup memory budget` hoặc `Street planning slice ... exceeds 300ms`; điều này không chuyển các timeout/OOM thành pass.

NX80 chỉ hỏng vòng 12: child của ca interrupted bị SIGKILL, classification `resource_kill`, RSS peak 1212821504 byte, cgroupShared=true, delta oom=79/oom_kill=3, không timeout/cancel và không có lỗi budget. Raw lifecycle/result nằm ở `nx80-retained/nx80-evidence-r29H4y/interrupted-mrYowk/result.json.gz`; đây là bằng chứng OOM thật, khác lỗi gán memory.current của sibling trên BASE.

Các lỗi của file đã sửa vẫn được ghi là failure của acceptance, kể cả khi tên lỗi kế thừa trên BASE. Không chuyển chúng thành pass vì đã tìm thấy cơ chế khác hoặc vì report có proposal.

Phân loại marker của từng failed run ở `failure-census.json` (có thể chồng nhau, không đổi số pass/fail):

| File | Marker lỗi trong stress cuối |
|---|---|
| tests/nx80_queue_fixture_isolation.test.mjs | other assertion/failure; inspect raw log=1 |
| tests/nx82_gfx_contract_fixture_lifetime.test.mjs | cgroup memory.events check=3; worker SIGKILL=2 |
| server/test/nx102_route_census.test.js | census assertion/control=18; worker SIGKILL=1 |
| tests/gfx_gbre_world.test.mjs | worker SIGKILL=15; file timeout 900s=4; outer SIGKILL=4 |
| tests/j13b_ai.test.mjs | j13b original wall gate=16 |
| server/test/safety_filter.test.js | safety original p99 gate=3 |
| tests/ai/ai33.test.mjs | không có failed run |

## Các file hỗ trợ thay đổi

| File | Signature / co-writer / sửa | Kiểm chứng |
|---|---|---|
| server/test/nx170_actor_gate.test.js | FIXED scratch: default fixtures parent chung với nx102/196/197/203; root mkdtemp riêng, giữ NX170_EVIDENCE_DIR và assertion. | A5 census case vẫn lỗi nghiệp vụ cùng tên trên BASE; không có 20-round riêng. regression/a5-server-comparison.json. |
| server/test/nx196_platform_gate.test.js | FIXED scratch: cùng co-writers; OUT giữ làm parent, mỗi invocation có leaf riêng/finally. | A5 file còn lỗi census kế thừa, không đổi assertion; không có p50/max file-level riêng. regression/a5-server*. |
| server/test/nx197_social_gate.test.js | FIXED scratch: cùng co-writers; NX197_EVIDENCE_DIR giữ làm parent đã kiểm, root riêng/finally. | A5 file còn lỗi census kế thừa cùng tên BASE; không có 20-round riêng. regression/a5-server*. |
| server/test/nx203_safety_routes.test.js | FIXED scratch: bỏ default fixtures parent, giữ options nghiệp vụ; root riêng/finally. | A5 file còn lỗi census kế thừa cùng tên BASE; không có 20-round riêng. regression/a5-server*. |
| tests/fixtures/nx80/memory.mjs | FIXED attribution helper: chứng minh cgroup.procs là tập con của các member PID thực; RSS không mất khi shared. | Owned-tree+hog và injected-overbudget controls, số đếm theo nx80/nx82 ở bảng chính; không phải file test độc lập. |
| tests/ci/ciflaky_guard.test.mjs | FIXED regression guard cho runRouteCensus và cgroup budget; không resource writer/network. | BASE red 1/3, fixed 3/3; net-under-load file 1/1, 1122 ms; không thuộc bảy file stress. |

Các runner nx80/nx82 và regression tests tương ứng có cùng bằng chứng/count ở bảng chính; helper chỉ thêm evidence fields và giữ sample cadence. A5 là một lệnh nhóm nên không suy file-level p50/max cho bốn census co-writer từ thời gian nhóm.

## Bằng chứng latency chi tiết

Solo j13b hỏng các vòng 11/14/19, mỗi vòng đã dùng cả ba attempt gốc; p95 khoảng 3,01–3,66 ms nhưng max 16,61–66,59 ms. Safety hỏng vòng 2/6/11; best batch p99 lần lượt 1,068/1,149/1,269 ms. `latency-summary.json` giữ mọi attempt/batch. Những số này bác điều kiện 20/20 solo; chưa chứng minh được lỗi test có thể sửa mà giữ nguyên policy. Hai file vì vậy được ghi UNRESOLVED, không gán nhầm FIXED/SERIAL_PROPOSED chỉ để đủ nhãn.

## Phạm vi và bàn giao

BASE worktree đã xoá đúng yêu cầu sau mọi lượt BASE (`base-removal.json`, exit 0). Repro ai33 có thể chạy bằng `node /work/evidence/ai33_repro.mjs /work/repo`: nguồn sản phẩm hiện tại có cùng hash với BASE, vẫn đỏ; không cần giữ worktree cũ. Repro chỉ dùng fetch stub/offline key fixture. Patch proposal nằm ngoài repo, chưa áp dụng.

Các code hash khớp `freeze.json` sau commit `2d61de2`; những commit sau chỉ cập nhật báo cáo. `audit.py`, `scope-check.json`, `protected.json`, `node-check.json`, `provides.json`, `assert_diff.txt`, `freeze-check.json` và `self_review.md` ghi kiểm cuối. Raw fixture evidence ngoài repo được gzip trong `nx80-retained/`; không commit dependencies/assets/evidence. `selection-refresh.json` xác nhận metadata selector mới nhất cùng selected set ban đầu. Không push/deploy/cài gói/gọi dịch vụ trả phí.

## CIFLAKY (2026-11-13)

Đo bộ nhớ theo cây process thuộc fixture; container memory.current chỉ enforce khi chứng minh sole tenant, còn lại là diagnostic. Cùng parent mkdtemp không đồng nghĩa cùng ownership: cleanup assertion phải kiểm root mình sở hữu và kiểm shared input không bị ghi thêm. Clock phải theo hợp đồng bài kiểm: byte parity có thể inject CPU clock, deliberate latency gate giữ clock/threshold/attempt nguyên trạng. Chỉ đề xuất serialOnly sau cả đỏ contention lẫn 20/20 solo; giữ nguyên mọi failed round. JSON publication và admission reader phải chia sẻ lock, không coi lỗi parse ngẫu nhiên là flaky để che product race. Đây là đoạn đề xuất cho KNOWLEDGE §8e; không sửa KNOWLEDGE.md trong job này.

STATUS: NO-GO: stress failed nx80 19/20; nx82 15/20; nx102 1/20; gbre_world 1/20; j13b_ai 4/20; safety_filter 17/20; ai33 20/20; A3 GBRE busy timeout; A5 selection incomplete; latency solo 17/20
