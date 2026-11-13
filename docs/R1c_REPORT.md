# R1c — báo cáo vành A góc Tây Nam

Base: `079a7d6b7b106f66647e370bc1d227f7f7a529a4`; nhánh `mac/R1c`.
Hợp đồng: APPROACH_R1 wave 2, schema bàn giao `hp.ring-a.sector/1`.

Lượt sinh đã dừng ở deep validation bắt buộc của ô `-1,11`. Không có index,
không có inventory được chứng nhận và không có payload đủ 146 ô để bàn giao.
Giữ driver fail-closed, fixture nguyên byte, test coverage và tài liệu API.
Các file chung và runtime nguyên vẹn.

## Bằng chứng nguồn

- REQUIRES nguồn 20/20: `requires.json`; không đọc hoặc tổng hợp final_gate.log.
- CSV SHA-256: `32fb2fbd593a86c1d8a3f146bc033448ea143fa0adb9a966e048061343ab8c11`.
- Sectors SHA-256: `51797e4bac2b9b70ade5734266132fa9123eed85346a05c0507891e7174ed768`.
- Input fixture SHA-256: `aa07d394bc5f77878848b0ec6cb6d610a0014900561236b418b9f74aaf2551bd`.
- SHA source và OVERTURE_MANIFEST, kích thước/pin: `inputs.txt`.
- Driver cuối SHA-256: `0b2233121efdf011aca6b507ca4ab0c4af9d33cdf74b5d88b4a7c78334005116`.
- Test SHA-256: `ce037f2ac2a91f86ab61cce04578ed566e6fb34848e1ca88429cffea1783add8`.
- Census base trước sửa: `census.txt`.
- Tập owned là 146 key, 133 A + 13 B-border; chi tiết trong fixture.

## Lỗi chặn

Run 1 exit 1, wall 28,08 s; peak RSS `/usr/bin/time -l` 1.530.609.664 byte.
Partition wall 25.630,15825 ms, đủ 1.632 key, spill peak 519.935.166 byte.
Partition counts: bbox=437119, within10km=362407, A=150502, B=186427,
eligible=326764, rbBand=4734; toàn bộ counts/reconciliation ở run1.log.
`resourceEvidence:'darwin-adapter: cgroup=process RSS'`: RSS process,
không phải cgroup memory. Đúng ba worker, heap chính 2.048 MiB,
`resourceLimits.maxOldGenerationSizeMb:768` mỗi worker. Không mở browser/GPU
cho gate riêng; browser test có sẵn do selector chọn được ghi riêng dưới đây.

Deep validator từ chối cả ba payload đầu tiên. Queue dừng; không có key nào
được chấp nhận:

| Key | Source records | Kit records | Null building heights | Null plan height/floors | Deep valid |
| --- | ---: | ---: | ---: | ---: | --- |
| -1,10 | 23 | 23 | 23 | 23/23 | false |
| -1,11 | 11 | 11 | 11 | 11/11 | false |
| -1,12 | 130 | 130 | 130 | 130/130 | false |
| 143 key còn lại | Chưa chạy | Chưa chạy | Chưa đo | Chưa đo | Chưa kiểm |

`processCell` trên detached base, cùng partition/key `-1,11`, tái hiện chính
xác 30 lỗi: 11 TUPLE building, 11 PLAN record, 8 PLAN LOD/FULL identity.
`base-repro.json`, `base-repro.log`, `retained_cells.json` ghi dữ liệu kiểm.
`base_failure_comparison.json`: cùng 30 lỗi và 5/5 file raw-identical trên
base. `key_status.json` liệt kê đủ 146 key, số records/sourceRecords của ba
key bị từ chối và trạng thái chưa chạy của 143 key còn lại.
`ringFailure:null` vì đây là deep-validation failure, không phải builder throw.
Không sửa shared code, không điền chiều cao/tầng, không bỏ key hoặc hạ deep gate.
Run 2 và `--check` không chạy vì run 1 chưa hoàn thành; lý do ở `run2.log`,
`check.log`. Đây không phải thiếu thời gian; không chứng nhận determinism.

## Ngân sách và HOST

Chưa có sector p95/max/sum hợp lệ; không ngoại suy từ payload bị từ chối.
Không có budget fit claim. Block dự kiến bắt buộc `claim:"none", fits:null`.

| Tier | p95 calls/tris/geometryBytes | max | sum | options và RING_BUDGET.source.perCell |
| --- | --- | --- | --- | --- |
| T3 | Chưa có 146 ô deep-valid | Chưa có | Chưa có | 5 / 8055 / 2988370 |
| T2 | Chưa có 146 ô deep-valid | Chưa có | Chưa có | 5 / 8055 / 2988370 |
| T2M | Chưa có 146 ô deep-valid | Chưa có | Chưa có | 4 / 7938 / 2928732 |
| T1 | Chưa có 146 ô deep-valid | Chưa có | Chưa có | 4 / 7938 / 2928732 |
| T0 | Chưa có 146 ô deep-valid | Chưa có | Chưa có | 1 / 7883 / 2867124 |

HOST: owner XB8c1/XB8b1 sửa null height/floors trong pipeline chung; sau đó
chạy lại toàn bộ hai lượt. Mix toàn sector chưa có, không tuyên bố danh sách
not-waived over-cap rỗng; driver lấy trực tiếp compact mix, không phân loại lại.
`ring_budget --check` exit 1 giống nguyên byte trên detached base: stale
sources/geometry/upstream/environment/lod fingerprints và thiếu môi trường /
whole-ring evidence. Phân loại `base/env` theo dispatch; không phải hồi quy
R1c. File `budget_check.json`, `budget_check_base.json`, các exit/stderr đi kèm.

## Lệnh và gate

Các lệnh dài đi qua `node "$OUT/deadline.mjs" <giây> ...`; wrapper detached,
xác minh ancestry và cwd trước signal chỉ nhóm con tự tạo. Các fixture
watchdog/I1e có sẵn lỗi `/proc` để lại probe/timer sau assertion; đã thu hồi
đúng các PID con của chính candidate/control sau khi kiểm tra ancestry đến
shell của session và cwd. Bằng chứng: `selector_fixture_cleanup.json`,
`base_watchdog_ownership.json`, `i1e_fixture_cleanup.json`, các cleanup checks.
Không signal PID của job khác hoặc chọn PID theo tên/cmdline/port/base SHA.
Deadline và logs nằm trong jobs-out/R1c.

| Gate | Lệnh / bằng chứng | Exit / kết quả |
| --- | --- | --- |
| A0/A1 | source regex trên git show base; hash input; git grep base tests/tools | 20/20; PIN_OK; census ghi nhận |
| A2 | 3000 node --max-old-space-size=2048 tools/data/ring_a_sw.mjs --input IN --out OUT/ring_a/sw --scratch S1 | 1; run1.log; 0/146 deep-valid |
| A2 lần 2/check | run2.log, check.log | NOT RUN sau fail bắt buộc |
| A3 base-red | 600 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/ring_a_sw.test.mjs | 1; 0 pass / 7 fail / 0 skip; R1c missing 146 owned keys |
| A3 final | cùng lệnh, final.tap; thêm plain node --test, plain.tap | cả hai exit 1; 3 pass / 4 fail / 0 skip vì thiếu output được chứng nhận |
| A4 | 600 node tools/gfx/ring_budget.mjs --check | 1, giống nguyên byte trên detached base; base/env |
| A5 regression 15 file | regression.tap, regression_base.tap | Candidate exit 1: 103 pass / 4 fail / 1 skip; base có test mới nhưng chưa có driver: 100 pass / 7 fail / cùng 1 skip |
| A5 brand | dl 300 node tools/ci_brand_grep.mjs | exit 0; brand_grep.log |
| A5 selector | selection.json, selection_filewise.json, selection_run.json, test_select.log | exit 1; 954 pass / 22 fail / 12 skip, 74 file; không full |
| A6 | fence_check.json, pages_check.json, provides.json | Fence đạt: 5 Add; mapdata raw SHA giữ nguyên; Pages files=[]; content 0 byte; Provides chỉ 2/4 |

Bốn test own còn đỏ là coverage, index/inventory, seams và budget: không tạo
index giả để đổi thành xanh. Quadrant và validators key/CSV drift đều xanh,
không chạy generation 92 MB trong test. Test tự nạp register trước import repo.

## Selector và phân loại hồi quy

`SELECTOR_FULL_SKIPPED`: lệnh JSON gốc theo pinned base yêu cầu FULL vì
fixture mới được 46 test tham chiếu (>40); host cấm full suite. Dùng API
`buildGraph/reach/modesOf/stemOf/stemHits` của chính selector, lần lượt từng
file đổi, thu đúng 55 match trước FULL; khớp `selectedBeforeFull` gốc.
Sau đó CLI nhận danh sách test explicit, chọn thêm dependency closure thành
74/1.657 file, `full:false`. CLI ghi `base=files` vì `--files-from` ưu tiên;
base ghim vẫn là nguồn xác định thay đổi và mọi worktree đối chứng.
Không sửa selector, không chạy 1.657-file full suite và không dùng FULL làm
lý do NO-GO.

```text
TEST_SELECT pass=954 fail=22 files=74 ms=1381340 skip=12
```

18 lỗi có sẵn khớp cả tên và primary error trên detached base:
`base_env_comparison.json` có 18/18 matched, 18/18 samePrimaryError,
unmatched=[]. Bốn lỗi còn lại là bốn test bàn giao R1c nêu ở A3.

| Existing failures | Số case | Control / nguyên nhân |
| --- | ---: | --- |
| FIX2FU watchdog | 3 | watchdog_base.log; ENOENT /proc, cần thu hồi fixture riêng |
| NX20, gồm subtest g5b | 2 | selector_base_env.tap; legacy fixture deep-equal đã lỗi trên base |
| NX86 supervisor | 4 | selector_base_env.tap; Python prctl không có trên Mac |
| I1e child cleanup | 1 | selector_base_i1e.tap; ENOENT /proc, cần thu hồi fixture riêng |
| NX07 / NX75 migration lifecycle | 6 | selector_base_migrations.tap; cùng lỗi primary; base còn thêm một case negative mutation lỗi, candidate case đó đạt |
| Pages HEAD plan / stub login gate | 2 | selector_base_pages.tap; source-context findings trong js có sẵn, không thuộc WRITE_SET |

Các mục này ghi `base/env (inherited)` theo dispatch; không quy mọi lỗi
source-context thành lỗi riêng của Mac. Không sửa các tool text-context hoặc
runtime để làm gate xanh. Control migration là 2 pass/7 fail; control Pages
lọc các case liên quan là 1 pass/2 fail. `selection_skips.txt` giữ đủ 12
existing skip; không có skip trong test R1c.

Selector chạy hai case browser có sẵn NXJc/NXJcc từ
`tests/v2/fixtures/nxjc/rendered.test.mjs`: native Start reachability và saving
focus đạt. Harness `tools/qa/nxj_origin_viewports.mjs` dùng `headless:true`,
`acquireGpu` và cổng ephemeral. Đây là hồi quy được selector chọn, không phải
gate browser mới hoặc chứng nhận GPU/visual/perf của R1c. Các test Pages có
tên deploy dùng `stub_wrangler.mjs` và dry-run, không tài khoản thật hoặc
phát hành thật.

Các lệnh chính đã chạy (OUT/IN và scratch theo dispatch):

```sh
dl 600 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/ring_a_sw.test.mjs
dl 600 node --test --test-concurrency=1 tests/ring_a_sw.test.mjs
dl 600 node tools/gfx/ring_budget.mjs --check
dl 2400 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/ring_a_sw.test.mjs tests/gfx_xb8c1_regions.test.mjs tests/gfx_xb8c1_scale.test.mjs tests/gfx_xb8c1_budget.test.mjs tests/nx207r_ring_options.test.mjs tests/gfx_xb8b1_schema.test.mjs tests/gfx_xb8b1_contract.test.mjs tests/gfx_xb1r_cellmix.test.mjs tests/ring_prep_common.test.mjs tests/ring_prep_final_data.test.mjs tests/cityx_data.test.mjs tests/qa/nx186_ring_env_probe.test.mjs tests/e10_hermetic_census.test.mjs tests/nx225_hermetic_census.test.mjs tests/asset1_brand_grep.test.mjs
dl 300 node tools/ci_brand_grep.mjs
SEL="$MAC_ATTACH_DIR/box-attach/primer/test_select.mjs"
dl 180 node "$SEL" --base 079a7d6b7b106f66647e370bc1d227f7f7a529a4 --json --no-cache
dl 180 node "$OUT/select_filewise.mjs"
dl 2400 node "$SEL" --base 079a7d6b7b106f66647e370bc1d227f7f7a529a4 --files-from "$OUT/selected_files.txt" --run --no-cache --concurrency 1
```

Control commands/exit nằm trong `regression_base.tap` (1),
`watchdog_base.log` (1), `selector_base_env.tap` (1),
`selector_base_i1e.tap` (1), `selector_base_migrations.tap` (1),
`selector_base_pages.tap` (1), `base-repro.log` (1). Các file `.exit` đi kèm
ghi mã thực. Budget checker candidate/base đều exit 1, `cmp` exit 0.

## Cổng cho R1e và khoảng trống

R1e chưa được tiêu thụ driver như dữ liệu hoàn tất: không có sector/inventory.
Payload chẩn đoán giữ tại jobs-out/R1c/ring_a/sw/cells/{-1,10;-1,11;-1,12};
không publish và không commit. Chưa có ground/road/water surfaces, bridge mesh,
traffic/bus registration, gameplay rows hoặc runtime/loader wiring.
XB8b2, XD7 approved, G0R/G15R, R1h, RING_READY/XB8c1G sau RB1 và XH3 vẫn mở.
Không có cổng runtime mới; fixture/QA có sẵn dùng loopback ephemeral.
Không push, deploy, cài gói, tải bổ sung input/asset hoặc gọi API trả phí.

Driver cuối được review thêm guard key/pin/hash/4 MiB sau lần thử dừng;
không coi lần thử đó là hai lượt acceptance của phiên bản cuối. Nhánh xuất
inventory/index chưa có integration evidence. `worker_heap_probe.json`
ghi V8 heap_size_limit 2.348.810.240 byte trên host dù trường resourceLimits
đặt 768 MiB; cấu hình đó không phải bằng chứng hard RSS cap. Peak RSS run 1
ở trên là số đo thực, không phải ngân sách được cấp thêm.

## Incidental

Không có incidental edit; chỉ thêm 5 file trong WRITE_SET. KNOWLEDGE.md giữ
read-only. Scratch S1/S2 đã xóa; detached base worktree đã gỡ sau controls,
không giữ tree lần 2 vì chưa chạy. Các JSON cleanup/check giữ bằng chứng.

## R1c (2026-11-13)

Pipeline đo compact thành công không chứng minh wire payload deep-valid.
Với CSV thiếu height/floors, đường partition/cell chung có thể giữ null trong
legacy tuple và plan trong khi geometry đã có eave. Luôn deep-validate trước
lưu compact/index; giữ null failure và tái hiện trên base thay vì điền mặc
định trong adapter quadrant. Ba worker giữ ba payload chẩn đoán, không được
coi là ba key hoàn tất.

`self_review.md` ghi PASS/FAIL cho TASK 1–6 và A0–A6. TASK 1–5,
A2/A3/A5 acceptance và Provides còn FAIL bắt buộc; không có miễn trừ cho
bốn test bàn giao R1c. Driver, tests, fixture và tài liệu được commit trên
nhánh riêng; commit SHA cuối lưu trong jobs-out/R1c/commit.txt.

STATUS: NO-GO: pipeline chung sinh height/floors null; chưa có 146 ô deep-valid và bàn giao deterministic.
