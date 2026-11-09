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

Trạng thái XB5b2 ở thời điểm báo cáo gốc: PARTIAL, thiếu bảng mái và biểu diễn vacant; gate brands lỗi parse KNOWLEDGE kế thừa. Kết quả follow-up ở phần tiếp theo thay thế kết luận về vacant, không xoá các bằng chứng/lỗi gốc.

## XB5b2BFU (2026-11-08) — vacant trống và chốt hợp đồng thiếu dữ liệu

Baseline của hộp: `bc18a707bb19955226e1e2791e5a7a84d3058ffe`, chứa `facadePass` và hai module signs/awnings. Candidate implementation ở commit `61bc348`, commit sau chỉ chốt kết quả báo cáo. Primer được đọc trước. Precondition 18/18 đạt với loader repo `--import ./tests/net/register.mjs`; lệnh plain ban đầu thiếu phân giải bare import `three`. Test nay tự nạp loader sẵn có trước dynamic import geometry, nên lệnh acceptance `node --test tests/gfx_xb5b2_contract.test.mjs` chạy trực tiếp, cả worker dùng cùng loader. Không cài dependency.

Phạm vi sửa runtime chỉ `signs.js` và hai chỗ ở `facade.js` nhận hàng không có descriptor chữ. Vacant dùng `.05 × class.signs × family/overlay.signs` và stream `bayId+':sign'` hiện có; đặt kit `sign_band` trống với geometry/màu nguồn, rộng bay trừ 0,1 m. Hàng `kind:'sign', renderRole:'blank-sign', bucket:'signs'` đi qua resolver, occupancy, caps, stable sequence và ownership như các hàng khác. Không có `sign`/`words` hoặc shop type giả; không đẩy vào glyph/atlas, không giảm guard chữ có nguồn. Ownership bỏ trường `signId` khi không có descriptor, giữ replacement/legacy IDs thật và `ready:false`.

### Task 1/2: đối chiếu nguồn, không phỏng đoán

Nguồn đọc: ba JSON XD3 tại `content/gfx/`, generator sở hữu dữ liệu `tools/gfx/street_rules.mjs`, và `/work/attach/XB5b2-in/XD3_SPEC.md`. Không có attachment mới chứa bảng/assignment bổ sung. `source-gaps.json` giữ nguyên các record nguồn, `generator-check.json` chứng minh output vẫn khớp generator; không có generated file hoặc source pin nào thay đổi.

- **Mái:** highrise/kiosk_temp/market_hall thật sự không có `awning_types`. Áp dụng ngoại lệ được đề bài cho phép: diagnostic `awning-types-unavailable` chỉ cho đúng bay thắng chọn mái, và với MARKET còn phải thua phép chọn bạt `.5`. Test kiểm tập ID theo seed: highrise 6/160 diagnostic; kiosk_temp 11/160; MARKET 27 bạt +21 diagnostic/80. Không thể đặt mái ở nhánh thiếu bảng mà vẫn bảo toàn nguồn. API ghi đây là hành vi quy định đến khi owner thêm bảng qua generator.
- **Vacant:** fixture 240 bay cho 11 band trống đúng toàn bộ tập ID thắng xác suất nguồn; không có descriptor chữ/diagnostic word join. Kit gốc có mặt trống; không thêm tỷ lệ frame/palette hay mức phai tự chọn. French impost, overlay/family gates, clearance, cap/profile subset, caller immutability và legacy join được kiểm.
- **`vlxd`:** có words/alt/sub/frame/palette nguồn nhưng không xuất hiện trong bất kỳ `ground_uses[*].shop_types` nào; supplied incompatible type vẫn bị diagnose và chọn lại theo nguồn. Theo ràng buộc “only as far as the source data defines”, chưa tự gán retail/tech. Có 51/52 type được gán ground use (gồm `sap_cho` cố ý không có biển), 50/52 tự sinh biển có chữ. Không tuyên bố 52/52 khi nguồn không cho phép.

**Câu hỏi owner còn mở, không chặn implementation bảo thủ:** có cần banner vacant riêng ở 10 % như ghi chú “CHO THUÊ”, banner đó trống hay có join chữ có cấu trúc, và palette/substrate/age cụ thể nào biểu diễn mức phai? Hiện chỉ band kit trống ở 5 %, không banner/chữ. Owner dữ liệu cũng cần chốt ground use của `vlxd` và ba bảng mái nếu muốn đóng các khoảng trống đó.

### Task 3/4: handoff và gate kế thừa

API đã có đúng section **Anchors the consumer adapter must supply (XB5b6/7/8)**: upper/roof slots world-space thật; flag/event join; sign-owner instance/pose; legacy ID join đến replacement ready. Probe live `live-road0.json`: 124 bay, 107 biển, 8 mái, 124 upper và 124 roof diagnostic, 4 thiếu owner; upper clutter/flag/tank/cart/kiosk faces đều 0. Không tạo neo từ số tầng hoặc bay ID.

Gate `check.mjs brands` được giữ nguyên. Cả base/candidate của hộp này tái hiện `KNOWLEDGE.md: Unterminated string at 2398300` (`brand-inherited.json`); offset `2397377` trong báo cáo gốc thuộc snapshot cũ. Scanner không đổi. Brand-delta dùng cùng `scanBrandText` và allowlist nguyên trạng cho sáu tệp đổi (KNOWLEDGE chỉ appendix), **0 hit mới**, không có parse error ở phần mới (`brand-delta.json`). Không có file mới trong repo ở lượt này.

### Xác nhận và bằng chứng follow-up

Bằng chứng lưu dần ở `/work/evidence/xb5b2bfu/`; các lệnh chính:

```sh
node --test --test-reporter=tap tests/gfx_xb5b2_contract.test.mjs
node tools/gfx/street_rules.mjs --in content/gfx --check
node --test --test-reporter=tap tests/gfx_street_data.test.mjs
node /work/attach/primer/test_select.mjs --base bc18a70 --run
node /work/attach/XB5b2-in/check.mjs brands --base bc18a70
node /work/evidence/xb5b2bfu/check-delta.mjs
git diff --check
```

| Gate | Kết quả / bằng chứng |
| --- | --- |
| Precondition | 18 pass, 0 fail/skip/TODO; `baseline-contract-loader.tap`. Log lệnh plain chưa có loader giữ riêng. |
| Red trên file trước sửa | Copy đúng test cuối vào archive base: **19 pass /3 fail**, 0 skip/TODO, exit1. Ba lỗi đều ở hành vi vacant mới, không lỗi import/dependency (`red-final.tap`). |
| Toàn vẹn cây red | 6.666 tệp tracked; 6.657 tệp không phải test byte-identical; tám `.cmd` ngoài phạm vi chỉ khác CRLF do archive; chỉ test contract được thay, hash copy đúng test cuối (`red-integrity.json`). |
| Green acceptance trực tiếp | **22 pass, 0 fail/skip/TODO**, exit0 (`green-contract.tap`). |
| Determinism | Hash band cũ `3f82fbec…2038b`, banner cũ `9f9b0e5c…f5bd6` giữ nguyên và được assert. Vacant main/shuffle/1/2/4 worker cùng `1c20dec9fb313694b5d6b171b384bc6e19533769540a87bb577727eb9cc19f0a`. |
| Generated data | Generator `--check` exit0; data contract **3/3**, không skip (`generator-check.json`, `data-check.tap`). |
| Scope / pins / append-only | Sáu tệp đúng phạm vi; 2.755.268 byte KNOWLEDGE gốc nguyên vẹn, chỉ một appendix EOF; pass1/2, registry, place/index/props, generator/data/ABI/scanner giữ byte (`scope-and-pins.json`). |
| Brand-delta / SVG-network-emoji guard | 0 hit mới / 0 vi phạm; brands CLI còn lỗi parse kế thừa giống base. |
| Supplemental security diff checks | Không có private-key marker, credential literal, dynamic code hoặc network mới trong các dòng code/test thêm; `security-supplement.json`. **Không thay thế secscan host.** |

Selector cuối chọn 53/1.196 tệp, `full=false` (`selector-final.json`), hoàn tất exit1 với dòng chính xác **`TEST_SELECT pass=409 fail=2 files=53 ms=514759 skip=18`** (`selector-final.log`). Cả hai lỗi đã replay base/candidate và cùng tên/thông báo: E10 census có 12 external-input entries kế thừa, và XB2a isolation `js/gfx/street/input.js -> js/gfx/kits/plan.js` (`inherited-{base,candidate}.tap`, `inherited-comparison.json`). Không có lỗi mới, không sửa test/module ngoài phạm vi; 18 skip môi trường/kế thừa không tính thành bằng chứng mới đạt.

Không có executable/source/ruleset **secscan** trong repo tools, `/work/attach`, `/opt/box`, `/usr/local/bin` hoặc `/usr/bin`; không thể chứng nhận “secscan clean” trong hộp. Cần host chạy gate thật. Đây là giới hạn công cụ có thật; các kiểm bổ sung ở trên không được báo thành secscan PASS. Không có world/render/browser/GPU change, không chạy diag/tour cho pure inactive planning; không dùng dữ liệu CPU để tuyên bố perf/Gate B.

STATUS: PARTIAL: vacant đã có band trống, contract22/22 xanh, selector409 pass/2 lỗi kế thừa; nguồn không định nghĩa ba bảng mái/ground-use vlxd. Brands có lỗi parse kế thừa; secscan host chưa có công cụ trong hộp.


## XB5b2BFUFU (2026-11-08) — owner-data recheck

The required owner-data search covered `/work/attach` before any source change. It found **no data** supplying an authoritative `awning_types` table for `highrise`, `kiosk_temp`, or `market_hall`, and no authoritative `vlxd` ground-use assignment. The only matching attachment content is the generic XD3 specification; it does not define weights or a `vlxd` join. Therefore the descriptor-only `awning-types-unavailable` fallback remains in force, and `vlxd` remains unmapped with the generic incompatible-type fallback. No weights, shop-use assignment, banner, or faded-level value was invented.

The strengthened contract test re-confirmed the fallbacks with the required command (before and after the test-only changes):

```text
node --test tests/gfx_xb5b2_contract.test.mjs
22 pass, 0 fail, 0 skipped, 0 todo, exit=0
```

The seeded fallback diagnostics remain exact: `highrise` 6 diagnosed bays, `kiosk_temp` 11, and `market_hall` 21 diagnosed bays plus 27 source-selected `awn_tarp_tied` proposals. The test now also checks source/generated family parity and the absence of awning/support proposals or awning reservations at the missing-table bays. For 80 retail bays supplied as `vlxd`, all 80 receive `incompatible-shop-type` and the resulting choices/proposals exactly match the generic retail fixture. `vlxd` remains the only unmapped type; `sap_cho` remains intentionally unsigned.

Determinism hashes remain unchanged: band `3f82fbeca176065c56ea9395ff226d365c802cb1729cc3b033baad0529a2038b`, banner `9f9b0e5c2c0fb959ac25b44e574406370ef005d1308d067990819119bddf5bd6`, and vacant `1c20dec9fb313694b5d6b171b384bc6e19533769540a87bb577727eb9cc19f0a`; 1/2/4-worker hashes also match.

`docs/gfx/XB5b2_API.md` explicitly keeps the owner question open for a separate 10% `CHO THUÊ` banner and the vacant faded-band level. This follow-up changes only the contract test, API notes, this report, and an EOF appendix in KNOWLEDGE. Runtime producers, the `facadePass` signature, `[poles,wires]` registry, sign atlas/render modules, placement/index/props modules, and generated XD3 data retain their baseline bytes. Baseline: `4b3855128ce6ded3967f8acf25f080156950598e`. Evidence is recorded under `/work/evidence/xb5b2bfufu/`: attachment inventory/search, source hashes, baseline/final contract logs, selector log, and scope/append-only checks. Generator `node tools/gfx/street_rules.mjs --in content/gfx --check` also passed with all source pins unchanged. This is a contract/data recheck; previous package-wide visual/GPU gates remain open. The primer selector run chose 19 files and reported `TEST_SELECT pass=192 fail=1 files=19 skip=14`; the lone `tests/e10_hermetic_census.test.mjs` failure is inherited from the base environment and is recorded in `/work/evidence/xb5b2bfufu/test-select-final.log`.

STATUS: GO — XB5b2BFUFU owner-data recheck complete: no data supplied, fallbacks pinned by green contract22/22, deterministic hashes unchanged; vacant banner/fade choices remain pending.
