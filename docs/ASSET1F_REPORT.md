**STATUS: NO-GO — vòng sửa cuối ASSET1F, 05/11/2026.** C3 đạt trong fixture CPU; C4 giảm lệch màu nhưng độ chói T1 ngày và cổng pop vẫn trượt. A1 chuyển backlog, không giao texture bytes. Không nới bất kỳ cổng nào.

Bản thực có trong BOX là snapshot `affed8d` (`base`), không có object/ref `8947b49c`/`rv/ASSET1`. Đường dẫn Windows `jobs-out/ASSET1/ASSET1_REPORT.md` và `jobs/ASSET1.md` đều không có trong cây hay `/work/attach` (chỉ có A5-in/ref). Đã đọc luật repo và các mục ASSET1 ở cuối KNOWLEDGE.md. Bảng reviewer dưới đây lấy từ yêu cầu và ghi chú host; không gọi chúng là baseline CPU. Các script/mask gốc, studio log và donor NPC full cũng không được gửi vào BOX.

Chỉ sửa `js/flowerbeds.js`, thêm `tests/asset1f_flower_colour.test.mjs`, báo cáo này và KNOWLEDGE.md. Không sửa Activities, Board host API v1, fishing/kite, album, mặt tiền, world, NPC generator, pin asset hoặc D1/D3. Không có GLB, audit, asset, node_modules hay tệp cấu hình bị cấm trong diff. A0, B2–B4, C1/C2/C5/C7, D1–D3, E4/E5 giữ nguyên phạm vi đã đạt; không tuyên bố đã chạy lại các cổng asset/GPU thiếu dữ liệu.

**F1 / C4 — thay đổi và giới hạn.** Màu canvas xa lấy trung bình RGB tuyến tính của texel near-card thật vượt alpha-test 0,32, rồi áp response đo riêng cho từng vòng hoa và tier. Lấy mẫu 85×128 phần canopy, không trộn thêm foliage vào mỗi texel trong suốt như base. Response được fit qua ánh sáng `daynight.js` và tone mapping `post.js` tại 10h/21h, giữ emissiveMap ban ngày cố định khi fit albedo đêm. Các vòng giữa/trong dùng bán kính 65/33 px theo vị trí các cụm gần (0,77 × 0,66/0,33 bán kính bồn). Canvas có cặp ô sáng/tối trong linear RGB để giữ biến thiên lá/hoa; clip và lượng tử hóa có sai số nên kiểm luminance sau render, không mặc định bằng nhau tuyệt đối.

Near cards vốn có normal hướng lên nhưng DoubleSide đảo normal mặt sau; sửa hai mặt nhận cùng normal tán. Cross-fade 48–60 m giữ smoothstep và discard bù nhau, thay dither 16 mức bằng interleaved gradient noise cố định theo pixel, không đồng hồ. Không tăng emissive: hoa/proxy vẫn 0,065; foliage/soil 0,015; đá 0,025. Giữ hình học, số batch, kích thước texture 256² và ngân sách 792/2.940 tam giác. Thử alpha blend nâng proxy tạo pop ở 60 m nên đã loại; không có biến thể đó trong commit.

| Trường hợp | Reviewer ASSET1: ΔE / Lxa:Lgần / step | CPU HD trước: ΔE / Lxa:Lgần / step | CPU HD sau: ΔE / Lxa:Lgần / step |
| --- | --- | --- | --- |
| T1 10h | 11,51 / 1,253 / 1,77 | 20,7484 / 1,380374 / 2,179499 | **1,0249 / 0,891359 / 2,061711** |
| T1 21h | 3,17 / 0,837 / 1,94 | 8,7583 / 0,996961 / 2,251497 | **1,2599 / 0,985885 / 1,954525** |
| T3 10h | 4,34 / 0,702 / 27,57 | 18,9822 / 1,458128 / 2,304456 | **1,4373 / 0,902134 / 2,240954** |
| T3 21h | 2,24 / 0,942 / 2,07 | 7,2422 / 1,083087 / 2,384679 | **1,1734 / 1,000625 / 2,199748** |

Độ chói 0,9–1,1 đạt ba trường hợp; T1 ngày 0,891359 trượt, T3 ngày sát cận dưới. Không suy rộng hiệu chỉnh một góc nhìn cho mọi bồn/kích thước/camera. Pop ≤2 chỉ đạt T1 đêm; **C4 vẫn NO-GO**. Không có ngưỡng ΔE gốc trong tệp được gửi nên báo số, không tự đặt cổng mới. Cần host đối chiếu strip thật với mặt tiền HD và mask gốc; BOX không xác nhận ngữ cảnh toàn phố/post AO/shadow GPU.

Fixture CPU: 1280×720, DPR1, không AA, bồn 14 m tại gốc, Perspective 50°, camera `(0,8,d)` nhìn target `(0, 0.24, 0)`; d=46…62 m bước 0,25 m, 65 ảnh/trường hợp. Ánh sáng game, cloud 0,4, fog game, tone mapping game; gọi `daynight.update(0, player, camera)` để đặt cả hướng nắng/trăng sau `dn.t` (chỉ setter giờ chưa đặt hướng đèn); không đèn phố cục bộ/khối nhà/AO, không đo hiệu năng. Mask chiếu vòng tròn nội thất r=5,6 m lên mặt y=0,24 và yêu cầu alpha>0; không lawn. ΔE2000 của RGB trung bình ở 46/62 m; luminance là trung bình Y tuyến tính từng pixel. `step` là max/median của mean absolute RGB difference giữa hai frame liên tiếp trên mask hợp lệ chung. Đơn vị kênh 8 bit, không phải thời gian khung.

| Trường hợp | max/median pixel trước | max/median pixel sau |
| --- | ---: | ---: |
| T1 10h | 9,1256 / 4,1870 | 8,4694 / 4,1080 |
| T1 21h | 1,9647 / 0,8726 | 3,3451 / 1,7115 |
| T3 10h | 8,1163 / 3,5220 | 8,5669 / 3,8229 |
| T3 21h | 1,5106 / 0,6335 | 2,9225 / 1,3285 |

Night lift tăng chênh pixel tuyệt đối vì hình ảnh sáng hơn; không che giấu bằng chỉ báo tỷ số. Metric phụ ΔE giữa màu trung bình từng frame cũng lưu đầy đủ: max/median sau là 4,335 / 4,218 / 3,409 / 5,013 theo thứ tự bảng. Không thay metric chính bằng metric dễ đạt hơn. Vì không có mã đo reviewer, hai bộ số không đồng nhất và kết quả CPU không thay nghiệm thu host.

**F2 / C3 — không sửa mask để tránh lỗi.** Không có mask gốc để kết luận nó có lawn. Fixture riêng không hề chứa lawn vẫn cho **61,3117%** T0/T1 đêm (reviewer 57,51%). Bởi vậy không bỏ pixel lá tối khỏi mẫu. Chỉ nâng albedo lá/hoa theo NIGHT_U: lá cộng 0,18 vào G tuyến tính; cánh hoa cộng 0,18 đều ba kênh (giữ thứ tự kênh, giảm bão hòa), không emissive. Ground palette hoa và hedge nhận lift; đất bồn cây, bụi bồn cây và đá không nhận. Proxy nhận response đêm đã đo, đồng bộ cả khi camera đứng yên.

| Mẫu | Reviewer trước | CPU HD trước | CPU HD sau | Cổng |
| --- | ---: | ---: | ---: | --- |
| T0 đêm | ≈57,5% | 61,3117% | **2,0107%** | ≤5%, đạt CPU |
| T1 đêm | ≈57,5% | 61,3117% | **2,0107%** | ≤5%, đạt CPU |
| T1 ngày | 1,60% | 1,1766% | **1,0810%** | ≤5%, đạt CPU |
| T3 ngày/đêm, tham khảo | — | 3,7893% / 58,0410% | 3,7336% / 6,2469% | không phải cổng F2 |

Camera gần `(0,6,12)`, cùng mask nội thất. Soil-like: ΔE2000≤10 tới màu trung bình của texture soil thật, render Lambert dưới cùng đèn/exposure; gate phần trăm vẫn ≤5%. Tolerance phân loại màu của script reviewer không có trong đầu vào; số CPU này là phép đo độc lập có định nghĩa công khai, không tuyên bố đã sửa hay giữ nguyên mã metric gốc. Các lượt 960×540 trước sửa fixture chỉ là thử nghiệm, không dùng nghiệm thu hướng đèn thật.

**F3 / A1 — BACKLOG, không giao bytes.** Snapshot đã có connected-component <8 px + guard màu da ASSET1; không nới saturation và không thử suy ra donor gốc từ texture đã tô. Thiếu full source A2/A2F, blob A2F, MANIFEST ASSET1, sharp và log studio nên không thể kiểm zero peach mới trong cloth diff mask hay strict teal=0, cũng không thể chạy 13/13. Kết quả bộ 13 hiện tại **7 đạt, 1 lỗi MODULE_NOT_FOUND sharp, 5 skip thiếu outputs**. Trước trên host: strict teal 0 nhưng visual còn teal/peach; sau BOX: **không có texture mới**, mọi hash đầu vào giữ nguyên; teal/peach sau không đo được. Generator cũng giữ nguyên để không phát hành recipe chưa được kiểm.

Rút A1 khỏi giao hàng: `/work/evidence/asset1f/a1-withdrawal.json` liệt kê trạng thái DO_NOT_SHIP và thao tác host phải làm: bỏ 32 replacement l2 ASSET1-A1 khỏi MANIFEST ngoài repo, khôi phục A2F theo `replaces_sha256`; giữ các output khác. Không có các tệp đó trong BOX để hoàn tác trực tiếp, không ghi rằng đã khôi phục chúng. **404 studio chưa xác định** do log gốc không có; không đoán là favicon. Log game hiện tại không lỗi request không chứng minh nguyên nhân 404 lịch sử.

**F4.** Đã kiểm 138 tệp/23 stem trong `assets/uikit/art`: không có breakfast/bowl/bánh đa/stamp đóng khung tròn. Breakfast hiện dùng SVG bowl, sáu tem còn lại dùng CDE WebP. Điều kiện “nếu base có khung tròn” không thỏa trên snapshot này, nên giữ B2 (3/3 test album vẫn đạt); không tạo art mới. Biển shipping trên rào đã có `bcSign(..., '#000000', '#ffffff', 50)` trong base. Màu nguồn có tương phản 21:1, không thể làm nền tối hơn; số render host giữ **3,50/3,55:1 đêm**, dưới 4,5, ngày **11,12/11,43**. Không báo số nguồn 21:1 thay cho render. Không sửa world/material ngoài phạm vi; shipping cần WORLD1 nếu vẫn yêu cầu 4,5 ban đêm. ATM/hospital chuyển WORLD1, A2/A3/E1–E3 giữ backlog.

**Kiểm chứng và giao nhận.** `node --test --test-reporter=tap` trên A5, hồi quy màu mới, ASSET1 stamps/brand/facade, activity input/overlay, Board math, chess clock, fishing state/kite hook: **63/63 đạt, 0 skip**. Test màu kiểm linear-vs-sRGB, alpha-test 81/82, không tint từ texel ẩn, tier/dusk, giữ nguồn và emissive. `node tools/ci_brand_grep.mjs`: **0 hit, 0 stale**, giữ 76 exemption base. Không cài dependency, không chạy full suite cần server packages.

Game smoke base lite ngày bằng `/opt/box/game-shot.mjs`: vào game, **0 pageerror, 0 console error, 0 JS/GLB/request lỗi**. Smoke cuối lite đêm cũng **đạt**, đã vào game với **0 pageerror, 0 console error, 0 JS/GLB/request lỗi**, ảnh không trống. Smoke dùng cùng shader trước lần chỉnh hệ số số học cuối; hệ số cuối đã chạy trong strip HD và 63 test. SwiftShader chỉ kiểm chức năng. Không có số FPS/khung/draw-call dùng làm kết luận perf.

Bằng chứng chính ngoài repo: `/work/evidence/asset1f/README.md`, `comparison.json`, `hd-base/`, `final-hd/`, `calibration-albedo.json`, `card-means.json`, `hd-strip.mjs`, `fixture.mjs`, các TAP/log và `a1-withdrawal.json`; smoke tại `/work/evidence/shots/`. Các thử nghiệm đã loại được đánh dấu trong README. Hai thư mục `superseded-hd-base`/`superseded-final-hd` thiếu bước đặt hướng đèn nên không dùng nghiệm thu; bảng này dùng lượt chạy lại đã sửa. Raw JSON gzip; không có model/ảnh nguồn được chép vào patch. Báo cáo và KNOWLEDGE.md cùng commit; không push. Host làm xác nhận GPU sau vòng này, C4 pop và A1 vẫn là lý do không nghiệm thu toàn ASSET1F.
