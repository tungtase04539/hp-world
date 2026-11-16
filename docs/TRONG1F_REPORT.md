# TRONG1F — trống R1, S9 và Đánh trống

Ngày 17/11/2026. Nhánh `mac/TRONG1F`, commit production đã đo cuối `2171cd44b`. Bằng chứng E: `/Users/macstudio/hp-world-work/jobs-out/TRONG1F`.

Đã sửa màu riêng R1/S9, nét mặt da và đầu gông T2/T3, giảm emission đêm, chống chồng nốt ở điện thoại, trả phím khi xem kết quả và sửa phạm vi Chơi lại. T1 giữ 8.740 tam giác khu trường, tổng LM T1 141.317/142.000 và sáu campus calls. Bảy trong chín vùng màu ban ngày T3 đạt ΔE2000 ≤ 8; giá trống và vòng trắng còn vượt do ánh sáng gián tiếp hiện hữu. Sai số dùi đạt dưới 5 cm ở N086; N081 và độ phân giải N073 có giới hạn nêu dưới đây.

## Nền mã và phạm vi

Đã chạy trước tiên `git merge --no-ff fix/TRONG1`. Ref cục bộ này vẫn trỏ vào `5e0a5302f`, nên Git báo đã cập nhật dù chưa có mã TRONG1. Báo cáo TRONG1 đính kèm ghi commit mã đã kiểm chứng `9e71aa1c68eb1e18671e83e064cdb55c15aeb4dc`; object đó có sẵn cục bộ. Đã gộp đúng commit ấy vào nền ghim `44a87f44ec6d8dddcf272627ed22a94c82993531`, tạo merge commit `2a586951e`. Conflict duy nhất là phần nối KNOWLEDGE; giữ nguyên byte của nền và cả hai phần kiến thức. Không lấy ref noibo cũ làm nền và không tải mã qua mạng.

Đã đọc `CLAUDE.md`, KNOWLEDGE, spec TRONG1 qua MAC_ATTACH, báo cáo/owner TRONG1, survey, canvas và TEXT_RULE. Các điểm triển khai được soát tại `js/lm/thptnq_r1.js:13`, `js/lm/thptnq_detail.js:320`, `js/lm/thptnq_r1_pose.js:24`, `js/nq/world/drum.js:67` và `js/nq/world/drum_ui.js:21`.

Các sửa của vòng F chỉ nằm trong các module R1/detail/pose, hai module runtime/UI trống, kiểm thử/pin được giao, `tools/qa/trong1/**`, KNOWLEDGE và báo cáo này. Mã TRONG1 được gộp trước đó bổ sung campus/audio/task/install/content theo WRITE_SET gốc. Không sửa plan, shared, server, assets, ASSETS_SHA, Board host API v1, các tab Activities hay tách giữ câu cá/diều. Không push, deploy hoặc release; không Meshy, cài đặt hay fetch mạng. Trình duyệt chỉ truy cập localhost, chạy headless dưới `node tools/qa/gpulock.mjs run -- …`, ANGLE Metal trên Apple M5 Ultra.

## Hình học, vật liệu và ngân sách

Đã kiểm normals thực trước khi nâng màu, không suy từ ảnh tối. Thân, hai mặt, gông và riser hướng ra ngoài; không có normal ngược mặt hình học. Trước sửa, dot nhỏ nhất R1 khoảng 0,967; sau sửa đầu gông là 0,96335; S9 xấp xỉ 1. Hai bucket `flat` và `sign_thptnq` giữ normals theo đỉnh, `flatShading=false`. `qa/normals-before.json`, `qa/normals-final.json` và `qa/material-probe.json` lưu số đo. Không đổi đèn toàn cục.

Màu diffuse riêng: thân `#EC0A1C`, giá `#FF4B57`, riser S9 `#EE6557`, tread T2/T3 `#D62C2C`; tất cả kênh linear ≤ 1. T0/T1 giữ tread `#542D29` để bù đường vẽ không shadow map như game. Tread và riser có đáp ứng đèn khác nhau nên dùng hai màu thay vì cùng một màu đỏ. Da dùng nâu sáng hơn, sợi radial và các cung mòn đồng tâm tăng nhẹ tương phản; quadrant vẫn quay bốn lần, không gradient hoặc ảnh mẫu. Nét scroll tương đương 1,5 cm. Gông T2/T3 có đầu sừng lộ rõ, đỉnh 1,09 m, thêm đúng 16 tam giác; vùng tiếp xúc thân/gông vẫn trong ±1 cm.

Dải granite T2/T3 dùng hai sắc speckle thủ tục `#E5E5E5`/`#FAFAFA` trên nền trắng trong ô atlas mới `s9Granite` ở `[.83,1.94,.15,.03]`. Các polygon đã chia sẵn được chuyển sang bucket sign hiện hữu, không thêm lần chia hoặc draw call. T0/T1 giữ topology. Hash paint-op của 34 ô atlas có trước TRONG1 vẫn bằng `12099b244d33ae77b97064f15951d89b3675e89c91101b1cd7fddc9503e75c83`; chỉ loại hai ô trống và ô granite mới khi so hash. Painter W1024 đo trên GPU context thật: median 0,10 ms, p95 0,20 ms, max 0,20 ms, dưới 3 ms.

| Tier | Campus trước vòng F → sau | R1 trước → sau | S9 rail | Campus calls |
|---|---:|---:|---:|---:|
| T0 | 8.686 → 8.686 | 164 → 164 | 64 | 6 → 6 |
| T1 | 8.740 → 8.740 | 218 → 218 | 64 | 6 → 6 |
| T2 | 19.038 → 19.054 | 702 → 718 | 830 | 6 → 6 |
| T3 | 19.374 → 19.390 | 1.038 → 1.054 | 830 | 6 → 6 |

T1 ≤ 8.900, T3 ≤ 25.000. Global ledger T1: modules 140.755 + flames 562 = **141.317 ≤ 142.000**; T3: 318.243 + 1.056 = 319.299 ≤ 340.000. HVT 58.326 được báo riêng đúng hợp đồng. Dùi runtime giữ hình học/call của TRONG1, một call khi hiện; không cộng vào sáu call campus. Các audit invalid/badNormals/degenerate/duplicates/outside đều 0, overlap `[]`, routes đạt; hash S2/S8 bằng trước vòng F. Bằng chứng: `qa/functional-final-{plain,preload}.log`, `qa/geometry-{before,after}-data.json`.

## Đối chiếu màu ban ngày và đêm

`owner/do_mau.json` giữ sáu tọa độ đo gốc và thêm ba vùng S9 trên T3. Đo median sRGB từ PNG render không chỉnh pixel, chuyển Lab D65 rồi CIEDE2000, cùng camera trước/sau. Số trước vòng F được render lại từ mã TRONG1; khác nhẹ số 18,6/25,1/18,2/31,6 trong JPEG báo cáo cũ do lần đọc ảnh mới. Không dùng pixel ảnh làm texture hoặc nội dung phát hành. T1 có ảnh đối chiếu riêng, giữ các mảng màu vertex thô của LOD hiện hữu, không có phép chia dải granite hoặc speckle T2/T3; bảng màu không chứng nhận mọi điểm T1 bằng với T3.

Fixture cuối bật PCFShadowMap ở T2/T3 và tắt ở T0/T1 theo `js/main.js:129`, dùng settings/đèn/tone mapping hiện hữu. Đã phát hiện và sửa thiếu sót shadow map của fixture cũ trước khi chốt số; chụp lại cả trước/sau. Ảnh không bóng giữ riêng ở `evidence/no-shadow/`, không dùng làm số cuối. Bóng trần S9 có thật ở ảnh cuối; probe ghi normal tread `[0,1,0]`, cosine hướng nắng 0,839 nhưng bị mesh flat phía trên chắn. Mặt giá và vòng quay khỏi nắng có cosine khoảng −0,335.

Mặt trước hướng khoảng 350° nằm trong gian bắc, ảnh tham chiếu không có nắng trực tiếp. Bảng dưới so các vùng nhận ánh sáng ban ngày gián tiếp tương ứng; giữ riêng dữ liệu mặt trên hướng nắng, không đánh đồng nắng trực tiếp với vùng râm trong ảnh. Đây là fixture vật liệu/hình học với bóng thật; không chứng nhận cả hậu kỳ AO/bloom của full-world boot đang vướng lỗi nền nêu ở phần kiểm thử.

| Vùng | RGB ảnh | RGB trước → sau | ΔE trước → sau | ≤ 8 |
|---|---|---|---:|---|
| Thân, sáng gián tiếp | 113,27,28 | 46,29,29 → 109,29,30 | 18,39 → **1,17** | Đạt |
| Giá, sáng gián tiếp | 205,32,44 | 81,29,31 → 125,29,37 | 25,20 → **16,37** | Còn lệch |
| Da giữa, râm | 110,82,75 | 45,35,33 → 112,77,70 | 18,23 → **2,78** | Đạt |
| Da ngoài, râm | 112,71,60 | 38,32,32 → 110,63,55 | 20,75 → **3,08** | Đạt |
| Vòng trắng, râm | 223,222,228 | 117,113,121 → 134,134,140 | 31,98 → **24,53** | Còn lệch |
| Mép xám, râm | 135,124,124 | 74,73,76 → 128,125,130 | 20,33 → **4,32** | Đạt |
| S9 tread dưới trần | 65,26,26 | 44,30,31 → 80,29,30 | 10,04 → **3,76** | Đạt |
| S9 riser dưới trần | 95,51,53 | 43,30,30 → 95,34,34 | 14,51 → **6,03** | Đạt |
| S9 granite xám dưới trần | 151,151,156 | 47,49,55 → 130,139,156 | 37,98 → **7,41** | Đạt |

Hai vùng còn ngoài dung sai có nguyên nhân đo được: ray tại giá có vertex red linear = 1, vòng có vertex RGB = 1 và texel trắng 255/255/255, normals đúng. Dưới đèn hiện hữu, các mặt bắc này chỉ nhận lượng sáng gián tiếp đủ cho RGB đầu ra nêu trên. Nâng thêm diffuse vật lý không thể đạt RGB ảnh. Không dùng HDR albedo, unlit hoặc tăng emission ban ngày để giả màu. Đèn/bounce chung ở ngoài WRITE_SET nên giữ lại sai lệch 16,37 và 24,53 như ngoại lệ ánh sáng được task cho phép. Probe QA tạm cho granite albedo trắng hoàn toàn rồi khôi phục cho RGB132/141/158, ΔE7,02; palette speckle cuối đạt7,41 gần giới hạn đó. Bề mặt hướng nắng trong render có RGB 236,53,51 sau sửa (trước 132,31,36); không có vùng ảnh cùng điều kiện nắng để chứng nhận ΔE cho nó. Đây là giới hạn của phép đối chiếu, không phải một điểm đạt bị bỏ qua.

Map emission vẽ lại riêng hai ô drumHead/drumRim bằng palette đêm cũ rồi multiply sRGB `#C4C4C4`, tương đương hệ số linear **0,5520**, giảm khoảng **44,8%**. Granite mới không phát sáng. Marker texture ngăn nhân lặp khi builder dùng cache; các ô cũ khác không đổi paint-op. Chụp lại lúc 20:15, ngoài pha khóa chào cờ.

| Vùng đêm | RGB trước → sau | ΔE thay đổi trước/sau | Luminance trước → sau |
|---|---|---:|---:|
| Da giữa | 75,46,39 → 94,59,49 | 5,08 | 0,03596 → 0,05729 |
| Vòng trắng | 175,167,163 → 152,144,139 | 7,22 | 0,39396 → 0,28486 |
| Mép | 128,123,115 → 123,114,108 | 4,24 | 0,19993 → 0,17328 |

Vòng giảm khoảng 27,7% luminance màn hình; hệ số emission giảm 44,8% vì ảnh còn thành phần diffuse. Da giữa sáng hơn do diffuse mới, không phải emission tăng. Không có ảnh đêm của chủ dự án trong đầu vào: các ΔE đêm là **độ thay đổi render**, không phải ΔE so ảnh thật; trường photoDeltaE trong JSON là null.

## Dùi và vị trí

Giữ nguyên camera kiến trúc đã giải của TRONG1 cho so trước/sau. RMS kiến trúc N081 2,659 px, N086 0,708 px. N081 chủ yếu có mốc đồng phẳng; f giải 3.096 px khác khoảng survey 2.640–2.680 px, nên RMS mặt sàn nhỏ không bảo đảm tia ngoài mặt phẳng chính xác. Thử tối ưu với tiếp xúc ray cố định cho thấy khoảng cách tốt nhất đến tia đầu dùi N081 vẫn khoảng 8,84 cm (`qa/stick-grid.json`). Không dời trống để bù camera yếu.

Fit lại bằng tia tuyệt đối N086, với ràng buộc vector nghiêng N073, giữ chiều dài 0,750 m, tâm núm chân 0,020 m trên sàn, đầu tựa giữa ray đông cao 0,755 m. Kết quả trong `stick_fit.json`, `qa/stick-n086-n073.json`:

| Ảnh | Chân: trước → sau | Đầu: trước → sau | Nhận định |
|---|---:|---:|---|
| N081 | 6,96 → 7,82 cm | 8,92 → 8,85 cm | Không đạt 5 cm; camera yếu giữ nguyên |
| N086 | 2,70 → **4,97 cm** | 5,56 → **4,68 cm** | Cả hai ≤ 5 cm |

N073: đầu `[464,625]`, chân `[460,651]`, vector ảnh `[-4,26]` px; dự đoán `[0,27,195]` px. Residual vector 4,175 px (ngang 4,000; dọc 1,195), nằm trong bất định ±4 px mỗi thành phần do hai đầu rất nhỏ/mờ (mỗi đầu ±2 px). Thang survey/depth xấp xỉ 37 px/m, góc nhìn xấp xỉ 14°; bất định tương đương khoảng 10,8 cm. Đây là kiểm vector phối cảnh yếu, **không phải camera tuyệt đối N073**; không thể chứng nhận residual tia tuyệt đối 5 cm cho N073. Báo số và giới hạn thay vì gán một residual giả.

Vị trí đã duyệt giữ nguyên: mặt `Rf + 0,15 m`, hở đông `0,05 m`, hở tường tây `0,78097 m`, headroom `1,5654 m`. Chỉ đổi hai đầu dùi; không đổi plan, vị trí, hướng hoặc kích thước thân/giá.

## Điện thoại và thao tác

Đường kính nốt lấy min interval của toàn pattern, tốc độ `0,78 × laneWidth / 1,8`, rồi `clamp(4,38,speed × interval − 4)` theo px; border-box gồm cả viền, cắc bằng nửa. Đo DOM thật ở viewport 390 × 844, lane 336 px, tất cả cặp liền nhau của cả ba pattern (kể cả nốt đang ngoài cửa sổ nhìn):

| Pattern | Đường kính mặt / cắc | Khe nhỏ nhất |
|---|---:|---:|
| Vào lớp | 36,766 / 18,375 px | 4 px |
| Ra chơi | 32,391 / 16,188 px | 4 px |
| Ba hồi | 22,203 / 11,094 px | 4 px |

Card kế thừa font body `Be Vietnam Pro`, giữ subset tiếng Việt hiện hữu; `document.fonts.check` với “Đánh trống” đạt. Contrast chữ thân 13,06:1, nút 7,91:1, feedback 7,17:1, nút chạm 6,80:1, đều ≥ 4,5:1. Tất cả chuỗi content vẫn qua contentTable/contentText/setUiText. `qa/capture-after.json`, `owner/do_mau.json` ghi số đo.

Ở result chỉ Escape bị bắt; Space/J/F/K trở về game sau khi lease đã nhả. Chơi lại dùng bán kính 2,5 m và cùng điều kiện sàn/ngoài trời như đang chơi, không phụ thuộc hướng nhìn. Lệch ngoài phạm vi đóng card và báo `aborted` qua content table. Không còn nút bấm im lặng chỉ vì người chơi xoay người hoặc dịch ra khỏi phạm vi prompt 1,2 m.

## Kiểm thử và hồi quy

Chỉ chạy nhóm chịu ảnh hưởng và selector, không chạy full suite. Nhóm cuối gồm `tests/trong1_drum.test.mjs`, `tests/nq/trong1_play.test.mjs`, `tests/trong1f_finish.test.mjs` và bốn file pin ngân sách: **33/33 test chính đạt**, cùng các subprocess tier T0–T3/atlas, ở cả plain `node --test` và `node --import ./tests/net/register.mjs --test`. Log `qa/functional-final-{plain,preload}.log`. Các file mới/self-register chạy register ở statement đầu rồi mới dynamic import module repo.

Bốn primary assertions mới cho emission/lane/result/replay đều **0 đạt / 4 lỗi** trên commit TRONG1 đã chấp nhận `9e71aa1c6`, ở cả plain và preload, do đúng hành vi cũ; **4/4 xanh** trên mã sửa. Cũng chạy trên nền ghim `44a87f44e`: 4 lỗi (ba ca runtime báo controller chưa tồn tại, ca emission thiếu mask). Đối chứng meaningful cho vòng F là TRONG1 tip, không dùng sự vắng tính năng ở nền cũ làm chứng minh duy nhất. Log `qa/fails-base-{tip,pinned}-{plain,preload}.log`.

Đã chạy `nq13_integration` ở hai chế độ: 24 đạt, một lỗi offGraph tại `tests/nq/nq13_integration.test.mjs:212`. Lỗi giống hệt trên snapshot nền ghim: `js/life_solo.js:5` và `:7` khai báo trùng `soloLifeWalletRef`, parser báo `Identifier 'soloLifeWalletRef' has already been declared (7:13)`. `qa/base-nq13-{plain,preload}.log` đối chứng; không sửa file ngoài scope. Hai test prompt trống/L2 và loader L2-vs-empty đều đạt ở hai chế độ (`qa/prompts-{plain,preload}.log`).

Text gate cuối: 10 JS production thay đổi kể cả mã TRONG1 gộp, errors `[]`, `drumShipped=true`; `qa/text-final.log`. `ci_brand_grep` exit 0 (`qa/brand.log`). Geometry audit và paint-op invariants đạt như trên. Không sửa scanner/build-pages để làm qua gate.

Đã chạy đúng entry point được giao, với timeout 5.400 giây:

```text
node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 44a87f44ec6d8dddcf272627ed22a94c82993531 --run
TEST_SELECT_INFO base=44a87f44ec6d8dddcf272627ed22a94c82993531 changed=44 selected=582/1952 full=no graph_ms=809 parsed=5564 reparsed=1
TEST_SELECT pass=5293 fail=113 files=581 ms=3910260 skip=22
```

`full=no`; không chạy full suite. Selector chờ suất toàn Mac đủ 20 phút rồi fail-open theo cơ chế của primer; thời gian chờ không được coi là lỗi. Danh sách kiểm lại trên toàn bộ 49 file cuối vẫn chọn 582/1.952 file, không thêm ca nào (`qa/test-select-final-list.json`, `qa/test-select-extra.json = []`). `TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` là base/env: watchdog Linux đọc `/proc`, laptop CI chạy lại trên Linux.

Selector chưa xanh toàn bộ; các lỗi đã được đối chiếu trực tiếp trên snapshot Git cô lập tại nền ghim. Không sửa assertion ngoài scope để che lỗi nền. Bảng chỉ nhóm nguyên nhân; danh sách từng file:dòng, ca và log đối chứng nằm trong `qa/selector-failure-index.json`.

| Nhóm lỗi đã đối chiếu | Kết quả base / bản sửa và bằng chứng |
|---|---|
| Parser/offGraph/build/solo, kể cả NQ13, NQDANHNHAN1 và GDD trace | Cùng khai báo trùng `soloLifeWalletRef` ở `js/life_solo.js:7`; `base-root-selector.log`, `base-offgraph-selected.log`, `base-v2-selected.log`, `base-pages-selected.log`, `other-failed-{base,current}.log`. NX21 chạy cả file: mỗi phía 7 đạt / 40 lỗi, cùng lỗi parser và thiếu hàng matrix (`nx21-full-{base,current}.log`). |
| Byte pins manifest của CIFIX112/116 và RGCLEAN3d | Cùng SHA thực `5d2ba3a7…` khác pin cũ `3a7f4dbf…`; `base-pages-selected.log`. Không đổi những test này. |
| E10 census | Cùng hai pinned inputs chưa gắn contract: `tests/actgear2.test.mjs`, `tests/actgear2_rods.test.mjs`; `base-root-selector.log`. |
| Linux process/fixture APIs | NX86 thiếu `prctl`, I1e đọc `/proc`, NX07/NX75 yêu cầu Linux; server I1a cần `/work`. Cùng ca và assertion trên hai phía; `nx86-selected-{base,current}.log`, `base-v2-selected.log`, `server-first-{base,current}.log`. |
| RGCLEAN3g và NQNAME cancellation | Chạy cả hai file đầy đủ trên mỗi phía: 9 đạt / 0 fail / 4 cancelled, cùng “Promise resolution is still pending…”; `vm-cancel-{base,current}.log`. |
| NX140 server resource/replay | Hai phía cùng ba lỗi: hai assertion minimized replay chưa verified và `resource-baseline/child-rss-ceiling`; `server-last-{base,current}.log`. Source server giữ byte nền. |
| NXJc/NXJcc browser được selector chọn | Đã chạy headless Metal dưới gpulock. Cả hai phía chờ 300.000 ms tại `realPage:101`, không sinh real-page/saving row. Đối chứng cuối dùng asset/font công khai thật trong snapshot, không dùng lượt snapshot thiếu CSS; `nxjc-base-assets.log`, `nxjc-base-assets/summary.json`, `nxjc-current-checked.log`, `nxjc-current-checked/summary.json`. Không nhận timeout này là chứng nhận UI toàn game. |

Helper riêng `tools/qa/trong1/selector_preload.mjs` thêm `--test-force-exit` cho các nhóm Node lịch sử còn giữ handle sau assertion; không sửa primer. Lượt selector đầu có **một lỗi helper của vòng F** ở overload `spawnSync(command, options)` (`args?.includes is not a function`). Đã sửa guard `Array.isArray(args)`, smoke đạt (`selector-helper-smoke.log`), chạy lại đúng ca với helper cuối: lỗi helper biến mất; ca còn lỗi build do khai báo trùng trên cả hai phía (`deploy-mock-current-helper.log`, `deploy-mock-base.log`). Ca này dùng `--dry-run` và `stub_wrangler` của test, `HPW_NO_DEPLOY=1`; không đăng nhập, đọc auth home hoặc phát hành.

Không còn lỗi hồi quy chức năng mới chưa phân loại của gói TRONG1F. Các lỗi nền và môi trường ở trên vẫn được giữ trong kết quả selector thô, không gọi selector là pass toàn bộ.


## Test oracles updated

Thẩm quyền: mục 8 của TRONG1F yêu cầu đo lại và ghim chính xác các budget pins; mục 2 cho phép đầu gông T2/T3 và granite; mục 1 yêu cầu hiệu chỉnh màu. Absolute ceilings 8.900/25.000/142.000 giữ nguyên. Bảng ghi nền ghim → TRONG1 tip → vòng F, để phân biệt thay đổi gộp với sửa vòng này.

| File:dòng hiện tại | Trước → sau | Quyết định |
|---|---|---|
| `tests/nq/nqflagfix.test.mjs:56` | Campus T1/T3 8.502/17.361 → 8.740/19.374 → **8.740/19.390** | TRONG1F mục 8; sáu calls và logic cờ giữ nguyên |
| `tests/nx142_lm_budget.test.mjs:116` | NQCAMPUS4_DELTA `{3:2395,1:714}` → `{3:4408,1:952}` → **`{3:4424,1:952}`** | Mục 8; +16 T3 từ đầu gông |
| `tests/lm/nhaken2g_caps.test.mjs:25` | Global T3/T1 317.270/141.079 → 319.283/141.317 → **319.299/141.317** | Mục 8; ledger và trần giữ nguyên |
| `tests/nqcampus4c_detail.test.mjs:119` | Delta cap T1/T3 500/4.000 → 725/4.099 → **exact 725/4.115**, campus exact **8.740/19.390** | Mục 8 yêu cầu pin chính xác; không nới campus ceilings |
| `tests/trong1_drum.test.mjs:35` | Palette tối cố định → palette hiệu chỉnh R1; sheen ≤35% giữ nguyên | Mục 1; màu đối chiếu độc lập trong do_mau |
| `tests/trong1_drum.test.mjs:43` | Đầu gông ≤1,06 m → ≤1,10 m (thực 1,09 m) | Mục 2; đầu sừng nhìn thấy, tiếp xúc ±1 cm giữ nguyên |
| `tests/trong1_drum.test.mjs:82` | Hash 34 ô cũ: loại drum → loại drum và **chỉ ô mới s9Granite** | Mục 2; hash và toàn bộ 34 ô cũ không đổi |

Oracle gộp từ TRONG1, không đổi tiếp ở vòng F: `tests/nq/nq18_role.test.mjs:280` và `:376` thêm activity drum theo task 5f gốc. Không xóa kiểm thử, không sửa assertion tính năng khác. Các thay đổi này đã có trong commit mã TRONG1 được gộp.

## Hồ sơ owner và phần còn lại

Năm frame đã render lại, mở kiểm tra trực quan và đặt duy nhất trong `E/owner/`:

1. `B3_N081.jpg` — ảnh tham chiếu, T3, T1.
2. `B3_N086.jpg` — ảnh tham chiếu, T3, T1.
3. `B3_mat_trong.jpg` — cận mặt da T3/T1 và crop tham chiếu.
4. `dem.jpg` — trước/sau 20:15 cùng camera.
5. `dien_thoai.jpg` — màn hình 390 px, nốt không chồng và font Việt.

`owner/do_mau.json` là số đo cập nhật. PNG gốc trước/sau, cảnh đầy đủ và cảnh tách chi tiết ở `E/evidence/{before,after}/`; HTML dựng sheet cũng lưu trong E. Sheet B3 ghi rõ cảnh tách D8 chỉ để thấy trống trong QA; cảnh đầy đủ vẫn giữ vì trụ D8 hiện hữu che một phần góc ảnh. Không dùng ảnh tách chi tiết làm chứng nhận thay đổi D8. Các ảnh tham chiếu chỉ ở E, không đưa vào repo hoặc dist.

Còn ngoài dung sai: giá ΔE16,37 và vòng trắng ΔE24,53 do giới hạn ánh sáng gián tiếp, N081 dùi 7,82/8,85 cm do camera yếu, N073 chỉ chứng minh vector nghiêng trong bất định 10,8 cm chứ chưa chứng nhận tia tuyệt đối. Các giới hạn này được công khai; không thay vị trí đã duyệt hoặc đèn ngoài scope. S9 vẫn giữ chiều cao tầng/pitch theo quyết định R7 của TRONG1; vòng F chỉ hoàn thiện màu/chi tiết.

Incidental: không có chỉnh census/registry ngoài WRITE_SET khác.

STATUS: GO
