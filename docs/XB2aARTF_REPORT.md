# XB2aARTF — báo cáo vòng sửa

STATUS hiện tại là **NO-GO**: F1 chưa qua cost gate và F2 còn hai test AO1 đỏ. Đây là vòng sửa duy nhất; không nới budget, assertion hoặc ngưỡng ΔE để đổi trạng thái.

## Phạm vi và nguồn baseline

Bắt đầu 2026-11-09 03:31:46 UTC; hạn dừng 08:01:46 UTC. Snapshot hộp `dfef9f0`, tag `base0` được tạo đầu lượt. `/work/base0` chỉ dùng kiểm red test/snapshot ART; mọi số baseline noibo lấy từ `docs/XB2aART_REPORT.md`, lưu riêng ở `original-noibo-baseline.json` và `original-noibo-failures.json` trong evidence. Không suy lịch sử noibo từ snapshot một commit.

Đã đọc primer đầu lượt. Spec gốc `phaseD/jobs/XB2aART.md` không có trong repo hay attachment; dùng task sửa cùng phạm vi kit/tool/test của kết quả đã bàn giao. Không sửa runtime/cache/worker/budget, material catalogue, dependency, asset hoặc cấu hình cấm; không cài gói, push hay gọi agent con. Evidence nằm ở `/work/evidence/xb2aartf/`; JSON lớn được gzip. SwiftShader chỉ dùng kiểm chức năng/hình học, không kết luận hiệu năng GPU.

## F1 — pool và hình học xa

Đã gộp component/roof/crown theo pool/kind có sẵn. Hoãn pack bank card tới toàn cell (`pack:false` khi gộp trong building) để không nhân bank do gộp cục bộ. Mái đồng phẳng dùng cùng envelope, bỏ underside không cần ở LOD xa; explicit roof pin LOD1 vẫn giữ đỉnh gốc. LOD2 chia sẻ vertex/index mái thay vì sao chép theo tam giác. Gallery/lan can/cornice giữ slab và cột biên; những hàng ở tầng trệt vẫn clip theo surveyed envelope. Không bỏ wing/tower/storey/pavilion/crown/hall/stupa.

Test mới `gfx_xb2aartf_lods.test.mjs` bảo vệ pool duy nhất, silhouette và cửa sáng canonical; test family/LOD gần nhất 28/28 đạt. Toàn cảnh T3 cuối: **exit 2**, 427 calls / 806162 tris / 186342117 bytes; LOD1 max calls 335, max tris 110066; LOD2 max tris 446112. Noibo tương ứng LOD1 327/86142, LOD2 445337, bytes 200841880. Bytes và LOD2 đạt relative gate, LOD1 chưa đạt. Trần tuyệt đối calls 227,5 vẫn giữ nguyên; noibo cũ cũng vượt với 416 calls. Không coi cải thiện tương đối là CLI PASS.

Các profile còn lại/core-caps đang hoàn tất; kết quả cuối sẽ được chèn bên dưới.

## F2 — pin chủ sở hữu và regression

- XB8b1: wrapper evidence `xb8-repin.mjs` gọi đúng `tools/gfx/cityx_build.mjs::buildCityxGfx({rows:[rows[i]],buildGeometry:true})`, SHA256 `JSON.stringify(result.geometry)` cho ba record gốc, rồi thay riêng mảng `expected`. Không sửa fixture input, body test hoặc assertion. `gfx_xb8b1_contract` + freshness cuối đạt 15/15.
- XB3R: đang chạy generator chuẩn `material_budget.mjs --selection used --residency reduced --types .../typing/types_core.json.gz --out content/gfx --evidence .../residency --index-cache .../kit-use-cache --jobs 1`. `--check` chỉ chạy sau khi cache hoàn tất; lượt check khởi động sớm đã dừng, không tính là kết quả cuối.
- AO1: chạy lại owner `bake_kit_ao.mjs --sample-three --workers 1 --out .../ao-final.js` sau plan/card mới vẫn exit 1 `Stale upstream kitGeometry`. Hai test AO1 giữ nguyên, 5 pass / 2 fail. `ao-closure-diagnosis.json` chứng minh static hash plan đúng `95dbd29943bf8cd00d95af89290430f4f5ba0a23464a54bf3a44b05f85323457`, nhưng owner AO tính cả 6 dependency qua dynamic import (trong đó residency), nên SHA khác. Sau đó parser `JSON.parse(export default ...)` cũng không đọc được `await expandCardCatalog(...)`. Sinh lại dữ liệu đơn thuần không sửa được hai lỗi tương thích này. Không sửa generator ngoài phạm vi, hand-pin hay yếu assertion; cần owner AO cập nhật closure/parser rồi rebake. `ao_sample_data.js` và `gfx_ao1a_bake.test.mjs` không đổi.

Root suite cuối và diff tên test với 12 failure noibo được ghi khi hoàn tất. Health native T3 chạy riêng: PASS, first 0 hit/3 miss, reload 3 hit/0 miss, 216214 cache bytes, packetsExact=true, 0 timeout/cache/page/console/HTTP lỗi. Raw `health-native-T3/health.json`. Health world T3 là lane riêng, chưa được thay bằng kết quả native này.

## F3 — mái tower_corner

Mặt mái chiếu top đã phủ footprint; lỗ sky nhìn từ phố do normal mặt đầu hồi/rìa mái quay vào trong khi street frame có winding âm. Sửa dấu normal theo diện tích polygon local. Fixture `villa_tower` dùng cross_gable; test kiểm cả hip và cross_gable, lấy mẫu 0,025 m và dung sai lỗ ≤0,05 m ở T3/T2/T2M/T1, đồng thời kiểm mặt đầu hồi hướng ra phố.

Hai test mới đạt 2/2; trên snapshot ART, test normal đỏ đúng lỗi (coverage đã xanh). Ảnh `visual-start/villa_tower.png`, `visual-roof/villa_tower.png`, `visual-final/villa_tower.png` được xem trực tiếp; lỗ sky đã đóng. Final visual 0 page/console/request lỗi.

## F4 — highrise card và ΔE

Metadata vật liệu highrise LOD1 nay lấy assembly có shell để dùng phép cắt coplanar/occlusion giống LOD0. Giữ material kính góc từ `glassMat` và dải parapet của path hiện có. Không thay sample, camera, material row hoặc ngưỡng. Fixture gốc RB5464 (`rb:53573:1177:3342`), crown frame, corner solid. Bake cuối 12 cards, PNG/KTX2 deterministic. Raw `highrise-bake-final/`, `highrise-baked-final/probe.json`; lệnh tái lập `bake-highrise-final.mjs`.

Near ΔE2000 dưới đây dùng ba góc 0°/30°/60°, ngày/đêm/ướt. T3 ngưỡng relative `max(3, base+0,5)` bằng 3 cho cả chín dòng. T2/T2M là các dòng trước đã bị cắt, nay báo absolute gate 3 vì báo cáo cũ không có baseline của chúng.

| Profile | Điều kiện | 0° | 30° | 60° |
| --- | --- | ---: | ---: | ---: |
| T3 | day | 2.859253 | 3.135883 | 1.192241 |
| T3 | night | 2.781317 | 2.702322 | 1.288603 |
| T3 | wet | 2.631734 | 2.911031 | 1.094141 |
| T2 | day | 2.895285 | 3.174775 | 1.433875 |
| T2 | night | 2.804120 | 2.689561 | 1.333948 |
| T2 | wet | 2.693206 | 2.822813 | 1.198815 |
| T2M | day | 3.385919 | 4.074260 | 2.527231 |
| T2M | night | 3.041166 | 3.362459 | 2.071019 |
| T2M | wet | 3.005604 | 3.530593 | 2.167473 |

F4 **chưa đạt**: T3 1/9 near fail (trước 5/9), T2 1/9, T2M 6/9. Far rows được giữ nguyên trong raw, không tính nhầm thành gate near. Không nhận overall probe PASS.

## F5 — art và test mới

Added floor lùi 1,05 m (giữ mặt kính ≥1 m), paint tối trên row hiện có, mép mái phẳng riêng. Mái chùa dùng profile đơn điệu/ridge thẳng, skirt cách lớp trước thickness+0,05 m; hall có bay columns, yard depth 4 m, axis chỉ anchor invisible, stupa 4/6/8 cạnh có corbel rõ từng tầng 3/5/7. Frame crown đúng một tầng mở 3,6 m và mullions; fins rộng 0,55 m, sâu 0,9 m, cao 4–8 m; rooftop bar gồm deck thấp/glass box/canopy; slope đặt cạnh cao về phố. Civic segmental nâng trên max host roof 0,05 m và thêm collar, corner pavilion rộng 1,5 bay.

`gfx_xb2aartf_art.test.mjs`: **5/5 pass**, chính 5 test này đều đỏ trên snapshot ART. Crown test dùng perspective camera phố khoảng 110 m, 320 px, FOV60°, 3 seed × 10 cặp, IoU≤0,95; không chỉ dựa raster 0,1 m/px. Cùng F3: 7/7 pass, 0 skip/todo. Đã xem ảnh final của shop/civic/temple/crowns; điều kiện token/unpublished khiến added floor và pavilion chưa đọc rõ như mong muốn trên ảnh. Không dùng hình chẩn đoán này để tuyên bố art đã được duyệt đầy đủ.

## Chuỗi sinh và gate giữ nguyên

Plan → catalogue → building hashes sinh bằng owner tools. Hai lần chạy cho cùng byte; `generator-determinism.json` giữ SHA/kích thước. Catalogue vẫn unpublished; planner exit2 vì minimum density vượt resident budget kế thừa, không giảm density/nới memory cap. Night cuối **2 × 240000 so sánh, 0 state/colour/curtain/RGB mismatch**; raw `visual-final/visual.json`. Freshness test giữ chống stale plan, fallback trước fetch, stale bake refusal và cache signature.

Generated/pinned files dự kiến commit cuối duy nhất: `js/gfx/kits/plan_core_data.js`, `js/gfx/kits/cards_data.js`, `tests/fixtures/gfx_xb2a/building_hashes.json`, `content/gfx/material_residency.json` nếu generator hoàn tất, và chỉ mảng PINNED DATA trong `tests/gfx_xb8b1_contract.test.mjs`. Không đổi hai test AO1/XB3R.

F6 chưa chạy; sẽ chỉ dùng tối đa 2 boots game-shot nếu thời gian sau F1/F2 cho phép.

STATUS: NO-GO: F1 cost và F2 AO1 chưa đạt; các phép đo cuối còn đang hoàn tất
