# CIFIX83 — hồi quy WLAKERF2F trên noibo

Base ghim: `5e6e37ad7fe1576c4db716109e83690b486382d6`; nhánh `mac/CIFIX83`.
Môi trường: macOS arm64, Node v24.22.2, dependencies cấp sẵn; không cài/fetch.
E: `/Users/macstudio/hp-world-work/jobs-out/CIFIX83`.
Đã đọc `CLAUDE.md`, phần terrain/water/QA và các mục CIFIX76/77/80 trong
`KNOWLEDGE.md`, cùng các đầu vào MAC_ATTACH. Không dùng ref noibo cục bộ làm base.

## Kết quả

Cả 14 tệp CI đều hỏng trên base ghim trước sửa: **126 đạt / 19 hỏng / 1 skip**.
Sau sửa: **145 đạt / 0 hỏng / 1 skip**, cả 14 lệnh thoát 0. Không có tệp nào
đã xanh trên base để loại khỏi việc sửa. Skip duy nhất là NX78 thiếu
`/usr/bin/prlimit` trên Mac; cùng skip có trước/sau, laptop chạy lại trên Linux.

Regression mới `tests/cifix83_wlake_integration.test.mjs` đỏ **0/4/0** trên
base còn nguyên byte, trước khi sửa production/artifact. Sau sửa đạt **4/0/0**
cả plain và preload. Test hồ vẫn **13/0/0** ở cả hai chế độ. Nhóm cuối
CIFIX83+XB6+audit đạt **34/0/0**, hồ/regression plain **17/0/0**,
hồ/regression/A15 preload **33/0/0**, NX131 cuối **13/0/0**. Nhóm
A15/water2/regression/hồ ban đầu đạt **35/0/0**. Hai test AO đạt **8/0/0**, gồm rebake
kiểm toàn byte với 1 và 4 worker.

## Nguyên nhân và sửa mã chạy

Merge thủ phạm `9026611b737af0f07e4dbb71a7f91795c9ff3b6f` thêm hook hồ trong
`js/water.js`. Hook gọi callback trước, rồi tìm/thay chuỗi authored
`float hpLake = hpIn * hpSh.g;`. Audit không chứng minh được producer nối
đến consumer này: một target missing gây hai assertion cũ đỏ. Tìm/thay cũng
có thể im lặng bỏ bank khi callback trước không sinh đúng chuỗi đó.

`js/water.js:243` đặt tên producer `shoreCompile` và giữ nguyên body/literal.
Wrapper gọi producer này trực tiếp rồi điền bank, nên audit chứng minh được
anchor cùng luồng dữ liệu thay vì suy đoán callback từ material khác.
`js/water.js:457` truyền đoạn bank trước callback, kiểm đã được tiêu thụ,
xóa tham số tạm, giữ uniform/distance function và đổi key bank v1→v2.
Key legacy được lấy từ producer không đổi; chế độ tắt bank giữ đúng archive XB6.
Hook không tương thích phải báo lỗi. Main/raised water và phủ lại cùng texture
vẫn đúng; không thay công thức sdL, contour −1.32 m, handoff hay màu hồ.
`E/water-shader-equivalence.json` và `water-exact-equivalence.json` so shader
nước thường/hồ trước/sau: vertex/fragment trùng **từng byte**, tên uniform trùng.
`water-i18n-proof.json` xác nhận hai literal/fingerprint nguồn cũ cũng trùng.
`tests/gfx_patch_audit.test.mjs` giữ nguyên mọi assertion và đạt 27/0/0.

Nhóm lỗi còn lại là tích hợp pin/provenance chưa hoàn tất. Đặc tả WLAKERF2F
qua MAC_ATTACH, Finding 1, yêu cầu: “life2 count 125→136, qa_sweep 316→308,
SENS1 two digests”, cùng “OPSQ sourceHash, cityx-traffic provenance” và
“RG2 line shifts +47”. Nó yêu cầu kiểm trên cây cuối và giao patch ngoài commit.
`docs/WLAKE_REPORT.md:30` ghi đã xác minh các patch đó nhưng không sửa test
trong branch; merge vì vậy chưa chứa chúng. CIFIX83 áp ngoại lệ test sai của
mục 3 bằng chứng từng trường hợp dưới đây, giữ ý định hồ đã duyệt.

## Bằng chứng cho từng test/fixture được cập nhật

| Test/fixture | Cũ → mới | Vì sao kỳ vọng mới đúng |
|---|---|---|
| `tests/ds/life2.test.mjs:52` | 125→136; thêm đúng 11 literal bank | Finding 1 yêu cầu 125→136. So catalog trước merge với hiện tại: cả 125 object cũ và thứ tự tương đối trùng hoàn toàn; 11 bank Ao 21 mới có trong output đã duyệt. Giữ kiểm exact ID, stand/cast coordinates, water name, uniqueness, freeze và bilingual. Không bỏ bank khỏi production. |
| `tests/qa_sweep.test.mjs:8` | 316→308 | Finding 1 yêu cầu 316→308. Chạy công thức grid với terrain/mapdata trước merge và hiện tại: không thêm điểm nào, đúng tám điểm bị loại đều có fullLakeSD âm. Giữ các assertion uniqueness, feature classes, tọa độ hữu hạn và bán kính. |
| `tests/fixtures/SENS1_preservation.json:11` và `:31`, được `tests/sensitive_sites.test.mjs` đọc | Hai SHA jobs_transport/mapdata, đầy đủ ở dưới | Finding 1 yêu cầu hai digest. AST initializer của cả 23 export mapdata cũ trùng, chỉ thêm WATER_MP/WATER_LAKE_IDX; payload jobs_transport bỏ riêng provenance trùng toàn bộ. Giữ mọi nguồn/boundary/world-span khác cùng strict hash checks. |
| `tests/opsq_square_ground.test.mjs:100` | Live-source hash `36d3cfb5970d109b770c9d8ae2e7b4d622acd247533e12130eaae768fd6b9c00` → `4ebcc8314a8959c960e6ca6a6d1ff4178801e694feb6df700f0dcb8fc9fc2441` | Finding 1 yêu cầu OPSQ sourceHash. Đảo đúng block WLAKE và đối số lake snap khôi phục **toàn bộ byte world** trước merge; foot_surface/quanhoa cũng trùng byte. Capture sourceHash lịch sử `d16ea80eaaa099ac64feac0f59703bed24d6f466913c1e2ed9f74706f9c2c2eb` giữ nguyên. Giữ C1–C8, missing surfaces và source/capture mutation checks của CIFIX76. |
| `tests/pages/fixtures/czp2/rg2_policy.json:1209`, được `tests/pages/rg2_release_policy.test.mjs` đọc | Đúng tám trường line tăng 47 | Finding 1 yêu cầu +47. Dòng nguồn của mỗi row trùng byte trước/sau; text, class, reason, brandHits và 26 row còn lại giữ nguyên. Không thay whitelist, classifier hay logic test. |
| `tests/wlake_lakes.test.mjs:188`, `:201`, `:213` | Fixture compile source giả → callback water production và ShaderLib.standard thật | Hook mới truyền bank vào producer; fixture cũ chỉ nối literal hpLake, không chạy producer. Thay dependency giả bằng nguyên mã chạy với browser dependencies truyền vào như A15, không khởi động Worker. **Không thay bất kỳ assertion, kỳ vọng, ngưỡng, số test hoặc skip nào**; vẫn kiểm cả tier/ownership/màu/contour/raised/idempotence. |

Tám điểm grid: (900,450), (900,900), (1050,450), (1050,600), (1050,750), (1050,900), (1200,750), (1200,900).
Tám vị trí policy: ONLINE 9130→9177; SNACK 9079→9126; SALON 11431→11478; CAFE 11431→11478; SHOP 11545→11592; BILLIARDS 16145→16192; SIM 16676→16723; SPORTS 16729→16776.
Danh sách đủ 11 object bank, hash từng export, exact world inverse và provenance
trước/sau nằm ở `E/pin-proof.json`, được kiểm bằng `E/prove_pins.mjs` trước áp pin.
Proof không gọi implementation của validator để quyết định payload bằng nhau.

Hai pin SENS1:

- mapdata: `d46ee4661d6eda89176df0f5f1d8015a1a04d9375938c6fe9b23c0d9d61d9fe0` → `863f48d80bbf0639322d41d58cf90601c6ae604e48b60871221f9dc2510d88e7`.
- jobs_transport: `1e7b84d1982d0db891125cce1c7c048473745192ea4542eb1ba525e16a614a51` → `3f0a7db4c8261729676392c307c63a071d5c97c21ca2091086da75f66c6bfb3c`.

AST kiểm toàn bộ assertion trong bốn test đã sửa: không thêm/bớt assertion;
chỉ ba giá trị count/hash đã duyệt đổi, mọi assertion của WLAKE giữ nguyên
(`E/assertion-proof.json`, `E/check_assertions.mjs`).

Không sửa source của các test CI còn lại: CIFIX77, CITYX data, gfx audit,
XB3R selection, LTSTADaFU, NX78, CIFIX76, RG2 release, ring NE/SW và SENS1.
Chúng tự xanh khi đầu vào/mã chạy đúng.

Selector ban đầu bắt thêm hai lỗi do seam của candidate, đều đã sửa trong
production, không sửa oracle/baseline:

- XB6: base 3/0/0, candidate đầu 2/1/0 vì key/whitespace nước thường đổi.
  Giữ lại producer nguyên byte và lấy key từ producer nên archive lại đạt 3/0/0.
- NX131: base 13/0/0, candidate đầu 12/1/0 vì nội suy vào literal GLSL có comment
  tiếng Việt đổi fingerprint. Đặt phần điền bank trong wrapper có lời gọi
  producer rõ ràng giữ nguyên literal; kiểm toàn bộ NX131 cuối đạt 13/0/0.

Nhóm producer cuối 34/0/0; test hồ/regression cuối plain 17/0/0 và preload
kèm A15 33/0/0. Dòng selector gốc giữ nguyên; hai hàng này ghi `fixed`,
không gọi chúng là base/env. Retest tập trung trên đúng compiler/literal/key
và ownership bị thay đổi, không chạy lại toàn bộ 776 tệp.

## Artifact và chuỗi provenance

`content/cityx/traffic.json.gz` được **sinh lại bằng generator hiện có** ra E,
kiểm payload độc lập rồi mới chép vào đường dẫn phát hành. Đúng 21 leaf provenance
đổi (nguồn và raw manifest/cell metadata); graph/timing/Float32/audit/payload
trùng hoàn toàn, payload SHA vẫn
`eb9a01e1003330cb5e117aa8185313143555a8e52ddde420a5fe417033f50a5c`.
Không đổi generator hoặc các cell/manifest CITYX. Các oracle hiện có vẫn bắt
forged source/generator/bridge và sai lệch hình học dưới Float32.

Các pin nguyên file mapdata/terrain thuộc owner follow-up đã ghi rõ ở
`docs/WLAKE_REPORT.md:40` và báo cáo kế thừa `E/inherited_WLAKE_REPORT.md:174`.
Chúng chứng minh đúng byte nguồn hiện hành sau khi WLAKERF2F chủ đích thêm hồ,
không đóng băng bản cũ cho tính năng mới. Mọi initializer mapdata cũ trùng;
chỉ repin metadata nguồn, giữ nguyên payload sector, inventory và budget.
Đổi pin residency làm hash của chính residency đổi nên cả hai sector phải
cập nhật pin nguồn đó theo chuỗi; không bỏ nguồn nào khỏi danh sách kiểm.

Pin metadata được cập nhật, không đổi reservation/budget/inventory:

| Tệp | Nguồn được ghim | Cũ → mới |
|---|---|---|
| `content/gfx/material_residency.json` | `js/mapdata.js` | `d46ee4661d6eda89176df0f5f1d8015a1a04d9375938c6fe9b23c0d9d61d9fe0` → `863f48d80bbf0639322d41d58cf90601c6ae604e48b60871221f9dc2510d88e7` |
| `content/cityx/ring_a/ne/sector.json` | `js/mapdata.js` | `d46ee4661d6eda89176df0f5f1d8015a1a04d9375938c6fe9b23c0d9d61d9fe0` → `863f48d80bbf0639322d41d58cf90601c6ae604e48b60871221f9dc2510d88e7` |
| `content/cityx/ring_a/ne/sector.json` | `js/terrain.js` | `407b30bcb8e10db07556e126d966dcad260d7108292ace617e830c2dacfc5cc1` → `5dcdd2ebd796edc65467512095420ae738b33b604c5087d930c8d9477030006f` |
| `content/cityx/ring_a/sw/sector.json` | `js/mapdata.js` | `d46ee4661d6eda89176df0f5f1d8015a1a04d9375938c6fe9b23c0d9d61d9fe0` → `863f48d80bbf0639322d41d58cf90601c6ae604e48b60871221f9dc2510d88e7` |
| `content/cityx/ring_a/sw/sector.json` | `js/terrain.js` | `407b30bcb8e10db07556e126d966dcad260d7108292ace617e830c2dacfc5cc1` → `5dcdd2ebd796edc65467512095420ae738b33b604c5087d930c8d9477030006f` |
| `content/cityx/ring_a/ne/sector.json` | `content/gfx/material_residency.json` | `bec3b82d118d05a5844482b41ec735535d923edfda0eb11ac3466a78b9bc296a` → `e5b107711870ecc8dccd213fa081d4080e2bf585b75d0e2f9412aa472615aa05` |
| `content/cityx/ring_a/sw/sector.json` | `content/gfx/material_residency.json` | `bec3b82d118d05a5844482b41ec735535d923edfda0eb11ac3466a78b9bc296a` → `e5b107711870ecc8dccd213fa081d4080e2bf585b75d0e2f9412aa472615aa05` |

Vì residency nằm trong closure nguồn AO, chạy baker hiện có sinh lại
`js/gfx/kits/ao_sample_data.js:2`. Đúng 8 leaf metadata nguồn/lookup/hash đổi;
mọi sample, atlas và geometry trùng. `E/check_artifacts.mjs` kiểm toàn bộ diff
JSON/artifact so với base ghim; `E/final-artifact-proof.json` giữ các giá trị đủ.

## Lệnh và kết quả

Mỗi lệnh CI sau chạy riêng từ gốc worktree, trước và sau, qua `timeout 30m`.
Runner toàn nhóm có timeout 90 phút. Log từng tệp: `E/before__*.log`,
`E/after__*.log`; bảng/exit/giây/lệnh đầy đủ ở `before_summary.json` và
`after_summary.json`.

| Tệp | Trước đạt/hỏng/skip | Sau đạt/hỏng/skip |
|---|---:|---:|
| `tests/cifix77_traffic_payload.test.mjs` | 2/2/0 | 4/0/0 |
| `tests/cityx_traffic_data.test.mjs` | 9/2/0 | 11/0/0 |
| `tests/ds/life2.test.mjs` | 16/1/0 | 17/0/0 |
| `tests/gfx_patch_audit.test.mjs` | 25/2/0 | 27/0/0 |
| `tests/gfx_xb3r_selection.test.mjs` | 7/1/0 | 8/0/0 |
| `tests/ltstadafu_artifacts.test.mjs` | 5/1/0 | 6/0/0 |
| `tests/nx78_cityx_fixture_isolation.test.mjs` | 9/2/1 | 11/0/1 |
| `tests/opsq_square_ground.test.mjs` | 12/1/0 | 13/0/0 |
| `tests/pages/cifix76_rg4a_oracles.test.mjs` | 3/2/0 | 5/0/0 |
| `tests/pages/rg2_release_policy.test.mjs` | 13/1/0 | 14/0/0 |
| `tests/qa_sweep.test.mjs` | 2/1/0 | 3/0/0 |
| `tests/ring_a_ne.test.mjs` | 7/1/0 | 8/0/0 |
| `tests/ring_a_sw.test.mjs` | 8/1/0 | 9/0/0 |
| `tests/sensitive_sites.test.mjs` | 8/1/0 | 9/0/0 |

```sh
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/cifix77_traffic_payload.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/cityx_traffic_data.test.mjs
node --test --test-concurrency=1 tests/ds/life2.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_patch_audit.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_xb3r_selection.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/ltstadafu_artifacts.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/nx78_cityx_fixture_isolation.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/opsq_square_ground.test.mjs
node --test --test-concurrency=1 tests/pages/cifix76_rg4a_oracles.test.mjs
node --test --test-concurrency=1 tests/pages/rg2_release_policy.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/qa_sweep.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/ring_a_ne.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/ring_a_sw.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/sensitive_sites.test.mjs
```

Các lệnh khu vực (timeout 180/300 giây; các lượt lặp sau được chạy vì
selector bắt byte identity và mã được sửa tiếp):

```sh
node --test --test-concurrency=1 tests/cifix83_wlake_integration.test.mjs
node --test --test-concurrency=1 tests/cifix83_wlake_integration.test.mjs tests/wlake_lakes.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/cifix83_wlake_integration.test.mjs tests/wlake_lakes.test.mjs tests/a15_water_edges.test.mjs tests/gfx_water2.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_cifix71_ao_freshness.test.mjs tests/gfx_ao1a_bake.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_xb6_identity.test.mjs tests/cifix83_wlake_integration.test.mjs tests/gfx_patch_audit.test.mjs tests/a15_water_edges.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/cifix83_wlake_integration.test.mjs tests/wlake_lakes.test.mjs tests/a15_water_edges.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/a14_phone_icons.test.mjs tests/a1_release_guard.test.mjs tests/e10_hermetic_census.test.mjs tests/gfx_gbfxc_rng.test.mjs tests/gfx_ktx2.test.mjs tests/gfx_xb10ardy_street.test.mjs tests/gfx_xb10pf_base_tree.test.mjs
node --import ./tests/net/register.mjs tools/gen_cityx_traffic.mjs --out /Users/macstudio/hp-world-work/jobs-out/CIFIX83/traffic.json.gz
node tools/gfx/bake_kit_ao.mjs --sample-three --workers 1 --out js/gfx/kits/ao_sample_data.js
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/cifix83_wlake_integration.test.mjs tests/gfx_xb6_identity.test.mjs tests/gfx_patch_audit.test.mjs
node --test --test-concurrency=1 tests/i18n/nx131_js_scan.test.mjs tests/pages/txp2b_rewrites.test.mjs
node --test --test-concurrency=1 tests/i18n/nx131_js_scan.test.mjs
```

Log cuối: `producer-final-check.log` 34/0/0; `lake-final-plain.log` 17/0/0;
`lake-final-preload.log` 33/0/0; `i18n-final.log` 13/0/0. Nhóm
`text-final-check.log` 26/1/0 chỉ còn TXP2b 0≠3 đã được đối chứng base.
Nhóm trung gian `byte-identity-fix.log` 50/0/0 được giữ lại đầy đủ. Kiểm census sau stage hai tệp mới:
`tracked-census-check.log` 87/1/0, chỉ lỗi E10 NQOC đã có trên base.

Log ban đầu: `regression-base.log` 0/4/0; `lake-regression-plain.log` 17/0/0;
`lake-area-preload.log` 35/0/0; `ao-check.log` 8/0/0. Đối chứng sạch trong
`E/base` cũng đỏ 0/4/0 ở cả plain/preload, nguyên byte regression giống
candidate (`regression-clean-base.json`). New test tự nạp
register ở câu lệnh đầu và chỉ dynamic-import module repo sau đó.

## Selector và đối chứng base

Lệnh bắt buộc với timeout **100 phút**, kể cả chờ suất Mac:

```sh
timeout 100m node --import /Users/macstudio/hp-world-work/jobs-out/CIFIX83/selector-loader.mjs /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 5e6e37ad7fe1576c4db716109e83690b486382d6 --run --no-cache
```

SELECTOR_FULL_SKIPPED: `tests/fixtures/SENS1_preservation.json` có 60 consumer
(>40); tác vụ cấm full suite. Adapter ngoài repo chỉ thay nhánh mở rộng FULL
bằng hợp dependency/name selection cho **từng tệp đổi**, cộng 14 regression
được nêu: 777/1785 tệp, `full=no`, một Darwin quarantine, còn 776 tệp chạy.
Giữ nguyên byte primer/repo selector, logic runner, serial/fixed-port handling,
Darwin quarantine và lease suất toàn Mac. Danh sách từng tệp đổi và union
ở `E/selector-fallback-plan.json`; không chạy full suite.

`TEST_SELECT pass=8335 fail=43 files=776 ms=4548410 skip=49`

`TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` là base/env do fixture
Linux đọc `/proc`; laptop chạy lại trên Linux. Thời gian chờ suất không phải lỗi.
Các browser test sẵn có được chạy headless đúng lựa chọn; không dùng lượt đó
làm bằng chứng GPU/render/perf cho CIFIX83. Các gate/regression riêng của job
chỉ dùng Node.

| Tệp selector | Base đạt/hỏng/skip | Candidate đạt/hỏng/skip | Đối chứng |
|---|---:|---:|---|
| `tests/a10_lm_night.test.mjs` | 5/1/0 | 5/1/0 | base/env |
| `tests/e10_hermetic_census.test.mjs` | 2/1/0 | 2/1/0 | base/env |
| `tests/gfx_xb2c_health_world_t1.test.mjs` | 0/1/0 | 0/1/0 | base/env |
| `tests/gfx_xb2c_health_world_t3.test.mjs` | 0/1/0 | 0/1/0 | base/env |
| `tests/gfx_xb5bsl_slices.test.mjs` | 12/1/0 | 12/1/0 | base/env |
| `tests/gfx_xb6_identity.test.mjs` | 3/0/0 | 3/0/0 | fixed |
| `tests/net/nx77_traffic_fixture_isolation.test.mjs` | 5/1/0 | 5/1/0 | base/env |
| `tests/net/traffic_cd12r_c_ref42.test.mjs` | 1/1/1 | 1/1/1 | base/env |
| `tests/nx86_mackit_negative_fixture.test.mjs` | 2/4/0 | 2/4/0 | base/env |
| `tests/world1_ridge_dragons.test.mjs` | 0/1/0 | 0/1/0 | base/env |
| `tests/v2/i1e_activation.test.mjs` | 10/1/0 | 10/1/0 | base/env |
| `tests/v2/nx07_migration_scope.test.mjs` | 1/2/0 | 1/2/0 | base/env |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 2/4/0 | 2/4/0 | base/env |
| `tests/v2/nx76_phone_fixture_ownership.test.mjs` | 0/8/0 | 0/8/0 | base/env |
| `tests/i18n/nx131_js_scan.test.mjs` | 13/0/0 | 13/0/0 | fixed |
| `tests/pages/build_pages.test.mjs` | 32/2/0 | 32/2/0 | base/env |
| `tests/pages/glb_parts.test.mjs` | 9/1/0 | 9/1/0 | base/env |
| `tests/pages/txp2b_rewrites.test.mjs` | 13/1/0 | 13/1/0 | base/env |
| `tests/schoolpack/sp_nq_drift.test.mjs` | 5/1/0 | 5/1/0 | base/env |
| `tests/schoolpack/sp_nq_pack.test.mjs` | 2/1/0 | 2/1/0 | base/env |
| `tests/schoolpack/sp_scaffold.test.mjs` | 5/1/0 | 5/1/0 | base/env |
| `server/test/i1a_economy.test.js` | 6/1/0 | 6/1/0 | base/env |
| `server/test/i1e_internal.test.js` | 6/1/0 | 6/1/0 | base/env |
| `server/test/nx140_gateway_seq_fuzz.test.js` | 0/3/0 | 0/3/0 | base/env |
| `server/test/nx112_u18_cohort.test.js` | 6/0/0 | 6/0/0 | verified after commit |

Đối chứng dùng cùng command/preload, Node/dependencies cấp sẵn và base sạch
trong E; mọi command, exit, counts, log và assertion có ở `base-comparison.json`.
Các ca thường so nguyên name/operator/actual/expected/message sau khi thay
đúng hai checkout root bằng `<ROOT>`; không xóa hash nguồn hay giá trị assertion.
Hai browser case có snapshot thời gian/geometry khác, nhưng witness kiểm
đúng predicate `result.pass`: cả profile/load và phase đều đạt, chỉ cùng
land.png 404 (T1 assets_lite, T3 assets); không lỗi page/worker/cache/upload
khác. `browser-base-proof.json` giữ witness và đường dẫn đầy đủ snapshot.
I1e đã chạy xong ca cuối nhưng fixture Linux `/proc` giữ hai child loop.
Đã dọn riêng PID 33456/33454 của lượt selector sau khi xác minh ancestor chain
về shell/timeout 53329 của session này, start identity và cwd đều trong
worktree CIFIX83; không chọn theo tên/port/command line. Lỗi test giữ nguyên.
Đối chứng I1e 10/1/0 trên cả hai cây dùng cùng hygiene sau assertion cuối,
chỉ signal descendant do mỗi lượt tự tạo, cwd thuộc worktree/E. Bằng chứng:
`i1e-owned-tree-before.json`, `i1e-fixture-cleanup.json`, các
`compare-*i1e_activation*.fixture-cleanup.json`; không sửa/skip test I1e.

NX140 có biến thiên resource guard: cặp đầu head/base 0/3 và 1/2; một lần
đối chứng tiếp theo 2/1 và 0/3. BASE của lần sau tái hiện đúng cả ba lỗi
candidate gốc, gồm `child-rss-ceiling`; chỉ chuẩn hóa thư mục evidence tự sinh,
không đổi ngưỡng, và giữ cả bốn lượt ở `nx140-initial-comparison.json`,
`nx140-retry-comparison.json`, `nx140-base-proof.json`.
Server I1e chỉ khác PID trong đường dẫn Linux `/proc/self/task/PID/children`;
ENOENT và mọi chi tiết khác trùng (`server-i1e-base-proof.json`).
NX112 bảo vệ byte nguồn so với Git HEAD nên staged content ban đầu đỏ 2 ca
(`worktree sources must equal the tracked Git blobs`). Đã commit code thật,
không sửa/bỏ guard; chạy lại nguyên tệp đạt 6/0/0. Commit code được kiểm là
`E/tested-code-commit.txt`; sau lượt này chỉ amend báo cáo, không đổi code,
content, test hay KNOWLEDGE. Hai tree có cùng byte các nguồn được kiểm.

NX188 có cùng predicate `cleanup.owned.length=1 < 3` trên cả hai cây, mọi
exit/cleanup/memory-evidence gate khác đạt; PID/thời gian/RSS chẩn đoán khác
được giữ nguyên ở `nx188-*-snapshot.json`, witness ở
`native-process-base-proof.json`.
NX76 thất bại cả tám before-hook vì thiếu `/opt/box/game-shot.mjs`; chỉ
chuẩn hóa checkout root, thời điểm owner-exit và tên thư mục tạm tự sinh,
không bỏ error code/path hay assertion (`nx76-base-proof.json`).

## Phạm vi và bàn giao

`KNOWLEDGE.md:14246` ghi nguyên nhân và chuỗi pin residency→AO/ring.
Chỉ thay shader seam, artifact provenance và kỳ vọng lỗi thời đã chứng minh;
không refactor hoặc thay asset/ASSETS_SHA, tools/ai, text gate, hoạt động,
Board API hay fishing/kite hold. Không push/deploy/release/restart/install,
không child agent, không đọc credentials hoặc signal process khác.
Incidental: không có. Báo cáo tại `docs/CIFIX83_REPORT.md` và
`E/CIFIX83_REPORT.md` trùng byte. Worktree base trong `E/base` thuộc riêng job,
ghim đúng base, dùng để đối chứng các lỗi selector nếu có.
Commit bàn giao được ghi ở `E/commit.txt` sau khi báo cáo và code được commit
trên nhánh hiện tại.

STATUS: GO
