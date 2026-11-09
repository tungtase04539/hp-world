# XB5b9FUFU — alias và viền dây theo profile

Năm tư thế chính đạt alias≤0,5 cùng coverage≥1,0 trên nguồn cuối; contract **8/8**, street/GLSL/XB5b1 **43/0**, i1d chạy riêng **12/12**. C2 T1 giảm diện tích ribbon chiếu24,6946%, ID/hash luồng và mức submitted work T0/T1 giữ nguyên. Kết luận PARTIAL: chưa có source XB5b9 để đo lại nền đúng yêu cầu; viền T3 còn rộng/mờ so legacy, chưa đo GPU thật. Bằng chứng `/work/evidence/xb5b9fufu/`.

Preconditions đạt theo nội dung: `wire_material.js` có uniform/fringe, test `CPU fixed-state alias and coverage both pass at the same source camera` tồn tại. Snapshot đầu vào `d52f587ea571c0605487b01441c3db6b710e854e`; không tra ancestry/log. Runtime chỉ sửa `wire_material.js` và `buildWireMeshes` trong `meshes.js`. Placement `wires.js`, ID/RNG, rules/cull/reservation, legacy `props.js`, runner repo và metric nguyên byte. Các source hash đối chiếu trong `unchanged_sources.json`. Không cài dependency, dùng tác tử con, thêm asset hoặc push.

Đầu vào không chứa source XB5b9 trước FU. Bản sao FU được giữ trong `baseline/` và phục vụ bằng overlay ba source bất biến; đo FU trước mỗi trial candidate. Runner phục hồi từ launch/init/pose của `street_shots.mjs`, đóng băng trước các phép đo và dùng chung cho FU/legacy/candidate. Không gọi FU là XB5b9 hoặc tự dựng source thiếu từ các con số lịch sử. Vì vậy phép đối chứng XB5b9 bằng chính runner này **chưa thực hiện được**; các số XB5b9 lịch sử dưới đây chỉ dùng làm tham chiếu, không chứng minh đã loại trừ runner drift của XB5b9.

| Thành phần | SHA-256 |
|---|---|
| Harness ngoài repo | `d2fae5d4ffcc7f7f501c133ff634c733ff25f9bb516e381a7f6d71c302fa20ee` |
| Camera — khớp lịch sử | `ba96b3521da496b861c855985ae3331114896e03933dca7bee3725514e54ad1e` |
| Props legacy overlay — khớp lịch sử | `22a5b183355fb6cc236bf963a0291b494d26bbf6606855f6975a026bcfb1ee5a` |
| measureWireAlias — nguyên byte | `bb597bbabb50b70d05128dac62ef8e4dba946c8d67f0d237a87cd54ad4b50caf` |
| street_shots — nguyên byte | `e29e21f1dfd4609525905d78c0e938ca387db69959ca507cce893dd9e6e5041e` |

Protocol: Chromium 156 / SwiftShader, một browser mỗi lúc; qaTier T3 hoặc T1, quality lite, asset fallback thống nhất từ street_shots. Metric dùng DPR1, không MSAA/post, 32 fixed-state spatial samples trong nominal 10s, mask union >2/255; đây không phải video 10s thời gian thực. Năm pose chính 640×360; PC 1280×720 báo cả alias và coverage nhưng gate bổ sung chỉ yêu cầu coverage. Camera position/quaternion/world/projection/inverse trước và sau phải khớp tuyệt đối. Ảnh mỹ thuật dùng renderer/composer theo đường capture gốc; không dùng nó để kết luận màu/hiệu năng GPU thật. `harness.mjs`, `cameras.json`, `legacy_props.js` và mọi raw `result.json` đều nằm trong evidence.

Kết quả chính: mỗi ô raw ghi **alias / coverage pixels**; tỷ lệ dùng legacy đo mới bằng cùng harness.

| Tư thế | Legacy raw | FU raw | Candidate raw | Alias/legacy | Coverage/legacy | Gate |
|---|---:|---:|---:|---:|---:|---|
| T3 c2_walk | 220,115942 / 23353 | 275,963894 / 30934 | 83,033320 / 34073 | 0,377225 | 1,459042 | PASS |
| T3 tangle_1 | 276,006489 / 36508 | 82,933409 / 37229 | 15,220483 / 37467 | 0,055145 | 1,026268 | PASS |
| T3 tangle_2 | 150,210535 / 26943 | 132,317395 / 38332 | 26,708763 / 40897 | 0,177809 | 1,517908 | PASS |
| T3 tangle_3 | 285,988253 / 43759 | 126,420203 / 56373 | 37,112440 / 58321 | 0,129769 | 1,332777 | PASS |
| T1 c2_walk | 225,133399 / 19554 | 243,902430 / 27855 | 86,855091 / 25644 | 0,385794 | 1,311445 | PASS |

PC1280×720 T3/C2: legacy raw629,448708/83306; candidate270,082818/118906; tỷ lệ alias **0,429078**, coverage **1,427340**. Gate bổ sung coverage đạt; alias cũng dưới0,5 dù không bắt buộc ở context bổ sung này. FU/PC không đo lại trong lượt này, không điền số suy đoán.

Nguồn cuối đo ở `candidate_final_t3/` và `candidate_t1/`; các trial trong `candidate_t3/` không dùng làm fixture nghiệm thu. Browser đã tải đúng SHA-256 từ `candidate_final_source_pins.txt`: material `ddd8078c644df67f3841474a8a026cea8afb012a653958fe7f61a8190f439cea`, meshes `cc5b4616a62de0f4a6bd8aa218c506b876e1f2e50ffd9beaa0ba79a5daac2172`, wires `e9aaadcac3def8ef2735de6a03ea44b7896d758c8d4818bfdfd87a6f0654c453`. Năm kết quả không có pageerror, console error, request lỗi hay GLB mà lần tải cuối lỗi.

`collect_metrics.mjs` kiểm SHA nguồn thực phục vụ, tất cả camera/projection matrices và trạng thái lỗi rồi sinh `final_metrics.json` cùng fixture `tests/fixtures/gfx_xb5b9/metric.json.gz`. Cả5pose và contextPC đều valid; named test `CPU fixed-state alias and coverage both pass at the same source camera` PASS trong contract8/8,0skip/TODO. Không sửa runner hay ngưỡng để lấy kết quả này.

Đối chiếu riêng C2 (alias/legacy):

| Tier | XB5b9 lịch sử, chưa đo lại | FU lịch sử | FU cùng runner hiện tại | Candidate nguồn cuối | Mốc XB5b9 lịch sử +0,1 |
|---|---:|---:|---:|---:|---:|
| T3 | 1,109540 | 1,256466 | 1,253721 | 0,377225 | 1,209540 |
| T1 | 0,796597 | 1,089252 | 1,083368 | 0,385794 | 0,896597 |

FU chạy lại lệch tỷ lệ alias −0,002746 (T3), −0,005883 (T1) so với FU lịch sử. Mức lệch này nhỏ hơn mức tăng XB5b9→FU trong ghi nhận lịch sử, nhưng **chưa chứng minh nguyên nhân tăng alias của XB5b9→FU** khi thiếu phép đối chứng XB5b9 cùng runner. Candidate thấp hơn hai mốc lịch sử +0,1; chỉ nhận đây là đối chiếu lịch sử. `baseline_control.json` giữ cả raw alias/coverage/variance và đánh dấu `xb5b9CurrentRunner: null`; `c2_historical_comparison.json` giữ phép so cuối.

| Profile | Lõi gần px | Bó xa px | Fringe mỗi phía px | Tail alpha | Distance scale m |
|---|---:|---:|---:|---:|---:|
| T3 | 1,5 | 3 | 10 | 0,75 | 1 |
| T2 | 1,5 | 3 | 4,5 | 0,45 | 4 |
| T2M | 1,5 | 3 | 4 | 0,30 | 4 |
| T1 | 1,5 | 3 | 3,5 | 0,18 | 4 |
| T0 | 1,5 | 3 | 3 | 0,18 | 4 |

Các giá trị trên là drawing-buffer pixels, được đưa vào uniform theo profile. So FU near1,8/far5/fringe4,5 mỗi phía, T1/T0 có support raster hẹp hơn với mọi đường kính/độ sâu. Lõi `1-smoothstep(max(0,halfWidth-.25),halfWidth+.75,abs(edge))`; tail `uTail*(1-smoothstep(halfWidth,halfWidth+uFringe,abs(edge)))`. Alpha nhân `max(core,tail)*clamp(uDistance/max(vDist,1),mix(uThinAlpha,.1,smoothstep(.75,2,halfWidth)),1)` cùng fade near/far/cull cũ. Coverage floor0,85 và central1,5px alpha>=0,55 được giữ trước distance fade. T3 có uThinAlpha0,5, profile khác0,1: sợi rộng1,5px giữ alpha khoảng cách cao hơn, đến4px trở về sàn0,1. T3 có support raster21,5px gần/23px xa ở ngưỡng minimum, lớn hơn FU; không nhận tiết kiệm fill T3. Bó xa dùng màu linear×0,9 thay×0,25; cùng giảm width và distance alpha để bớt dày/tối. Không thêm material/texture/canvas/shadow; thêm phép tính shader nên không suy thời gian GPU từ diện tích.

Ước lượng bằng source cuối, T1 tại C2 640×360: tổng diện tích tam giác ribbon chiếu lên viewport, cắt near plane/viewport, có cộng chồng lặp, trước occlusion/depth/discard: **118.461,528 → 89.207,949 px² (−24,6946%)**. Số đầu đo geometry FU thật; số sau đo geometry jumper cong tránh cột cuối cùng, cùng camera. Giá trị89.073,354 của trial jumper phẳng đã được thay thế; không dùng tỷ lệ bề rộng thay cho diện tích geometry mới. Script `fill_estimate.js`, raw `fu_t1/fill_t1_before/result.json`, `candidate_t1/fill_t1_final/result.json`, tổng hợp `fill_final.json`. Đây là ước lượng fill, chưa phải phép đo GPU; XB5b cần đo fill-cost T1 trên GPU thật.

Coil/tangle được dựng thành một jumper võng hở giữa **hai sứ thấp khác nhau**, lấy vị trí normalizedPart và yaw của chính cột. Bỏ các vòng quấn/đoạn lặp cùng cát tuyến khép vòng. Đoạn võng cong ra ngoài0,3m theo pháp tuyến ngang với hệ số4t(1-t) để tránh xuyên thân cột; audit1.346jumper lấy mẫu đầu/giữa/cuối segment:0shaftHits, clearance nhỏ nhất0,0958522m. Giữ nguyên plan nguồn, mọi ID/seq/RNG và số vertex/triangle; chỉ sửa mesh render. Audit 1.346 jumper: duplicateSegments=0, failures=[], khoảng cách hai đầu nhỏ nhất0,599918910m, sai lệch tiếp xúc lớn nhất0,000073887m. Geometry recompute bounding box/sphere; envelope chọn cell vẫn là Float32 bounds của plan như countCost. Không nhận rằng U mới nằm hoàn toàn trong envelope cũ. `jumper_audit.json`, `inventory_equivalence.json`, `mesh_final_audit.log`, `mesh_t1_audit.log` giữ kết quả.

Không có stream mới. Hash công bố của FU được giữ bởi placement source nguyên byte và replay plan bất biến; các hash JSON thô ở audit là representation khác, không được đổi tên thành hash luồng canonical.

| Profile | Hash stream giữ nguyên |
|---|---|
| T3 | `5fbcfa2cf9970d1217b023a95ac0b8b73eee38442fa309a1cf4732f725130012` |
| T2 | `e66319c74f88112b575d34fab5ef2a162d5fec67a5af9a515ff7c3a15ce38cd0` |
| T2M | `89623b977e2e7eb0d0d6d26aae50fb01e7c44002faa84f73703c1e451c0f1e03` |
| T1 | `d65f6532ce311d14818e475bead95bf98c63384a1ffe3321083fec7806bb35f8` |
| T0 | `f2ba16584bafaa84f92717fbe1a99118a982b02e7530eb80437a1901dfd23037` |

`oldWireChanges=[]`; source placement/cull/kit cost bất biến và vertex count theo từng wire không đổi. Browser plan T3/T1 cho đúng95cell, bounds và triangle counts bằng fixture lịch sử; toàn bộ plan nguồn cuối trùng FU (`final_t3_stream_comparison.json`, `fresh_t1_stream_comparison.json`). Vì input selection/cost giống hệt, T0 giữ461góc vượt/max42.068 và T1 giữ3góc/max59.080 ở tập camera lịch sử; không có net excess. Đây là chứng minh tương đương submitted work, **không phải quét lại14.175camera**. Audit lower-profile polyline trong `profile_mesh_audit.json` chỉ so hai mesh implementations cùng input, không dùng như canonical placement hash. Fixture budget/world chỉ repin source sau chứng minh tương đương; không nới trần, giảm count hoặc giấu lỗi kế thừa.

Biển trắng đọc thành “Quốc…” là sprite **“Quán hoa”**, `hp_world_label_atlas`, ray hit x−19,566/y6,547/z133,319. Nó có sẵn ở FU trước sửa; cả legacy có sprite cùng tên và ảnh art legacy cũng thấy nhãn. `world_labels.js:431` chỉ áp `labels=0` lúc tạo; `landmarks.js:updateLandmarkLabels` định kỳ gán lại visibility/scale. Harness đóng băng sau hai RAF nên trạng thái nhãn phụ thuộc nhịp cập nhật cuối; không thể lấy khác biệt nhãn giữa hai ảnh đầu làm dấu hiệu mã dây sinh biển. Đây là địa danh công cộng, không phải tên kinh doanh; không đổi chữ/kích thước/màu nguồn. Bằng chứng `sign_identity.json`, `fu_t3/sign_trace/result.json.gz`, `legacy_t3/label_state/result.json` và ảnh legacy day/night. Nguồn nhãn, landmarks, legacy nhánh repo không đổi.

Ảnh cuối đã mở kiểm trực tiếp, cùng camera legacy ở bốn khung T3; DPR1, đúng kích thước PNG và giờ đã kiểm trong `art_validation.json`. T1 có thêm hai khung điện thoại, không có cặp art legacy T1 riêng. Đường dẫn dưới `/work/evidence/xb5b9fufu/`:

| Profile / kích thước | 10:00 | 21:00 |
|---|---|---|
| T3 / 1280×720 | `candidate_final_t3/art_1280_720_10/c2_walk.png` | `candidate_final_t3/art_1280_720_21/c2_walk.png` |
| T3 / 390×844 | `candidate_final_t3/art_390_844_10/c2_walk.png` | `candidate_final_t3/art_390_844_21/c2_walk.png` |
| T1 / 390×844 | `candidate_t1/art_390_844_10/c2_walk.png` | `candidate_t1/art_390_844_21/c2_walk.png` |
| Legacy / 1280×720 | `legacy_t3/art_1280_720_10/c2_walk.png` | `legacy_t3/art_1280_720_21/c2_walk.png` |
| Legacy / 390×844 | `legacy_t3/art_390_844_10/c2_walk.png` | `legacy_t3/art_390_844_21/c2_walk.png` |

Quan sát: dây bớt đen đặc so FU, lõi hẹp hơn, không còn vòng đen kín của coil mới quanh cột. T1 mảnh hơn T3, còn nhìn được lúc21:00. **T3 vẫn có dải viền mờ rộng hơn legacy, đặc biệt rõ trên nền trời đêm**; không nhận mỹ thuật đã ngang legacy chỉ vì gate alias/coverage đạt. Cần xem trên GPU thật trước khi chốt chất lượng hình. Nhãn “Quán hoa” hiện trong cả ảnh PC legacy và candidate cuối, scalePC cùng21,432732×5,358183; khác biệt nhãn ở các khung ban đầu thuộc trạng thái capture.

Các lệnh nghiệm thu chạy từ gốc repo, không cài gói:

```sh
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/i1d_swap.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_street_*.test.mjs tests/gfx_r186_glsl.test.mjs tests/gfx_xb5b1_contract.test.mjs
node /work/evidence/xb5b9fufu/collect_metrics.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_xb5b9_contract.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/e9_xq_labels.test.mjs
```

`i1d_swap.test.mjs` chạy riêng: **12/12**, không file-level failure (`i1d_solo.log`), không sửa test/module này. Street/GLSL/XB5b1 trên source cuối: **43 pass / 0 fail / 0 skip / 0 TODO** (`street_43_source_final.log`). Contract cuối: **8/8**, gồm profile/fringe/geometry, stream, budget và CPU (`contract_final.log`). E9 sau khi đóng browser game: **13/13**, có kiểm raster font thật,0skip/TODO (`e9_final.log`). Bản test mới fail trên snapshot đầu vào do thiếu `WIRE_STYLE`; probe bỏ riêng import mới để chạy assertion màu/geometry mới cũng fail đúng yêu cầu màu dây (`new_test_on_base.log`, `new_assertion_on_base.log`). Không đổi ngưỡng CPU0,5/1,0.

Selector theo import graph đã chạy theo thay đổi tăng dần, không chạy full suite:

| Lượt | Dòng tổng kết nguyên văn |
|---|---|
| Checkpoint | `TEST_SELECT pass=919 fail=54 files=109 ms=1331292 skip=17` |
| Incremental | `TEST_SELECT pass=247 fail=1 files=39 ms=860091 skip=14` |
| Bổ sung metric fixture | `TEST_SELECT pass=165 fail=1 files=20 ms=522112 skip=14` |

Các lượt có test trùng nhau, không cộng counts. Trong54failure checkpoint:52 kế thừa (E10 census1, XB2a isolation1, XB5b5 source pin1, G17b49), đã tái hiện trên bản sao nguyên snapshot (`static_base_failures.log`, `xb5b5_base.log`, `g17b_base.log`); hai failure fixture của việc này đã hết trong contract8/8 cuối. Hai lượt incremental chỉ còn E10 kế thừa. Selector cuối với baseSHA tường minh chọn135file, đều được phủ bởi các lượt đã hoàn tất và E9 cuối (`test_selection_complete.json`, `test_coverage_final.json`). Không sửa các lỗi kế thừa ngoài phạm vi và không cộng số checkpoint thành kết quả suite sạch.

Smoke ban đầu bằng `/opt/box/game-shot.mjs` đã vào game và pass (`/work/evidence/shots/xb5b9fufu-smoke/summary.json`); đây là smoke nguồn FU trước sửa, không gán thành smoke source cuối. Các capture cuối kiểm việc vào game, lỗi JS/request/GLB và source hash qua harness. `tools/diag.mjs`/`tools/tour.mjs` phụ thuộc đường launch GPU/Windows; không chạy công cụ GPU thật trong hộp theo chỉ dẫn nhiệm vụ.

chưa đo GPU thật. XB5b đo fill-cost T1 trên GPU.

STATUS: PARTIAL
