# NX04 — cổng vật liệu cho Chợ Sắt và Nhà hát

Baseline: `3ba34dbddccbb1f536e88de1eb6d2e1fabeb0076` (root snapshot của hộp).
Phần triển khai được hộp lưu trong `ac39d97`; báo cáo và kiểm tra nghiệm thu được
hoàn tất ở commit tiếp theo. Bằng chứng nằm dưới `/work/evidence/nx04/`;
`commands.tsv` ghi lệnh, thời điểm và mã thoát, kể cả các lần thử chưa đạt.

## Phạm vi và API

Chỉ sửa bốn consumer `js/interior/special/{index,chosat,nhahat,kit}.js`;
thêm adapter `material_port.js`, test NX04, fixtures riêng và hai tài liệu NX04.
Không sửa G23 tests, dữ liệu/layout, catalog/XB3/D3, I1, KNOWLEDGE, assets hoặc
các vùng do nhiệm vụ khác sở hữu. Không thêm startup hook. NX19 vẫn sở hữu
việc nối I1 thật; kết quả này không tuyên bố đã nối live I1.

`SPECIAL_MATERIAL_PORT_VERSION = 1` và
`SPECIAL_MATERIAL_PORT_ADAPTER_VERSION = 1`. Installer, cả hai scene và
`createView` chuyển nguyên đối tượng ready `materialPort` vào
`createKit(data, tier, {materialPort, cellId})` trong enter, setCell và rebuild.
Không có port thì giữ đường chạy G23/D3 cũ và đồ thị import nhẹ của installer.
Caller acquire trước khi enter; dựng cell và render vẫn đồng bộ.

Hợp đồng đầy đủ và marker `NX04_SPECIAL_MATERIAL_V1` ở
[NX04_SPECIAL_MATERIAL.md](v2/NX04_SPECIAL_MATERIAL.md). `bind(mesh, descriptor)`
nhận mesh có geometry/matrix/transform cuối cùng trước khi thêm vào cell,
trả `{material, route, release}` đồng bộ. Descriptor mang cell/class/tier,
primitive, paint gốc, taper/UV/fade, map/normal và state/feature cố định.
Kit kiểm tra kết quả, từ chối thenable, giải phóng bind lỗi và tài nguyên dở dang.
Stats phân biệt `converted` với `local`; local không được tính là chuyển đổi XB3.

## Route và bàn giao NX19

Adapter production dùng `createMaterialLibrary` thật, catalog thật,
`prepare`/`setInstance` thật. Caller phải cung cấp mapping canonical rõ ràng;
không có tự chọn mapping hay tìm library toàn cục. Adapter chờ library ready,
acquire lease, kiểm tra profile/fixed state rồi mới trả port.
Các pool texture XB3 chưa được publish trong snapshot/lite assets của hộp dùng
token fallback chính thức của library (có log); map thủ tục G23 vẫn được giữ.
Kết quả không chứng nhận các texture publication hoặc residency của cấu hình I1
tương lai; caller chọn capacity và drain `library.tick()` trước khi hiển thị.

| Bề mặt G23 | Route | Mapping fixture / yêu cầu caller |
| --- | --- | --- |
| wood, fabric, plastic, floor MeshStandard | converted | QA: `XD5/wall_plaster_white_a`; caller map từng class |
| metal, thép xanh, truss và stringer | converted | QA: `XD2-F10-12/f11_wall_alu_panel` |
| glass T2/T3 MeshStandard | converted | `flat:glass`, giữ alpha .32, hai mặt, không depth write |
| glass T0/T1, matte Lambert | local | Giữ vật liệu G23 |
| decal/nhãn canvas, emit/emitSeat Basic | local | Giữ atlas và dimmer tại cell |
| backdrop, đèn/tia sân khấu, light pool additive | local | Giữ trạng thái show và map riêng |
| actor skin/blob/depth và vòng tương tác | owner riêng | Không bind qua port |

Các UID QA là carrier trung tính đã có trong catalog, không phải đề xuất art mới.
Clone riêng từng binding giữ paint gốc (kể cả `m.iron_green`), grain/weave/floor
maps, BRDF G23 và các hook XB3 wetness/normal/AO/lighting. Clone không dùng
`instanceColor`; paint đi qua `prepare`/`setInstance`. Shader hook gọi lại source
với `this=clone`, cache key gồm feature ổn định, giữ `userData.gfx`; CPU shader
probe xác nhận `gfxLayer`/`gfxTint` còn trong program sau clone.
State riêng của clone giữ cả `forceSinglePass`, blending và toneMapped của G23;
kính DoubleSide giữ hai lượt vẽ gốc. Source XB3 dùng chung không bị đổi state.

## Ownership và chi phí cell

Kit/cell release binding idempotent trước geometry, texture canvas và vật liệu
local. Adapter clone chỉ do binding release dispose đúng một lần. Không đưa
vật liệu mượn từ library vào `kit.resources`. Scene/kit/installer không dispose
port/library. `port.dispose()` chặn bind mới và hoãn release lease tới khi binding
cuối cùng kết thúc, kể cả abort trong `prepare`. Hai scene hoặc hai port dùng cùng
library không làm mất tài nguyên của nhau. Epoch bảo vệ cả lazy enter và cell
được dựng muộn khi cancel/dispose/setCell/rebuild tái nhập.
Nếu bind về sau thất bại, `kit.build` gỡ đúng những mesh nó đã thêm, giữ các con
có sẵn của root. `leave` ngay trong constructor dọn entry đang chờ trước khi epoch
release scene muộn, rồi cho phép enter lại; regression đỏ/xanh của góc này được
lưu tại `installer-leave-red.tap` và `final-green.tap`.

Bảng sau dùng tất cả lot mở, level 3, ban ngày. Calls/triangles gồm actor;
đây là scene counts G23, port và no-port bằng nhau. Counts là binding sống converted/local; actor/rings
không tính vào route. Dữ liệu máy: dòng `NX04_ROUTE_COST_TABLE` trong
`final-green.tap`.

| Cell | T1 converted/local | T1 calls / triangles | T3 converted/local | T3 calls / triangles |
| --- | ---: | ---: | ---: | ---: |
| Chợ Sắt 1A | 8 / 9 | 20 / 9929 | 9 / 9 | 21 / 16049 |
| Chợ Sắt 1B | 7 / 9 | 19 / 9621 | 8 / 9 | 20 / 14253 |
| Chợ Sắt 1C | 7 / 9 | 19 / 10051 | 8 / 9 | 20 / 11971 |
| Chợ Sắt 2A | 8 / 9 | 20 / 9905 | 10 / 10 | 23 / 35225 |
| Chợ Sắt 2B | 7 / 9 | 19 / 9621 | 8 / 9 | 20 / 13245 |
| Chợ Sắt 2C | 7 / 9 | 19 / 9619 | 8 / 9 | 20 / 18619 |
| Nhà hát sảnh | 5 / 8 | 16 / 3485 | 7 / 6 | 16 / 4181 |
| Nhà hát khán phòng | 8 / 12 | 23 / 10385 | 8 / 12 | 23 / 16105 |

Test kiểm tra refs/leases về baseline sau setCell/rebuild/leave/reenter/double
dispose, lỗi bind về sau, lỗi constructor, abort/reject acquisition và cancel
installer; identity map/uniform/hook độc lập và không dispose sớm. Probe ghi
attribute bytes, geometry/instance/map bytes, programs, resources và lần đổi cell
trong `probe/summary.json`. Chỉ là kiểm tra chức năng trên CPU SwiftShader;
không suy ra FPS hoặc hiệu năng GPU.

## Test và bằng chứng

- Red trước sửa production, detached BASE: `base-red.tap`, exit 1, fail thực
  `chosat_1A: supplied materialPort must bind real meshes before render`.
  Không dùng thiếu export/import làm bằng chứng hồi quy.
  Bản test/fixtures cuối cũng chạy nguyên trên production BASE tại
  `/work/nx04-base`: `base-final-red.tap`, exit 1, 1 pass / 11 fail, 0 skip/todo;
  assertion ignored-port vẫn là lỗi đầu tiên, còn signature no-port đạt.
- Green: `env NODE_OPTIONS=--max-old-space-size=1536 timeout 600s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nx04_special_material.test.mjs`,
  `final-green.tap`, exit 0, 12 pass, 0 fail/skip/todo. Bao phủ cả sáu cell chợ,
  lobby/hall T1/T3 với library/catalog/adapter production, lifecycle và các regex.
- 64 signature no-port từ production BASE so khớp geometry/attributes/matrices,
  material/cache keys/maps, labels/lights/readability và calls/triangles:
  `base-signatures.json`, `candidate-signatures.json`, fixture `legacy.json`.
- Selector preflight cuối `test-select-preflight-final-tree.json`, exit 0:
  `TEST_SELECT_INFO base=3ba34dbddccbb1f536e88de1eb6d2e1fabeb0076 changed=16 selected=157/1206 full=no graph_ms=1505 parsed=3566 reparsed=6`.
  Đã chạy đúng tập được chọn, không chạy full suite.
- Lệnh selector: `env NODE_OPTIONS=--max-old-space-size=1536 timeout 1800s node /work/attach/primer/test_select.mjs --base 3ba34dbddccbb1f536e88de1eb6d2e1fabeb0076 --run --concurrency 1`,
  bản cuối sau freeze `test-select-freeze.log`, exit 1:
  `TEST_SELECT pass=1178 fail=52 files=157 ms=1264693 skip=17`.
  Dòng chọn chính xác:
  `TEST_SELECT_INFO base=3ba34dbddccbb1f536e88de1eb6d2e1fabeb0076 changed=16 selected=157/1206 full=no graph_ms=1899 parsed=3566 reparsed=0`.
  Ba file lỗi đã chạy lại trên BASE, mỗi file exit 1, cùng lỗi
  (`base-selector-rerun.log`): `e10_hermetic_census` (12 input path có sẵn),
  `gfx_xb2a_provides` (cạnh street/input → kits/plan có sẵn),
  `g17b_cups_tab_dom` (49 subtest width/contrast/WeekStrip có sẵn).
  Không sửa các lỗi/skip kế thừa. Các test G23 giữ nguyên và đạt.
  File thứ tư, `tests/net/nametags.test.mjs`, có một lần sampling allocation
  vượt pin (331 B/frame). Cùng lệnh loader/heap/concurrency chạy cô lập trên
  BASE và candidate đều exit 0, 7/7; lần lượt 29.1 và 31.5 B/frame
  (`base-nametags.log`, `candidate-nametags-isolated.log`). Source network,
  test và helper byte-identical BASE. Ghi nhận đây là lần lỗi gián đoạn chưa
  tái hiện, không gộp vào ba lỗi đã chứng minh kế thừa; giữ nguyên test/pin.
  Nghiệm thu sau commit chạy lại tập selector và tự đối chiếu lỗi với BASE.

## Browser và diag

Probe: `timeout 900s node tests/v2/fixtures/nx04/probe.mjs`. Một Chromium 156,
640×360, SwiftShader, service worker block, camera cố định. 48 ảnh BASE/no-port/
port cho Chợ Sắt 1A/1C và Nhà hát sảnh/khán phòng, T1/T3, ngày/đêm và show.
Lần cuối (`probe-final-state.log`, 22:05:52–22:14:14 UTC) exit 0: 48 rows, 0 JS/console/HTTP/request/GL
errors, no-port pixels bằng BASE tuyệt đối; converted không có instanceColor.
Port so BASE có mean absolute RGB difference 0.00046–0.22488 trên thang 0–255.
Đã xem ảnh thép xanh, labels, floor, cột fade, glass và đèn show; không thấy sai
atlas/fade/light. Calls/triangles renderer thực tế của cả no-port và port khớp
BASE ở mọi camera; program count cũng bằng BASE. Hai vòng đổi cell giữ ổn định
program/resource counts (T3 market 1A/1C/lobby/hall: 18/19/15/20 programs). Clear
BASE/candidate đều geometry 0, texture 1 (LUT của renderer), program 0; port
bindings 0, leaseReleased true.

`probe-costs.json`/`probe-costs-final.log` tóm tắt bytes và counters. Ví dụ ban ngày
(giữ cùng camera; bảng này là renderer submissions, khác scene counts phía trên):

| TIER / cell | Renderer calls / triangles, BASE = port | Attribute bytes BASE → port | Programs BASE = port |
| --- | ---: | ---: | ---: |
| T1 / market 1A | 20 / 9987 | 92824 → 101460 | 18 |
| T1 / market 1C | 19 / 10107 | 91352 → 100012 | 17 |
| T1 / lobby | 16 / 3501 | 33216 → 34556 | 14 |
| T1 / hall | 24 / 10515 | 94120 → 105800 | 20 |
| T3 / market 1A | 21 / 16107 | 122952 → 133588 | 18 |
| T3 / market 1C | 21 / 12327 | 99776 → 110936 | 19 |
| T3 / lobby | 18 / 4305 | 38016 → 39416 | 15 |
| T3 / hall | 24 / 16275 | 139352 → 159672 | 20 |

Attribute bytes cộng index/geometry attributes (gồm feed instanced gfx) với
instance matrices/instanceColor. Port thay instanceColor bằng feed XB3, không
thêm đỉnh/mesh. Map bytes của từng cell giữ nguyên; thư viện token-fallback QA
thêm 17664 bytes ở T1 hoặc 21504 bytes ở T3 (GPU allocation và CPU retained bằng
nhau trong cấu hình này). Port giữ một lease dùng chung cho các cell; refs về 0
khi caller đóng port sau binding cuối. Các capture giữ port đã acquire giữa các
view; resource counts tuyệt đối có cả library/cache renderer, không chỉ cell.

Ảnh so sánh nằm ở `probe/{base,legacy,port}-T{1,3}-{chosat_1A,chosat_1C,nhahat_sanh,nhahat_khan_phong}-{day,night}.png`.
Các cặp được xem gồm market 1A T1 ngày/T3 đêm, market 1C T3 ngày/T1 đêm,
lobby T1 ngày/T3 ngày-đêm, và hall show T1/T3 đêm. Không đánh giá GPU perf từ ảnh.

Diag candidate: `env NODE_OPTIONS=--max-old-space-size=1536 CHROME_PATH=/usr/bin/chromium PW_PATH=/work/repo/tests/v2/fixtures/nx04/diag_playwright.mjs timeout 600s node tools/diag.mjs --software --quality lite`,
`diag-candidate.log`, exit 1: 74 xe/10 walker, các invariant violation 0, JS error 0.
Đã chạy lại candidate sau runtime freeze, 22:38:28–22:40:52 UTC;
`diag-compare-final.log`, exit 0, đối chiếu block vấn đề nguyên văn.
Chạy cùng lệnh ở detached `/work/nx04-base` với server 127.0.0.1:8177 phục vụ BASE
(lite assets dùng cùng byte của hộp): `diag-base.log`, exit 1, cũng 74 xe/10 walker,
0 invariant violation và 0 JS error. `diag-{base,candidate}-problems.txt` và
`diag-diff.json` xác nhận block vấn đề khớp nguyên văn, chỉ thiếu
`audit/herokit_keep_v1.json`; không có vấn đề mới. Raw diag vẫn exit 1; ngoại lệ
BASE này được Acceptance 3 cho phép. Lần connection-refused trước khi giữ server
sống được lưu riêng, không thay thế kết quả cuối.

## Tự rà soát và nghiệm thu

Đã lưu `/work/evidence/nx04/self_review.md` với từng acceptance → PASS/FAIL,
lệnh và bằng chứng chính xác; gồm kiểm ảnh, diff diag, scanBrandText cho runtime
đổi, audit allowlist/untracked, `git diff --stat BASE`, regex JS với flag `m`.
`static-review-final.log`/`static-review.json`: 16 file thường đúng allowlist,
5 runtime file không có brand hit; 14 REQUIRES và 8 Provides khớp.
`runtime-source.sha256` giữ hash runtime đã dùng cho test và probe cuối.
Commit xong chạy `node /work/attach/primer/accept_check.mjs --tag NX04`;
kết quả post-commit được lưu trong `accept-final.json`/`accept-final.log` và
cập nhật vào self-review. CPU affinity 1 giữ các nhóm test/Chromium tuần tự;
không đổi selector, test, timeout nội bộ hoặc ngưỡng để lấy kết quả.
Round 1 của hộp chỉ báo `report_missing`; báo cáo này khắc phục thiếu sót đó.

## NX04 (2026-11-08)

Ghi chú append-ready cho integrator (KNOWLEDGE read-only trong hộp): thêm optional
ready materialPort v1 qua special installer/Chợ Sắt/Nhà hát/createView/createKit;
adapter XB3 explicit mapping, scoped clone và cell-owned binding release. Không
port giữ G23/D3; thép xanh và trạng thái stage/fade/labels giữ tại cell. Caller sở
hữu port/library; dispose port có binding sống hoãn release lease. Contract và
route/mapping table: docs/v2/NX04_SPECIAL_MATERIAL.md. NX19 sở hữu live I1.
Xem báo cáo và evidence NX04 để biết kiểm thử, baseline failures và giới hạn CPU.

STATUS: GO
