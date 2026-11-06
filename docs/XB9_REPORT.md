# XB9 — landmark material pass (2026-11-06)

**PARTIAL.** Converter, shared XB3 library, mapping, cache/packet v2, fallback và diagnostics đã tích hợp sau cờ `materials`; không đổi builder địa danh. Audit giữ nguyên tam giác, không tăng số mesh. Còn hợp đồng chờ Start, parity flag-off toàn scene, phạm vi lớp vật liệu ngoài tint và decal. Không coi các gate còn mở là đạt.

Base/archive root/tag local `noibo`: `340d04d84f660361870d7aa974ec2b756054f940`. Primer đã đọc trước mọi thăm dò. Không push/deploy, không sửa dependency, không sửa main/world/assets hay các module địa danh. Chạy một mình. Raw, script tổng hợp và ảnh ở `/work/evidence/xb9/`; kết quả số ở đây sinh bằng `make_report.py` đọc raw.

## Preflight và đầu vào

| Input | Bytes expected/actual | SHA-256 | Result |
| --- | --- | --- | --- |
| design/XD1/SPEC.md | 13539/13539 | ca12263165567511354fd2e6b0b1221fba09d9f476638f5cff6011e4ab64f527 | PASS |
| design/XD5/SPEC.md | 11790/11790 | dde89149194e55cdc7718dd3222ed6c035969f74049f0dcbae38b38e9abc8dc2 | PASS |
| design/XD5/index.json | 127732/127732 | 8c68ad499f580aa769413c85593d205078b87c7cb7c1c90fd167259f66c010db | PASS |
| design/xd2-f789/SPEC.md | 19813/19813 | 4688b2d64a980b0a5df66e25c9acaec705e718b9beeeb546d4ec4cb132fbdc0e | PASS |
| ref/lm_check_noibo_44e739d9.json | 8348/8348 | 7387078d2abcc417a2f097de2faa47cbd33c8747c3a407043b40dd72652c09c5 | PASS |

Raw: `inputs_sha256.json`, `preflight.json`. Tất cả stop-file XB3/X0d hiện diện. Một gate text không khớp: `tokens.js` không named-export `variantForAge`; API thật là `createTokens(catalog).variantForAge(family,age)`. Đã dùng tên thật, không sửa XB3. Catalog schema, acquire/prepare, registerWarm, parser, budget và E8 railing đều hiện diện.

Base suite và base lm_check khởi chạy nền cùng preflight, dùng cùng dependency `server/node_modules` qua worktree `/work/base`; root/tools QA không có node_modules tại phút 0. Esbuild/Playwright có sẵn qua NODE_PATH/PW_PATH. Một lệnh blocking wait chờ hai job, raw `tests_base.txt` và `lm_base.json`. Asset lite của repo được dùng chung cho server boot; không thêm asset vào patch.

## Test đỏ và commit

Lệnh trên base sau khi chép **chỉ test mới + fixture text** vào worktree: `node --import ./tests/net/register.mjs --test tests/gfx_xb9_*.test.mjs`. Raw `tests_red_base.txt`:

```text
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/work/base/js/gfx/lm/convert.js' imported from /work/base/tests/gfx_xb9_convert.test.mjs
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/work/base/js/gfx/materials/shared.js' imported from /work/base/tests/gfx_xb9_shared.test.mjs
SyntaxError: The requested module '../js/lm/idle_build.js' does not provide an export named 'geometryPacketKey'
  Error: ENOENT: no such file or directory, open '/work/base/content/gfx/lm_materials.json'
  Error: ENOENT: no such file or directory, open '/work/base/content/gfx/lm_materials.json'
```

Các commit đã có, không squash/amend:

- 3115877 XB9: test vật liệu địa danh (đỏ trên base)
- e4f86d9 XB9: bảng ánh xạ vật liệu địa danh → hàng XD5/XB3 (lm_materials.json)
- e79dda1 XB9: chuyển đổi bộ đệm địa danh sang vật liệu PBR XB3 + thư viện dùng chung
- 706ebe6 XB9: móc cờ gfx2=materials trong js/lm (worker gói v2, khoá cache, không làm mờ vật liệu PBR)
- 19cf8f7 XB9: chặn nhập khi tắt materials và giữ đúng đích warm-up
- a2c3b12 XB9: công cụ kiểm toán + đầu dò SwiftShader địa danh

Commit decal (5) bỏ qua; commit công cụ (6) gồm thêm regression thực và sửa API import URL để giữ test cô lập XB3 có sẵn. Commit tài liệu (7) chứa báo cáo/tài liệu/KNOWLEDGE.

## API thực và các quyết định

Dùng `parseGfx2(...).has("materials")`, `registerWarm({id,factory,targets})`, `warmAll`, `createMaterialLibrary`, `ready`, `acquire`, `place`, `material`, `prepare`, `warm`, `tick`, `stats`, `info`, `createTokens`, `paintLinear`, `clampLum`, `poolPlan`, và `WEATHER_WET_U`. Không local-copy parser. `lm/index.js` không có static gfx import; cờ rẻ chỉ quyết định có cần nhập parser X0d. Chỉ khi parser cho materials mới nhập entry XB9 bằng `import(new URL(..., import.meta.url).href)`. Dùng URL động tránh esbuild closure kéo toàn gfx vào worker và tránh guard cô lập XB3 đọc nhầm integration edge. REL1 scanner/source/release test giữ nguyên.

XB3 thực tế bỏ qua `gfxTint` khi `row.tint=false`. Vì màu sơn × AO là nguồn màu bắt buộc, giữ các lớp đá/gạch/gỗ/louvre/mái ở legacy thay vì chọn hàng sai lớp. Chỉ family vữa neutral được chuyển. Không đánh dấu 14 module đều đã thay vật liệu: có module chỉ có excluded bucket.

## Mapping và loại trừ

| Module | Worker key | Family/row | Mode | Why |
| --- | --- | --- | --- | --- |
| baotang | kit:stucco | wall_plaster_white | 2 | tint-row |
| dennghe | kit:stucco | wall_plaster_white | 2 | tint-row |
| dentamky | kit:stucco | wall_plaster_white | 2 | tint-row |
| thptnq | kit:stucco | wall_plaster_white | 2 | tint-row |
| trienlam | kit:stucco | wall_plaster_white | 2 | tint-row |
| nhatho | kit:stucco | wall_plaster_white | 2 | tint-row |
| buudien | kit:stucco | wall_plaster_white | 2 | tint-row |
| ga | kit:stucco | wall_plaster_white | 2 | tint-row |
| chuahang | kit:stucco | wall_plaster_white | 2 | tint-row |
| nhnn | kit:stucco | wall_plaster_white | 2 | tint-row |
| nhahat | kit:stucco | wall_plaster_white | 2 | tint-row |

Mọi row selected là XD5 tagged XB9 và tồn tại trong catalogue commit. Fixture chỉ giữ ID/class/sha, không chép tệp đính kèm. Tuổi 14 module đều 0,5 provisional; biến thể tại tuổi này là `XD5/wall_plaster_white_c`. `excluded` là mặc định; override ở module thắng nó. Không free-text trong mapping.

| Worker key | Reason enum |
| --- | --- |
| baotang:sign | sign |
| baotang:zinc | uv-authored |
| buudien:bd_arcsign | sign |
| chuahang:ridgeOrnaments | instanced |
| chuahang:templeDetail | atlas |
| chuahang:tileEnds | instanced |
| dennghe:atlas | atlas |
| dennghe:brick | tint-unsupported |
| dentamky:tk_paint | atlas |
| dinhhk:pave | paving |
| dinhhk:templeDetail | atlas |
| ga:ga_sign | sign |
| kit:brick | tint-unsupported |
| kit:bronze | bronze-token |
| kit:cutout | cutout-atlas |
| kit:flat | flat-untextured |
| kit:glass | night-glass |
| kit:louvre | tint-unsupported |
| kit:slate | slate-token |
| kit:stone | tint-unsupported |
| kit:stucco | uv-authored |
| kit:tileFR | tint-unsupported |
| kit:tileVN | tint-unsupported |
| kit:wood | tint-unsupported |
| lechan:hedge | hedge |
| lechan:lcsign | sign |
| nhahat:nh_banners | banner |
| nhahat:nh_portrait | portrait |
| nhnn:nn_ashlar | tint-unsupported |
| nhnn:nn_detail | atlas |
| quanhoa:qh_flat | double-sided |
| quanhoa:qh_flowers | double-sided |
| quanhoa:qh_pave | double-sided |
| quanhoa:qh_wood | double-sided |
| thptnq:nq_louvres | atlas |
| thptnq:sign_thptnq | sign |
| trienlam:sign_trienlam | sign |

Coverage audit cả TIER 3 và 1 đối chiếu custom map từng Builder, gồm shadow `dennghe:brick`. Hàng không selected nào vẫn có excluded; dấu vết instanced/sign/atlas/portrait/banner/DoubleSide được giữ. `kit.js` chỉ thêm `materialTile(key)`; hành vi MATDEF/material/Builder không đổi.

## Audit UV và bảng DESIGN

Mật độ đo bằng hai singular values của Jacobian UV-mét trên tangent plane từng tam giác; lệch hơn 25% ở hơn 5% diện tích loại toàn key trong module, không sửa UV. QA kiểm cả kéo giãn giữ nguyên diện tích. Dưới đây là key có candidate material nhưng vượt ngưỡng:

| TIER | Module | Key | Area >25% density deviation | Decision |
| --- | --- | --- | --- | --- |
| 3 | baotang | baotang:zinc | 11.5660% | uv-authored |
| 3 | dinhhk | kit:stucco | 17.4366% | uv-authored |
| 1 | baotang | baotang:zinc | 11.5184% | uv-authored |
| 1 | dinhhk | kit:stucco | 17.0958% | uv-authored |

Bảng màu đầy đủ (paint riêng trong raw, không gộp mất dữ liệu): đo paint trước AO qua `_col()` wrapper chỉ trong QA; clamp share dùng c_linear từng vertex gồm AO/moss. ΔE2000 D65 theo row token `typ`; các key không có class-compatible candidate ghi “—”. Với key excluded, row chỉ là **candidate DESIGN**, không đổi look. Bảng TIER 3:

| Module | Key | Row/candidate | Use | Distinct paints | Weighted ΔE2000 | Vertices clamp >5% |
| --- | --- | --- | --- | --- | --- | --- |
| baotang | kit:stucco | XD5/wall_plaster_white_c | converted | 20 | 14.865 | 64.889% |
| baotang | kit:glass | — | candidate / excluded | 1 | — | — |
| baotang | baotang:zinc | XD5/roof_tole_galv_b | candidate / excluded | 2 | 10.802 | 0.000% |
| baotang | kit:tileFR | XD5/roof_clay_interlock_b | candidate / excluded | 1 | 3.526 | 0.000% |
| baotang | baotang:sign | — | candidate / excluded | 1 | — | — |
| dennghe | dennghe:brick | XD5/wall_brick_french_old | candidate / excluded | 2 | 21.195 | 100.000% |
| dennghe | kit:stucco | XD5/wall_plaster_white_c | converted | 21 | 34.372 | 84.474% |
| dennghe | dennghe:atlas | — | candidate / excluded | 1 | — | — |
| dennghe | kit:tileVN | XD5/roof_clay_flat_b | candidate / excluded | 1378 | 19.979 | 96.478% |
| dentamky | kit:stone | XD5/wall_granite_cladding_b | candidate / excluded | 6 | 7.737 | 1.966% |
| dentamky | kit:flat | — | candidate / excluded | 8 | — | — |
| dentamky | dentamky:tk_paint | — | candidate / excluded | 2 | — | — |
| dentamky | kit:stucco | XD5/wall_plaster_white_c | converted | 7 | 8.456 | 0.000% |
| dentamky | kit:wood | XD5/wall_wood_planks_b | candidate / excluded | 4 | 10.265 | 0.726% |
| dentamky | kit:tileVN | XD5/roof_clay_flat_b | candidate / excluded | 1 | 4.357 | 0.000% |
| dinhhk | kit:tileVN | XD5/roof_clay_flat_b | candidate / excluded | 1201 | 26.856 | 100.000% |
| dinhhk | kit:wood | XD5/wall_wood_planks_b | candidate / excluded | 10 | 21.285 | 46.870% |
| dinhhk | kit:stucco | XD5/wall_plaster_white_c | candidate / excluded | 27 | 15.165 | 15.024% |
| dinhhk | kit:stone | XD5/wall_washedstone_grey_b | candidate / excluded | 16 | 7.343 | 5.976% |
| dinhhk | dinhhk:pave | — | candidate / excluded | 1 | — | — |
| dinhhk | dinhhk:templeDetail | — | candidate / excluded | 1 | — | — |
| lechan | kit:stone | XD5/wall_washedstone_grey_b | candidate / excluded | 30 | 21.548 | 33.218% |
| lechan | kit:flat | — | candidate / excluded | 15 | — | — |
| lechan | kit:bronze | — | candidate / excluded | 5 | — | — |
| lechan | lechan:hedge | — | candidate / excluded | 2 | — | — |
| lechan | lechan:lcsign | — | candidate / excluded | 1 | — | — |
| quanhoa | quanhoa:qh_flat | — | candidate / excluded | 50 | — | — |
| quanhoa | quanhoa:qh_pave | — | candidate / excluded | 1 | — | — |
| quanhoa | quanhoa:qh_wood | — | candidate / excluded | 3 | — | — |
| quanhoa | kit:tileVN | XD5/roof_clay_flat_b | candidate / excluded | 2 | 11.005 | 31.148% |
| quanhoa | quanhoa:qh_flowers | — | candidate / excluded | 6 | — | — |
| thptnq | kit:stucco | XD5/wall_plaster_white_c | converted | 11 | 8.530 | 38.990% |
| thptnq | kit:tileFR | XD5/roof_clay_interlock_b | candidate / excluded | 1 | 4.236 | 0.000% |
| thptnq | kit:flat | — | candidate / excluded | 15 | — | — |
| thptnq | thptnq:sign_thptnq | — | candidate / excluded | 2 | — | — |
| thptnq | thptnq:nq_louvres | — | candidate / excluded | 2 | — | — |
| thptnq | kit:glass | — | candidate / excluded | 3 | — | — |
| trienlam | kit:stucco | XD5/wall_plaster_white_c | converted | 11 | 8.504 | 28.839% |
| trienlam | kit:flat | — | candidate / excluded | 7 | — | — |
| trienlam | kit:glass | — | candidate / excluded | 1 | — | — |
| trienlam | kit:louvre | XD5/door_louvre_green_b | candidate / excluded | 1 | 26.437 | 0.000% |
| trienlam | kit:stone | XD5/wall_granite_cladding_b | candidate / excluded | 2 | 1.522 | 0.000% |
| trienlam | trienlam:sign_trienlam | — | candidate / excluded | 1 | — | — |
| nhatho | kit:stucco | XD5/wall_plaster_white_c | converted | 2 | 15.055 | 0.000% |
| nhatho | kit:flat | — | candidate / excluded | 6 | — | — |
| nhatho | kit:glass | — | candidate / excluded | 2 | — | — |
| nhatho | kit:stone | XD5/wall_granite_cladding_b | candidate / excluded | 2 | 14.883 | 63.500% |
| nhatho | kit:slate | — | candidate / excluded | 1 | — | — |
| nhatho | kit:louvre | XD5/door_louvre_green_b | candidate / excluded | 1 | 23.877 | 0.000% |
| nhatho | kit:wood | XD5/wall_wood_planks_b | candidate / excluded | 1 | 10.662 | 0.000% |
| buudien | kit:stucco | XD5/wall_plaster_white_c | converted | 5 | 9.036 | 59.132% |
| buudien | kit:flat | — | candidate / excluded | 12 | — | — |
| buudien | kit:glass | — | candidate / excluded | 2 | — | — |
| buudien | kit:brick | XD5/wall_brick_french_old | candidate / excluded | 1 | 5.994 | 0.000% |
| buudien | kit:slate | — | candidate / excluded | 2 | — | — |
| buudien | buudien:bd_arcsign | — | candidate / excluded | 1 | — | — |
| ga | kit:stucco | XD5/wall_plaster_white_c | converted | 6 | 9.236 | 29.042% |
| ga | kit:glass | — | candidate / excluded | 1 | — | — |
| ga | kit:flat | — | candidate / excluded | 10 | — | — |
| ga | ga:ga_sign | — | candidate / excluded | 1 | — | — |
| ga | kit:slate | — | candidate / excluded | 1 | — | — |
| ga | kit:tileFR | XD5/roof_clay_interlock_b | candidate / excluded | 1 | 4.132 | 0.000% |
| chuahang | kit:stucco | XD5/wall_plaster_white_c | converted | 25 | 21.217 | 32.397% |
| chuahang | kit:tileVN | XD5/roof_clay_flat_b | candidate / excluded | 1557 | 23.776 | 100.000% |
| chuahang | kit:wood | XD5/wall_wood_planks_b | candidate / excluded | 10 | 23.756 | 42.857% |
| chuahang | chuahang:tileEnds | — | candidate / excluded | 40 | — | — |
| chuahang | chuahang:ridgeOrnaments | — | candidate / excluded | 1 | — | — |
| chuahang | chuahang:templeDetail | — | candidate / excluded | 1 | — | — |
| nhnn | nhnn:nn_ashlar | XD5/wall_granite_cladding_b | candidate / excluded | 5 | 14.170 | 89.810% |
| nhnn | kit:flat | — | candidate / excluded | 7 | — | — |
| nhnn | kit:glass | — | candidate / excluded | 2 | — | — |
| nhnn | kit:stucco | XD5/wall_plaster_white_c | converted | 5 | 11.980 | 67.055% |
| nhnn | nhnn:nn_detail | — | candidate / excluded | 5 | — | — |
| nhahat | kit:stone | XD5/wall_granite_cladding_b | candidate / excluded | 2 | 1.681 | 0.000% |
| nhahat | kit:stucco | XD5/wall_plaster_white_c | converted | 4 | 8.171 | 8.305% |
| nhahat | kit:wood | XD5/wall_wood_planks_b | candidate / excluded | 1 | 13.258 | 0.000% |
| nhahat | kit:flat | — | candidate / excluded | 9 | — | — |
| nhahat | kit:glass | — | candidate / excluded | 1 | — | — |
| nhahat | kit:cutout | — | candidate / excluded | 1 | — | — |
| nhahat | kit:slate | — | candidate / excluded | 1 | — | — |
| nhahat | nhahat:nh_portrait | — | candidate / excluded | 1 | — | — |
| nhahat | nhahat:nh_banners | — | candidate / excluded | 1 | — | — |

TIER 1 cùng cột và mọi paint RGB/ΔE nằm tại `audit.json.gz.tiers[1].colors`; bảng đầy đủ T1 dưới phụ lục. Không suy ra sai màu từ SwiftShader.

Các câu hỏi DESIGN: toàn bộ tuổi; vữa thường/rough; clamp phá tối/saturated paints và AO; `flat` Lambert đứng cạnh PBR; slate/bronze chưa có đúng token; stone/roof/wood cần tint; ceramic chỉ có `roof.glazed`, không được chọn vì tint off. `templeDetail/tileEnds` là atlas không đổi; rồng ridge vữa của Đình Hàng Kênh vẫn legacy vì gate UV. Mọi decal choice sẽ provisional nhưng chưa chọn/đặt decal.

## Tam giác, mesh và bộ nhớ

| TIER | Base tris | Final tris | Per-module tris / geometryTris / calls / byMat |
| --- | --- | --- | --- |
| 3 | 273296 | 273296 | equal |
| 1 | 118327 | 118327 | equal |

Raw `lm_base.json`, `lm_final.json`, `geometry_comparison.json`; không dùng reference cũ làm gate. Conversion hash multiset có winding/coordinate Float32 và so cả toàn bộ triangle list cho mọi module/profile/state. Bộ đệm nguồn giữ nguyên; grouping chỉ concatenate và rebase index.

Bảng module rút gọn vì hình học/grouping không đổi theo profile/state với mapping này; bảng tích Descartes đầy đủ phía phụ lục. Thư viện headless thật XB3 + fake renderer, manifest published tổng hợp đủ mọi row để pool chia theo kích thước/format như production.

| TIER | Module | Base meshes | On meshes | Tris equal | Converted tris | Share | Converted verts | Added vertex/index bytes | Multiset equal |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 3 | baotang | 5 | 5 | 37393 | 34964 | 93.504% | 67728 | 541824 | True |
| 3 | dennghe | 4 | 4 | 15386 | 11770 | 76.498% | 18872 | 150976 | True |
| 3 | dentamky | 6 | 6 | 12002 | 5556 | 46.292% | 6348 | 50784 | True |
| 3 | dinhhk | 6 | 6 | 22799 | 0 | 0.000% | 0 | 0 | True |
| 3 | lechan | 5 | 5 | 23412 | 0 | 0.000% | 0 | 0 | True |
| 3 | quanhoa | 6 | 6 | 6832 | 0 | 0.000% | 0 | 0 | True |
| 3 | thptnq | 6 | 6 | 15583 | 11756 | 75.441% | 24642 | 197136 | True |
| 3 | trienlam | 6 | 6 | 21390 | 20440 | 95.559% | 17539 | 140312 | True |
| 3 | nhatho | 7 | 7 | 33509 | 14749 | 44.015% | 31097 | 248776 | True |
| 3 | buudien | 6 | 6 | 13870 | 9210 | 66.402% | 18944 | 151552 | True |
| 3 | ga | 6 | 6 | 11026 | 9606 | 87.121% | 19916 | 159328 | True |
| 3 | chuahang | 6 | 6 | 33119 | 13953 | 42.130% | 22119 | 176952 | True |
| 3 | nhnn | 5 | 5 | 15813 | 9348 | 59.116% | 16816 | 134528 | True |
| 3 | nhahat | 9 | 9 | 11162 | 9948 | 89.124% | 18014 | 144112 | True |
| 1 | baotang | 6 | 6 | 11689 | 10032 | 85.824% | 19666 | 157328 | True |
| 1 | dennghe | 4 | 4 | 8298 | 6950 | 83.755% | 11516 | 92128 | True |
| 1 | dentamky | 6 | 6 | 6195 | 2542 | 41.033% | 4036 | 32288 | True |
| 1 | dinhhk | 6 | 6 | 8725 | 0 | 0.000% | 0 | 0 | True |
| 1 | lechan | 6 | 6 | 5760 | 0 | 0.000% | 0 | 0 | True |
| 1 | quanhoa | 6 | 6 | 3846 | 0 | 0.000% | 0 | 0 | True |
| 1 | thptnq | 6 | 6 | 8950 | 6597 | 73.709% | 14131 | 113048 | True |
| 1 | trienlam | 6 | 6 | 7404 | 6610 | 89.276% | 8941 | 71528 | True |
| 1 | nhatho | 7 | 7 | 13577 | 10129 | 74.604% | 21205 | 169640 | True |
| 1 | buudien | 6 | 6 | 7029 | 5239 | 74.534% | 10901 | 87208 | True |
| 1 | ga | 6 | 6 | 6352 | 5488 | 86.398% | 11734 | 93872 | True |
| 1 | chuahang | 6 | 6 | 11759 | 5582 | 47.470% | 9896 | 79168 | True |
| 1 | nhnn | 5 | 5 | 11737 | 6608 | 56.301% | 12328 | 98624 | True |
| 1 | nhahat | 9 | 9 | 7006 | 5792 | 82.672% | 11474 | 91792 | True |

Feed p/n/u/t Float32, layer Uint8, aux Uint8, white color Uint8 normalized; index Uint16/32 nhỏ nhất đủ chứa. Thông thường tăng 8 byte/đỉnh, không gửi color cũ trong gfx. Bytes audit gồm white color tạo tại hydrate và thay đổi index size. `prepare` giữ các compatible views, `vertexColors` luôn ON.

Allocated bytes dưới đây gồm **mọi pool non-mask của XB3 residency thật**, cộng landmark layer, không chỉ pool được landmark dùng. Mask allocate lười thuộc XB4 chưa do XB9 gọi. Residency không có row ID worst set, nên thêm toàn bộ unique landmark UID; acquire cùng row với kit sẽ dùng chung refcounted slot. Không tuyên bố đã biết overlap worst set.

| Profile | State | Allocated incl landmark bytes | gfx2TexMiB limit bytes | Fits active allocation | Stress: plus lazy masks bytes |
| --- | --- | --- | --- | --- | --- |
| T3 | token | 114176 | 402653184 | True | not allocated |
| T3 | published | 401086624 | 402653184 | True | 402682336 |
| T2 | token | 108032 | 268435456 | True | not allocated |
| T2 | published | 264766304 | 268435456 | True | 266711648 |
| T2M | token | 110592 | 100663296 | True | not allocated |
| T2M | published | 99640480 | 100663296 | True | 100127648 |
| T1 | token | 97792 | 50331648 | True | not allocated |
| T1 | published | 37215712 | 50331648 | True | 37702880 |
| T0 | token | 7360 | 16777216 | True | not allocated |
| T0 | published | 3239088 | 16777216 | True | 3726256 |

**Open budget integration:** T3 with lazy masks would exceed by 29152 bytes. Đã giữ phép stress, không gọi mask để né đo rồi tuyên bố toàn stack vừa. Nếu XB4 cấp tất cả mask, cần owner xác nhận row overlap/capacity hoặc bỏ row landmark ở profile đó; mapping hiện chỉ một UID nên bỏ row nghĩa là tắt phần PBR landmark ở T3. Không thay residency/XB4 ngoài scope, không tự drop lớp trên mọi profile. Đây là gate PARTIAL đối với gfx2=1 đầy đủ.

## Cache, packet, hydration và fallback

`CACHE_VERSION=2`. Build key = plan key khi off, hoặc plan key + SHA-256 descriptor khi on. Descriptor chứa profile, catalogue hash và slot map; test đổi từng trường, off cached packet → on build, rồi ngược lại; cached packet của plan không được cross-serve. `enableGfx()` fetch/hash source converter rồi mở lại cache theo signature mới, chỉ chạy khi materials bật. Vì chính idle/index được hash trong A11, required v2 hooks cũng đổi signature legacy so với root; không giả vờ signature byte-identical với base. Không có extra converter source/data/attribute trên nhánh off.

`gfx[]` riêng có p/n/u/t/l/a/i, bk/frame/nearR/pool/kind/sphere; converted materials không serialize. Legacy packet vẫn hợp lệ; all-converted `buffers=[]` được phép. Validator từ chối length/type/NaN/index/slot/aux/frame/kind/pool/sphere/tris hỏng. `hydrateGeometry(...,null)` giữ p/n/c/u và material cache/name/shadow; test kiểm BufferAttribute cùng array identity. Gfx hydrate thêm material XB3 + mandatory prepare, không copy typed arrays. Far-hide tuple tách nhóm near. Publish không clone/fade PBR; legacy fade như cũ. Fallback dùng cùng converter trước flush; converted bucket mất wash A10, worker base vốn không có wash: chưa thêm night shader ngoài scope.

## Boot SwiftShader và parity

Chromium 156.0.8078.73, 640×360, một Chrome mỗi lần, service workers block, qaTier override; chất lượng input không đổi. `MAX_SAMPLES=0` trong QA để giữ MSAA off. Seed cố định; 14 module views lấy từ planned.frame, thêm golden C1, cùng `boots_final/views.json` cho mọi boot. Ảnh/lượt đầu có mục đích kiểm công cụ được giữ trong `shots/`, `boot-on-smoke/`, `boots/` (main-pass target cũ gây shader variant đo lường). Báo cáo chỉ lấy ma trận `boots_final/` dùng target composer thật. Không lấy FPS/frame time làm số đo perf.

| Boot | Views | Page errors | LM complete | Gfx groups | XB3 keys since Start | Logical XB3 programs | Actual XB3 engine variants at Start |
| --- | --- | --- | --- | --- | --- | --- | --- |
| base-T3 | 15 | 0 | True | 0 | 0 | 0 | 0 |
| off-T3 | 15 | 0 | True | 0 | 0 | 0 | 0 |
| on-T3 | 15 | 0 | True | 11 | 0 | 7 | 8 |
| on-T1 | 15 | 0 | True | 11 | 0 | 4 | 4 |

Actual XB3 T3 engine variants nằm dưới X0d cap T3 12; logical family cap của XB3 vẫn 7 (bao gồm ba geometry variants/kind). T1 family 4, actual 4, dưới X0d cap 6. T3 engine warm thêm state shadow/output, không phát sinh sau Start trong các lượt cuối. `__hp.gfx.lm` đầy đủ khi 14 module hoàn tất; 11 nhóm vữa được đổi.

Các request 404 đã ghi: T3 missing split N1_body (base và final cùng có, monolithic lite fallback), `textures.json` chỉ flag-on và được XB3 xử lý token fallback. Không che 404. Asset fallback đường full → lite được ghi trong summary. Không có JS request thất bại của XB9. `pass` của boot tool là pageerrors/complete gate, **không phải chứng nhận parity**.

Warm-up factory X0d hiện đồng bộ, không await async activation. T3 quan sát nhóm đầu trước Start, T1 có boot không có `lm` trước Start; không đảm bảo Start barrier trên máy khác dù since(snapshot) quan sát 0. Đã expose `world.lmProc.gfxReady`, `warmMaterials()`, compileAsync/library.warm trước publication, đúng target. Hook cần owner **X0d/main** thêm:

```js
await world.lmProc.gfxReady;
```

Vị trí: `js/main.js` callback `_warmup.then(async result => { await _gfx.warm(...); return result; })`, hiện dòng 1683, ngay sau await _gfx.warm và trước return; main.js giữ nguyên.

Per-view main pass (tam giác chứa thế giới, không chỉ landmark):

| View | Base T3 calls/tris/LM/programs | Off T3 calls/tris/LM/programs | On T3 calls/tris/LM/programs | On T1 calls/tris/LM/programs |
| --- | --- | --- | --- | --- |
| baotang | 195 / 1714116 / 15 / 185 | 195 / 1714124 / 15 / 178 | 197 / 1714100 / 15 / 212 | 215 / 771221 / 17 / 169 |
| dennghe | 463 / 2202539 / 68 / 198 | 463 / 2202547 / 68 / 195 | 464 / 2202521 / 68 / 228 | 547 / 1320330 / 70 / 168 |
| dentamky | 99 / 1075818 / 6 / 198 | 99 / 1075826 / 6 / 195 | 98 / 1075796 / 6 / 228 | 111 / 501313 / 6 / 167 |
| dinhhk | 118 / 954390 / 8 / 200 | 118 / 954398 / 8 / 197 | 119 / 954372 / 8 / 230 | 107 / 509856 / 8 / 167 |
| lechan | 310 / 2064999 / 35 / 208 | 310 / 2065007 / 35 / 205 | 305 / 2061412 / 35 / 235 | 368 / 1211570 / 36 / 169 |
| quanhoa | 375 / 2245360 / 47 / 209 | 375 / 2245368 / 47 / 206 | 367 / 2239920 / 47 / 237 | 436 / 1330002 / 48 / 170 |
| thptnq | 318 / 1996477 / 39 / 209 | 318 / 1996485 / 39 / 206 | 327 / 2500157 / 39 / 238 | 370 / 1210753 / 40 / 169 |
| trienlam | 277 / 2000845 / 29 / 210 | 277 / 2000853 / 29 / 207 | 278 / 2498339 / 29 / 238 | 326 / 1162928 / 29 / 170 |
| nhatho | 286 / 1934687 / 21 / 211 | 286 / 1934695 / 21 / 208 | 291 / 2290202 / 21 / 240 | 339 / 1116375 / 21 / 168 |
| buudien | 211 / 1831600 / 10 / 211 | 211 / 1831608 / 10 / 208 | 211 / 1832441 / 10 / 239 | 223 / 695042 / 10 / 168 |
| ga | 220 / 2048709 / 8 / 212 | 220 / 2048717 / 8 / 209 | 220 / 2077016 / 8 / 240 | 225 / 1065640 / 8 / 169 |
| chuahang | 442 / 2640965 / 43 / 213 | 442 / 2640973 / 43 / 210 | 441 / 2572456 / 43 / 241 | 527 / 1460579 / 43 / 169 |
| nhnn | 292 / 2252823 / 20 / 213 | 292 / 2252831 / 20 / 210 | 290 / 2078715 / 20 / 241 | 339 / 974720 / 21 / 168 |
| nhahat | 383 / 2599152 / 41 / 216 | 383 / 2599160 / 41 / 213 | 374 / 2428581 / 41 / 243 | 435 / 1208222 / 42 / 171 |
| C1 | 302 / 2518103 / 30 / 215 | 302 / 2518111 / 30 / 212 | 297 / 2486344 / 30 / 243 | 299 / 1298926 / 30 / 169 |

Ảnh contact đã mở để kiểm composition: `boots_final/on-T3-contact.png`, `on-T1-contact.png` (thứ tự 14 module + C1, 3 cột); có cây che vài module, góc C1 không sát tường. Còn ảnh lẻ từng `<boot>/<name>.png` và inventory/program keys `<name>.json`. Không suy ra màu đúng từ token/SwiftShader.

Noise floor cùng boot base, re-teleport/re-shot view đầu: MAE 6.002927/255, pixels đổi 10.6853%, pixels >2 10.6580%; calls/tris của repeat cũng khác base đầu. Flag-off calls và landmark calls bằng base mọi view; tris toàn scene và program-key set chưa bằng. 14/15 ảnh flag-off có MAE <= noise floor. Gate pixel-identical **chưa đạt**; không miễn gate bằng noise lớn.

| View | Base/off calls equal | Base/off tris Δ | Program set equal | Pixel MAE | Within base repeat MAE | On LM <= off |
| --- | --- | --- | --- | --- | --- | --- |
| baotang | True | 8 | False | 6.007393 | False | True |
| dennghe | True | 8 | False | 0.000030 | True | True |
| dentamky | True | 8 | False | 0.000000 | True | True |
| dinhhk | True | 8 | False | 0.000000 | True | True |
| lechan | True | 8 | False | 0.000004 | True | True |
| quanhoa | True | 8 | False | 0.000000 | True | True |
| thptnq | True | 8 | False | 0.046240 | True | True |
| trienlam | True | 8 | False | 0.000000 | True | True |
| nhatho | True | 8 | False | 0.000000 | True | True |
| buudien | True | 8 | False | 0.010841 | True | True |
| ga | True | 8 | False | 0.000061 | True | True |
| chuahang | True | 8 | False | 0.000000 | True | True |
| nhnn | True | 8 | False | 0.071547 | True | True |
| nhahat | True | 8 | False | 0.000000 | True | True |
| C1 | True | 8 | False | 0.021628 | True | True |

Attribution raw view đầu chỉ ra một sai khác `real_shop_signs_streamed` của subsystem street (biển nạp theo trình tự), program set chênh legacy Lê Chân/Phong. Không sửa street/Le Chan hay tắt phần scene để ép parity. Cần QA owner ổn định streaming/program lifetime rồi kiểm lại; chưa chứng minh hoàn toàn là noise ngoài XB9. Hình học landmark độc lập và calls landmark thì đã bằng.

## Suite, waterbfs và diag

| Run | Tests | Pass | Fail | Skip |
| --- | --- | --- | --- | --- |
| base | 2234 | 2119 | 9 | 105 |
| final | 2252 | 2140 | 9 | 102 |

Tên lỗi base và final (không sửa existing test):

| Test name | Base fail | Final fail |
| --- | --- | --- |
| E10 every pinned Git, host or box input declares its environment contract | True | True |
| E15 allowed shader statements are pinned; interfaces and texture reads equal base | True | True |
| E3b A: toàn bộ hero keep có số phận, không còn mất không giải thích | True | True |
| J5 corridor sites, all placement records and total TIER 1 triangles retain the base contract | True | True |
| X0a all static shader targets exist | True | True |
| X0aF parity refuses mismatched noise tier, MSAA, state and incomplete captures | True | True |
| all shipped VI/EN keys and text are complete and intact | True | True |
| every J11 CSS rule excludes the desktop HUD | True | True |
| two generator runs produce byte-identical checked-in outputs | True | True |

New failures by name: none. Final serial raw `tests_final.txt`, exit marker `tests_final.exit`. Lượt trước chạy chồng với Chrome có 3 tên lỗi mới (`tests_final_busy.txt`): guard isolation của XB3 đã sửa bằng import URL, hai AI slice/self-play đạt lại 11/11 khi idle (`j13b_idle.txt`). Không sửa chess/hold/input.

- `tests_target_final_2.txt`: tests=46, pass=46, fail=0, skipped=0.
- `tests_extra.txt`: tests=34, pass=34, fail=0, skipped=0.
- `j13b_idle.txt`: tests=11, pass=11, fail=0, skipped=0.

`waterbfs` base và final exit 0, 5/5 nơi đều tới được; raw `waterbfs_{base,final}.txt`. Ảnh debug do tool tạo được đưa ra evidence, không commit. `node tools/diag.mjs --software --quality lite --port 8177` đã thử nhưng dừng `ERR_CONNECTION_REFUSED` do không có server ở port đó; launcher thực có nhánh software, không có số đo diag runtime đạt. Không chạy launcher GPU/hardware-lock. Các boot của XB9 có pageerror check riêng, không thay thế diag bất biến gameplay.

## Provides và phạm vi patch

```text
js/gfx/materials/shared.js:45:export function sharedMaterialLibrary(options={}){
content/gfx/lm_materials.json:2:  "schema": "hp.gfx.lm_materials/1",
js/lm/idle_build.js:5:export const CACHE_VERSION = 2;
js/gfx/lm/convert.js:17:export function convertLandmarkBuffers(buffers,gfx=null){
```

```text
content/gfx/lm_materials.json          | 206 ++++++++++++++++++
 js/gfx/lm/convert.js                   |  51 +++++
 js/gfx/lm/index.js                     |  81 +++++++
 js/gfx/materials/shared.js             |  67 ++++++
 js/lm/idle_build.js                    |  78 +++++--
 js/lm/index.js                         |  22 +-
 js/lm/kit.js                           |   1 +
 tests/fixtures/gfx_xb9/candidates.json | 383 +++++++++++++++++++++++++++++++++
 tests/gfx_xb9_audit.test.mjs           |  11 +
 tests/gfx_xb9_convert.test.mjs         |  43 ++++
 tests/gfx_xb9_mapping.test.mjs         |  34 +++
 tests/gfx_xb9_shared.test.mjs          |  24 +++
 tests/gfx_xb9_worker.test.mjs          |  62 ++++++
 tools/qa/gfx/xb9_audit.mjs             | 167 ++++++++++++++
 tools/qa/gfx/xb9_boot.mjs              | 110 ++++++++++
 15 files changed, 1319 insertions(+), 21 deletions(-)
```

All changed paths checked against task allowlist; docs/report/KNOWLEDGE append join at final commit. No raster/GLB/KTX2/attach/dependency/hook/config paths. Local tag/worktree symlinks are outside patch. Evidence size and Git scope script are in `scope_check.json`; `git diff --check` clean.

## Tự phê bình / Claude decides / still open

- Chỉ một class neutral thực sự đổi vì shader tint contract. Kết quả không giảm draw call trong mapping hiện tại: một bucket vữa thay một nhóm; grouping nhiều row đã có test nhưng chưa tạo cơ hội thật. Không tuyên bố hoàn thành material breadth của đề.
- `flat` Lambert vẫn cạnh PBR. At typical texture, converted gần paint còn base là paint × canvas xám: có thể sáng hơn; clamp ép sáng dark paint và AO, nhất là sơn bão hòa. QA màu cần KTX2 publish và GPU owner, không bù exposure hay sáng geometry.
- Những mặt lathe/loft authored stretch bị loại khi quá gate; dưới gate vẫn có một phần stretch, đã đo theo diện tích. Không tăng tam giác, không sửa landmark UV/geometry để che.
- Token fallback không có vân nổi thật; 4×4 albedo/nrao chỉ chứng minh composition. Host texture publish, vendor upload guard, wet/night look và GPU budget thực vẫn cần owner XB3/XB4/XB10.
- Warm-up: thêm Start await hook bởi owner X0d/main; kiểm lại T1 đủ nhóm trước Start.
- Decal: chưa có placement tests/runtime; damp/streak kích thước khác pool không thể cùng một city batch theo XB3 hiện tại. Claude chọn atlas/pool hoặc nới batch contract, rồi mới triển khai determinism/snapping/profile counts.
- T3 cộng mask lazy vượt headroom; Claude/XB3/XB4 quyết định chia residency/UID overlap hoặc tắt landmark row ở profile đó.
- Flag-off absolute program/tris/pixel parity và full diag chưa đạt; có raw sai khác, không kết luận GO.
- REL2/XB11 đưa mapping và dynamic modules vào Pages manifest/artifact; XB2c lấy kitsLibrary từ sharedMaterialLibrary, thống nhất capacity/profile trước instance đầu.

## Phụ lục: audit đầy đủ module × profile × state

### TIER 3

| Module | Profile | State | Base/on meshes | Base/on tris | Converted share | Added bytes | Allocated/limit | Hash/pass |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| baotang | T3 | token | 5/5 | 37393/37393 | 93.504% | 541824 | 114176/402653184 | True |
| dennghe | T3 | token | 4/4 | 15386/15386 | 76.498% | 150976 | 114176/402653184 | True |
| dentamky | T3 | token | 6/6 | 12002/12002 | 46.292% | 50784 | 114176/402653184 | True |
| dinhhk | T3 | token | 6/6 | 22799/22799 | 0.000% | 0 | 114176/402653184 | True |
| lechan | T3 | token | 5/5 | 23412/23412 | 0.000% | 0 | 114176/402653184 | True |
| quanhoa | T3 | token | 6/6 | 6832/6832 | 0.000% | 0 | 114176/402653184 | True |
| thptnq | T3 | token | 6/6 | 15583/15583 | 75.441% | 197136 | 114176/402653184 | True |
| trienlam | T3 | token | 6/6 | 21390/21390 | 95.559% | 140312 | 114176/402653184 | True |
| nhatho | T3 | token | 7/7 | 33509/33509 | 44.015% | 248776 | 114176/402653184 | True |
| buudien | T3 | token | 6/6 | 13870/13870 | 66.402% | 151552 | 114176/402653184 | True |
| ga | T3 | token | 6/6 | 11026/11026 | 87.121% | 159328 | 114176/402653184 | True |
| chuahang | T3 | token | 6/6 | 33119/33119 | 42.130% | 176952 | 114176/402653184 | True |
| nhnn | T3 | token | 5/5 | 15813/15813 | 59.116% | 134528 | 114176/402653184 | True |
| nhahat | T3 | token | 9/9 | 11162/11162 | 89.124% | 144112 | 114176/402653184 | True |
| baotang | T3 | published | 5/5 | 37393/37393 | 93.504% | 541824 | 401086624/402653184 | True |
| dennghe | T3 | published | 4/4 | 15386/15386 | 76.498% | 150976 | 401086624/402653184 | True |
| dentamky | T3 | published | 6/6 | 12002/12002 | 46.292% | 50784 | 401086624/402653184 | True |
| dinhhk | T3 | published | 6/6 | 22799/22799 | 0.000% | 0 | 401086624/402653184 | True |
| lechan | T3 | published | 5/5 | 23412/23412 | 0.000% | 0 | 401086624/402653184 | True |
| quanhoa | T3 | published | 6/6 | 6832/6832 | 0.000% | 0 | 401086624/402653184 | True |
| thptnq | T3 | published | 6/6 | 15583/15583 | 75.441% | 197136 | 401086624/402653184 | True |
| trienlam | T3 | published | 6/6 | 21390/21390 | 95.559% | 140312 | 401086624/402653184 | True |
| nhatho | T3 | published | 7/7 | 33509/33509 | 44.015% | 248776 | 401086624/402653184 | True |
| buudien | T3 | published | 6/6 | 13870/13870 | 66.402% | 151552 | 401086624/402653184 | True |
| ga | T3 | published | 6/6 | 11026/11026 | 87.121% | 159328 | 401086624/402653184 | True |
| chuahang | T3 | published | 6/6 | 33119/33119 | 42.130% | 176952 | 401086624/402653184 | True |
| nhnn | T3 | published | 5/5 | 15813/15813 | 59.116% | 134528 | 401086624/402653184 | True |
| nhahat | T3 | published | 9/9 | 11162/11162 | 89.124% | 144112 | 401086624/402653184 | True |
| baotang | T2 | token | 5/5 | 37393/37393 | 93.504% | 541824 | 108032/268435456 | True |
| dennghe | T2 | token | 4/4 | 15386/15386 | 76.498% | 150976 | 108032/268435456 | True |
| dentamky | T2 | token | 6/6 | 12002/12002 | 46.292% | 50784 | 108032/268435456 | True |
| dinhhk | T2 | token | 6/6 | 22799/22799 | 0.000% | 0 | 108032/268435456 | True |
| lechan | T2 | token | 5/5 | 23412/23412 | 0.000% | 0 | 108032/268435456 | True |
| quanhoa | T2 | token | 6/6 | 6832/6832 | 0.000% | 0 | 108032/268435456 | True |
| thptnq | T2 | token | 6/6 | 15583/15583 | 75.441% | 197136 | 108032/268435456 | True |
| trienlam | T2 | token | 6/6 | 21390/21390 | 95.559% | 140312 | 108032/268435456 | True |
| nhatho | T2 | token | 7/7 | 33509/33509 | 44.015% | 248776 | 108032/268435456 | True |
| buudien | T2 | token | 6/6 | 13870/13870 | 66.402% | 151552 | 108032/268435456 | True |
| ga | T2 | token | 6/6 | 11026/11026 | 87.121% | 159328 | 108032/268435456 | True |
| chuahang | T2 | token | 6/6 | 33119/33119 | 42.130% | 176952 | 108032/268435456 | True |
| nhnn | T2 | token | 5/5 | 15813/15813 | 59.116% | 134528 | 108032/268435456 | True |
| nhahat | T2 | token | 9/9 | 11162/11162 | 89.124% | 144112 | 108032/268435456 | True |
| baotang | T2 | published | 5/5 | 37393/37393 | 93.504% | 541824 | 264766304/268435456 | True |
| dennghe | T2 | published | 4/4 | 15386/15386 | 76.498% | 150976 | 264766304/268435456 | True |
| dentamky | T2 | published | 6/6 | 12002/12002 | 46.292% | 50784 | 264766304/268435456 | True |
| dinhhk | T2 | published | 6/6 | 22799/22799 | 0.000% | 0 | 264766304/268435456 | True |
| lechan | T2 | published | 5/5 | 23412/23412 | 0.000% | 0 | 264766304/268435456 | True |
| quanhoa | T2 | published | 6/6 | 6832/6832 | 0.000% | 0 | 264766304/268435456 | True |
| thptnq | T2 | published | 6/6 | 15583/15583 | 75.441% | 197136 | 264766304/268435456 | True |
| trienlam | T2 | published | 6/6 | 21390/21390 | 95.559% | 140312 | 264766304/268435456 | True |
| nhatho | T2 | published | 7/7 | 33509/33509 | 44.015% | 248776 | 264766304/268435456 | True |
| buudien | T2 | published | 6/6 | 13870/13870 | 66.402% | 151552 | 264766304/268435456 | True |
| ga | T2 | published | 6/6 | 11026/11026 | 87.121% | 159328 | 264766304/268435456 | True |
| chuahang | T2 | published | 6/6 | 33119/33119 | 42.130% | 176952 | 264766304/268435456 | True |
| nhnn | T2 | published | 5/5 | 15813/15813 | 59.116% | 134528 | 264766304/268435456 | True |
| nhahat | T2 | published | 9/9 | 11162/11162 | 89.124% | 144112 | 264766304/268435456 | True |
| baotang | T2M | token | 5/5 | 37393/37393 | 93.504% | 541824 | 110592/100663296 | True |
| dennghe | T2M | token | 4/4 | 15386/15386 | 76.498% | 150976 | 110592/100663296 | True |
| dentamky | T2M | token | 6/6 | 12002/12002 | 46.292% | 50784 | 110592/100663296 | True |
| dinhhk | T2M | token | 6/6 | 22799/22799 | 0.000% | 0 | 110592/100663296 | True |
| lechan | T2M | token | 5/5 | 23412/23412 | 0.000% | 0 | 110592/100663296 | True |
| quanhoa | T2M | token | 6/6 | 6832/6832 | 0.000% | 0 | 110592/100663296 | True |
| thptnq | T2M | token | 6/6 | 15583/15583 | 75.441% | 197136 | 110592/100663296 | True |
| trienlam | T2M | token | 6/6 | 21390/21390 | 95.559% | 140312 | 110592/100663296 | True |
| nhatho | T2M | token | 7/7 | 33509/33509 | 44.015% | 248776 | 110592/100663296 | True |
| buudien | T2M | token | 6/6 | 13870/13870 | 66.402% | 151552 | 110592/100663296 | True |
| ga | T2M | token | 6/6 | 11026/11026 | 87.121% | 159328 | 110592/100663296 | True |
| chuahang | T2M | token | 6/6 | 33119/33119 | 42.130% | 176952 | 110592/100663296 | True |
| nhnn | T2M | token | 5/5 | 15813/15813 | 59.116% | 134528 | 110592/100663296 | True |
| nhahat | T2M | token | 9/9 | 11162/11162 | 89.124% | 144112 | 110592/100663296 | True |
| baotang | T2M | published | 5/5 | 37393/37393 | 93.504% | 541824 | 99640480/100663296 | True |
| dennghe | T2M | published | 4/4 | 15386/15386 | 76.498% | 150976 | 99640480/100663296 | True |
| dentamky | T2M | published | 6/6 | 12002/12002 | 46.292% | 50784 | 99640480/100663296 | True |
| dinhhk | T2M | published | 6/6 | 22799/22799 | 0.000% | 0 | 99640480/100663296 | True |
| lechan | T2M | published | 5/5 | 23412/23412 | 0.000% | 0 | 99640480/100663296 | True |
| quanhoa | T2M | published | 6/6 | 6832/6832 | 0.000% | 0 | 99640480/100663296 | True |
| thptnq | T2M | published | 6/6 | 15583/15583 | 75.441% | 197136 | 99640480/100663296 | True |
| trienlam | T2M | published | 6/6 | 21390/21390 | 95.559% | 140312 | 99640480/100663296 | True |
| nhatho | T2M | published | 7/7 | 33509/33509 | 44.015% | 248776 | 99640480/100663296 | True |
| buudien | T2M | published | 6/6 | 13870/13870 | 66.402% | 151552 | 99640480/100663296 | True |
| ga | T2M | published | 6/6 | 11026/11026 | 87.121% | 159328 | 99640480/100663296 | True |
| chuahang | T2M | published | 6/6 | 33119/33119 | 42.130% | 176952 | 99640480/100663296 | True |
| nhnn | T2M | published | 5/5 | 15813/15813 | 59.116% | 134528 | 99640480/100663296 | True |
| nhahat | T2M | published | 9/9 | 11162/11162 | 89.124% | 144112 | 99640480/100663296 | True |
| baotang | T1 | token | 5/5 | 37393/37393 | 93.504% | 541824 | 97792/50331648 | True |
| dennghe | T1 | token | 4/4 | 15386/15386 | 76.498% | 150976 | 97792/50331648 | True |
| dentamky | T1 | token | 6/6 | 12002/12002 | 46.292% | 50784 | 97792/50331648 | True |
| dinhhk | T1 | token | 6/6 | 22799/22799 | 0.000% | 0 | 97792/50331648 | True |
| lechan | T1 | token | 5/5 | 23412/23412 | 0.000% | 0 | 97792/50331648 | True |
| quanhoa | T1 | token | 6/6 | 6832/6832 | 0.000% | 0 | 97792/50331648 | True |
| thptnq | T1 | token | 6/6 | 15583/15583 | 75.441% | 197136 | 97792/50331648 | True |
| trienlam | T1 | token | 6/6 | 21390/21390 | 95.559% | 140312 | 97792/50331648 | True |
| nhatho | T1 | token | 7/7 | 33509/33509 | 44.015% | 248776 | 97792/50331648 | True |
| buudien | T1 | token | 6/6 | 13870/13870 | 66.402% | 151552 | 97792/50331648 | True |
| ga | T1 | token | 6/6 | 11026/11026 | 87.121% | 159328 | 97792/50331648 | True |
| chuahang | T1 | token | 6/6 | 33119/33119 | 42.130% | 176952 | 97792/50331648 | True |
| nhnn | T1 | token | 5/5 | 15813/15813 | 59.116% | 134528 | 97792/50331648 | True |
| nhahat | T1 | token | 9/9 | 11162/11162 | 89.124% | 144112 | 97792/50331648 | True |
| baotang | T1 | published | 5/5 | 37393/37393 | 93.504% | 541824 | 37215712/50331648 | True |
| dennghe | T1 | published | 4/4 | 15386/15386 | 76.498% | 150976 | 37215712/50331648 | True |
| dentamky | T1 | published | 6/6 | 12002/12002 | 46.292% | 50784 | 37215712/50331648 | True |
| dinhhk | T1 | published | 6/6 | 22799/22799 | 0.000% | 0 | 37215712/50331648 | True |
| lechan | T1 | published | 5/5 | 23412/23412 | 0.000% | 0 | 37215712/50331648 | True |
| quanhoa | T1 | published | 6/6 | 6832/6832 | 0.000% | 0 | 37215712/50331648 | True |
| thptnq | T1 | published | 6/6 | 15583/15583 | 75.441% | 197136 | 37215712/50331648 | True |
| trienlam | T1 | published | 6/6 | 21390/21390 | 95.559% | 140312 | 37215712/50331648 | True |
| nhatho | T1 | published | 7/7 | 33509/33509 | 44.015% | 248776 | 37215712/50331648 | True |
| buudien | T1 | published | 6/6 | 13870/13870 | 66.402% | 151552 | 37215712/50331648 | True |
| ga | T1 | published | 6/6 | 11026/11026 | 87.121% | 159328 | 37215712/50331648 | True |
| chuahang | T1 | published | 6/6 | 33119/33119 | 42.130% | 176952 | 37215712/50331648 | True |
| nhnn | T1 | published | 5/5 | 15813/15813 | 59.116% | 134528 | 37215712/50331648 | True |
| nhahat | T1 | published | 9/9 | 11162/11162 | 89.124% | 144112 | 37215712/50331648 | True |
| baotang | T0 | token | 5/5 | 37393/37393 | 93.504% | 541824 | 7360/16777216 | True |
| dennghe | T0 | token | 4/4 | 15386/15386 | 76.498% | 150976 | 7360/16777216 | True |
| dentamky | T0 | token | 6/6 | 12002/12002 | 46.292% | 50784 | 7360/16777216 | True |
| dinhhk | T0 | token | 6/6 | 22799/22799 | 0.000% | 0 | 7360/16777216 | True |
| lechan | T0 | token | 5/5 | 23412/23412 | 0.000% | 0 | 7360/16777216 | True |
| quanhoa | T0 | token | 6/6 | 6832/6832 | 0.000% | 0 | 7360/16777216 | True |
| thptnq | T0 | token | 6/6 | 15583/15583 | 75.441% | 197136 | 7360/16777216 | True |
| trienlam | T0 | token | 6/6 | 21390/21390 | 95.559% | 140312 | 7360/16777216 | True |
| nhatho | T0 | token | 7/7 | 33509/33509 | 44.015% | 248776 | 7360/16777216 | True |
| buudien | T0 | token | 6/6 | 13870/13870 | 66.402% | 151552 | 7360/16777216 | True |
| ga | T0 | token | 6/6 | 11026/11026 | 87.121% | 159328 | 7360/16777216 | True |
| chuahang | T0 | token | 6/6 | 33119/33119 | 42.130% | 176952 | 7360/16777216 | True |
| nhnn | T0 | token | 5/5 | 15813/15813 | 59.116% | 134528 | 7360/16777216 | True |
| nhahat | T0 | token | 9/9 | 11162/11162 | 89.124% | 144112 | 7360/16777216 | True |
| baotang | T0 | published | 5/5 | 37393/37393 | 93.504% | 541824 | 3239088/16777216 | True |
| dennghe | T0 | published | 4/4 | 15386/15386 | 76.498% | 150976 | 3239088/16777216 | True |
| dentamky | T0 | published | 6/6 | 12002/12002 | 46.292% | 50784 | 3239088/16777216 | True |
| dinhhk | T0 | published | 6/6 | 22799/22799 | 0.000% | 0 | 3239088/16777216 | True |
| lechan | T0 | published | 5/5 | 23412/23412 | 0.000% | 0 | 3239088/16777216 | True |
| quanhoa | T0 | published | 6/6 | 6832/6832 | 0.000% | 0 | 3239088/16777216 | True |
| thptnq | T0 | published | 6/6 | 15583/15583 | 75.441% | 197136 | 3239088/16777216 | True |
| trienlam | T0 | published | 6/6 | 21390/21390 | 95.559% | 140312 | 3239088/16777216 | True |
| nhatho | T0 | published | 7/7 | 33509/33509 | 44.015% | 248776 | 3239088/16777216 | True |
| buudien | T0 | published | 6/6 | 13870/13870 | 66.402% | 151552 | 3239088/16777216 | True |
| ga | T0 | published | 6/6 | 11026/11026 | 87.121% | 159328 | 3239088/16777216 | True |
| chuahang | T0 | published | 6/6 | 33119/33119 | 42.130% | 176952 | 3239088/16777216 | True |
| nhnn | T0 | published | 5/5 | 15813/15813 | 59.116% | 134528 | 3239088/16777216 | True |
| nhahat | T0 | published | 9/9 | 11162/11162 | 89.124% | 144112 | 3239088/16777216 | True |

### TIER 1

| Module | Profile | State | Base/on meshes | Base/on tris | Converted share | Added bytes | Allocated/limit | Hash/pass |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| baotang | T3 | token | 6/6 | 11689/11689 | 85.824% | 157328 | 114176/402653184 | True |
| dennghe | T3 | token | 4/4 | 8298/8298 | 83.755% | 92128 | 114176/402653184 | True |
| dentamky | T3 | token | 6/6 | 6195/6195 | 41.033% | 32288 | 114176/402653184 | True |
| dinhhk | T3 | token | 6/6 | 8725/8725 | 0.000% | 0 | 114176/402653184 | True |
| lechan | T3 | token | 6/6 | 5760/5760 | 0.000% | 0 | 114176/402653184 | True |
| quanhoa | T3 | token | 6/6 | 3846/3846 | 0.000% | 0 | 114176/402653184 | True |
| thptnq | T3 | token | 6/6 | 8950/8950 | 73.709% | 113048 | 114176/402653184 | True |
| trienlam | T3 | token | 6/6 | 7404/7404 | 89.276% | 71528 | 114176/402653184 | True |
| nhatho | T3 | token | 7/7 | 13577/13577 | 74.604% | 169640 | 114176/402653184 | True |
| buudien | T3 | token | 6/6 | 7029/7029 | 74.534% | 87208 | 114176/402653184 | True |
| ga | T3 | token | 6/6 | 6352/6352 | 86.398% | 93872 | 114176/402653184 | True |
| chuahang | T3 | token | 6/6 | 11759/11759 | 47.470% | 79168 | 114176/402653184 | True |
| nhnn | T3 | token | 5/5 | 11737/11737 | 56.301% | 98624 | 114176/402653184 | True |
| nhahat | T3 | token | 9/9 | 7006/7006 | 82.672% | 91792 | 114176/402653184 | True |
| baotang | T3 | published | 6/6 | 11689/11689 | 85.824% | 157328 | 401086624/402653184 | True |
| dennghe | T3 | published | 4/4 | 8298/8298 | 83.755% | 92128 | 401086624/402653184 | True |
| dentamky | T3 | published | 6/6 | 6195/6195 | 41.033% | 32288 | 401086624/402653184 | True |
| dinhhk | T3 | published | 6/6 | 8725/8725 | 0.000% | 0 | 401086624/402653184 | True |
| lechan | T3 | published | 6/6 | 5760/5760 | 0.000% | 0 | 401086624/402653184 | True |
| quanhoa | T3 | published | 6/6 | 3846/3846 | 0.000% | 0 | 401086624/402653184 | True |
| thptnq | T3 | published | 6/6 | 8950/8950 | 73.709% | 113048 | 401086624/402653184 | True |
| trienlam | T3 | published | 6/6 | 7404/7404 | 89.276% | 71528 | 401086624/402653184 | True |
| nhatho | T3 | published | 7/7 | 13577/13577 | 74.604% | 169640 | 401086624/402653184 | True |
| buudien | T3 | published | 6/6 | 7029/7029 | 74.534% | 87208 | 401086624/402653184 | True |
| ga | T3 | published | 6/6 | 6352/6352 | 86.398% | 93872 | 401086624/402653184 | True |
| chuahang | T3 | published | 6/6 | 11759/11759 | 47.470% | 79168 | 401086624/402653184 | True |
| nhnn | T3 | published | 5/5 | 11737/11737 | 56.301% | 98624 | 401086624/402653184 | True |
| nhahat | T3 | published | 9/9 | 7006/7006 | 82.672% | 91792 | 401086624/402653184 | True |
| baotang | T2 | token | 6/6 | 11689/11689 | 85.824% | 157328 | 108032/268435456 | True |
| dennghe | T2 | token | 4/4 | 8298/8298 | 83.755% | 92128 | 108032/268435456 | True |
| dentamky | T2 | token | 6/6 | 6195/6195 | 41.033% | 32288 | 108032/268435456 | True |
| dinhhk | T2 | token | 6/6 | 8725/8725 | 0.000% | 0 | 108032/268435456 | True |
| lechan | T2 | token | 6/6 | 5760/5760 | 0.000% | 0 | 108032/268435456 | True |
| quanhoa | T2 | token | 6/6 | 3846/3846 | 0.000% | 0 | 108032/268435456 | True |
| thptnq | T2 | token | 6/6 | 8950/8950 | 73.709% | 113048 | 108032/268435456 | True |
| trienlam | T2 | token | 6/6 | 7404/7404 | 89.276% | 71528 | 108032/268435456 | True |
| nhatho | T2 | token | 7/7 | 13577/13577 | 74.604% | 169640 | 108032/268435456 | True |
| buudien | T2 | token | 6/6 | 7029/7029 | 74.534% | 87208 | 108032/268435456 | True |
| ga | T2 | token | 6/6 | 6352/6352 | 86.398% | 93872 | 108032/268435456 | True |
| chuahang | T2 | token | 6/6 | 11759/11759 | 47.470% | 79168 | 108032/268435456 | True |
| nhnn | T2 | token | 5/5 | 11737/11737 | 56.301% | 98624 | 108032/268435456 | True |
| nhahat | T2 | token | 9/9 | 7006/7006 | 82.672% | 91792 | 108032/268435456 | True |
| baotang | T2 | published | 6/6 | 11689/11689 | 85.824% | 157328 | 264766304/268435456 | True |
| dennghe | T2 | published | 4/4 | 8298/8298 | 83.755% | 92128 | 264766304/268435456 | True |
| dentamky | T2 | published | 6/6 | 6195/6195 | 41.033% | 32288 | 264766304/268435456 | True |
| dinhhk | T2 | published | 6/6 | 8725/8725 | 0.000% | 0 | 264766304/268435456 | True |
| lechan | T2 | published | 6/6 | 5760/5760 | 0.000% | 0 | 264766304/268435456 | True |
| quanhoa | T2 | published | 6/6 | 3846/3846 | 0.000% | 0 | 264766304/268435456 | True |
| thptnq | T2 | published | 6/6 | 8950/8950 | 73.709% | 113048 | 264766304/268435456 | True |
| trienlam | T2 | published | 6/6 | 7404/7404 | 89.276% | 71528 | 264766304/268435456 | True |
| nhatho | T2 | published | 7/7 | 13577/13577 | 74.604% | 169640 | 264766304/268435456 | True |
| buudien | T2 | published | 6/6 | 7029/7029 | 74.534% | 87208 | 264766304/268435456 | True |
| ga | T2 | published | 6/6 | 6352/6352 | 86.398% | 93872 | 264766304/268435456 | True |
| chuahang | T2 | published | 6/6 | 11759/11759 | 47.470% | 79168 | 264766304/268435456 | True |
| nhnn | T2 | published | 5/5 | 11737/11737 | 56.301% | 98624 | 264766304/268435456 | True |
| nhahat | T2 | published | 9/9 | 7006/7006 | 82.672% | 91792 | 264766304/268435456 | True |
| baotang | T2M | token | 6/6 | 11689/11689 | 85.824% | 157328 | 110592/100663296 | True |
| dennghe | T2M | token | 4/4 | 8298/8298 | 83.755% | 92128 | 110592/100663296 | True |
| dentamky | T2M | token | 6/6 | 6195/6195 | 41.033% | 32288 | 110592/100663296 | True |
| dinhhk | T2M | token | 6/6 | 8725/8725 | 0.000% | 0 | 110592/100663296 | True |
| lechan | T2M | token | 6/6 | 5760/5760 | 0.000% | 0 | 110592/100663296 | True |
| quanhoa | T2M | token | 6/6 | 3846/3846 | 0.000% | 0 | 110592/100663296 | True |
| thptnq | T2M | token | 6/6 | 8950/8950 | 73.709% | 113048 | 110592/100663296 | True |
| trienlam | T2M | token | 6/6 | 7404/7404 | 89.276% | 71528 | 110592/100663296 | True |
| nhatho | T2M | token | 7/7 | 13577/13577 | 74.604% | 169640 | 110592/100663296 | True |
| buudien | T2M | token | 6/6 | 7029/7029 | 74.534% | 87208 | 110592/100663296 | True |
| ga | T2M | token | 6/6 | 6352/6352 | 86.398% | 93872 | 110592/100663296 | True |
| chuahang | T2M | token | 6/6 | 11759/11759 | 47.470% | 79168 | 110592/100663296 | True |
| nhnn | T2M | token | 5/5 | 11737/11737 | 56.301% | 98624 | 110592/100663296 | True |
| nhahat | T2M | token | 9/9 | 7006/7006 | 82.672% | 91792 | 110592/100663296 | True |
| baotang | T2M | published | 6/6 | 11689/11689 | 85.824% | 157328 | 99640480/100663296 | True |
| dennghe | T2M | published | 4/4 | 8298/8298 | 83.755% | 92128 | 99640480/100663296 | True |
| dentamky | T2M | published | 6/6 | 6195/6195 | 41.033% | 32288 | 99640480/100663296 | True |
| dinhhk | T2M | published | 6/6 | 8725/8725 | 0.000% | 0 | 99640480/100663296 | True |
| lechan | T2M | published | 6/6 | 5760/5760 | 0.000% | 0 | 99640480/100663296 | True |
| quanhoa | T2M | published | 6/6 | 3846/3846 | 0.000% | 0 | 99640480/100663296 | True |
| thptnq | T2M | published | 6/6 | 8950/8950 | 73.709% | 113048 | 99640480/100663296 | True |
| trienlam | T2M | published | 6/6 | 7404/7404 | 89.276% | 71528 | 99640480/100663296 | True |
| nhatho | T2M | published | 7/7 | 13577/13577 | 74.604% | 169640 | 99640480/100663296 | True |
| buudien | T2M | published | 6/6 | 7029/7029 | 74.534% | 87208 | 99640480/100663296 | True |
| ga | T2M | published | 6/6 | 6352/6352 | 86.398% | 93872 | 99640480/100663296 | True |
| chuahang | T2M | published | 6/6 | 11759/11759 | 47.470% | 79168 | 99640480/100663296 | True |
| nhnn | T2M | published | 5/5 | 11737/11737 | 56.301% | 98624 | 99640480/100663296 | True |
| nhahat | T2M | published | 9/9 | 7006/7006 | 82.672% | 91792 | 99640480/100663296 | True |
| baotang | T1 | token | 6/6 | 11689/11689 | 85.824% | 157328 | 97792/50331648 | True |
| dennghe | T1 | token | 4/4 | 8298/8298 | 83.755% | 92128 | 97792/50331648 | True |
| dentamky | T1 | token | 6/6 | 6195/6195 | 41.033% | 32288 | 97792/50331648 | True |
| dinhhk | T1 | token | 6/6 | 8725/8725 | 0.000% | 0 | 97792/50331648 | True |
| lechan | T1 | token | 6/6 | 5760/5760 | 0.000% | 0 | 97792/50331648 | True |
| quanhoa | T1 | token | 6/6 | 3846/3846 | 0.000% | 0 | 97792/50331648 | True |
| thptnq | T1 | token | 6/6 | 8950/8950 | 73.709% | 113048 | 97792/50331648 | True |
| trienlam | T1 | token | 6/6 | 7404/7404 | 89.276% | 71528 | 97792/50331648 | True |
| nhatho | T1 | token | 7/7 | 13577/13577 | 74.604% | 169640 | 97792/50331648 | True |
| buudien | T1 | token | 6/6 | 7029/7029 | 74.534% | 87208 | 97792/50331648 | True |
| ga | T1 | token | 6/6 | 6352/6352 | 86.398% | 93872 | 97792/50331648 | True |
| chuahang | T1 | token | 6/6 | 11759/11759 | 47.470% | 79168 | 97792/50331648 | True |
| nhnn | T1 | token | 5/5 | 11737/11737 | 56.301% | 98624 | 97792/50331648 | True |
| nhahat | T1 | token | 9/9 | 7006/7006 | 82.672% | 91792 | 97792/50331648 | True |
| baotang | T1 | published | 6/6 | 11689/11689 | 85.824% | 157328 | 37215712/50331648 | True |
| dennghe | T1 | published | 4/4 | 8298/8298 | 83.755% | 92128 | 37215712/50331648 | True |
| dentamky | T1 | published | 6/6 | 6195/6195 | 41.033% | 32288 | 37215712/50331648 | True |
| dinhhk | T1 | published | 6/6 | 8725/8725 | 0.000% | 0 | 37215712/50331648 | True |
| lechan | T1 | published | 6/6 | 5760/5760 | 0.000% | 0 | 37215712/50331648 | True |
| quanhoa | T1 | published | 6/6 | 3846/3846 | 0.000% | 0 | 37215712/50331648 | True |
| thptnq | T1 | published | 6/6 | 8950/8950 | 73.709% | 113048 | 37215712/50331648 | True |
| trienlam | T1 | published | 6/6 | 7404/7404 | 89.276% | 71528 | 37215712/50331648 | True |
| nhatho | T1 | published | 7/7 | 13577/13577 | 74.604% | 169640 | 37215712/50331648 | True |
| buudien | T1 | published | 6/6 | 7029/7029 | 74.534% | 87208 | 37215712/50331648 | True |
| ga | T1 | published | 6/6 | 6352/6352 | 86.398% | 93872 | 37215712/50331648 | True |
| chuahang | T1 | published | 6/6 | 11759/11759 | 47.470% | 79168 | 37215712/50331648 | True |
| nhnn | T1 | published | 5/5 | 11737/11737 | 56.301% | 98624 | 37215712/50331648 | True |
| nhahat | T1 | published | 9/9 | 7006/7006 | 82.672% | 91792 | 37215712/50331648 | True |
| baotang | T0 | token | 6/6 | 11689/11689 | 85.824% | 157328 | 7360/16777216 | True |
| dennghe | T0 | token | 4/4 | 8298/8298 | 83.755% | 92128 | 7360/16777216 | True |
| dentamky | T0 | token | 6/6 | 6195/6195 | 41.033% | 32288 | 7360/16777216 | True |
| dinhhk | T0 | token | 6/6 | 8725/8725 | 0.000% | 0 | 7360/16777216 | True |
| lechan | T0 | token | 6/6 | 5760/5760 | 0.000% | 0 | 7360/16777216 | True |
| quanhoa | T0 | token | 6/6 | 3846/3846 | 0.000% | 0 | 7360/16777216 | True |
| thptnq | T0 | token | 6/6 | 8950/8950 | 73.709% | 113048 | 7360/16777216 | True |
| trienlam | T0 | token | 6/6 | 7404/7404 | 89.276% | 71528 | 7360/16777216 | True |
| nhatho | T0 | token | 7/7 | 13577/13577 | 74.604% | 169640 | 7360/16777216 | True |
| buudien | T0 | token | 6/6 | 7029/7029 | 74.534% | 87208 | 7360/16777216 | True |
| ga | T0 | token | 6/6 | 6352/6352 | 86.398% | 93872 | 7360/16777216 | True |
| chuahang | T0 | token | 6/6 | 11759/11759 | 47.470% | 79168 | 7360/16777216 | True |
| nhnn | T0 | token | 5/5 | 11737/11737 | 56.301% | 98624 | 7360/16777216 | True |
| nhahat | T0 | token | 9/9 | 7006/7006 | 82.672% | 91792 | 7360/16777216 | True |
| baotang | T0 | published | 6/6 | 11689/11689 | 85.824% | 157328 | 3239088/16777216 | True |
| dennghe | T0 | published | 4/4 | 8298/8298 | 83.755% | 92128 | 3239088/16777216 | True |
| dentamky | T0 | published | 6/6 | 6195/6195 | 41.033% | 32288 | 3239088/16777216 | True |
| dinhhk | T0 | published | 6/6 | 8725/8725 | 0.000% | 0 | 3239088/16777216 | True |
| lechan | T0 | published | 6/6 | 5760/5760 | 0.000% | 0 | 3239088/16777216 | True |
| quanhoa | T0 | published | 6/6 | 3846/3846 | 0.000% | 0 | 3239088/16777216 | True |
| thptnq | T0 | published | 6/6 | 8950/8950 | 73.709% | 113048 | 3239088/16777216 | True |
| trienlam | T0 | published | 6/6 | 7404/7404 | 89.276% | 71528 | 3239088/16777216 | True |
| nhatho | T0 | published | 7/7 | 13577/13577 | 74.604% | 169640 | 3239088/16777216 | True |
| buudien | T0 | published | 6/6 | 7029/7029 | 74.534% | 87208 | 3239088/16777216 | True |
| ga | T0 | published | 6/6 | 6352/6352 | 86.398% | 93872 | 3239088/16777216 | True |
| chuahang | T0 | published | 6/6 | 11759/11759 | 47.470% | 79168 | 3239088/16777216 | True |
| nhnn | T0 | published | 5/5 | 11737/11737 | 56.301% | 98624 | 3239088/16777216 | True |
| nhahat | T0 | published | 9/9 | 7006/7006 | 82.672% | 91792 | 3239088/16777216 | True |

### DESIGN TIER 1

| Module | Key | Candidate/selected row | Distinct paints | Weighted ΔE2000 | Vertices clamp >5% |
| --- | --- | --- | --- | --- | --- |
| baotang | kit:stucco | XD5/wall_plaster_white_c | 16 | 13.879 | 63.368% |
| baotang | kit:glass | — | 1 | — | — |
| baotang | kit:cutout | — | 3 | — | — |
| baotang | baotang:zinc | XD5/roof_tole_galv_b | 2 | 9.515 | 0.000% |
| baotang | kit:tileFR | XD5/roof_clay_interlock_b | 1 | 3.526 | 0.000% |
| baotang | baotang:sign | — | 1 | — | — |
| dennghe | dennghe:brick | XD5/wall_brick_french_old | 2 | 21.228 | 100.000% |
| dennghe | kit:stucco | XD5/wall_plaster_white_c | 20 | 32.642 | 78.656% |
| dennghe | dennghe:atlas | — | 1 | — | — |
| dennghe | kit:tileVN | XD5/roof_clay_flat_b | 374 | 19.882 | 93.591% |
| dentamky | kit:stone | XD5/wall_granite_cladding_b | 6 | 7.778 | 2.911% |
| dentamky | dentamky:tk_paint | — | 2 | — | — |
| dentamky | kit:flat | — | 7 | — | — |
| dentamky | kit:stucco | XD5/wall_plaster_white_c | 6 | 8.310 | 0.000% |
| dentamky | kit:wood | XD5/wall_wood_planks_b | 4 | 12.923 | 1.092% |
| dentamky | kit:tileVN | XD5/roof_clay_flat_b | 1 | 4.357 | 0.000% |
| dinhhk | kit:tileVN | XD5/roof_clay_flat_b | 177 | 26.913 | 100.000% |
| dinhhk | kit:wood | XD5/wall_wood_planks_b | 9 | 20.981 | 46.146% |
| dinhhk | kit:stucco | XD5/wall_plaster_white_c | 24 | 15.703 | 16.295% |
| dinhhk | kit:stone | XD5/wall_washedstone_grey_b | 16 | 7.797 | 11.144% |
| dinhhk | dinhhk:pave | — | 1 | — | — |
| dinhhk | dinhhk:templeDetail | — | 1 | — | — |
| lechan | kit:stone | XD5/wall_washedstone_grey_b | 27 | 16.998 | 16.304% |
| lechan | kit:flat | — | 14 | — | — |
| lechan | kit:bronze | — | 5 | — | — |
| lechan | lechan:hedge | — | 2 | — | — |
| lechan | kit:cutout | — | 1 | — | — |
| lechan | lechan:lcsign | — | 1 | — | — |
| quanhoa | quanhoa:qh_flat | — | 47 | — | — |
| quanhoa | quanhoa:qh_pave | — | 1 | — | — |
| quanhoa | quanhoa:qh_wood | — | 3 | — | — |
| quanhoa | kit:tileVN | XD5/roof_clay_flat_b | 2 | 12.502 | 33.333% |
| quanhoa | quanhoa:qh_flowers | — | 6 | — | — |
| thptnq | kit:stucco | XD5/wall_plaster_white_c | 11 | 8.550 | 25.589% |
| thptnq | kit:tileFR | XD5/roof_clay_interlock_b | 1 | 4.236 | 0.000% |
| thptnq | kit:flat | — | 14 | — | — |
| thptnq | thptnq:sign_thptnq | — | 2 | — | — |
| thptnq | thptnq:nq_louvres | — | 3 | — | — |
| thptnq | kit:glass | — | 3 | — | — |
| trienlam | kit:stucco | XD5/wall_plaster_white_c | 10 | 8.286 | 31.652% |
| trienlam | kit:flat | — | 6 | — | — |
| trienlam | kit:glass | — | 1 | — | — |
| trienlam | kit:louvre | XD5/door_louvre_green_b | 1 | 26.437 | 0.000% |
| trienlam | kit:stone | XD5/wall_granite_cladding_b | 2 | 1.522 | 0.000% |
| trienlam | trienlam:sign_trienlam | — | 1 | — | — |
| nhatho | kit:stucco | XD5/wall_plaster_white_c | 2 | 15.005 | 0.000% |
| nhatho | kit:flat | — | 6 | — | — |
| nhatho | kit:glass | — | 2 | — | — |
| nhatho | kit:stone | XD5/wall_granite_cladding_b | 2 | 14.424 | 63.170% |
| nhatho | kit:slate | — | 1 | — | — |
| nhatho | kit:louvre | XD5/door_louvre_green_b | 1 | 23.877 | 0.000% |
| nhatho | kit:wood | XD5/wall_wood_planks_b | 1 | 10.662 | 0.000% |
| buudien | kit:stucco | XD5/wall_plaster_white_c | 5 | 9.066 | 56.178% |
| buudien | kit:flat | — | 9 | — | — |
| buudien | kit:glass | — | 2 | — | — |
| buudien | kit:brick | XD5/wall_brick_french_old | 1 | 5.994 | 0.000% |
| buudien | kit:slate | — | 2 | — | — |
| buudien | buudien:bd_arcsign | — | 1 | — | — |
| ga | kit:stucco | XD5/wall_plaster_white_c | 6 | 9.133 | 14.045% |
| ga | kit:glass | — | 1 | — | — |
| ga | kit:flat | — | 9 | — | — |
| ga | ga:ga_sign | — | 1 | — | — |
| ga | kit:slate | — | 1 | — | — |
| ga | kit:tileFR | XD5/roof_clay_interlock_b | 1 | 4.132 | 0.000% |
| chuahang | kit:stucco | XD5/wall_plaster_white_c | 24 | 19.822 | 23.484% |
| chuahang | kit:tileVN | XD5/roof_clay_flat_b | 665 | 23.822 | 100.000% |
| chuahang | kit:wood | XD5/wall_wood_planks_b | 9 | 20.828 | 21.694% |
| chuahang | chuahang:tileEnds | — | 14 | — | — |
| chuahang | chuahang:ridgeOrnaments | — | 1 | — | — |
| chuahang | chuahang:templeDetail | — | 1 | — | — |
| nhnn | nhnn:nn_ashlar | XD5/wall_granite_cladding_b | 5 | 14.092 | 89.328% |
| nhnn | kit:flat | — | 6 | — | — |
| nhnn | kit:glass | — | 2 | — | — |
| nhnn | kit:stucco | XD5/wall_plaster_white_c | 4 | 11.970 | 66.677% |
| nhnn | nhnn:nn_detail | — | 5 | — | — |
| nhahat | kit:stone | XD5/wall_granite_cladding_b | 2 | 1.681 | 0.000% |
| nhahat | kit:stucco | XD5/wall_plaster_white_c | 4 | 8.252 | 7.112% |
| nhahat | kit:wood | XD5/wall_wood_planks_b | 1 | 13.258 | 0.000% |
| nhahat | kit:flat | — | 9 | — | — |
| nhahat | kit:glass | — | 1 | — | — |
| nhahat | kit:cutout | — | 1 | — | — |
| nhahat | kit:slate | — | 1 | — | — |
| nhahat | nhahat:nh_portrait | — | 1 | — | — |
| nhahat | nhahat:nh_banners | — | 1 | — | — |

STATUS: PARTIAL: commits 1–4 verified mapping/conversion/shared library/worker v2; commit 5 decal deferred; commit 6 audit/boots done but absolute flag-off parity and Start barrier remain open; commit 7 report/docs/KNOWLEDGE done; full-stack T3 mask budget and DESIGN material breadth require owner follow-up
