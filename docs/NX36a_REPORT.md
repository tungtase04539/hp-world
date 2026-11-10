# NX36a — sửa oracle A9 cho vị trí và chi phí cây

Ngày 2026-11-10. BASE bất biến trong hộp: `0cdd5baab26ed2b384872b652c173348899d8c78` (root commit). Snapshot bàn giao ghi noibo `e4c879d0ad228b06f1457d9b1ac87cbc9ef6a9b0`; gói dữ kiện được chụp ở `463b212f5bc91895c3710e77c5081f0ad416c148`. Các hash đầu vào liên quan khớp BASE trong hộp; không có các ancestor lịch sử để tự replay E3bF. Mọi bằng chứng của lượt nằm ở `/work/evidence/nx36a/`.

A9 nay dùng `assertTreeContract` thuần, đồng bộ, không sở hữu API game. Checker so sánh multiset chính xác của site `(x,z,r)` và record `(x,z,sp,kit)` với proof lịch sử cộng đúng một thay thế đã duyệt. Nó giữ số lần xuất hiện, kiểm số hữu hạn, bán kính dương, mapping loài/kit và chi phí indexed geometry thực. Không ghim hash mới của toàn bộ danh sách live. Chi phí đối chứng dùng `BASE_TRIS[record.kit]` trên chính các record live giữ lại, với trần gốc `1.05`.

## Đầu vào và proof lịch sử

`MANIFEST.json` được kiểm cả số byte và SHA-256 cho đủ ba tệp; tất cả đạt, lưu `manifest-check.json`:

| Tệp | Byte | SHA-256 |
| --- | ---: | --- |
| a9_history.json | 983518 | e69cc8e41f07c435766fc675706616a98ae19fef8c66a151ac4ca42618771e96 |
| facts.json | 5244 | e83786fb350de6ddfbee6e86aa4383d1c88217447db40e3272c9926d9e74fb57 |
| README.md | 329 | b9d8866c685eb24fa149cbc1174878ea79c53bdd264016887716bc88007911bb |

Fixture bền vững chỉ giữ site và identity cần thiết từ lịch sử; proof riêng vẫn kiểm 7474 site, 7440 record và hai hash gốc:

- Site: `7a61c3a638092e06bf8064c923a20585ab4d9847e9fd5682b0ae696c74a0dfc1`.
- Record: `5b4d3cab2ffcfcdf1de218a27b6f985321f77068f8bc0a5b1148ddfd55d26fc3`.
- Tổng lịch sử với `BASE_TRIS` nguyên trạng: **3905718**. Literal này chỉ áp dụng proof lịch sử.

## Thay thế duy nhất được phép

`tests/fixtures/nx36a/approved-change.json` ghi đầy đủ số không làm tròn, source `ade204bedaaea8790917a6f375a5a8a31c52f6b3` (E3bF), merge `9f3b0e41c`, historical ref `baabfb66e` và các ref buildings đối chứng `65db3bab4`/`baabfb66e`.

| | Gỡ | Thêm |
| --- | --- | --- |
| x | 646.3276606457684 | 646.9852443834743 |
| z | -252.34487403028322 | -251.88926056702223 |
| r | 0.5 | 0.5 |
| sp | 1 | 2 |
| kit | 2 | 4 |
| full theo dữ kiện | 0.97 | 0.9874380144989119 |

Theo provenance đính kèm, thay `buildings_real` bằng bản trước E3bF phục hồi cả hai hash/tổng cũ; đảo riêng claims E3c1 không đổi kết quả. Đây là dữ kiện đã cung cấp, không tuyên bố đã checkout các ancestor thiếu trong hộp. Identity live kiểm x/z/sp/kit; `full` vẫn chịu sàn `CROWN[sp][0]` thật của A9.

## Live, tất định và mutation

Live có **7474 site / 7440 record**, đối chứng old-kit **3905616**, indexed triangles T1 **4085460**, tăng khoảng **4,605%**, dưới trần **4100896.8000000003**. Khác biệt đối chứng lịch sử là `BASE_TRIS[4]-BASE_TRIS[2] = 540-642 = -102`; không chuyển tăng chi phí vào fixture.

Hai process độc lập, mỗi process dựng hai module cây mới, cho site, toàn bộ record/thuộc tính và kit cost giống nhau chính xác. Hai capture `selector-live-first.json.gz`/`selector-live-second.json.gz` có cùng SHA-256 giải nén `410c44a7791aabb9eec338ebac9bd33b4143e530ce620aeb11a2588c986f556f` (5.370.315 B mỗi bản); `selector-captures.json` và `live-summary.json` giữ số liệu, tách khỏi proof fixture lịch sử. Mỗi module kiểm trunk grid trống trước khi trồng; sau dựng kiểm mọi final root. Hash live chỉ in chẩn đoán/tất định: site `131e0f5e2a6e6a6c47a4c08555d9a513ed1cf958564e2798723955e48cd39ab2`, record `0b217b4878852b96e5901406ff1ac68ccab088e2af62fd567c4849f0fa08b719`; chúng không được dùng làm golden.

24/24 ca NX36a đạt ở lượt green đầu (`scope-green.log`), không skip/TODO mới. Mutation dùng records và geometry costs capture từ production A9, cùng implementation checker: gỡ site/root, dời root, dời site sát cây được duyệt với sai khác `1e-10`, đổi species/kit hợp lệ nhưng chưa duyệt, mapping sai, đổi variant, thay cây sang nơi khác giữ cả hai số đếm, duplicate giữ số đếm/duplicate thêm, lệch radius, NaN/Infinity ở tọa độ/radius/full/shape và cost. Tất cả bị từ chối đúng invariant. Reorder multiset và thay thế đã duyệt được nhận, đầu vào đóng băng không bị sửa. Biên nguyên **4100896** được nhận; **4100897 = floor(counterfactual*1.05)+1** bị từ chối.

Provides được chứng minh bằng ca **`Provides: assertTreeContract export and real A9 invocation are enforced`**: kiểm regex `^export function assertTreeContract\b` với cờ `m`, import/gọi checker và wrapper runtime gọi implementation gốc trên input production trước khi ném sentinel. A9 thật phải trượt tại sentinel; thiếu lời gọi checker sẽ làm ca này trượt.

## Các cổng bảo vệ giữ lại

Không sửa `js/trees.js`, `js/gfx/**`, dữ liệu map/buildings/hero, generator, vendor hay asset. `preserved-gates.json` đối chiếu các phần test không đổi với BASE; `read-only-inputs.json` xác nhận đầu vào production liên quan không đổi và khớp dữ kiện.

- Chín vòng J5 giữ nguyên `<40 m`: 320=2, 062=15, 183=6, 217=3, 218=13, 220=23, 322=21, 547=15, 549=15.
- Giữ finite attributes/coordinates, radius, clearance qua production placement thật, mapping loài/kit, T1 từng kit ≥60% cụm T3, T0 parity, trần 21 kit và `BASE_TRIS`.
- Giữ `full>=CROWN[sp][0]`, trunkNear cho mọi root và semantics biên nghiêm ngặt/âm/grid.
- Giữ atlas POT 1024×512/2048×1024, 24 ô, packing/UV padding, tint/highlight, upload/release, context restore và chọn alpha theo MSAA thật.
- Giữ nguyên code/threshold raster: 63 góc mỗi T1/T3, canopy ≥70% và chín palette đúng luminance/hue/highlight. Đã thực thi đạt; không phải assertion vô điều kiện. SwiftShader chỉ là bằng chứng chức năng, không đo GPU/FPS.

## Lệnh và kết quả

BASE replay chỉ có 43 Git blob cần cho import closure (5.764.565 B), regression mới, không copy cây repo/assets/node_modules; mọi production import nằm trong snapshot. `base-case/snapshot.json` ghi blob/hash; không sửa root commit. Helper/fixture mới chỉ được đọc sau assertion hành vi, nên thiếu helper không tạo red giả.

| Lệnh (cwd được ghi trong từng `*-result.json`) | Exit | Bằng chứng |
| --- | ---: | --- |
| `timeout 300s node --test --test-concurrency=1 tests/nx36a_tree_scope.test.mjs` tại BASE snapshot | 1, mong đợi | `base-case/red.tap`, `red-result.json`; A9:93 sai site hash lịch sử |
| Cùng lệnh tại candidate | 0 | `scope-green.log`, 24 pass |
| `timeout 300s node --test --test-concurrency=1 --test-name-pattern='^(?!raster canopy)' tests/a9_trees.test.mjs` | 0 | `a9-cpu.log`, 11 pass, gồm raster ngoài dự kiến |
| `timeout 180s node /work/attach/primer/test_select.mjs --base 0cdd5baab26ed2b384872b652c173348899d8c78 --json --no-cache` | 0 | `selector-preflight.log`: 22/1246, `full=false` |
| `timeout 3600s node /work/attach/primer/test_select.mjs --base 0cdd5baab26ed2b384872b652c173348899d8c78 --run --no-cache --concurrency 1` | 1 | `selector-run.log`, dòng nguyên văn bên dưới |

Selector kết thúc với dòng nguyên văn:

```text
TEST_SELECT pass=228 fail=15 files=22 ms=672238 skip=14
```

Exit **1**, chọn 22/1246, `full=false`; `selector-run-result.json` lưu command/cwd/exit. Cả 15 lỗi thuộc bốn tệp đã được đối chiếu bằng BASE Git blobs bất biến, không refresh golden:

| Nhóm lỗi | Candidate / BASE | Bằng chứng đối chứng |
| --- | --- | --- |
| E10 census: `tests/npc5/nk1b.test.mjs: host path` | 1 / 1 | `base-e10.log`, exit 1; chỉ copy các `.mjs` BASE mà census đọc, dùng index BASE riêng và Git objects đọc-only |
| G3a/G3c và NX21: predictor bị clip ngoài stage 390×844; các ca positive/source-export/matrix phụ thuộc trượt theo | 14 / 14 | `base-nx21.log`, exit 1; 828 blob/20.467.799 B theo production `offGraph` + `sourceClosure`, không asset/dependency/full repo copy |

`selected-failure-comparison.json` xác nhận tên và multiplicity của cả 15 lỗi trùng nhau; chuỗi nguyên nhân NX21 xuất hiện 20 lần ở mỗi log (gồm phần runner lặp lỗi). Không sửa tệp ngoài scope. BASE E10: 2 pass/1 fail; BASE NX21: 37 pass/14 fail, 0 skip/TODO. Các replay dùng command/cwd/timeout hữu hạn trong `base-e10-result.json` và `base-nx21-result.json`.

14 skip được giữ nguyên ở các tệp khác: ring thiếu đầu vào local, Pages thiếu storage Git pins/deploy inputs và các ca ảnh Python thiếu Pillow. Optional raster A9 **không skip**; mỗi T1/T3 đều đạt 63 góc canopy và chín palette. Không thêm skip/TODO vào test NX36a.

Syntax ba JS, đủ 10 REQUIRES/1 Provides bằng JavaScript RegExp multiline, changed-file brand scan dùng export `brandHits` và WRITE allowlist đạt; bằng chứng `syntax.json`, `requires-provides.json`, `brand-scan.json`, `write-allowlist.json`. Không chạy full suite. Không có world/render edit nên diag không áp dụng.

## Giới hạn và bàn giao

**Sai lệch quy trình browser:** lệnh A9 negative-lookahead được giao vẫn thực thi raster trong Node v24.21.0 của hộp, mở một Chromium trước selector. Log `a9-cpu.log` giữ nguyên 11 pass, gồm T1/T3 raster. Lượt selector cần chạy raster có sẵn theo yêu cầu; vì vậy không thể chứng nhận đúng MỘT Chromium toàn lượt. Không đổi code raster, không giả môi trường thiếu browser để bỏ gate. Census cuối: **2 launch Chromium** tổng lượt: PID 1762 ở lệnh lọc A9, PID 2847 trong selector; mỗi phiên đóng xong trước phiên sau. `browser-census.json` và `selector-browser-census.json` ghi kết quả. Đây là mục FAIL không thể đảo ngược của lượt này và chặn STATUS GO.

Commit test/helper/fixture: `6936c4c`; báo cáo và rà soát cuối được commit tiếp theo. Self-review từng acceptance ở `/work/evidence/nx36a/self_review.md`; các lỗi selector đã phân loại trên BASE, chỉ cổng đúng một Chromium còn FAIL. Không push/deploy, không tải/cài phụ thuộc, không gọi tác tử con. Các subprocess mới trong regression có cwd rõ và timeout 240000 ms; các lệnh evidence có cwd/timeout hữu hạn.

## NX36a (2026-11-10) — đề xuất nối KNOWLEDGE.md khi tích hợp

A9 tách proof lịch sử (hai digest gốc, 7474/7440, 3905718) khỏi live contract. So multiset exact site/identity với một replacement E3bF có provenance; mọi delta khác trượt kể cả giữ số đếm. Live old-kit baseline phải cộng `BASE_TRIS[kit]` trên chính records giữ lại, indexed geometry thật chịu trần 1.05. NX36a mutation/determinism gọi cùng checker A9; ca Provides có witness runtime. Không dùng hash live làm golden mới. Trên Node của hộp, negative-lookahead dùng trong lệnh test đã không loại raster; nên kiểm census browser từ log, đừng suy số launch từ ý định lệnh.

STATUS: PARTIAL: mã và kiểm thử đạt; lượt này mở 2 Chromium thay vì đúng 1 phiên do selector sở hữu
