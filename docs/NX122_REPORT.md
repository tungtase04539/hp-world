# NX122 / NYAa — UBND thành phố

Builder độc lập đã dựng bằng mét thật; chỉ `js/lm/ubnd.js` là mã production mới. NYAf/NX142 sở hữu đăng ký và thay cảnh muộn. Không có dòng TARGETS/LM_MODULES mới trong gói này.

## Base, nguồn và phép đo trước production

- BASE = BASESEL: `fcb924dff986e4effc1dc5da382b11ef19b4ef07` (snapshot hộp, commit gốc duy nhất). Nguồn noibo của bộ đầu vào: `ad37da55eb9216e1214e1d3bed643e2f106bee81`. Không thay base để làm test đạt.
- Đọc primer trước mọi thao tác; FACTS, SOURCE_EXCERPTS, CONTRACT, CLAUDE và các đoạn KNOWLEDGE liên quan đều đã đọc. A1 inputs/requires đạt; lời ghi NOIBO_MERGED XB9FU / DEPS_OK NYAa thuộc kiểm admission của host, không có nhật ký đáng tin cậy trong snapshot để tự xác nhận. Không sửa deps/queue.
- SHA-256 toàn `world.js`, LF: `982c4a8af713bbd6ab38711b4497ff24c4b829f37ebb72d326938aa81d71fbab`.
- Anchor hàm `function buildUBND(x, z, rot)` → hết khối hàm, trước chú thích Cung Văn hoá Lao động: `4d43c6335ce27e5b092798a76c2ef8163c513a9cc41fdef22707a1422f24fc05`.
- Anchor chú thích `UBND TP / Hôtel de Ville — DỰNG LẠI procedural` → hết block ngoài cùng, trước Rạp Tháng Tám: `fcb92e3db29c814f3c288ce1d1790d9e6b626e21f418b313644cdb3a262bdb7d`.
- Test lưu các SHA và số đo bằng literal, chuẩn hóa CRLF thành LF và tìm bằng anchor, không bằng số dòng. Regression thường kiểm mã nguồn legacy thực còn trong cây bằng các hash bất biến; không cần một Git object của hộp trên máy nhập gói. Probe riêng kiểm `--base` và HEAD đúng BASE.
- Chỉ một Chromium 156/SwiftShader, context T3 rồi T1, chặn service worker. Adapter ESM lưu ngoài repo cài `page.route('**/js/main.js', ...)` trước navigation theo mẫu clearance. Needle chính xác `world.freezeStatic(!WEAK_GPU);` phải xuất hiện đúng một lần; callback đọc scene/world trước freeze. Không chạy world.js bằng Node.
- Đã chạy probe trước production. Hai context có 0 pageerror/console error tại thời điểm lấy số. T3 có yêu cầu full asset không tồn tại trong lượt lite; số geometry tĩnh UBND không dùng GLB. Smoke T1 cuối đạt, 0 lỗi JS/GLB cuối; request bị hủy và 3 đường full thiếu được giữ trong raw/summary. Không mô tả T3 là cảnh full asset hoàn chỉnh.
- Bằng chứng: `/work/evidence/nyaa/probe/` gồm adapter, raw-probe, routed main, launch options, hai raw JSON gzip, hai summary, game-shot log và ảnh. Raw probe/SHA/literal baseline được đặt chỉ đọc. Ảnh đã xem là smoke tại quảng trường Nhà hát, có HUD/coach; không phải ảnh nghiệm thu UBND.

## Ngân sách đo đúng phần bị thay

| Tier | Legacy tris | Legacy mesh / material-group draws | Mới tris | Mới mesh / draws | Đỉnh | Solid / collider mới |
|---|---:|---:|---:|---:|---:|---:|
| 3 | 5.500 | 53 / 58 | 5.355 | 6 / 6 | 10.343 | 11 / 12 |
| 1 | 5.500 | 53 / 58 | 3.961 | 6 / 6 | 7.745 | 11 / 12 |

Mesh mới là mesh thật sau `Builder.flush(scene, 'lmp_ubnd')`, trước freeze; không chỉ đếm số tên material. Draws legacy tính từng group không rỗng giao drawRange và material hiện hữu. Mesh nhà chính đa material tạo 26 draws cho 21 mesh. Không lấy tam giác/call của cây hay prop giữ lại làm tín dụng giảm ngân sách. Đây là số topology/scene trên CPU, không phải số FPS hay draw-call GPU.

| Legacy cần gỡ, cả hai tier | Root | Mesh | Tris | Draws |
|---|---:|---:|---:|---:|
| Group nhà chính vô danh | 1 | 21 | 266 | 26 |
| `lm_ubnd` (5 khối phụ, gộp 4 vật liệu) | 4 | 4 | 80 | 4 |
| Basin / pool / tier | 3 | 3 | 272 | 3 |
| Hai bed và hai rim | 4 | 4 | 288 | 4 |
| Chín pole | 9 | 9 | 216 | 9 |
| Chín flag | 9 | 9 | 18 | 9 |
| `lm_ubnd_lawn` | 1 | 1 | 4 | 1 |
| `lm_ubnd_fence` (rail, base) | 2 | 2 | 4.356 | 2 |
| Tổng | 33 | 53 | 5.500 | 58 |

Giữ toàn bộ cây/palm và collider của chúng, cùng mọi đối tượng ngoài inventory. Probe ghi 7 cau r0,45 tại d4,6 và 1 park r0,55 tại t−73/d24; hai vị trí park d40/d56 không có collider được tạo. Các collider giữ lại là 8 ở cả hai tier. Geometry cây vốn gộp chung với hệ cây thế giới nên không chia giả một phần số tam giác của chúng cho gói này.

## Hợp đồng và lựa chọn dựng

- Named `build(k)` bằng `default.build`; default chính xác `{ build, suppress }`. Context test dùng trực tiếp `makeCtx('ubnd', {key:'ubnd', title:'UBND thành phố'}, deps, scene)`, Builder thật và polygon sinh thật, không cần TARGETS.
- `k.frameOBB()`, `k.poly`, `k.face`, `k.obb` quyết định vị trí/hướng; không đánh giá tọa độ qua index ở top level. Các import production đều static relative. `obbOf` chỉ được gọi lười trong suppression.
- Giữ thân chính 52 × 17 m, t−10/d28,5, cao tường 12,5 m, mansard SLATE cao 4,4 m, dormer, đồng hồ, phào trắng và cửa xanh. Tâm thực `[165.62888412564132, -813.6711288135732]`, không dùng tâm LM cũ thay thế.
- Năm khối phụ giữ đúng kết quả fit thực đã đo, không dùng kích thước OBB chưa fit: t/d lần lượt west-front −63..−36,2 / 20..37; east-front 16,2..40 / 20..37; west-wing −67..−63,2 / 21..58,5; rear −63..40 / 57..72; conference 44..67 / 20..65,5. Cao tường lần lượt 12,5/12,5/12,5/12,5/18 m; hội nghị giữ mái xanh. Chiều cao collision gồm độ vươn mái thật.
- Giữ hai thảm cỏ, fountain, hai bed/rim, chín pole/flag và fence chân xây sắt đen. Lawn clip theo site inset 1,5 m; fence theo inset 0,7 m. Khoảng cách đỉnh mới tối đa tới ngoài footprint đo được **0 m** ở T3/T1; test vẫn áp trần cứng +0,5 m cho mọi đỉnh/solid/collision disc. Vì vậy điều kiện ≥98% trong 15 m cũng đạt mà không dùng dung sai 15 m cho acceptance site.
- Cổng 12 m được trừ trên từng cạnh mặt tiền qua điểm gãy polygon; test raycast xác nhận cửa nhà rộng 4 m/cao 3,8 m là lỗ hình học. Hai tuyến đi vòng fountain có khoảng hở cho người r0,46, kể cả với cau giữ lại. Collision thân chính tách ba phần cho hốc cửa, không dựng một solid kín che lối.
- Pole phía tây t−54 của legacy nằm ngoài cạnh xiên: mới lùi từ d3,2 tới d5,2 để vào site và tránh thân cau. Tám pole còn lại giữ tọa độ trong sai số số thực 1e−8 m. Suppress vẫn dùng đủ các tọa độ cũ để gỡ đúng vật cũ.
- Cờ chỉ là mặt trơn hai phía, không sao/huy hiệu/quốc huy. Chỉ có chữ tên cơ quan công khai `ỦY BAN NHÂN DÂN THÀNH PHỐ HẢI PHÒNG`; canvas tự vẽ qua kit, không pixel tham chiếu/asset mới.
- HI/LO giảm số đoạn tròn, chi tiết nổi mặt tiền/ban công và mật độ thanh rào; layout, cổng, tuyến đi và collision không đổi. Không thêm timer/listener/update mỗi frame. `roadNet=null` đạt; bộ mẫu roadAt rỗng, cố định với mọi giá trị trả về, không cần retry thêm.
- Plan metadata với geometry methods bị vô hiệu hóa theo worker vẫn trùng layout/solids/colliders của build thật. XB9 converter flag-off giữ nguyên buffers; không sửa gfx.

### Vật liệu cho NYAf

Sáu bucket: `kit:stucco`, `kit:stone`, `kit:flat`, `kit:louvre`, `kit:slate`, `ubnd:sign`. Kit keys giữ nguyên lớp tương thích XB9; các exclusion đang có tương ứng `uv-authored`, `tint-unsupported`, `flat-untextured`, `tint-unsupported`, `slate-token`. Custom mk duy nhất là **sign**, lớp MeshLambertMaterial/map canvas; NYAf cần exclusion `"ubnd:sign": "sign"` (enum đã tồn tại) và `modules.ubnd.age={provisional:true,value:0.5}`. Không thêm row/mapping gfx trong gói này.

### Suppress muộn cho NYAf

Recipe chứa đầy đủ cả `groups` và `circles`, vì merge `TARGETS.legacy` chỉ shallow. `names` là đúng ba tên `lm_ubnd`, `lm_ubnd_lawn`, `lm_ubnd_fence`; `masses:'all'` cho key ubnd, giữ proc masses theo index contract. Không có radius-clear.

`groups` chỉ khớp vật vô danh, vị trí/y/constructor/parameters đúng nguồn: Group 21 con tại lmAt(o,T(−10),V(28,5)), body Box 52/12,5/17 và roof Cylinder 0,62/1/4,4/4; ba cylinder fountain; hai bed/hai rim; chín pole cylinder và chín flag plane, đúng yaw/kích thước/vật liệu cờ. Mọi tên khác (gồm `lmp_*`), cây và vật gần nhưng sai constructor/vị trí đều được giữ. Test có 26 fixture dương và các near-miss âm, cùng inventory named/circle chính xác.

`circles()` trả fountain r6,8 và chín pole r0,25 tại tọa độ legacy, lười theo OBB/LM_FACE. **NYAf phải thực hiện cleanup sau block legacy nhưng trước khi gắn collider mới, hoặc phân biệt collider mới bằng identity đã lưu.** Fountain và tám pole mới trùng x/z/r với cũ; chạy recipe tròn sau khi đã gắn tất cả collider mới sẽ gỡ nhầm cả collider mới. Vật `lmp_*` đã có predicate guard riêng; collider hiện là tuple nên không có guard tên.

## Kiểm thử và lệnh

Mọi lệnh dưới chạy ở `/work/repo`, với INPUT=`/work/attach/NYAa-in`, OUT=`/work/evidence/nyaa`. `commands.jsonl` và từng `.log` giữ argv, kết quả và mã thoát; không cài gói, không push, không gọi GPU thật.

| Mục | Lệnh (bên trong bộ ghi log) | Kết quả / bằng chứng |
|---|---|---|
| A1 | `node "$INPUT/deadline.mjs" 120 node "$INPUT/check.mjs" inputs` và `... requires "$BASE"` | PASS, a1-inputs.log / a1-requires.log |
| Legacy | `node "$INPUT/deadline.mjs" 1200 node tests/lm/nx122_ubnd.test.mjs --probe-base --base "$BASE" --out "$OUT/probe"` | PASS, probe-base.log; hai raw probe trước production |
| A2 đỏ | `node "$INPUT/deadline.mjs" 300 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/lm/nx122_ubnd.test.mjs` | Exit 1 trước production, T3/T1 ERR_MODULE_NOT_FOUND ubnd.js; không skip. a2-red-final.log là TAP, NODE_OPTIONS=--test-reporter=tap |
| A2 xanh | Chính lệnh A2 trên | PASS 5/5, a2-green-complete.log; geometry/layout/collision/budget/hash, không skip/todo |
| A3 | `node "$INPUT/deadline.mjs" 120 node tools/waterbfs.mjs` | PASS 5/5 điểm; a3-waterbfs.log, water_debug.png |
| A3 | `node "$INPUT/deadline.mjs" 180 node tools/lm_check.mjs --json "$OUT/lm_check.json"` | PASS 14 module hiện đăng ký; T3 273.296/300.000, T1 118.327/130.000. UBND mới do A2 kiểm riêng |
| A4 plan | `node "$INPUT/deadline.mjs" 180 node /work/attach/primer/test_select.mjs --base "$BASESEL" --json --no-cache` | full=false; 72/1.317 tệp. Không chạy full suite |
| A4 run | `node "$INPUT/deadline.mjs" 1800 node /work/attach/primer/test_select.mjs --base "$BASESEL" --run --no-cache` | **Không hoàn tất:** exit 124 ở deadline 1.800s, khi chạy nx75_migration_fixture_lifetime; a4-selected.log. Không tăng deadline hay chạy full suite |
| Base failures | Ba tên test hỏng được so trên checkout chính xác BASE; riêng NX21 chạy `--test-name-pattern '^NX21 ordinary G3a/G3c consumers need no historical revision$'` | E10/XB2 hỏng cả BASE; NX21 đạt khi chạy riêng trên BASE và candidate. Các log compare-base-*/compare-candidate-nx21.log |
| A5 | `node "$INPUT/deadline.mjs" 120 node "$INPUT/check.mjs" final "$BASE"` | PASS Provides, allowlist và brand scan cả ba tệp; a5-final.log |
| Chốt sau commit | `node "$INPUT/deadline.mjs" 120 node /work/attach/primer/accept_check.mjs --tag NYAa --spec /in/task.md --report docs/NX122_REPORT.md --base "$BASE" --out "$OUT/accept_check.json"` | accept-check.log / accept_check.json; checker với STATUS PARTIAL chỉ xác nhận báo cáo, không chạy lại A4 |

Dòng selector nguyên văn từ lượt A4 đã chạy:

```text
TEST_SELECT_INFO base=fcb924dff986e4effc1dc5da382b11ef19b4ef07 changed=2 selected=72/1317 full=no graph_ms=8159 parsed=4152 reparsed=4152
TEST_SELECT_SERIAL mặc định trong mã (1 mẫu serialOnly)
TEST_SELECT_RUN [root+net (register)] 31 tệp, concurrency=1
TEST_SELECT_RUN [v2] 26 tệp, concurrency=1
COMMAND_EXIT 124 SIGNAL null
```

Không có dòng tổng kết `TEST_SELECT pass=… fail=… files=…` vì deadline đã dừng tiến trình; không suy diễn số pass của lượt chưa xong. Lượt chạy bắt đầu khi mới có module/test; plan sau khi có đủ ba tệp vẫn chọn đúng 72 tệp, full=false (a4-plan-final.log, selection-comparison.json). Phần root đã kết thúc với hai lỗi cũ; phần v2 chưa hết, các nhóm sau chưa được chạy.

| Tên test đã hỏng trong A4 | So sánh chính xác BASE | Phân loại / bằng chứng |
|---|---|---|
| `E10 every pinned Git, host or box input declares its environment contract` | Hỏng cùng `tests/npc5/nk1b.test.mjs: host path` | Có sẵn ở BASE; compare-base-e10-xb2.log, candidate-e10-xb2.log |
| `XB2a static isolation: only admitted kit clients, pure workers, brands and allowlist` | Hỏng cùng `js/gfx/kits/ao_geometry.js -> js/gfx/kits/dialects.js` | Có sẵn ở BASE; cùng hai log trên |
| `NX21 ordinary G3a/G3c consumers need no historical revision` | Chạy riêng đạt, 32,1s; candidate chạy riêng cũng đạt, 36,8s | A4 hỏng ở giới hạn tiến trình con 45s. Không gọi đây là lỗi có sẵn hoặc khẳng định nguyên nhân; compare-base-nx21.log / compare-candidate-nx21.log. Giữ nguyên lỗi A4 và mọi assertion |

Hash geometry/material classes/transforms/solids/colliders qua hai tiến trình mới HP_TIER=3/1: T3 `f3fa40e0056a9c520b0f4bae25b32b04681a3023fc35c4c836042e7b92c3c00e`, T1 `f19bf28c3db9b876e5fbc34a2276c7d9fc1588e70805fea13759bbe06d1d22f7`. Hash draw-command canvas riêng: T3 `b9791fb8a101ee5012e2debf812ef7acf124bfc46bd90720bc2ab4a8fcae12bc`, T1 `72e0b591d5a7a779f9ab74f3f4af3e48e0e2430072aeca28791f902e6a03e0f3`. Đó không phải kiểm raster thật/font thật.

## Câu hỏi chủ sở hữu và acceptance NYAf

1. **Xung đột PLAN_NEXT6 về mái đỏ:** nguồn đã duyệt world/KNOWLEDGE ghi mái mansard SLATE, bản đỏ/portico bị loại. NX122 giữ slate và test không assert mái đỏ. Chủ sở hữu xác nhận sửa mô tả PLAN_NEXT6 theo quyết định này, hoặc giao một thay đổi thiết kế riêng có bằng chứng; không kích hoạt một biến thể đỏ trong gói này.
2. NYAf đăng ký, gỡ đúng scope sau block muộn, bảo toàn collider mới/cây, thêm age/exclusion XB9 nêu trên. Kiểm lại chữ tên cơ quan theo chính sách public-place/Pages khi đăng ký; không sửa whitelist trong gói độc lập này.
3. **Bắt buộc trước activation:** full-world đã đăng ký, native GPU/gpulock, diag + tour T3/T1; bằng chứng authoritative removed-versus-new, collision/circulation/cây giữ lại, mái slate và chữ thật có dấu đọc được. Xem ảnh thực, không chứng nhận legibility bằng grep hoặc command exit 0. Hộp không có GPU; không thực hiện hay tuyên bố pass phần này.

## Bài học append-ready cho handbook

- NX122: đo procedural world trong browser trước freeze; Node loader thay world bằng stub nên import không phải phép đo legacy. Đếm cả mesh vô danh và group vật liệu của BoxGeometry.
- Polygon có góc tại tâm cổng: trừ interval cổng trên mọi cạnh mặt tiền, không thử tâm cổng riêng trên một cạnh; nếu không, cổng có thể kín dù mô tả nói rộng 12 m.
- Ràng buộc footprint +0,5 m áp cả cột cờ cũ đặt ngoài cạnh xiên; chuyển vào site phải đồng thời kiểm thân cây giữ lại, còn suppress tiếp tục nhắm tọa độ cũ.
- Late suppression theo x/z/r có thể trúng collider proc mới cùng tọa độ: cleanup trước publish hoặc giữ identity. `lmp_*` guard chỉ bảo vệ object có tên, không bảo vệ tuple collider.
- TIER/HI cố định lúc import: dùng child mới cho từng tier và từng phép lặp hash. Canvas command determinism không thay được raster/font QA trên GPU thật.

STATUS: PARTIAL: A4 hết deadline 1800s, thiếu tổng kết selected tests; builder chưa đăng ký đã đạt A2/A3/A5, native GPU/diag/tour thuộc NYAf trước activation
