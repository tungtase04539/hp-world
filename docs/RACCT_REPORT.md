# RACCT — sổ ngân sách toàn khung cạnh sổ share

BASE: `f0e9f1e33a9a2db58946bd79e8705c450e77883d` (snapshot một commit noibo ở thời điểm dispatch). Ngày chạy: 2026-11-13. Không dùng lịch sử `0cb866ae5` để thay snapshot thực tế; bảy SHA đầu vào đã xác minh khớp toàn bộ prefix trong nhiệm vụ.

Đã thêm công cụ thuần `tools/gfx/ring_account.mjs`, test hermetic, JSON và Markdown sinh lại được. `rb1_table.mjs` giữ nguyên. Chỉ năm tệp trong WRITE_SET thay đổi; không đổi runtime, budget, share, bán kính, payload hay asset pin. Ring vẫn O0/OFF; mọi hàng `fits:false`, `claim:"none"`. Không có K1, RADMIT hay quyết định owner.

**Apple M5 Ultra Metal, not phone, not laptop.** Đây là **offline estimate, not a fit**. T3 r315 còn +2631510 tam giác và +276.233872 MiB theo phép tính, nhưng OFF đã vượt calls; headroom calls là −213. T2 đã vượt bộ nhớ từ OFF. Chỉ tiêu `pass` và số slot là kết quả số học, không mở admission.

## Đầu vào và provenance

Đã đọc `/work/attach/primer/PROJECT_PRIMER.md`, CLAUDE.md, KNOWLEDGE.md phần ring/gfx và §8e, docs/RB1_REPORT.md, docs/gfx/RING_FRAME.md và RING_CARDS.md. Không sửa các tệp chỉ đọc. A0 kiểm REQUIRES/REQUIRES_NOT bằng `git show "$BASE":<path>` và RegExp multiline: 17/17 đạt (`requires.json`).

| Đầu vào | SHA-256 |
|---|---|
| `docs/gfx/rb1_cpu.json` | `ad2c6dc6e84034e9bf63b9ec9b572faa26d6a57dbabc1d09e3b004138c305e07` |
| `docs/gfx/rb1_gpu.json` | `c7ac630e1cb1ad1b78b5a1c485071e9d49b278d251f860af941b0aaf11b8a09b` |
| `docs/gfx/rb1_options.json` | `4b7f443b44acaa259ee0648eb9d948cddfae65b9461ded73efb33f02a1842ac0` |
| `docs/gfx/ring_cards.json` | `3089abef5dbd9f8418a65f24cb38ad0b3654253cd6a7d466d61237e648217c68` |
| `docs/gfx/ring_env_mac.json` | `4fa86f554f79a14aad9c550920a39c0f5627192b7c2f57a41f19b4aa03738825` |
| `docs/gfx/ring_frame.json` | `6ea525035756c1514342d25f4a72920b58fb1592bf1c747a29ca65bd168d5028` |
| `docs/RB1_REPORT.md` | `a4624921bb4e97d2774159f539c60647833103faa2f3967ebe09541cd051351b` |

JSON lưu sáu SHA của JSON thô theo đường dẫn repo; không hash JSON chuẩn hóa để thay hash byte đầu vào. `inputs.json` ngoài repo còn lưu SHA của các helper/budget được import. Không có input SHA nào đổi.

## Sổ cũ và sổ toàn khung

Legacy là đúng bảy trường của hàng `O0/current/current/whole`: calls, tris, residentMiB, residentCells, needCells, fits, cardsMiB. Trước serialize giữ nguyên số gốc; serialize làm tròn phần lẻ tới 1e-6. Hàng bán kính nhỏ giữ cùng legacy O0, trong khi need mới nằm ngoài legacy. Toàn bộ legacy residentCells=0, fits=false.

Đơn vị mỗi bộ ba: calls / tris / MiB. OFF T3: 828 / 3312105 / 1228.993688 logical + 10.666668 recovered = 1239.660356 MiB. OFF T2: 831 / 3235148 / 1112.976596 + 10.666668 = 1123.643264 MiB. T2M/T1/T0 giữ bộ nhớ logical dưới dạng cận dưới (LB), recovery=null và memoryLowerBound=true; memory pass=false.

| Profile / radius | Legacy left calls / tris / MiB | Need mới | Ring increment calls / tris / MiB | Whole-frame headroom calls / tris / MiB |
|---|---|---:|---|---|
| T3 r450 | 43 / -1173459 / -241.348385 | 12 | 60 / 96660 / 34.355431 | -238 / 2591235 / 261.984214 |
| T3 r315 | 43 / -1173459 / -241.348385 | 7 | 35 / 56385 / 20.105772 | -213 / 2631510 / 276.233872 |
| T2 r400 | 28 / -1373459 / -187.478195 | 9 | 45 / 72495 / 25.805635 | -376 / 692357 / -125.448899 |
| T2 r220 | 28 / -1373459 / -187.478195 | 4 | 20 / 32220 / 11.555977 | -351 / 732632 / -111.199241 |
| T2M r300 | 11 / -269971 / -33.968161 | 7 | 28 / 55566 / 19.707645 | -755 / -318481 / 38.670016 (LB) |
| T1 r250 | 3 / -349971 / -33.218164 | 6 | 24 / 47628 / 16.914589 | -830 / -1110542 / -95.034654 (LB) |
| T0 r180 | 4 / -247662 / -28.671021 | 4 | 4 / 31532 / 11.093460 | -566 / -1221523 / -162.656359 (LB) |

Calls/tris OFF là tổng tất cả nhóm trong từng khung đồng bộ, p95 trong mỗi view rồi max view; 14 view × 4 frame. Không cộng các p95 riêng. Bộ nhớ OFF là max allocatedBytes cộng max tổng byte unsized texture đã khôi phục từ RFRAME control (11184812 B cho T3/T2). Increment offline = worstNeedCells(radius) × perCell, cộng runtime card MiB đúng một lần. Các kết quả trên tái hiện prototype trong 1e-3; phần thập phân chi tiết đến từ input gốc, không điều chỉnh công thức cho khớp số làm tròn của prototype.

## Tách môi trường và card

HLOD là pre-existing; HLOD và shared targets đã nằm trong OFF, không cộng lại vào increment. Ring water+sky dùng riêng trong share. Tổng bốn subsystem khớp chính xác cả allocation.allocatedBytes lẫn RB1 environment allocation ở cả năm profile.

| Profile | Ring water+sky B | Pre-existing HLOD B | Shared targets B | Total B | Sum matches |
|---|---:|---:|---:|---:|---|
| T3 | 22681893 | 196198941 | 195252564 | 414133398 | True |
| T2 | 22640293 | 196198941 | 85120084 | 303959318 | True |
| T2M | 7212869 | 49387773 | 26203476 | 82804118 | True |
| T1 | 4853577 | 49387773 | 12047700 | 66289050 | True |
| T0 | 3795397 | 36240744 | 10999124 | 51035265 | True |

Share accounted = share × calls/tris budget − p95 của tổng water+sky cùng frame; memory = 0.10 × gpuMemMiB − water+sky bytes/MiB. Slot dùng floor(min(calls/cell, tris/cell, memory sau runtime cards/geometryBytes)), chặn dưới 0 và cap cityxBudget(tier).cells; T0 dùng share T1 với budget T0.

| Profile | Calls left | Tris left | MiB left | Slots | Legacy planned cards MiB | Runtime cards MiB |
|---|---:|---:|---:|---:|---:|---:|
| T3 | 61 | 590390 | 131.968861 | 12 | 1100.260071 | 0.156250 |
| T2 | 46 | 390390 | 80.808534 | 9 | 1100.260071 | 0.156250 |
| T2M | 22 | 170390 | 38.121272 | 5 | 276.136047 | 0.156250 |
| T1 | 14 | 90390 | 25.371268 | 3 | 70.105042 | 0.156250 |
| T0 | 8 | 30390 | 16.380427 | 3 | 70.105042 | 0.156250 |

Nguồn runtime card: `docs/gfx/ring_cards.json memory.borrowedMiBWhole`; kế hoạch bake cũ vẫn hiển thị. Share slot đủ need ở T3/T2 không chứng minh whole-frame fit.

## Số đo và phần ước tính

`ring_frame.complete=false`: K runtime dừng trước in-ring OFF/ON vì shader vượt 16 texture units. Cả bảy hàng có `incrementSource:"offline-estimate"`, measured=false. Test synthetic complete-K dùng đúng rowColumns, pose in-ring, view ghép OFF/ON và cùng bán kính để chuyển sang delta ON−OFF đo được; complete flag đơn lẻ hay OFF không ghép được không đủ. Ngay cả synthetic measured vẫn fits=false/claim none.

Vẫn cần đo in-ring K rows, laptop D3D11 và phone; stream = RHITCH. Logical allocation không gồm driver overhead. Không lấy số liệu CPU/render trong hộp để kết luận GPU/performance.

## Kiểm chứng và lệnh

Mọi lệnh Node chạy từ gốc repo trừ đối chứng detached BASE. `dl(){ timeout -k 5 "$@"; }` và `set -o pipefail`. Toàn bộ stdout/stderr/exit nằm trong `/work/evidence/`; `commands.json` liên kết các gate với receipt.

| Lệnh / gate | Exit | Kết quả / bằng chứng |
|---|---:|---|
| A0 `git show "$BASE":<requires-path>` + RegExp m; SHA input | 0 | requires.json, inputs.json; 17/17, bảy SHA đúng |
| A1 `dl 300 node tools/gfx/ring_budget.mjs --check` trước sửa | 1 | budget_base.out/.err/.rc; lỗi nền `stale fingerprint: sources` đầu tiên |
| A2 detached BASE + chỉ test mới; `node --test --test-reporter=tap --test-concurrency=1 tests/gfx_racct_account.test.mjs` | 1 dự kiến | red.tap; test 1 đỏ đúng `RACCT ring_account.mjs missing buildAccount`; không SyntaxError/MODULE_NOT_FOUND, 0 skip |
| A3 `dl 300 node tools/gfx/ring_account.mjs`; `--check` hai lần | 0 / 0 / 0 | account_generate.*, account_check1.*, account_check2.*; json/md copy ra evidence |
| A3 `node /work/evidence/recompute.mjs` | 0 | raw JSON, không import ring_account; 68 giá trị, sai lệch tối đa 4.5227051e-7; recompute.json |
| A4 SHA frozen + specified `git diff --exit-code "$BASE" -- ...` | 0 | frozen.json/.diff/.rc; rb1_table removed lines=0 và nguyên byte |
| RACCT `node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/gfx_racct_account.test.mjs` | 0 | final.tap: 10 pass / 0 fail / 0 skip |
| A5 regression 12 tệp theo TASK, `dl 1800 node --import ./tests/net/register.mjs --test --test-concurrency=1 ...` (thêm tap reporter) | 1 nền | regression.tap: 124 pass / 2 fail / 0 skip; đối chứng BASE cùng tên/cùng hash |
| BASE `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/ring_a_ne.test.mjs tests/ring_a_sw.test.mjs` | 1 nền | regression_base.tap: 15 pass / 2 fail / 0 skip; regression_compare.json |
| A5 `dl 300 node tools/ci_brand_grep.mjs` | 0 | brand.out/.rc |
| A5 `dl 180 node /work/attach/primer/test_select.mjs --base "$BASE" --json --no-cache` | 0 | selection.json: 55/1716 tệp, full=false |
| A5 `dl 2400 env -u CHROME_PATH -u PW_PATH node /work/attach/primer/test_select.mjs --base "$BASE" --run --no-cache` | 1 nền | TEST_SELECT pass=711 fail=57 files=55 ms=1028711 skip=28 |
| BASE selector cùng danh sách tệp test đã chọn qua `--files-from /work/evidence/base-selected.txt --run --no-cache`, cùng env bỏ browser | 1 nền | TEST_SELECT pass=1026 fail=97 files=89 ms=1225879 skip=30; graph chọn 89/1715, full=false |
| A6 write fence, Provides, `git diff --check`, diff stat | 0 | write_fence.json, diff.stat; 5 tệp, trong WRITE_SET |

Hai lỗi regression là `R1b index pins committed inventories and every payload descriptor` và `R1c committed index and inventory hashes agree`: js/bridges.js thực tế `ef8c5d11538d43b72ec7e90c2f4fcb4adc80220c4c1ad4cc9fd6a47a9aac20e0`, pin cũ `d538d7a2536079057e64eb7c0a8b863befb23023361f044a45aaf3225b23845a`. BASE tái hiện đúng hai lỗi; không sửa file/pin ngoài phạm vi.

| Tệp selector hỏng trên HEAD và BASE | Số lỗi | Tên test trùng |
|---|---:|---|
| `tests/e10_hermetic_census.test.mjs` | 1 | E10 every pinned Git, host or box input declares its environment contract |
| `tests/gfx_ao1a_bake.test.mjs` | 1 | AO1a: generated default data imports inertly and validates against current real inputs |
| `tests/gfx_gbdc_decal_gen.test.mjs` | 1 | tests/gfx_gbdc_decal_gen.test.mjs |
| `tests/gfx_x0es2_publication.test.mjs` | 1 | tests/gfx_x0es2_publication.test.mjs |
| `tests/gfx_x0es3_repairs.test.mjs` | 1 | tests/gfx_x0es3_repairs.test.mjs |
| `tests/net/nx79_road_scope_lifetime.test.mjs` | 1 | NX79 lifetime: the existing capture consumer settles success and cancellation without owned leftovers |
| `tests/v2/g3a_isolation.test.mjs` | 2 | G3a current port integration boundary: default graph, flag, inert imports and contracts; G3a current port integration boundary: default graph, flag, inert imports and contracts |
| `tests/v2/g3c_isolation.test.mjs` | 2 | G3c current port integration boundary: default graph, flag, inert imports and contracts; G3c current port integration boundary: default graph, flag, inert imports and contracts |
| `tests/v2/g4d_isolation.test.mjs` | 1 | G4D I1 incoming edges stay behind the verified off graph |
| `tests/v2/g7_schema.test.mjs` | 2 | G7 schema: public migrations keep all seven homes in game; game mode installs server_only; G7 schema: game migrations keep all seven homes in game; game mode installs server_only |
| `tests/v2/nx07_migration_scope.test.mjs` | 3 | NX07 migration scope: migration 220 target accepts current catch-up; NX07 migration scope: G9r migration 240 target accepts current catch-up; NX07 migration scope: unrelated forward DDL and fresh-history negative mutations |
| `tests/v2/nx21_port_isolation.test.mjs` | 34 | NX21 ordinary G3a/G3c consumers need no historical revision; unguarded-transitive / G3a; unguarded-transitive / G3c; unguarded-shared-crane / G3a; unguarded-shared-crane / G3c; registry-flag-defeated / G3a; registry-flag-defeated / G3c; eager-registration / G3a; eager-registration / G3c; eager-mount / G3a; eager-mount / G3c; frame-slot / G3a; frame-slot / G3c; frame-api-removal / G3a; frame-api-removal / G3c; frame-layout / G3a; frame-layout / G3c; design-cap / G3a; design-cap / G3c; producer-cap-breach / G3a; producer-cap-breach / G3c; missing-live-module / G3a; missing-live-module / G3c; guarded-enabled-only-import / G3a; guarded-enabled-only-import / G3c; innocuous-props-implementation / G3a; innocuous-props-implementation / G3c; crane-layout-bounds / G3a; crane-layout-bounds / G3c; CRLF-text / G3a; CRLF-text / G3c; NX21 source export has no Git, tags, ancestors or git executable; NX21 writes its complete executable proof matrix; NX21 mutations and positive controls execute through BOTH old consumers |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 2 | NX75 lifetime: actual NX07 target cancellation drains startup before the next target; NX75 lifetime: actual G7 startup cancellation closes the acquired DB before game mode starts |
| `tests/qa/nx153_telemetry.test.mjs` | 5 | NX153: targeted manifests match pinned tracked files and trusted argv/cwd with exact config; NX153: atomic ledger consumes twenty total starts across manifests/restarts and refuses the twenty-first; NX153: concurrent duplicate, failed-start and crashed reservations never restore credit or relaunch; NX153: independent process contenders share one reservation and ledger corruption fails closed; NX153F: Windows drive, UNC and mixed separators preserve traversal, junction and durable-ledger guards |

Selector lần đầu đã tự mở Chromium qua fixture NXJC có sẵn; dừng cây tiến trình sở hữu ngay khi phát hiện và lưu selector_interrupted.out/.rc cùng selector-browser-stop.json (đã xác minh không còn tiến trình hoạt động trong cây đó). Không dùng kết quả browser. Các lượt hoàn tất dùng `env -u CHROME_PATH -u PW_PATH` để guard native Chromium của fixture hoạt động đúng giới hạn tác vụ; cùng điều kiện trên BASE. Không sửa test có sẵn, không cài dependency. Lỗi thiếu gói như sharp/PGlite giữ nguyên và phân loại theo BASE. Skip của fixture/đầu vào host là giới hạn môi trường, không phải bằng chứng pass; test RACCT không skip.

Không chạy full suite. BASE worktree được xóa sau đối chứng. `self_review.md` ngoài repo ghi lại việc đọc lại TASK/A0–A6, PASS/FAIL, lệnh, exit và evidence. Sau commit chạy accept_check theo primer, cùng môi trường bỏ browser; receipt nằm ngoài repo. Không push/deploy.

## Bằng chứng tệp đóng băng

`tools/gfx/ring_budget.mjs`: `69f0a19180e3c5e78759dd072cdbb6f2810d326d5096db2a89984891bd9015ea`. `js/gfx/budget.js`: `7ed942afa76e05c83262ee9407024132ead22a5681489f86690989aee12d4461`. Cả hai bằng byte của BASE; `rb1_table.mjs` cũng nguyên byte. Budget check vẫn exit 1; SHA-256 stdout trước/sau cùng `0e2ed7b476cfaf1e83b1e4474869d4579bf238de2b44353935e29ee5cc3ccd4d`. Diff các đường dẫn chỉ đọc được chỉ định rỗng.

JSON 12340 B (≤64 KiB), key sắp đệ quy, LF, phần lẻ 1e-6, không timestamp, absolute path hay user name. Test kiểm pure/no mutation, build byte-identical, import im lặng/không I/O module body, error có tên và null khi thiếu dữ liệu; CLI repo-file fence, unknown arg và bản copy JSON/Markdown bị tamper.

## RACCT (2026-11-13)

Share và whole-frame là hai sổ khác nhau. Phải cộng nhóm đồng bộ trước p95, giữ phân biệt cấp phát có sẵn và ring increment, và tính riêng texture phục hồi. Thiếu audit không cho phép tự điền 0 hay bật memory pass. Hiển thị cả card bake kế hoạch và borrowing thực tế. Chỉ complete K OFF/ON ghép cùng view/radius mới đổi nguồn increment sang measured; không suy fit hay admission. Guard môi trường browser phải tắt từ đầu khi chạy selector trong tác vụ cấm browser, vì selector có thể chọn fixture native ngoài nhóm gfx.

STATUS: GO
