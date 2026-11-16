# LT4V4A0 — Mặt bằng dùng chung và gói OWNER B1

Base ghim: `811ae2d423b0199280664dc7951da234d2abab72`. Nhánh riêng: `mac/LT4V4A0`.
Chỉ làm Task 1 và áp dụng quyết định D1/R9 của spec LT4V4A đính kèm qua MAC_ATTACH.

## Kết quả và chỗ chặn

Đã tạo `field.js` thuần, công cụ dựng gói B1 và ba ảnh trực giao 2400 × 1600 từ renderer thật của game T3 trên Metal. Gói để chủ sân xem ở `/Users/macstudio/hp-world-work/jobs-out/LT4V4A0/owner/B1/`. B1 vẫn chờ chủ sân duyệt.

**Chưa đạt điều kiện đi từ cổng xuyên đường hầm vào sân.** Không tuyên bố lòng sân hoàn toàn không thể tới: lưới va chạm thực tế tìm được lối vòng quanh khán đài W tới lòng sân, cả 8 ghế và bảng. Tuy nhiên, lối vòng đó không chứng minh một hành lang thông từ cổng qua hầm:

- `js/shared/stand_zones.js` và terrace `solidBelow` của W che toàn trục hầm phía cổng. Lấy mẫu 0,25 m tại u=0, d=85→43 có **92 điểm bị chặn**, điểm đầu d=72,75, thế giới `(679.4854703424, 682.6088637492)`.
- `js/lm/lachtray_exterior.js:321` dựng hầm thành hốc; mặt sau kín ở d=47,2. Tia ngang ở cao độ y=2,9, từ u=0,d=48 tới u=0,d=44 chạm mesh thật `lmp_svd_lachtray_flat` sau **0,7999976547 m**, tại `(696.2885991471, 2.9, 663.3615979037)`. Cả bản Node với Builder thật và scene game thật đều cho cùng điểm chạm.
- Hai ca `REQUIRED through-tunnel gate` trong test mới chủ đích giữ kỳ vọng phải thông hầm và đang đỏ. Đây là điều kiện bàn giao của Task 1, không được miễn như một lỗi môi trường.

Không sửa sân/khán đài/hầm ngoài WRITE_SET. Cần job sở hữu sân mở đường hầm thực sự, hoặc quyết định của owner/orchestrator đổi yêu cầu sang lối vòng, trước khi LT4V4A/C dùng layout này để mở sảnh.

## Tệp và hợp đồng

| Tệp | Nội dung |
|---|---|
| `js/shared/match4v4/field.js` | Dữ liệu đóng băng sâu, không import/DOM/THREE/Node; dùng chung máy chủ/máy khách |
| `tools/match4v4/b1_plan.mjs` | Server tĩnh port 0, chặn request ra ngoài, GPU lease, game T3/Metal, lớp phủ canvas chỉ cho ảnh B1 |
| `tests/lt4v4a0_field.test.mjs` | Tự nạp register ở câu đầu; 9 ca về số đo, layout, đất, khoảng cách, đi bộ và hai chốt hầm |
| `docs/LT4V4A0_REPORT.md` | Cùng byte với báo cáo ở E |

API: `FIELD`, `toWorld(u,d) -> {x,z}`, `toField(x,z) -> {u,d}`, `PITCH`, `DUGOUTS`, `NOTICEBOARD`, `SLOTS`, `TUG`, `PENALTY`, `EXIT`, `SPECTATOR_R`, `CAMERAS`. Các điểm layout có `{u,d,x,z}`; camera eye/target thêm `y`. Team 0 Đỏ, team 1 Xanh; ghế toàn cục 0–3 Đỏ, 4–7 Xanh; ghế đầu mỗi đội là đội trưởng và gần hầm nhất. Vị trí ghế trùng bốn ghế thật gần hầm nhất trong shelter hiện hữu.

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
- `capture.json`, `access.json`: renderer/tier, ma trận kiểu trực giao, nguồn băm, lỗi/request, tất cả node đường đi và bằng chứng hầm.

(a) Nét liền: hai vòng cấm, vòng cầu môn, chấm 11 m, cung và khung/lưới. (b) Thêm biên sân, đường giữa sân, vòng tròn giữa sân bằng nét đứt. Nhãn tiếng Việt vẽ bằng canvas/HTML, không SVG text. Chữ là literal do công cụ B1 sở hữu, không lấy từ `content/**` hay player input.

Native: arm64 macOS, `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`, TIER 3, DPR 1. Mỗi lượt browser giữ lease từ `tools/qa/gpulock.mjs`; không dùng software GL/D3D11. Cả ba ảnh dùng camera trực giao thật qua `__hp.aerial` và renderer/composer game; không cần fallback góc nghiêng. Không có request ngoài localhost trong capture (`blockedExternal=[]`). `pageerror=[]`, `hp.diag()=[]`; các 404 asset sẵn có được ghi riêng, không gọi console sạch.

## Kiểm tra

| Gate | Kết quả |
|---|---|
| New test, plain | 9 ca: 7 đạt, 2 hỏng tại hai chốt hầm bắt buộc |
| New test, `--import ./tests/net/register.mjs` | Cùng 7 đạt / 2 hỏng, không skip/cancel |
| Cùng byte new test trên BASE, plain + preload | 0 đạt / 9 hỏng: BASE chưa có module layout; register và import nền chạy được, không phải lỗi loader |
| So byte test | SHA-256 `d9728df55e3f47556a4bfd2c5574bcf5cd618375a5f009e6f6f12125f152cbd2` trên cây hiện tại và bản BASE trong E |
| Syntax 3 tệp; `git diff --check` | Đạt |
| `node tools/diag.mjs` T3/Metal, port riêng | Đang đối chiếu BASE; kết quả cuối sẽ cập nhật |
| `planBuild` phocang + default | Sẽ chạy trên commit local của toàn bộ code và cập nhật kết quả |
| Selector bắt buộc | Đã chọn 446/1918, full=no; đang chờ slot toàn Mac / chạy |

Lệnh selector: `timeout 5400s node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 811ae2d423b0199280664dc7951da234d2abab72 --run`. Không chạy full suite. `TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` là base/env theo primer, CI Linux chạy lại; không phải lý do NO-GO của layout.

Lệnh tái tạo ảnh: `timeout 2700s node tools/match4v4/b1_plan.mjs --out /Users/macstudio/hp-world-work/jobs-out/LT4V4A0/owner/B1`.

## Phạm vi, Incidental và Test oracles updated

Không sửa oracle nào ngoài WRITE_SET. Incidental: chưa có. Không đổi mỹ thuật sân, khán đài, hầm, map, tài sản hay ASSETS_SHA. `field.js` chưa được game import; chỉ test và công cụ B1 dùng nó. Không triển khai goals/lines/board trong playable game. Không làm Task 2 trở đi, không gọi mạng ngoài, không Meshy, không agent con, không push/deploy/release. Kiến thức về lối hầm ghi tại báo cáo này vì KNOWLEDGE.md nằm ngoài WRITE_SET.

STATUS: NO-GO: tuyến cổng qua đường hầm bắt buộc bị khán đài W và mặt kín sau hầm chặn; hai regression gate đi xuyên hầm còn đỏ
