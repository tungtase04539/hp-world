# LT4V4A0 — Mặt bằng dùng chung và gói OWNER B1

Base ghim: `811ae2d423b0199280664dc7951da234d2abab72`. Nhánh riêng: `mac/LT4V4A0`.
Chỉ làm Task 1 và áp dụng quyết định D1/R9 của spec LT4V4A đính kèm qua MAC_ATTACH.

## Kết quả và chỗ chặn

Đã tạo `field.js` thuần, công cụ dựng gói B1 và ba ảnh trực giao 2400 × 1600 từ renderer thật của game T3 trên Metal. Gói để chủ sân xem ở `/Users/macstudio/hp-world-work/jobs-out/LT4V4A0/owner/B1/`. B1 vẫn chờ chủ sân duyệt.

**Chưa đạt điều kiện đi từ cổng xuyên đường hầm vào sân.** Không tuyên bố lòng sân hoàn toàn không thể tới: lưới va chạm thực tế tìm được lối vòng quanh khán đài W tới lòng sân, cả 8 ghế và bảng. Tuy nhiên, lối vòng đó không chứng minh một hành lang thông từ cổng qua hầm:

- `js/shared/stand_zones.js:4` và terrace `solidBelow` tại `js/lm/svd_lachtray.js:58` của W che toàn trục hầm phía cổng. Lấy mẫu 0,25 m tại u=0, d=85→43 có **92 điểm bị chặn**, điểm đầu d=72,75, thế giới `(679.4854703424, 682.6088637492)`.
- `js/lm/lachtray_exterior.js:318` dựng mặt sau kín của hốc hầm ở d=47,2. Tia ngang ở cao độ y=2,9, từ u=0,d=48 tới u=0,d=44 chạm mesh thật `lmp_svd_lachtray_flat` sau **0,7999976547 m**, tại `(696.2885991471, 2.9, 663.3615979037)`. Cả bản Node với Builder thật và scene game thật đều cho cùng điểm chạm.
- Hai ca `REQUIRED through-tunnel gate` tại `tests/lt4v4a0_field.test.mjs:181` và `:187` giữ kỳ vọng phải thông hầm và đang đỏ. Đây là điều kiện bàn giao của Task 1, không được miễn như một lỗi môi trường.

Không sửa sân/khán đài/hầm ngoài WRITE_SET. Cần job sở hữu sân mở đường hầm thực sự, hoặc quyết định của owner/orchestrator đổi yêu cầu sang lối vòng, trước khi LT4V4A/C dùng layout này để mở sảnh.

## Tệp và hợp đồng

| Tệp | Nội dung |
|---|---|
| `js/shared/match4v4/field.js` | Dữ liệu đóng băng sâu, không import/DOM/THREE/Node; dùng chung máy chủ/máy khách |
| `tools/match4v4/b1_plan.mjs` | Server tĩnh port 0, chặn request ra ngoài, GPU lease, game T3/Metal, lớp phủ canvas chỉ cho ảnh B1 |
| `tests/lt4v4a0_field.test.mjs` | Tự nạp register ở câu đầu; 9 ca về số đo, layout, đất, khoảng cách, đi bộ và hai chốt hầm |
| `docs/LT4V4A0_REPORT.md` | Cùng byte với báo cáo ở E |

API: `FIELD`, `toWorld(u,d) -> {x,z}`, `toField(x,z) -> {u,d}`, `PITCH`, `DUGOUTS`, `NOTICEBOARD`, `SLOTS`, `TUG`, `PENALTY`, `EXIT`, `SPECTATOR_R`, `CAMERAS`. Các điểm layout có `{u,d,x,z}`; camera eye/target thêm `y`. `yaw` là hướng thế giới `(sin(yaw), cos(yaw))`: khung thành quay vào sân, camera quay đúng target, có assertion kiểm riêng. Team 0 Đỏ, team 1 Xanh; ghế toàn cục 0–3 Đỏ, 4–7 Xanh; ghế đầu mỗi đội là đội trưởng và gần hầm nhất. Vị trí ghế trùng bốn ghế thật gần hầm nhất trong shelter hiện hữu.

`FIELD` và phép biến đổi khớp nguyên công thức `js/lm/lachtray_exterior.js:7-8`. `PITCH` đo từ survey OSM way **242712123**, `tests/fixtures/ltstada/stadium_osm.json:1`: cạnh dài 101,922467101224 m, cạnh ngang 66,380108466317 m. Dùng nửa trung bình chiều dài CẠNH, không dùng AABB hay đường chạy. Quad survey lệch xiên 0,432219 m; giữ nguyên ring để đối chiếu. Đường vẽ mặt đất thật: `tools/gen_landuse.mjs:111-113` phân loại soccer thành TURF, `:145-167` raster hóa → `js/landuse_data.js` → `js/landuse.js:18` → `js/world.js:1001`. Raster 2 m; test giải nén dữ liệu game và kiểm 15 điểm mặt sân thuộc TURF. Không đổi `js/mapdata.js`.

| Hạng mục | Giá trị |
|---|---|
| Mặt sân | 101,922467101224 × 66,380108466317 m |
| Cabin | u −23 / +23, d 44; 10 × 2,2 m |
| Bảng đề xuất | u +7, d 45,8; 3,2 × 0,25 × 2,2 m; cách mép hầm 2,9 m; quay về lối đi phía sân |
| Slot | 0: u<0; 1: u>0; hai nửa sân |
| Kéo Co | Tâm u −26 / +26, d 0; dây 16 m; vạch thắng ±2 m; chỗ đứng bắt đầu 3 m, bước 1,3 m; vùng 22 × 8 m |
| Khung thành | u ±PITCH.halfLength; 7,32 × 2,44 m; lưới sâu 2 m |
| Chấm 11 Mét | Vòng cấm 16,5 × 40,32 m; vòng cầu môn 5,5 × 18,32 m; chấm 11 m; cung r 9,15 m; vùng chơi nới 3 m |
| Điểm chờ | Sáu điểm mỗi slot ngoài vùng chơi, d ±26 |
| Rời trận | u −29 / +29, d 41,5 |
| AOI | `SPECTATOR_R=115` m; không triển khai stream hay lobby trong job này |
| Camera | Góc phía trước khán đài W (d 47,y 12, ngoài footprint); Chấm 11 Mét thêm góc sau người sút |

130 occurrence điểm layout đều `landOk`, nằm ngoài STAND_ZONES; so với 413 interaction/anchor hiện có (LIFE_POINTS, kite, benches, quest signs/NPC, story2 và NPC80), khoảng cách nhỏ nhất **395,9414276659 m**. Node dùng Builder/decks thật kiểm 5.578 bước, bán kính 0,45 m, lưới 0,5 m, qua cửa hầm phía trong rồi rẽ tới 11 đích (8 ghế, bảng, 2 EXIT); Validator thật chấp nhận toàn bộ ở WALK, không skip surface và không cộng điểm vi phạm. Kiểm này chỉ xác nhận lối vòng trên collision graph; hai chốt hành lang hầm vẫn đỏ.

## Gói chủ sân

- `mat_bang.jpg`: toàn lòng sân và quảng trường/cổng, 2 slot, ghế Đỏ/Xanh, bảng vàng, dây Kéo Co, vạch, khung/lưới, vị trí chờ, camera, pin và đường vòng đo được.
- `mat_bang_cabin.jpg`: cả hai cabin, ghế đội trưởng, cửa hầm, bảng và EXIT; đủ cả cabin Xanh trong khung.
- `mat_bang_khung_thanh.jpg`: một đầu sân, khung/lưới, vòng cấm, vòng cầu môn, chấm/cung và camera.
- `hang_muc.json`: 63 hàng pin, mỗi hàng có id, nhãn `vi`, u,d,x,z,size,yaw,why; metadata B1 `approval: pending` và hai lựa chọn vạch.
- `tom_tat.txt`: 12 dòng, đủ bốn câu hỏi: cabin nào Đỏ; bảng bên nào của hầm; chọn (a)/(b); Kéo Co trên cả hai nửa.
- `capture.json`, `access.json`: renderer/tier, kiểu và thông số camera trực giao, nguồn băm, lỗi/request, tất cả node đường đi và bằng chứng hầm.

Đã xem trực quan cả ba ảnh sau lần dựng cuối; `E/package-proof.json` kiểm kích thước, 63 hàng đủ trường, 12 dòng tóm tắt, bốn câu hỏi, camera trực giao, Metal và hash nguồn khớp code cuối. Bản ZIP tiện xem: `E/owner/LT4V4A0_B1.zip`, đúng bảy tệp trên, không gồm hồ sơ Chrome tạm.

(a) Nét liền: hai vòng cấm, vòng cầu môn, chấm 11 m, cung và khung/lưới. (b) Thêm biên sân, đường giữa sân, vòng tròn giữa sân bằng nét đứt. Nhãn tiếng Việt vẽ bằng canvas/HTML, không SVG text. Chữ là literal do công cụ B1 sở hữu, không lấy từ `content/**` hay player input.

Native: arm64 macOS, `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`, TIER 3, DPR 1. Mỗi lượt browser giữ lease từ `tools/qa/gpulock.mjs`; không dùng software GL/D3D11. Cả ba ảnh dùng camera trực giao thật qua `__hp.aerial` và renderer/composer game; không cần fallback góc nghiêng. Không có request ngoài localhost trong capture (`blockedExternal=[]`). `pageerror=[]`, `hp.diag()=[]`; các 404 asset sẵn có được ghi riêng, không gọi console sạch.

## Kiểm tra

| Gate | Kết quả |
|---|---|
| New test, plain | 9 ca: 7 đạt, 2 hỏng tại hai chốt hầm bắt buộc |
| New test, `--import ./tests/net/register.mjs` | Cùng 7 đạt / 2 hỏng, không skip/cancel |
| Cùng byte new test trên BASE, plain + preload | 0 đạt / 9 hỏng: BASE chưa có module layout; register và import nền chạy được, không phải lỗi loader |
| So byte test | SHA-256 `29543f92d0e73d06fb5a17273263aa661c75d6ffb21d8bb3862f7fb3fd6257a7` trên cây hiện tại và bản BASE trong E |
| Focused `tests/ltstada_stadium.test.mjs tests/ltstadext_geometry.test.mjs`, plain + preload | Mỗi lượt 19/19 đạt |
| Syntax 3 tệp; `git diff --check` | Đạt |
| `node tools/diag.mjs` T3/Metal, port riêng | HEAD và BASE cùng exit 1, cùng 7 lỗi console asset 404; pageerrors=0 cả hai. `diag-proof.json`: identicalProblems=true, base/env |
| `planBuild` phocang + default | Cả hai `errors=[]` trên code commit `113ee8af89ea3c503e3b0c34e50678579b5cbde6`; 4.464 tệp; fieldPlanned=true, fieldUnreferenced=true |
| Selector bắt buộc | Đã chọn 446/1918, full=no; chờ slot 435.468 ms rồi chạy. Bốn nhóm đầu xong; nhóm server chưa xong khi chốt trong giới hạn job 75 phút. Chưa có dòng tổng `TEST_SELECT pass=...`; không coi gate này đạt |

Lệnh selector: `timeout 5400s node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 811ae2d423b0199280664dc7951da234d2abab72 --run`. Không chạy full suite. `TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` là base/env theo primer, CI Linux chạy lại; không phải lý do NO-GO của layout.

```text
TEST_SELECT_INFO base=811ae2d423b0199280664dc7951da234d2abab72 changed=3 selected=446/1918 full=no graph_ms=1614 parsed=5455 reparsed=5455
```

`E/selector-progress.json` lưu mốc chốt và `totalLine=null`; `E/test-select-run.log` giữ stdout/stderr của lượt thật, timeout 5.400 s theo quy tắc Mac. Tại mốc chốt đã quan sát 22 ca đỏ: hai chốt hầm thuộc bàn giao và 20 ca đã tái hiện trên BASE. Nhóm server vẫn đang chạy, nên đây chưa phải tổng kết cuối của selector. Giới hạn xác minh này không thay thế bằng chứng NO-GO của tuyến hầm.

Lệnh tái tạo ảnh: `timeout 2700s node tools/match4v4/b1_plan.mjs --out /Users/macstudio/hp-world-work/jobs-out/LT4V4A0/owner/B1`.

Các lỗi sau đã tái hiện trên snapshot từ `git archive` đúng BASE ghim; snapshot có HEAD detached đúng SHA khi test cần git, dùng cùng asset local. Không dùng ref noibo cục bộ. `E/regression-base-env.json` đối chiếu tên từng ca đỏ với log selector:

| Test hiện có | BASE trên Mac | Bằng chứng base/env |
|---|---|---|
| `tests/nx86_mackit_negative_fixture.test.mjs` | 2 đạt / 4 hỏng | `base-nx86.log`: Darwin thiếu symbol `prctl` |
| `tests/v2/i1e_activation.test.mjs` (ca detached grandchild) | 0 đạt / 1 hỏng | `base-i1e-owned.log`: `ENOENT scandir '/proc'`, giống selector |
| `tests/v2/nx07_migration_scope.test.mjs` (hai target catch-up) | 0 đạt / 2 hỏng | `base-nx07.log`: supervisor đòi Linux `/proc`/`prctl`, từ chối darwin |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 2 đạt / 4 hỏng | `base-nx75.log`: cùng startup-held assertion và ba lỗi host Linux như selector |
| `tests/pages/build_pages.test.mjs:175` | 0 đạt / 1 hỏng | `base-build-pages.log`: `assets/art/cde/D_portrait_man_ga.webp` có 10.650 byte thay vì ledger 42.648; cùng assertion `:263`; `base-cde-proof.json` đo blob ghim |
| `tests/nqo/nqoc_build.test.mjs:236` | 0 đạt / 1 hỏng | `base-nqoc.log`: cùng `ReferenceError: held is not defined` trong runtime_motion; lỗi sẵn có ở BASE |
| `tests/tools/tsport_test_select.test.mjs` (F2) | 1 đạt / 2 hỏng | `base-tsport.log`: đường job suy ra `job=LT4V4A0` thay vì `job=-`, rồi lease CRIT1 trả null; giống selector trong đường jobs-out của job |
| `server/test/i1a_economy.test.js:50` | 0 đạt / 1 hỏng | `base-i1a-economy.log`: `ENOENT mkdtemp '/work/i1a-restart-XXXXXX'` trên Mac |
| `server/test/i1e_internal.test.js:24` | 0 đạt / 1 hỏng | `base-i1e-internal.log`: `ENOENT open '/proc/self/task/<pid>/children'` trên Mac |
| `server/test/nx140_gateway_seq_fuzz.test.js` | 0 đạt / 3 hỏng | `base-nx140.log`, `base-nx140-proof.json`: cả ba fingerprint trùng candidate; hai replay lỗi chưa verified và lượt sạch chạm `child-rss-ceiling/resource-baseline` trên Mac |

Selector cũng đã chạy hai ca browser hiện có trong `tests/v2/fixtures/nxjc/rendered.test.mjs`: cả hai đạt; launcher tại `tools/qa/nxj_origin_viewports.mjs:455` đặt `headless:true`, native Metal dưới GPU lease. Không bỏ chúng vì phạm vi Node của test mới.

Selector bắt đầu trước commit chốt hướng khung thành/camera. `test-select-delta.json` xác nhận selection cuối vẫn cùng 446 tệp, added=[] và removed=[] khi thêm báo cáo. Sau chỉnh hướng, đã chạy lại cùng byte test mới trên candidate và BASE bằng cả plain/preload, chụp lại gói B1 và kiểm lại hai planBuild trên code commit cuối.

## Phạm vi

`E/scope-proof.json`: đúng bốn tệp trong WRITE_SET thay đổi; `svd_lachtray.js`, `lachtray_exterior.js`, `stand_zones.js`, `mapdata.js`, `assets.js` giống từng byte với BASE. Không đổi mỹ thuật sân, khán đài, hầm, map, tài sản hay ASSETS_SHA. `field.js` chưa được game import; chỉ test và công cụ B1 dùng nó. Không triển khai goals/lines/board trong playable game. Không làm Task 2 trở đi, không gọi mạng ngoài, không Meshy, không agent con, không push/deploy/release. Kiến thức về lối hầm ghi tại báo cáo này vì KNOWLEDGE.md nằm ngoài WRITE_SET.

## Incidental

Không có.

## Test oracles updated

Không sửa oracle nào ngoài WRITE_SET; không nới hai chốt hầm bắt buộc.

STATUS: NO-GO: tuyến cổng qua đường hầm bắt buộc bị khán đài W và mặt kín sau hầm chặn; hai regression gate đi xuyên hầm còn đỏ
