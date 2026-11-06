# G5e — báo cáo cuối vòng sửa G5eFU2

Cập nhật từ các lượt chạy ngày 06/11/2026 UTC (07/11 theo giờ Việt Nam). Base là bản nội dung hộp noibo/box G5eFU nguyên trạng, sao trước khi sửa; candidate là `/work/repo`. Không dùng ancestry hoặc ID commit. Manifest SHA-256 và mọi log/bằng chứng nằm trong `/work/evidence/g5e_fu2/`; `baseline_manifest.json` xác định đầu vào, `candidate_manifest.json` xác định đầu ra. Phụ thuộc server và asset lite do hộp cung cấp; không cài gói.

Vòng này chỉ bỏ ba hậu tố `;padding-left:0` trong các chuỗi style của `fuel_chip.js`, sửa assertion trong `g5e_chip.test.mjs` và chốt tài liệu. Nút trở lại `min-width:48px;min-height:48px`, kế thừa `padding:0 22px` từ `.u3-button`. Label giữ `padding:6px 0`; status giữ padding mặc định. Không sửa `running.js`, `vehicle_state.js`, G9, G15 hoặc server; không thêm Provides hay test case.

Test chip giữ nguyên kiểm tra flag-off theo nội dung và chiều import, không gọi Git/child process. Assertion mới kiểm label/status không có padding trái inline khác 0, nút không có bất kỳ inline padding override, và label/status/hàng nút không có margin/left/inset/transform/translate riêng làm lệch mép trái. Test mới thất bại khi áp lại CSS lỗi cũ, đạt trên bản sửa (`chip_regression_old_style.tap`, `chip_no_git.tap`).

Đo trên trang QA hiện có với UI3 CSS, viewport 390×844: **base đã có mép trái label/status/đầu hàng nút cùng 13 px** so với viền ngoài chip. Candidate vẫn 13 px. Khoảng chèn chữ của cả hai nút từ **1/23 px → 23/23 px** (trái/phải); padding computed từ 0/22 → 22/22 px. Nút cao 48 px, không tràn ngang, không lỗi JS/request. Label và status giữ nguyên hình ảnh. Vì vậy task 5 G5eFU không cần chỉnh CSS căn trái; vòng này chỉ gỡ các hậu tố gây hại hoặc không có tác dụng. Xem `chip_layout.json` và ảnh sau sửa `chip-after-390x844.png` đã kiểm bằng mắt.

Các lệnh full suite trên **cả hai cây**, dùng glob đệ quy do Node mở rộng để bao gồm đủ 720 tệp client:

```sh
node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 --test-timeout=120000 'tests/**/*.test.mjs'
(cd server && node --test --test-reporter=tap --test-concurrency=1 --test-timeout=120000 'test/*.test.js')
```

Mỗi suite serial, timeout 120.000 ms/test, chạy nền từ đầu. Hai server chạy đồng thời trong 4 CPU/6,5 GiB; client candidate rồi client base chạy tuần tự vì có test tự mở Chromium, giữ một trình duyệt mỗi lúc. `tests/net/register.mjs` là preload client của repo. Không coi các nhóm nested bị bỏ sót trong lượt cũ là đã kiểm: lượt này dùng đúng glob đệ quy 720 tệp. Không nới timeout hay đổi runtime để làm test xanh. Lịch/argv/UTC/ngày VN/exitcode ở `run_suites.py`, `*_client.json`, `*_server.json`, `client_schedule.json`; thời gian dưới đây lấy từ TAP của Node. Parent hàng đợi base được giữ để hoãn client; server base đã kết thúc trước đó, exit 1 xác nhận bằng `base_server_exit_observation.json` và được parent thu lại sau khi tiếp tục.

| Suite/cây | Tests | Pass | Fail | Cancelled | Skip | TODO | Phút | Exit |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| client base | 4824 | 4615 | 18 | 1 | 182 | 8 | 25.69 | 1 |
| client candidate | 4824 | 4615 | 18 | 1 | 182 | 8 | 26.80 | 1 |
| server base | 1853 | 1823 | 14 | 0 | 16 | 0 | 69.09 | 1 |
| server candidate | 1853 | 1823 | 14 | 0 | 16 | 0 | 68.52 | 1 |

Các lượt đều có summary cuối và mã thoát; không dùng số tiến độ làm số final. Skip/TODO/cancelled không được tính là pass. `suite_comparison.json` đối chiếu **tên đầy đủ của test**, chuẩn hóa riêng đường dẫn root; `*_records.json.gz` giữ mọi kết quả và diagnostic. Lỗi parent `subtestsFailed` được tách khỏi lỗi lá để không đếm đôi.

Client: 19 tên lỗi/huỷ lá của candidate có trên base; 0 tên mới; 0 lỗi tổng parent.

| Tên test lỗi/huỷ trên candidate | Tệp | Kết quả base/candidate |
|---|---|---|
| J5 corridor sites, all placement records and total TIER 1 triangles retain the base contract | `tests/a9_trees.test.mjs:88:1` | FAIL / FAIL |
| all shipped VI/EN keys and text are complete and intact | `tests/d5_brand.test.mjs:9:1` | FAIL / FAIL |
| E10 every pinned Git, host or box input declares its environment contract | `tests/e10_hermetic_census.test.mjs:79:1` | FAIL / FAIL |
| E15 allowed shader statements are pinned; interfaces and texture reads equal base | `tests/e15_vehicle_lamps.test.mjs:60:1` | FAIL / FAIL |
| E3b A: toàn bộ hero keep có số phận, không còn mất không giải thích | `tests/e3b_buildings.test.mjs:29:1` | FAIL / FAIL |
| X0aF parity refuses mismatched noise tier, MSAA, state and incomplete captures | `tests/gfx_capture_gate.test.mjs:25:1` | FAIL / FAIL |
| X0a all static shader targets exist | `tests/gfx_patch_audit.test.mjs:12:1` | FAIL / FAIL |
| every J11 CSS rule excludes the desktop HUD | `tests/j11_phone_fit.test.mjs:120:1` | FAIL / FAIL |
| two generator runs produce byte-identical checked-in outputs | `tests/j12b_spots.test.mjs:43:1` | FAIL / FAIL |
| a join waits for an outstanding leave instead of being deleted by its late response | `tests/net/interior_lifecycle.test.mjs:24:1` | CANCELLED / CANCELLED |
| temporary offline poll preserves the room; expired presence rejoins through authority | `tests/net/interior_lifecycle.test.mjs:30:1` | FAIL / FAIL |
| revoked access closes the room and never rejoins; account changes cannot restore it | `tests/net/interior_lifecycle.test.mjs:36:1` | FAIL / FAIL |
| an obsolete poll cannot replace a newly joined room | `tests/net/interior_lifecycle.test.mjs:42:1` | FAIL / FAIL |
| E3 scope: export and road-index contracts remain local | `tests/net/traffic_cd12c_mapdata_scope.test.mjs:9:1` | FAIL / FAIL |
| G3a boot import graph and flag decision retain reviewed base bytes outside the explicit dormant allowlist | `tests/v2/g3a_isolation.test.mjs:21:1` | FAIL / FAIL |
| G3c leaves dormant G3a files byte-identical to the delivered baseline | `tests/v2/g3c_isolation.test.mjs:24:1` | FAIL / FAIL |
| G3c stage rectangles: portrait gauges, four bracket labels, predictor and controls never overlap | `tests/v2/g3c_layout.test.mjs:9:1` | FAIL / FAIL |
| migration 220: public, twice, prefix isolation, origins, constraints, cascade and RLS | `tests/v2/migration_220.test.mjs:13:39` | FAIL / FAIL |
| migration 220: game, twice, prefix isolation, origins, constraints, cascade and RLS | `tests/v2/migration_220.test.mjs:13:39` | FAIL / FAIL |

Server: 13 tên lỗi/huỷ lá của candidate có trên base; 0 tên mới; 1 lỗi tổng parent.

| Tên test lỗi/huỷ trên candidate | Tệp | Kết quả base/candidate |
|---|---|---|
| G3g real log → per-round ledger/XP/event; one remaining real member; restart and new reqId never repay | `server/test/jobs4_port_service.test.js:170:1` | FAIL / FAIL |
| G3g authority AFK and u18 limit at start/submit/finalization; u18 boosts only XP | `server/test/jobs4_port_service.test.js:192:1` | FAIL / FAIL |
| G3g real replay uses jobs3 + jobs4 daily income and own G2 completed-job minutes | `server/test/jobs4_port_service.test.js:220:1` | FAIL / FAIL |
| G3g two service instances race start/submit/finalize; transaction rollback leaves no half-pay | `server/test/jobs4_port_service.test.js:232:1` | FAIL / FAIL |
| G3g G2 expiry races two finalizers; terminal receipt repairs expired/cancelled placeholders once | `server/test/jobs4_port_service.test.js:483:1` | FAIL / FAIL |
| G3g emission rejection or async failure cannot roll back the committed round | `server/test/jobs4_port_service.test.js:521:1` | FAIL / FAIL |
| G3g real UNLOAD lashing incompatibility stays invalid and never creates a second boc_xep payout | `server/test/jobs4_port_service.test.js:572:1` | FAIL / FAIL |
| G3g two live valid roles get per-member actual device bonus for distinct/duplicate/unknown devices | `server/test/jobs4_port_service.test.js:608:1` | FAIL / FAIL |
| /probe answers PING, closes on anything else, enforces the per-socket limits | `server/test/ops_netprobe.test.js:42:1` | FAIL / FAIL |
| G11FUFU ride uses earnedToday from shared ledger and persists only the capped wage | `server/test/services_v2_engine.test.js:216:10` | FAIL / FAIL |
| G21 migration 233: public, idempotence, RLS, C2 and constraints | `server/test/v2_migrate_schema.test.js:16:42` | FAIL / FAIL |
| G21 migration 233: game, idempotence, RLS, C2 and constraints | `server/test/v2_migrate_schema.test.js:16:42` | FAIL / FAIL |
| G15b REAL HTTP + connected V2 clients: accepted derived area, identical state, one start/end; unrelated/stale/cleared/reconnect excluded | `server/test/world_v2_http.test.js:45:1` | FAIL / FAIL |

Lỗi tổng parent: `G11 engine and HTTP: transactional providers, caps, identity, safety, replay, rollback and leases`.

Đối chiếu **16 tên lỗi client lịch sử** được review yêu cầu giữ lại (tên không thay bằng số đếm cũ):

| Tên lịch sử | Base mới | Candidate mới |
|---|---|---|
| J5 corridor sites, all placement records and total TIER 1 triangles retain the base contract | FAIL | FAIL |
| all shipped VI/EN keys and text are complete and intact | FAIL | FAIL |
| E10 every pinned Git, host or box input declares its environment contract | FAIL | FAIL |
| E15 allowed shader statements are pinned; interfaces and texture reads equal base | FAIL | FAIL |
| E3b A: toàn bộ hero keep có số phận, không còn mất không giải thích | FAIL | FAIL |
| X0aF parity refuses mismatched noise tier, MSAA, state and incomplete captures | FAIL | FAIL |
| X0a all static shader targets exist | FAIL | FAIL |
| every J11 CSS rule excludes the desktop HUD | FAIL | FAIL |
| two generator runs produce byte-identical checked-in outputs | FAIL | FAIL |
| temporary offline poll preserves the room; expired presence rejoins through authority | FAIL | FAIL |
| revoked access closes the room and never rejoins; account changes cannot restore it | FAIL | FAIL |
| an obsolete poll cannot replace a newly joined room | FAIL | FAIL |
| E3 scope: export and road-index contracts remain local | FAIL | FAIL |
| G3a boot import graph and flag decision retain reviewed base bytes outside the explicit dormant allowlist | FAIL | FAIL |
| G3c leaves dormant G3a files byte-identical to the delivered baseline | FAIL | FAIL |
| G3c stage rectangles: portrait gauges, four bracket labels, predictor and controls never overlap | FAIL | FAIL |

Tên server lỗi lịch sử **`F2: OPS1 catalog stays byte-identical and unknown kinds fold to ops`**: lượt mới **PASS/PASS** trên base/candidate. Không gọi nó là lỗi kế thừa của lượt mới khi đã PASS. Tương tự test `speed: < 1 ms per message (p99), deterministic` PASS/PASS trong lượt này; đây chỉ là kết quả test, không phải bằng chứng hiệu năng game/GPU.

G11 được phân loại bằng **2 lượt chạy riêng/base + 2 lượt/candidate**, mỗi lượt chỉ đúng leaf `G11FUFU ride uses earnedToday from shared ledger and persists only the capped wage` với setup parent, loại 16 test cùng parent bằng `--test-skip-pattern` (chỉ match parent trong Node 24 sẽ chạy cả descendants). Cả 4 lượt cùng FAIL `wallet_ledger_amount_check`, SQLSTATE 23514; ngày VN **2026-11-07**, khoảng 04:04–04:05+07. Full server cũng lỗi cùng tên trên cả hai. Lệnh và timestamp chính xác: `g11_alone_*.json`; TAP: `g11_alone_*.tap`; tổng hợp: `g11_classification.json`, `g11_findings.md`.

Đây là **lỗi fixture kế thừa phụ thuộc đồng hồ/thứ tự/ngày, không phải regression G5eFU2**. Parent chụp `Date.now()` trước lúc DB tạo account; khi leaf chạy riêng, account age có thể âm, `dailyCap` trả 0 và fixture chèn 0 vào ledger có `CHECK(amount <> 0)`. Chạy cả parent còn có sibling đặt lại đồng hồ về mốc cố định; tính đến leaf là `2026-11-06T17:50Z` (00:50 ngày 07/11 VN), trước thời điểm tạo account trong lượt mới. `g11_clock_probe.json` dùng reducer thật kiểm age dương → cap 1.500.000, age âm → cap 0. Đây là giải thích dựa trên nguồn và probe quy tắc; không giả nhận đã có SQL trace hoặc timestamp của lượt trước. Mọi nguồn G11/server giữ nguyên hash. Các lượt chọn parent ban đầu chạy 17 test lá được giữ riêng ở `g11_base_*`/`g11_candidate_*`, không dùng thay bốn lượt chạy riêng.

E1: **PASS** — `node --test --test-reporter=tap --test-concurrency=1 --test-timeout=120000 tests/v2/g5e_*.test.mjs`: 10/10; server cùng flags với `test/g5_running_parity.test.js`: 1/1. Không skip/TODO/cancelled. `focused_client_direct.tap`, `focused_server.tap`.

E2: **PASS** — `PATH=/work/evidence/g5e_fu2/empty_path /usr/local/bin/node --test --test-reporter=tap --test-concurrency=1 --test-timeout=120000 tests/v2/g5e_chip.test.mjs` trong cây `gitless`: 2/2, không có `.git` ở cây hoặc các thư mục cha. Hash nội dung và lệnh trong `chip_no_git.json`.

E3: **PASS** — cả hai full suites hoàn tất trên cả hai cây; tên lỗi mới server=0, client=0.

E4: **PASS** — REQUIRES/Provides giữ nguyên. Checker đính kèm trên cả hai cây cho **12/13 REQUIRES, 6/6 Provides**, output byte-identical. Regex `report_use` trong `server/src/game/fleet.js` đã không khớp ngay trên base; báo cáo 13/13 cũ không đúng với snapshot này. Không sửa checker/hợp đồng để làm xanh. Exports và mọi file hợp đồng giữ nguyên byte, trừ ba style chip; parity thật đạt. `contracts_unchanged.json`, `contracts_source_identity.json`, `base_requires.txt`, `candidate_requires.txt`, `*_provides.txt`. Diff chỉ trong allowlist; `final_scope.json`, `final_diff_name_status.txt`, `final_diff.patch` so nội dung base với candidate; CRLF của runtime giữ nguyên. Brand CLI `node tools/ci_brand_grep.mjs --root /work/evidence/g5e_fu2/brand_scope --allow /work/evidence/g5e_fu2/brand_allow.json --baseline /work/evidence/g5e_fu2/brand_baseline.json` cùng scanner bổ sung cho test/docs/dòng Knowledge mới: 0 hit, 0 stale (`brand_changed_cli.txt`, `brand_all_changed.json`). Không thêm Provides.

Stock-diag preflight `checkHerokit()` trên base/candidate: **721/721 hero khớp**, hash `a101a2dc`; vấn đề duy nhất là **`audit/herokit_keep_v1.json` bị loại khỏi hộp**. Chạy với PATH rỗng để không dùng Git fallback; `base_herokit.json`, `candidate_herokit.json`, `contracts_and_diag_preflight.json`. Đây là gate dữ liệu của stock diag không đạt do thiếu input trong box; không nhận là đã chạy đạt live/full-world diag. Không dùng `tools/qa/launch.mjs` vốn dành cho GPU/host. Ảnh chip dùng trang QA hiện có; game-shot đòi `__hp`/Start nên không phù hợp chip-only stage. Hộp Chromium là **SwiftShader/CPU-only**: chỉ chứng minh chức năng/layout, không suy FPS/thời gian khung/draw-call/GPU thật.

Hợp đồng runtime G5e vẫn giữ: `running.js` là adapter cho reducer/rates/quotes G9r; `createVehicleState` giữ authoritative row và pending delta, retry request id, xử lý ACK/xe đổi, không cộng xăng local khi lỗi; `fuelTank` chỉ `{vehicleClass(),missingKm(),refill(km)}`. G9r sở hữu authority và bảng nhiên liệu/hao mòn/sửa; G15/I1 sở hữu station/route và nối backend. `mountFuelChip` chỉ hiển thị trạng thái VI/EN, gọi cổng refill/repair, giữ lỗi và dispose; không trừ ví hoặc đặt lại repair. Không thay các hợp đồng tích hợp này.

STATUS: GO
