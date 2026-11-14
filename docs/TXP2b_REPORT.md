# TXP2b — viết lại API chữ và kiểm kê đóng cổng phát hành

BASE hộp: `f434bdb2bec58405ca594c39d3549fdf76dbb6a7` (snapshot một commit của noibo). Bằng chứng: `/work/evidence/`. Node 24.21.0, Linux x64, Chromium SwiftShader; không dùng số đo này để kết luận hiệu năng. Không cài dependency, tạo tác tử con, push hoặc deploy.

Bản sửa nằm trong WRITE_SET. Kết quả hiện tại là **NO-GO**: glue NQ15 và các caller raster E9 đã chuyển sang những tệp chỉ đọc; TXP2c cũng chưa cấp chứng cứ cho GLYPHS trên đồ thị phát hành hiện tại. Không sửa classifier, builder, baseline, nguồn shared hoặc server để làm cổng xanh.

## Thay đổi và phạm vi

- `setAgeGroup` giữ nguyên thân xử lý/endpoint tuổi; `setAgeBand` là alias một dòng. Lớp bọc lifecycle gọi method với receiver của API để alias `this.setAgeGroup` hoạt động; bảng public-method NX34a có thêm API mới.
- `notice` giữ nguyên thân thông báo HUD; `banner` gọi `notice`. Hai nơi khai tuổi, toàn bộ toast trong net và bốn toast quests dùng tên mới. Các fake chỉ đổi tên method; mảng thông báo, nội dung và assertions giữ nguyên.
- Network API được đổi thành `nqBoardApi`, không thêm alias. Trên BASE này, `js/nq/index.js` và `js/nq/board/sync.js` không còn chứa tên cũ: wiring thật ở `js/nq/glue/install.js:201,207,208`, ngoài WRITE_SET. Giữ tệp đó nguyên byte. Candidate vì thế chưa được phép phát hành: sync opt-in sẽ không được nạp từ network API thật.
- Mặt cờ nhận `piece` thuộc FACE_KEYS và ném TypeError với khóa khác. Chữ Việt được đăng ký từ JSON VI/EN và vẽ stroke/fill qua UiText; glyph lấy trực tiếp từ GLYPHS được import. Giữ font, transform, lineWidth, preload CJK, side/label/night/general và grain theo glyph. Không có phép đo chữ mới trong đường vẽ sản phẩm; các phép đo browser dùng chuỗi mà primitive nhận từ drawUiText.
- Manifest chỉ thêm một include row cho JSON; không đổi các allowance hoặc hàng RG2. BASE không có include row act3d riêng; hàng mới nằm cạnh nhóm content hiện có.
- Incidental: bốn fixture mặt cờ đổi `glyph`/`vi` sang khóa `piece`; j13c DOM giữ khóa hoa cho glyph đỏ ở cả hai hàng, và thêm MIME `application/json` cho API import JSON. Fake UI chỉ đổi `banner(` thành `notice(`; NQ15 chỉ đổi identifier API, NX34a chỉ thêm một row commands. Assertions cũ không bị nới. Selector phát hiện tổng JS/CSS bàn cờ vượt budget; chỉ bỏ ba comment dư không chứa giấy phép trong textures.js. Tổng sau sửa 225174 < 225280 byte; test budget đạt 2/0/0.

## Điểm chặn ngoài phạm vi

| Tệp:dòng BASE | Việc còn cần |
| --- | --- |
| js/nq/glue/install.js:201 | Kiểm callable của nqBoardApi trước khi nạp sync. |
| js/nq/glue/install.js:207 | Tiêm request từ nqBoardApi. |
| js/nq/glue/install.js:208 | Kiểm online qua nqBoardApi. |
| tools/qa/e9/raster.mjs:18 | Truyền piece cho atlasMetrics; bỏ phụ thuộc vào vi tùy ý. |
| tools/qa/e9/raster.mjs:19 | Blank paired raster phải chặn primitive chữ, vì opts.vi không còn điều khiển chữ. |
| tools/qa/e9/raster.mjs:20 | Caller hiện tại thiếu piece và ném TypeError. |
| tools/qa/e9/raster.mjs:33 | Đổi API cho blank của fitLabels. |
| tools/qa/e9/raster.mjs:36 | Đổi API cho nhãn của fitLabels. |
| tools/qa/e9/raster.mjs:50 | Đổi API cho blank của scanLabels. |
| tools/qa/e9/raster.mjs:54 | Đổi API cho nhãn của scanLabels. |
| tools/qa/e9/capture.mjs:50 | Truyền piece cho bản chụp mặt cờ. |
| tests/nq/nq13_integration.test.mjs:48 | Fake network còn tên nqBoard. |
| tests/nq/nqsyncoff.test.mjs:55 | Fake network còn tên nqBoard. |
| tests/nq/nqsyncoff.test.mjs:85 | Fake network còn tên nqBoard. |
| tests/hud.test.mjs:61 | Regression còn ghim 19 từ chối net.js cũ; BASE đạt, candidate có 0 từ chối nên snapshot cần chủ tệp cập nhật. |
| js/gfx/lm/index.js:6 | Đóng đích dynamic import để TXP2c có thể kiểm mọi importer. |
| js/gfx/lm/index.js:7 | Đóng đích dynamic import để TXP2c có thể kiểm mọi importer. |

A1 có 496 hit, mỗi hit có quyết định trong `census_decisions.json`. Các receiver UI của createNet đều là namespace js/ui.js hoặc fake trong danh sách được phép; bindQuestUI chỉ nhận namespace từ main.js. Không phát hiện receiver UI lạ. CSS/DOM id và các fixture cố ý từ chối của classifier được giữ nguyên.

## Commit và cách kiểm kê

BASE: `f434bdb2bec58405ca594c39d3549fdf76dbb6a7`. Candidate chứa toàn bộ mã phát hành: `5504be0984df156949f108cebf0d5e23aaa7bc20`. Commit báo cáo/test bổ sung không đổi byte mã phát hành. A5 bắt buộc đã chạy trước commit mã và hết giờ 124; phần continuation kiểm các nhóm còn lại sau checkpoint, nên không khai đã hoàn tất regression trước commit.

Hai probe chạy trên blob của chính commit, cùng ngày `2026-11-13T00:00:00Z`, cùng `planBuild.rules.sourceModules`. Công cụ: `/work/evidence/residual_probe.mjs`; dữ liệu `residual_base.json`, `residual_final.json`, checkpoint `*-plan.json`, đối chiếu `plan_compare.json`. Source-context chỉ chuẩn hóa dòng khi khối nguồn giữ nguyên được ánh xạ chính xác bằng diff; giữ nguyên cột, lý do và số lần lặp. Các lỗi ngoài source-context so sánh nguyên chuỗi dạng multiset. Hai probe có 0 lệch parity với checkContent và 0 lỗi chưa được lập hàng.

| Cổng | BASE | Candidate | Kết quả |
| --- | ---: | ---: | --- |
| source-context | 81 | 50 | 35 xóa, 4 thêm; **FAIL 0 ADDED** |
| ngoài source-context | 2731 | 2731 | Trùng nguyên multiset, 0 thêm/0 xóa |
| tổng | 2812 | 2781 | Cổng toàn bộ vẫn trượt |
| failing-literal members | 0 | 0 | Không có member lỗi sign policy trong census này |

GLYPHS bị provider từ chối với nguyên văn `Dynamic import target is not a literal: js/gfx/lm/index.js`. Hai import ở `js/gfx/lm/index.js:6,7` dùng `import(new URL(...).href)`. Bốn lỗi thêm là `textures.js:50:20`, `:51:18`, `:155:105` ×2: `Computed member in text flow`. Không sao chép GLYPHS, không thay provider/classifier hoặc allowance. Quyết định cho phép các glyph CJK không thay thế chứng cứ dữ liệu từ module.

## Đối chiếu 14 điểm CZP1

Dòng từ CZP1 là vị trí finding, có thể là forwarder. Ví dụ `net.js:1184` là `onEvent(m.type,m.args)`, sink thật ở nhánh toast; không phải một lệnh ui.banner thứ hai. `site_map.json` định vị mã mới bằng pattern và giữ multiplicity của bốn bản ghi atlas.

| CZP1 file:line:col | Số | Mã mới file:line | Kết quả |
| --- | ---: | --- | --- |
| `js/net/net.js:605:52` | 1 | `js/net/net.js:610` — `changeAgeBand → session.setAgeGroup(band)` | 0 errors |
| `js/net/net.js:610:40` | 1 | `js/net/net.js:610` — `session.setAgeGroup(band)` | 0 errors |
| `js/net/net.js:750:5` | 1 | `js/net/net.js:764` — `startOnlineFromTitle async forwarder → setAgeGroup` | 0 errors |
| `js/net/net.js:764:44` | 1 | `js/net/net.js:764` — `session.setAgeGroup(band)` | 0 errors |
| `js/net/net.js:1184:36` | 1 | `js/net/net.js:1395` — `onEvent(m.type,m.args) forwarder → ui.notice(txt,5000)` | 0 errors |
| `js/net/net.js:1395:67` | 1 | `js/net/net.js:1395` — `ui.notice(txt,5000)` | 0 errors |
| `js/act3d/textures.js:41:20` | 1 | `js/act3d/textures.js:45` — `drawUiText(...,{stroke:true})` | 0 errors |
| `js/act3d/textures.js:42:18` | 1 | `js/act3d/textures.js:46` — `drawUiText(...) fill` | 0 errors |
| `js/act3d/textures.js:46:20` | 1 | `js/act3d/textures.js:50` — `GLYPHS[opts.piece] → strokeText(glyph,...)` | FAIL: computed member; finite proof refused |
| `js/act3d/textures.js:47:18` | 1 | `js/act3d/textures.js:51` — `GLYPHS[opts.piece] → fillText(glyph,...)` | FAIL: computed member; finite proof refused |
| `js/act3d/textures.js:151:105` | 4 | `js/act3d/textures.js:155` — `faceAtlas → drawXiangqiFace(...,{piece:key,...})` | FAIL: 2 glyph forwarder errors remain; 2 VI forwarders removed |

Sáu toast thêm trong net.js ở `1346,1468,1591,1601,1617,1619`, cùng bốn toast quests.js ở `102,116,128,142`, đều còn đúng dòng BASE và có 0 source-context. Tổng bảy lệnh ui.banner trực tiếp trong net.js được đổi sang notice. Phương thức network ở `js/net/net.js:2013` là nqBoardApi; release check của net.js/sync.js/index.js đều 0. Tuy nhiên grep toàn js/tests vẫn có ba tham chiếu nqBoard ở glue/install.js, nên TASK 3 chưa hoàn tất và sync thật chưa hoạt động với API mới.

## Closing census — intentional refusals

Tất cả 50 hàng dưới đây là intentional refusals cho tới gói tiếp theo; không sửa thêm product code. Bốn hàng GLYPHS là lỗi thêm của candidate, 46 hàng còn lại giữ nguyên ngữ nghĩa BASE. Các hàng trùng vị trí được giữ riêng vì đó là các đường truyền chữ khác nhau.

| Class | Số hàng |
| --- | ---: |
| `cross-module` | 6 |
| `binding-shape(nx17:172)` | 21 |
| `injected-receiver` | 22 |
| `binding-shape(nx17:175)` | 1 |

| Category / kind | Số hàng |
| --- | ---: |
| non-literal / data module | 6 |
| non-literal / exported param | 33 |
| non-literal / colour-size slot | 11 |
| non-literal / i18n call | 0 |
| non-literal / network | 0 |
| not-finite | 0 |
| failing-literal | 0 |

Provider hiện nêu các nguyên nhân cụ thể như unresolved binding/computed member; không còn reason nguyên văn “No finite literal set proved” trong 50 hàng. “colour-size slot” gồm đối số hình học/options bị tên API sign kéo vào. Khi đổi tên API nhận các slot đó, primitive vẽ chữ thật vẫn phải giữ policy/UiText. Với GLYPHS, mục “owner sign approval / TXP2c proof” là bàn giao chứng cứ finite cho chủ dependency; CJK đã có quyết định chính sách.

| # | Candidate file:line:col | Class | Category / kind | Reason | Hướng sửa |
| ---: | --- | --- | --- | --- | --- |
| 1 | `js/act3d/textures.js:50:20` | `cross-module` | non-literal / data module | Computed member in text flow | owner sign approval / TXP2c proof |
| 2 | `js/act3d/textures.js:51:18` | `cross-module` | non-literal / data module | Computed member in text flow | owner sign approval / TXP2c proof |
| 3 | `js/act3d/textures.js:130:105` | `binding-shape(nx17:172)` | non-literal / exported param | Unresolved binding word | ui_text route |
| 4 | `js/act3d/textures.js:155:105` | `cross-module` | non-literal / data module | Computed member in text flow | owner sign approval / TXP2c proof |
| 5 | `js/act3d/textures.js:155:105` | `cross-module` | non-literal / data module | Computed member in text flow | owner sign approval / TXP2c proof |
| 6 | `js/act3d/textures.js:177:55` | `binding-shape(nx17:172)` | non-literal / exported param | Unresolved binding word | ui_text route |
| 7 | `js/act3d/textures.js:178:466` | `injected-receiver` | non-literal / exported param | Unresolved binding word | ui_text route |
| 8 | `js/cellsink.js:163:128` | `binding-shape(nx17:172)` | non-literal / exported param | Unresolved signage callee binding | ui_text route |
| 9 | `js/cellsink.js:163:134` | `binding-shape(nx17:172)` | non-literal / exported param | Unresolved signage callee binding | ui_text route |
| 10 | `js/cellsink.js:163:137` | `binding-shape(nx17:172)` | non-literal / exported param | Unresolved signage callee binding | ui_text route |
| 11 | `js/cellsink.js:164:57` | `binding-shape(nx17:172)` | non-literal / exported param | Unresolved signage callee binding | ui_text route |
| 12 | `js/cellsink.js:164:63` | `binding-shape(nx17:172)` | non-literal / exported param | Unresolved signage callee binding | ui_text route |
| 13 | `js/cellsink.js:164:85` | `binding-shape(nx17:172)` | non-literal / exported param | Unresolved signage callee binding | ui_text route |
| 14 | `js/facade_atlas.js:417:16` | `binding-shape(nx17:172)` | non-literal / exported param | Unresolved member t | ui_text route |
| 15 | `js/facade_atlas.js:417:64` | `binding-shape(nx17:172)` | non-literal / exported param | Unresolved member t | ui_text route |
| 16 | `js/facade_atlas.js:1207:26` | `binding-shape(nx17:172)` | non-literal / exported param | Unresolved member t | ui_text route |
| 17 | `js/facade_atlas.js:1207:26` | `binding-shape(nx17:172)` | non-literal / exported param | Unresolved member t | ui_text route |
| 18 | `js/interior/special/chosat.js:118:151` | `injected-receiver` | non-literal / colour-size slot | Non-string sign input | rename non-sign API |
| 19 | `js/interior/special/kit.js:80:42` | `binding-shape(nx17:172)` | non-literal / exported param | Unresolved binding line | ui_text route |
| 20 | `js/interior/special/nhahat.js:45:88` | `injected-receiver` | non-literal / colour-size slot | Non-string sign input | rename non-sign API |
| 21 | `js/interior/special/nhahat.js:84:37` | `binding-shape(nx17:172)` | non-literal / colour-size slot | Branch-dependent sign text | rename non-sign API |
| 22 | `js/interior/special/nhahat.js:84:72` | `injected-receiver` | non-literal / colour-size slot | Non-string sign input | rename non-sign API |
| 23 | `js/interior/special/nhahat.js:84:86` | `binding-shape(nx17:172)` | non-literal / colour-size slot | Branch-dependent sign text | rename non-sign API |
| 24 | `js/interior/special/nhahat.js:84:102` | `injected-receiver` | non-literal / colour-size slot | Non-string sign input | rename non-sign API |
| 25 | `js/jobs4/port/pilot.js:215:82` | `cross-module` | non-literal / data module | Unresolved scalar conversion | ui_text route |
| 26 | `js/jobs4/port/pilot.js:289:84` | `cross-module` | non-literal / data module | Unresolved scalar conversion | ui_text route |
| 27 | `js/jobs4/port/pilot_props.js:223:163` | `binding-shape(nx17:172)` | non-literal / exported param | Branch-dependent sign text | ui_text route |
| 28 | `js/jobs4/port/pilot_props.js:223:244` | `binding-shape(nx17:172)` | non-literal / exported param | Branch-dependent sign text | ui_text route |
| 29 | `js/jobs4/transport/route_sheet.js:42:247` | `binding-shape(nx17:172)` | non-literal / exported param | Unresolved scalar conversion | ui_text route |
| 30 | `js/life2.js:52:295` | `injected-receiver` | non-literal / exported param | Unresolved scalar conversion | ui_text route |
| 31 | `js/lm/buudien.js:93:52` | `binding-shape(nx17:172)` | non-literal / exported param | Unresolved binding ch | ui_text route |
| 32 | `js/lm/buudien.js:94:41` | `binding-shape(nx17:172)` | non-literal / exported param | Unresolved binding ch | ui_text route |
| 33 | `js/lm/bvviettiep.js:118:309` | `binding-shape(nx17:175)` | non-literal / exported param | Unsupported call in text flow | ui_text route |
| 34 | `js/lm/general_compound.js:158:69` | `binding-shape(nx17:172)` | non-literal / exported param | Unresolved member text | ui_text route |
| 35 | `js/lm/kit.js:298:16` | `injected-receiver` | non-literal / exported param | Unresolved binding text | ui_text route |
| 36 | `js/lm/kit.js:299:71` | `injected-receiver` | non-literal / exported param | Unresolved binding sub | ui_text route |
| 37 | `js/lm/kit.js:1347:16` | `injected-receiver` | non-literal / exported param | Unresolved binding title | ui_text route |
| 38 | `js/lm/kit.js:1348:78` | `injected-receiver` | non-literal / exported param | Unresolved binding sub | ui_text route |
| 39 | `js/lm/rap78.js:74:34` | `injected-receiver` | non-literal / colour-size slot | Non-string sign input | rename non-sign API |
| 40 | `js/lm/rap78.js:76:40` | `injected-receiver` | non-literal / colour-size slot | Computed/spread/method object flow | rename non-sign API |
| 41 | `js/lm/rap78.js:89:46` | `injected-receiver` | non-literal / colour-size slot | Non-string sign input | rename non-sign API |
| 42 | `js/lm/school_kit.js:175:23` | `injected-receiver` | non-literal / exported param | Unresolved member title | ui_text route |
| 43 | `js/lm/school_kit.js:175:38` | `injected-receiver` | non-literal / colour-size slot | Non-string sign input | rename non-sign API |
| 44 | `js/lm/ubnd.js:204:37` | `injected-receiver` | non-literal / colour-size slot | Non-string sign input | rename non-sign API |
| 45 | `js/ui/tour-postcard.js:71:164` | `injected-receiver` | non-literal / exported param | Unresolved scalar conversion | ui_text route |
| 46 | `js/ui/tour-postcard.js:83:13` | `injected-receiver` | non-literal / exported param | Unresolved scalar conversion | ui_text route |
| 47 | `js/v2/street_events.js:119:60` | `injected-receiver` | non-literal / exported param | Unresolved scalar conversion | ui_text route |
| 48 | `js/v2/street_events.js:190:29` | `injected-receiver` | non-literal / exported param | Unresolved scalar conversion | ui_text route |
| 49 | `js/world_labels.js:276:16` | `injected-receiver` | non-literal / exported param | Unresolved member displayText | ui_text route |
| 50 | `js/world_labels.js:379:15` | `injected-receiver` | non-literal / exported param | Unresolved member displayText | ui_text route |

Gợi ý đóng gói theo file, mỗi nhóm phải kiểm cả nơi gọi và primitive nhận chữ:

| Nhóm | File và số finding | Trọng tâm |
| --- | --- | --- |
| act3d | `js/act3d/textures.js` (7) | GLYPHS/import graph + ba word; phụ thuộc js/gfx/lm/index.js |
| cellsink | `js/cellsink.js` (6) | Luồng this/spread và Canvas guard |
| facade | `js/facade_atlas.js` (4) | TextMask và chữ tách dòng |
| interior/special | `js/interior/special/chosat.js` (1); `js/interior/special/kit.js` (1); `js/interior/special/nhahat.js` (5) | Tách slot hình học/options; chữ qua UiText |
| jobs4/port | `js/jobs4/port/pilot.js` (2); `js/jobs4/port/pilot_props.js` (2) | Số hiệu từ module và props |
| jobs4/transport | `js/jobs4/transport/route_sheet.js` (1) | Số dòng bảng tuyến |
| life2 | `js/life2.js` (1) | Bộ đếm spot |
| lm | `js/lm/buudien.js` (2); `js/lm/bvviettiep.js` (1); `js/lm/general_compound.js` (1); `js/lm/kit.js` (4); `js/lm/rap78.js` (3); `js/lm/school_kit.js` (2); `js/lm/ubnd.js` (1) | Luồng text/sub/title, cùng API/options hình học |
| ui | `js/ui/tour-postcard.js` (2) | Bộ đếm bưu thiếp |
| v2 | `js/v2/street_events.js` (2) | Bộ đếm sự kiện |
| world_labels | `js/world_labels.js` (2) | displayText và forwarder ctx |

## Kiểm chứng

A0 đạt 12/12 contract bằng git show BASE; có `requires.json`. A1 lưu 496 hit trước sửa trong census.txt, có quyết định cho từng hit. Sau rà lại, 12 hàng census cần chỉnh ngoài WRITE_SET; ba hit import/diagnostic key được giữ, ghi rõ trong census_corrections.json. Không đọc final_gate.log hoặc nguồn/report của CZP2 đã bỏ. Lệnh A5 tự động chọn test CZP2 cũ; hết giờ trong nhóm Pages, continuation loại đúng tệp đó theo chỉ dẫn công việc.

BASE red: `base-red.tap`, exit 1, assertion đúng tên yêu cầu liệt kê 19 lỗi source-context net.js; không SyntaxError/thiếu export/skip. Ba lượt A2 ban đầu đều 10 pass/1 fail/0 skip. Đang chốt lại ba lượt cuối sau khi thêm assertion checkContent cho JSON và lượt có preload; kết quả cuối được điền từ log, không suy đoán.

A4 đối chiếu đúng dependency: BASE 1223 tests = 1159 pass/36 fail/21 skip/7 todo; candidate 1229 = 1157 pass/44 fail/21 skip/7 todo, cả hai exit 1. Cả 36 failure diagnostic giữ nguyên sau chuẩn hóa đường dẫn/vị trí/duration; thêm đúng 8 failure trong NQ15 do glue còn API cũ, không có lỗi inherited biến mất. Dòng NX34a mới sinh sáu ca lifecycle nên tổng test tăng sáu. File chứng cứ: a4-{base,candidate}.tap, a4-comparison.json; script compare_a4.py. Log BASE trước khi nối dependency được giữ riêng a4-base-before-deps.*, không dùng làm kết luận.

E9 lệnh nguyên bản (không register) trượt cả hai cây vì root không resolve được three; không cài gói. Lượt bổ sung cùng preload: BASE 13 pass/0 fail, candidate 12 pass/1 fail — TypeError xiangqi_piece từ tools/qa/e9/raster.mjs:20. Đây là lỗi mới, không quy thành môi trường. Browser j13c DOM BASE/candidate đều 48/48, 0 JS/request lỗi. Pixel parity 112/112 khớp RGBA nguyên byte ở 128/256, han/viet, day/night; font thật tải được. Có ảnh đã xem và visual_review.md. Không kết luận hiệu năng từ SwiftShader.

Brand CLI exit 0: 0 hit/0 stale; output JSON trùng byte BASE. Hai CLI i18n đều exit 0, 0 finding mới: JS chỉ đổi vị trí, content tăng 370→371 file nhưng vẫn 167 findings. static-compare.json và log thô lưu đủ. Brand negative của test lấy token lúc chạy từ BRAND_WATCH, thay riêng JSON tạm, clean exit 0 → mutated exit 1 và chẩn đoán đúng leaf #/k/vi; không ghi token vào mã nguồn.

A5 chọn 668/1742 file, full=false. Lượt chính exit 124 sau 2700 giây, root/net xong 1532 pass/11 fail/66 skip; v2 xong 2715 pass/6 fail/2 skip. Nhóm Pages bị ngắt nên chạy lại cả nhóm, cùng other/server chưa chạy; continuation có 319 file sau khi loại CZP2. Không chạy full suite. Hai lỗi budget thấy ở lượt đầu đã được sửa bằng bỏ comment và replay cuối đạt 2/0. BASE replay root 10 file (E9 đối chiếu riêng): 39 pass/7 fail; bảy diagnostic lỗi inherited trùng, HUD BASE đạt/candidate trượt do snapshot net.js cũ. Kết quả continuation và v2 BASE sẽ được điền khi hoàn tất, giữ nguyên các dòng TEST_SELECT thực tế.

Lệnh đầy đủ/exit/evidence được liệt kê trong `/work/evidence/commands.md`. Các lượt quá giờ/OOM cũ được giữ: probe BASE đầu exit 137 dưới trần RAM, probe sau thành công; không dùng lượt lỗi làm số liệu cuối.

## A6 và Incidental

WRITE_SET/protected bytes/manifest một row/body tuổi-HUD/fake-only/API census/CJK preload/byte guard/node --check/git diff --check/Provides: 13 nhóm audit đều đạt ở checkpoint (a6.json); kiểm lại khi đóng báo cáo. Tổng mã+CSS board 225174 byte, nhỏ hơn giới hạn loại trừ 225280 byte. Không sửa KNOWLEDGE vì chỉ đọc; bài học ở phần dưới. Các file index.js và sync.js giữ nguyên do wiring NQ15 thật đã tách khỏi chúng.

Incidental đầy đủ: j13aF_faces, j13c_labels, j13c_dom, e9_xq_labels đổi glyph/vi sang piece tương ứng; riêng server fixture j13c thêm application/json để import JSON native hoạt động. nq15_sync chỉ đổi identifier API (kể cả tên test/regex/fake); NX34a chỉ thêm commands.setAgeGroup. tests/ld_queue_client, tools/qa/ld_queue_browser và 13 fake tests/net đổi method banner thành notice; mảng/messages/assertions giữ nguyên. Manifest đúng một include JSON, các hàng RG2 và allowance giữ nguyên. Ba comment bỏ trong textures.js không phải giấy phép; header tác quyền/font giữ nguyên. Không dùng ngoại lệ CENSUS INCIDENTAL để sửa snapshot logic ngoài WRITE_SET.

## TXP2b (2026-11-13)

Trước khi đổi tên API, census phải lần tới nơi tiêm receiver thật. Khi wiring đã chuyển sang glue của chủ khác, đổi entry/fake không đủ để giữ sync hoạt động. Alias this phải qua wrapper lifecycle với đúng receiver. JSON provenance không thay thế chứng cứ hữu hạn cho glyph import: provider từ chối thì giữ từ chối và bàn giao nguyên nhân, không sao chép bảng cục bộ. Tổng lỗi giảm vẫn chưa đạt nếu có lỗi mới hoặc caller thực tế bị đứt.

STATUS: NO-GO: bốn lỗi GLYPHS thêm; glue NQ15, caller raster E9 và HUD snapshot ngoài WRITE_SET; regression đang chốt
