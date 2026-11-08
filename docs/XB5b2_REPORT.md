# XB5b2 — pass 3 mặt tiền

Đã triển khai producer xác định `facadePass`, chưa kích hoạt registry. Chưa nhận GO cho mọi nhánh nguồn: bảng loại mái còn thiếu cho highrise/kiosk_temp và nhánh MARKET không chọn bạt; vacant có xác suất biển nhưng thiếu join shop/word. Gate brands nguyên trạng còn lỗi parse phần KNOWLEDGE kế thừa. Không sửa dữ liệu XD3, API upstream hoặc scanner để lấp các chỗ này.

## Base, đầu vào và phạm vi

- Archive root `BASE=4aee8c136b0942604b55176515c0b94a5dde730e`; hộp không có nhánh/lịch sử noibo. FACTS tham chiếu `e0509617455658afc03999eab206c68284b02186`.
- Đã đọc primer trước; SHA256SUMS 5/5 và `check.mjs requires` 7/7 đạt trước khi sửa. `facts-base.json` ghi 48 source pins; hai sai khác đã có trên dispatch base là KNOWLEDGE và generator sau XB5b1, không phải sửa của việc này.
- Nguồn bất biến: street_kit `cd5197b6507ad2d82d4c01e5f180f60ac04a2f2b6a897aeb5e04509a1bc9e89d`; street_rules `60aa1afd8bee51e6d0d266ff7d96b85fc570a8a08bc8d2d81eede79c757411b7`; sign_system `464335ead546a49da31475d35c1cb3c6bc54e055da1f0ca1223303317b582b8b`.
- Scanner giữ SHA `9aa93a10bbb5577a999b0f18f944b22f198147ab8a2f5ea397430f49c59efa43`. Không sửa pin, generator, old tests, assets, registry, flag, renderer hoặc world.
- Bằng chứng: `/work/evidence/xb5b2/`; `progress.md`, log đỏ/xanh, selector, so lỗi base, measurement script/JSON và self-review được lưu dần. Heap Node 1536 MiB; không cài gói, không mạng, không browser/subagent/push.

| Input | SHA-256 |
| --- | --- |
| COMMON.md | `6fed0c69614d076ad14f9510c4f2604fdd660f14fd1499e9786d25ca117c74b0` |
| CONTRACTS.json | `1e1162b57b993bd2be71de7983eb6ec270ca5afe52b4279201fbc2ed1389d996` |
| FACTS.json | `17aba21dc07df8ebcb40cf05547c95a5b7966daedc5b90963f5a94b267d12ede` |
| XD3_SPEC.md | `a6bff0170d0c4ad9902f2ef057cf2348401f5e2dff630a7281d9ef7d575c171e` |
| check.mjs | `5a410138ea4f0d0621d8c993b3c6b53227455cf18fd0456d9e801dffecdb906e` |

Tệp thay đổi: `js/gfx/street/{facade,signs,awnings}.js`, `tests/gfx_xb5b2_contract.test.mjs`, fixture mới `tests/fixtures/gfx_xb5b2/frontages.mjs` (2.638 byte), báo cáo này, `docs/gfx/XB5b2_API.md`, và một section append-only `## XB5b2 (2026-11-08)` ở EOF KNOWLEDGE. Không có tệp ngoài allowlist.

## Bằng chứng hành vi

1. **Pass 3/ABI/inert:** import callable id=3/name=facade và chạy trên bay FRONT qua adapter RB thật. Dùng `reservePlacement`/`finishDressingPlan`; freeze đúng descriptor COMMON; không nhập sign_atlas/sign_render hay producer chưa merge. Stream/collider/seq của pass 1–2 không thay sau run. Registry vẫn `[poles,wires]`.
2. **Biển:** primary/secondary nguyên văn, substrate/age/frame/palette có join nguồn; residential/gated/market không có biển. 50 type có chữ và có ground-use join đều reachable. Blade pose vuông góc thật; French band dưới impost; gate/pagoda/waterfront/port/landmark đúng điều kiện. Băng rôn ≥40 m kể cả ranh segment. Cart/kiosk chỉ có sign-face gắn ownerId, không thêm cart instance; legacy ID của owner khác trong cùng bay không được gom vào. Ownership liên kết replacement ID và legacy IDs đã được cung cấp; `ready:false` cho đến factory của consumer hoàn tất.
3. **Mái/upper:** sáu loại mái và mọi cặp family/type có trọng số dương trong bảng được thử. Upper dùng neo thật và tỷ lệ `.35/.25/.30/.06 × family`; cờ cần event active, bồn cần roof. Có diagnostic khi thiếu. Width/depth/tilt/sag envelope dùng scale thật, chân bạt giữ trên nền và reserve riêng. LOD1 dome có card cao hơn arc LOD0: ca đỏ riêng `lod-envelope-red.tap` exit1, sửa envelope rồi `lod-envelope-green.tap` exit0.
4. **Clearance/cap:** cửa non-shop, carriageway, walk lane, ground obstacle, pano, LANDMARK envelope; 12 fixture đo có 0 đỉnh lọt envelope LOD0/1 và 0 đỉnh trong body band trên carriageway. Lowest canopy đo ≥2,600099 m; sai số chân bạt khoảng −4,77e−8 m do Float32. Dense fixture một ô: T3/T2/T2M 413 upper, T1 250, T0 0; lower profile giữ nguyên row/transform/seq và occupancy T3.
5. **Xác định:** đảo thứ tự ô, main/1/2/4 worker trên cùng bốn ô cho hash plan trùng. Worker trả cả proposal bị loại, coordinator replay resolver rồi finish mới gán seq. Hash fixture band `3f82fbeca176065c56ea9395ff226d365c802cb1729cc3b033baad0529a2038b`; fixture banner/hẹp `9f9b0e5c2c0fb959ac25b44e574406370ef005d1308d067990819119bddf5bd6`. Log TAP giữ các hash của từng số worker.

## Đỏ/xanh và gate hộp

Commit đỏ `b3946f2` được tạo trước implementation. `/work/base-red` là `git archive BASE`; chỉ test mới/fixture nhỏ được chép vào. Red ban đầu 15/15 lỗi đúng `Missing callable facadePass`, exit1, không có lỗi import/dependency. Red cuối dùng chính test cuối: 18/18 lỗi đúng missing callable, exit1 (`red-final-tap.log`). `base-red-integrity.json` đối chiếu đủ 6.639 tệp archive và đúng hai tệp mới. Implementation chính ở `9dc8423`; bổ sung `37d7a5c` giữ spacing qua segment, liên kết đúng owner và chẩn đoán thiếu word join.

Mọi lệnh dùng `NODE_OPTIONS=--max-old-space-size=1536`; gate cuối và exit/log được ghi trong `gates.json`. Không chạy whole suite. Selector JSON bắt buộc `full=false` trước `--run`.

```sh
timeout 30s node /work/attach/XB5b2-in/check.mjs inputs
timeout 30s node /work/attach/XB5b2-in/check.mjs requires
timeout 900s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_xb5b2_contract.test.mjs
timeout 1200s node /work/attach/primer/test_select.mjs --base "$BASE" --run
timeout 30s node /work/attach/XB5b2-in/check.mjs provides
timeout 30s node /work/attach/XB5b2-in/check.mjs scope --base "$BASE"
timeout 30s node /work/attach/XB5b2-in/check.mjs brands --base "$BASE"
timeout 30s git diff --check
```

| Gate cuối | Exit | Kết quả / bằng chứng |
| --- | ---: | --- |
| inputs / requires / provides | 0 / 0 / 0 | 5/5, 7/7, 1/1; các log `*-final.log` |
| test mới, đúng lệnh trên | 0 | 18 pass, 0 fail/skip/TODO; `green-final.log` |
| TAP rõ ràng với thêm `--test-reporter=tap` | 0 | cùng 18/18; `green-final-tap.log`, `tap-gates.json` |
| selector | 1 | 425 pass, 2 lỗi kế thừa, 18 skip, 55 tệp; `selector-final.log` |
| scope | 0 | 8 tệp trong allowlist, fixture 2.638 byte, đúng một appendix EOF |
| brands nguyên trạng | 1 | lỗi parse KNOWLEDGE kế thừa; `brands-final.log` |
| brand delta + guard SVG/network/emoji bổ sung | 0 | 8 tệp/appendix, 0 hit; không thay thế gate brands |
| diff --check và diff --check BASE | 0 / 0 | không lỗi whitespace |

Kiểm tra sau commit `timeout 1230s node /work/attach/primer/accept_check.mjs --tag XB5b2 --tests-timeout-sec 1200` exit0: `ACCEPT_SUMMARY ok=1 status=PARTIAL fails=-` (`accept-final.log`). Wrapper chấp nhận báo cáo PARTIAL/cây sạch và không chạy lại tests/Provides trong nhánh này; kết quả không đóng các gate còn trượt.

Selector JSON cuối `full=false`, chọn 55/1.192 tệp; không chạy full suite. Dòng chính xác: `TEST_SELECT pass=425 fail=2 files=55 ms=398693 skip=18`. Vòng đầu trước docs/appendix: `TEST_SELECT pass=399 fail=2 files=53 ms=348120 skip=18`. Test mới không có skip/TODO; marker TODO của A16a là kế thừa.

Hai lỗi kế thừa đã replay trên archive BASE, exit1, 3 pass/2 fail, đúng tên và thông báo (`inherited-base.tap`, `inherited-comparison.json`):

- `E10 every pinned Git, host or box input declares its environment contract`: 11 tệp có đầu vào external chưa khai báo gate; không có test XB5b2 trong danh sách.
- `XB2a static isolation: only admitted kit clients, pure workers, brands and allowlist`: `js/gfx/street/input.js -> js/gfx/kits/plan.js`, cạnh import đã có từ XB5b1.

Replay dùng `GIT_DIR=/work/repo/.git GIT_WORK_TREE=/work/base-red` chỉ cho các truy vấn Git đọc metadata; mã kiểm tra lấy nguyên từ archive. Không sửa hai test cũ. `inherited-comparison.json` xác nhận tên lỗi cuối giống base, không lỗi mới. Các skip môi trường/assets của selector không được tính là bằng chứng mới đạt.

## Chi phí thực, clearance và vòng đời

`measure.mjs` gọi builder nguyên trạng để đếm geometry, luôn dispose geometry tạo trong probe. `measurements.json` giữ đủ chi tiết của 12 fixture và 12 item. Các số dưới đây là tổng triangle của **kit geometry được chọn**, chưa gồm biển và chưa phải submitted triangles trong game.

| Fixture | Bay | Sign | Mái render | Upper | Kit tris LOD0 / LOD1 |
| --- | ---: | ---: | ---: | ---: | ---: |
| rộng 5 m | 100 | 94 | 14 | 85 | 2.372 / 206 |
| hẹp 1,4 m | 100 | 60 | 40 | 86 | 3.542 / 276 |
| MARKET | 80 | 0 | 27 | 73 | 2.888 / 200 |
| tuyến RB thật road 0 | 124 | 107 | 8 | 0 | 366 / 22 |
| upper dày, một ô | 160 | 0 | 0 | 413 | 8.026 / 826 |

Support reservations không tạo geometry thứ hai. Toàn bộ 12 fixture có 2.617 placement/reservation; envelope misses=0, body-over-carriage=0. Plan JSON rộng/hẹp khoảng 480/477 kB; dense khoảng 906 kB, là kích thước serialization chứ không suy ra heap resident. Cache envelope hữu hạn theo item, state bookkeeping dùng WeakMap, input/callbacks không bị sửa. Producer không cấp canvas, GPU buffer, texture, timer hoặc collider và không dispose shared library/material/geometry.

Calls/programs/submitted/shadow triangles, CPU backing của atlas và world texture allocation: **chưa đo**, không ghi 0 thay cho budget render. Session-2/world caps, golden visibility và glyph phải do XB5b6/7/8 và XB5b kiểm trên consumer thật. Diag **N/A** trong việc này vì pure inactive planning/data; không có browser hoặc thay world/render. Probe geometry không phải chứng nhận GPU/perf.

## Các phần còn thiếu và host actions

- Gate `check.mjs brands` nguyên trạng trượt vì `KNOWLEDGE.md: Unterminated string at 2397377`. `brand-knowledge-inherited.json` tái hiện cùng lỗi trên base và candidate bằng scanner không đổi. Phần kế thừa/scanner ngoài phạm vi sửa. `brand-delta.json` dùng cùng `scanBrandText` cho toàn bộ tệp mới và riêng appendix KNOWLEDGE, cùng guard SVG/network/emoji của ba module runtime: 0 vi phạm. Phép kiểm bổ sung này không thay thế gate brands bị trượt; owner checker cần xử lý Markdown kế thừa rồi chạy lại.
- Nguồn bất biến thiếu `awning_types` cho highrise/kiosk_temp. Với market_hall, nguồn có `MARKET.tarp_tied=.5` nhưng không có bảng cho nhánh còn lại; fixture market ghi 21 `awning-types-unavailable`. `source-gaps.json` chép các giá trị nguồn liên quan cho đối chiếu. Chưa thể chứng nhận tỷ lệ đặt mái đầy đủ cho các nhánh đó. Owner XD3/XB5b1 cần bổ sung dữ liệu có thẩm quyền qua generator rồi rerun; không tự phân bố đều hay đổi family.
- `vacant.sign=.05` và prose blank-band/banner nhưng `shop_types=[]`: chưa có descriptor shop/word hợp lệ, ghi `sign-word-join-unavailable`. Blank band/banner vacant chưa triển khai; owner cần chốt join/representation hợp lệ. `vlxd` không có ground-use assignment; không tuyên bố 52/52 type tự xuất hiện.
- RB road0 có 124/124 bay thiếu upper/roof anchor và bốn sign owner anchor chưa có. Đã diagnose, không dựng giả. Adapter consumer cần neo thật, owner instance và legacy ID join trước world-budget/visibility acceptance.
- XB5b9 phải merge trước composition; XB5b6/7 dựng chi phí/factory/glyph, XB5b8 activation và readiness/legacy coverage; XB5b là acceptance/handoff cuối. Không xem báo cáo cũ hoặc tag merged là completed gate.
- DeferredToGateB, **chưa PASS**: actual glyph raster/bounds/crops, OFF/ON golden matrices, full-world submitted budgets/warm programs, GPU wire/flag-off T3+T1, colour/night look, kết hợp gfx2=1 qua XB10b+XB2cH, RTX4060/890M/phone/thiết bị iOS với OLED Care off và owner review. Không claim timing/VRAM từ hộp.

STATUS: PARTIAL: thiếu bảng loại mái cho một số family/nhánh MARKET và join biển vacant trong nguồn bất biến; gate brands lỗi parse KNOWLEDGE kế thừa. Pass 3 khả dụng, registry chưa kích hoạt.
