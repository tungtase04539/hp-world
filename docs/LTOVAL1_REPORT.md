# LTOVAL1 — đường chạy và thảm SVĐ Lạch Tray

Ngày 17/11/2026; nhánh `mac/LTOVAL1`; BASE duy nhất `ec3cf4affbf05ece67a052cf1dc2d4ed6929ba0b`. Đọc CLAUDE.md, KNOWLEDGE.md và MAC_ATTACH DIAG/REVIEW trước khi sửa. Mọi precondition đúng trên BASE (`preconditions.json`). Không dùng local noibo làm đích so sánh.

## Kết quả triển khai

Đường chạy, bảy vạch, thảm và sọc sân được phân tích bằng SDF trong ground shader ở mọi TIER. Mặc định: capsule OSM tâm (−1,07; 0,45), s = 45,69 m, R = 35,75 m; 6 × 1,22 m, rộng 7,32 m; vạch 0,05 m; KA = 9 m, cỏ trơn tint 0,94; hành lang W đỏ u −63,83…62,63 / d 43…49,9, góc 1 m. Sọc pitch 18 dải 5,662 m theo trục u; D và thảm không sọc. Không đổi FIELD, pitch/goals, khán đài, cửa hầm hay ca-bin.

R1–R11 đã áp dụng: overlay xử lý TURF/TRACK/PLAZA/CAMPUS tới q = sd − 7,32 ≤ 14 m; raster TURF tới q ≤ 11,2 m. OUTER_CLS = CAMPUS (5). Sáu vec4 inline trong landuse.js được đối chiếu với nguồn thuần tới 1e−6, không thêm world import. Đạo hàm ở luồng đồng nhất; một luClass/nhánh; hòa lớp kề quanh mép, kerb giữ hai nửa, vạch và tint nhân albedo để giữ wetness. Cache key `landuse-v7-ltoval1`. Các phương án khác chỉ được capture thay uniform hoặc vẽ outline canvas.

## Hình học và raster

- 827 mẫu OSM cách nhau tối đa 0,5 m: fit (u −1,070771; d 0,451326; s 45,683958; R 35,748844), RMS 0,580745 m, max 1,999784 m. Tại oval ghim: RMS 0,580760 m, max 1,993411 m. Đạt R9: refit max ≤ 2,05, pinned max ≤ 2,0 và tham số lệch ≤ 0,05 m.
- Góc pitch ở trong kerb hơn 1,4 m; mọi điểm stand/cabin/tunnel đạt clearance trong test. Footprint ca-bin/hầm min sd = 7,460081 m, hơn yêu cầu 7,42 m khoảng 0,040081 m; không thu nhỏ đường chạy.
- 720 pháp tuyến chia đều theo độ dài mép ngoài làn 6; 37 ray đi qua khoảng trống. KA giữ 9,0 m, không tune.

| Khán đài | Ray chạm / đủ sâu ≥ 4 m | Min mép thảm sau front (m) | Min trước back (m) | Ngoại lệ |
|---|---:|---:|---:|---|
| W | 194 / 191 | 0,803667 | 3,544480 | 0 |
| E | 198 / 194 | 3,665010 | 0,613958 | ray 24 và 551 lướt hai đầu |
| NW | 146 / 146 | 1,263476 | 1,354932 | 0 |
| SE | 145 / 144 | 1,888158 | 2,749274 | 0 |

Hai ray E có back margin 0,805411 / 0,613958 m, tại u 61,258 / −62,813; mỗi đầu một ray, trong ngoại lệ chủ giao ≤ 5 ray/đầu. Mọi ray còn lại đạt front ≥ 0,25 m, back ≥ 1 m. Số đầy đủ ở `geometry.json`.

Site có 6.082 cell: 4.786 TURF, 1.296 CAMPUS, TRACK 820→0. Đổi 2.116 cell; ngoài site đổi 0, lớp khác đổi 0. Ring 34 đỉnh của way 240400266 nằm trong module dữ liệu; test so nguyên ring với fixture. Tool/generator không đọc fixture. Up filter + deflateRaw level 9, header giữ và thêm tên pass; clsBytes/areaKm2/stats.stadiumPass cập nhật bằng encoder chung. Hai lần CLI --apply giữ SHA-256 `d9049915e907759c3c4000b4a3eb4c0e098ddc353e319f1306b677fce7fbd806`. Bốn cực trị jitter (±0,45; ±0,45) kiểm 85.616 mẫu quanh bowl: TURF xa nhất q = 12,986561 < 14 m; không có lớp chưa xử lý cắn thảm. 15 điểm LT4V4A0 đều TURF.

Đối chiếu byte ngoài site với BASE chỉ chạy trong job (`job_checks.mjs`, `job-self-checks.json`), không nằm trong test lâu dài. Permanent test chỉ kiểm thuộc tính/idempotence.

## CAMPUS và chuỗi buildings

Đã grep mọi consumer lớp đất trong js/ + tools/; chi tiết `class-consumers.txt`. Các tên campus của mô hình trường/QA là dữ liệu hình học riêng, không tra raster sân.

| Consumer | Vị trí | Kết luận |
|---|---|---|
| ground palette/classifier | js/landuse.js:579, js/landuse.js:584 | CAMPUS là màu ngoài thảm, overlay có xử lý |
| LU_VETO / LU_WALL | tools/parcels_ev.mjs:31, tools/parcels_ev.mjs:34 | CAMPUS/TURF/TRACK cùng veto, wall = 1 |
| parcelVeto, open land, frontage | tools/process_buildings.mjs:151, :986, :1070, :1407, :1667 | Không thay quyết định đất cấm/tường/cổng tại sân |
| kite eligibility | tools/gen_kite_spots.mjs:80 | chỉ 3/8/10 là open; kiểm createSurvey thật BASE/AFTER |
| grass instances | js/gfx/veg/grass.js:60, :63 | chỉ GRASS (8), không ảnh hưởng |
| baked street identity | js/gfx/street_qa/plans.js:224 | hash nguồn landuse đổi; xem ghi chú re-bake |
| NPC, minimap, campus gameplay | grep js/ + tools/ | không consumer CAMPUS raster khác |

Dry-run thực thi nguyên hàm production parcelVeto và WallSet.build với 309 đoạn frontage, đường/camera thật; không gọi generator và không ghi buildings/mapdata. Với pano audit đã commit (551 hàng): BEFORE = AFTER 132 wall segments, 14 runs, 10 gates. Giữ evidence boundary hasEv=true, zoneAt=null, civicFront=false; matrix bổ sung 56 outcome × 309 = 17.304 quyết định cho kết quả bằng nhau hoàn toàn: 5.826 wall segments, 712 runs, 22 gates. Delta tường/cổng = 0 ở cả hai lượt; hash/full payload trong `job-self-checks.json`.

Kite: 672 điểm lưới gốc 6 m trong site; open 579→530, 225 điểm đổi openClass; tập đủ clearance/sky giữ đúng 75 điểm, thêm/bớt 0, SHA `c2a8cd85d6494c1d6ff01a62412750aee4b1d7643917b4f9868533187f3ba3a7`. Ngoài site và mọi đầu vào khác không đổi; giữ nguyên generated kite outputs (`kite-check.json`).

## Ngân sách

| Sổ | BASE | AFTER | Delta |
|---|---:|---:|---:|
| svd_lachtray T3 | 14.899 | 14.715 | −184 |
| svd_lachtray T1 | 3.577 | 3.409 | −168 |
| svd_lachtray calls | 5 | 5 | 0 |
| LM T3 gồm queued flames | 317.270 | 317.086 | −184 |
| LM T1 gồm queued flames | 141.079 | 140.911 | −168 |

Ground +0 triangles, +0 calls, +6 vec4. `lm_check` không cộng flames: 316.030 T3 / 140.349 T1; cộng 1.056/562 = sổ trên. Registry 15.535/3.647/5 và global caps 340.000/142.000 giữ nguyên. Không dùng credit gỡ hình học khác.

## Test oracles updated

Quyết định: LTOVAL1 §4 bắt buộc gỡ track.lanes và chuyển 4 decal thành 6 làn shader; R3 yêu cầu hai oracle subtotal/review. Chỉ thay old-behaviour oracle của chính tính năng này; không nới cap hay assertion khác.

| File:line AFTER | Trước → sau | Căn cứ |
|---|---|---|
| tests/ltstadext_geometry.test.mjs:63 | lanes 4 + decalHeight → lanes 6 / laneWidth 1,22 / lineWidth 0,05 | §4 |
| tests/ltstadext_geometry.test.mjs:64 | kiểm vertices track.lanes trên OSM → ground shader + không còn part | §4 |
| tests/ltstadext_geometry.test.mjs:92 | 14899/3577 → 14715/3409 | §4, số đo thực |
| tools/qa/ltstadext/audit.mjs:39 | drop required part track.lanes, giữ mọi part khác | §4 |
| tools/qa/ltstadext/audit.mjs:80 | ledger 14899/3577 → 14715/3409 | §4, pin cùng geometry |
| tests/ltstadext_integration.test.mjs:40 | 3577/14899 → 3409/14715 | §4 |
| tests/ltstadext_integration.test.mjs:87 | 3577/14899 → 3409/14715 | §4 |
| tests/lm/nhaken2g_caps.test.mjs:25 | 317270/141079 → 317086/140911 | §4 |
| tests/nx142_lm_budget.test.mjs:117 | thêm LTOVAL1_DELTA {3:−184,1:−168} | R3 |
| tests/nx142_lm_budget.test.mjs:122, :123 | subtotal/total cộng đúng delta trên | R3 |
| tests/ltstadext_review.test.mjs:53, :76 | 14899/3577 → 14715/3409 | R3 |
| tests/fixtures/ltstadext/survey.json:2737 | thêm surveyAddendum.ltoval1, không đổi key cũ | §4, R1/R5/R11 |
| tools/qa/gfx/xb6_base_sha.json:351, :353, :421 | cache v6-a15-lite → v7-ltoval1-lite; fragment hash + 6 uniform names | §4 cho phép pin shader identity |
| tools/i18n_js_baseline.json:18918, :18920 | PARS literal SHA 59c5a2cf… → 39e9e920…; fingerprint 53ecc674… → 22e92979… | §4, pin nhận dạng chuỗi GLSL |
| tools/i18n_js_baseline.json:18924, :18926 | MAIN literal SHA edf97521… → 0b6b5ecc…; fingerprint 2e18755b… → 37c087dc… | §4, pin nhận dạng chuỗi GLSL |
| tests/pages/rgclean3b_slice.test.mjs:346 | chỉ expected hash của tools/i18n_js_baseline.json: 9f9ec9a4… → fe3319f3…; file khác giữ old(file) | §4 + ngoại lệ Test oracles outside WRITE_SET |
| tests/pages/rgclean3d_slice.test.mjs:243 | cùng expected hash 9f9ec9a4… → fe3319f3… cho đúng một file; mọi guard khác giữ nguyên | §4 + ngoại lệ Test oracles outside WRITE_SET |

XB6 đã in diff trước repin; `xb6-pin-proof.json` chứng minh vertex shader và mọi program khác nguyên vẹn. Fragment SHA cũ `10760e73624aa2365120d4d8499dc81f32306a382896897657105820ec694930` → mới `368943c24896c47f7c140a94d82e19c9219873a7d8848bc72956fc9fba7230de`. Đây là pin dữ liệu; không sửa logic test. Bộ 3 test XB6 sau sửa xanh.

NX131 inventory băm cả PARS/MAIN vì chú thích tiếng Việt có sẵn trong chuỗi shader. Đã in diff nguồn trước repin; đúng hai chuỗi GLSL đổi do block LTOVAL1, không thêm bản sao UI hay đổi finding count (5). Chỉ cập nhật bốn giá trị hash, không tạo lại baseline toàn repo và không sửa scanner/test. `i18n-pin-proof.json` lưu toàn bộ hash trước/sau cùng diff nguồn; BASE kiểm focused xanh 1/1, AFTER plain 13/13 và preload 13/13.

Giá trị pin i18n đầy đủ (mọi trường count/rule/occurrence giữ nguyên):

```text
tools/i18n_js_baseline.json:18918 literalSha256 59c5a2cfe23c108b187465c0afcd8d7249465b26bb007690bbd598c3b248dca9 → 39e9e9203ea79242dff6cc32bdccadeb2063b237655df5501b608a7ba6d2a8e6
tools/i18n_js_baseline.json:18920 fingerprint 53ecc67419010a12749395640017b56c8aff6fe14f8d1a0f9157f0a0042d1ebb → 22e929791fd20f35358349b2e499344aa36b68b8021befc0c2f80b05d5cb7202
tools/i18n_js_baseline.json:18924 literalSha256 edf97521940f9478c1eb388eb81bddafcfc8c103a5051b889347c705c74591e5 → 0b6b5eccedddf9b009ed24e97cd749aef795f53992b9a75c3501ce123e44cfef
tools/i18n_js_baseline.json:18926 fingerprint 2e18755b1f3d1932446e412e007fcda99a2f4b1db112ebceffd0ebfa60a2e003 → 37c087dcda48f17ce8315ecb9e98ce8ea4e7e05c07b02247e9e15cf63b11383c
```

Hai guard lịch sử RGCLEAN3b/d ghim mọi baseline nguyên byte, nên đổi bốn hash trên làm đỏ thêm CIFIX112/CIFIX116/RGCLEAN3b. Chỉ đổi đối số expected cho đúng tools/i18n_js_baseline.json sang SHA đầy đủ `fe3319f3067d84cdb541b0890b6c28a7f9a5adf36c82051216a8d863098d6ef9` (trước `9f9ec9a457474ad00859b799be2d16e0599211376bf88248cc639c83a7e4741d`). Vẫn kiểm chính xác toàn bộ byte của file đó và mọi file khác; không bỏ test hay nới nội dung/i18n policy. Căn cứ: §4 cho phép sửa red pin shader sau khi in diff, cùng chỉ đạo Test oracles outside WRITE_SET. `i18n-guard-pin-proof.json` lưu từng assertion trước/sau. Cả hai guard và ba bộ replay/mutation liên quan: plain 39/39, preload 39/39.

## Bộ ảnh chủ dự án

E = `/Users/macstudio/hp-world-work/jobs-out/LTOVAL1`. Tất cả JPEG q85, 4:4:4; chú thích tiếng Việt vẽ HTML/canvas, không SVG text. Chín ảnh đã xem riêng từng ảnh:

- owner/truoc_sau_B1.jpg — toàn bowl, trước/sau, mỗi panel 1500×1000.
- owner/cung_dong_bac.jpg — cung +u chủ chỉ mũi tên, trước/sau.
- owner/cung_tay_nam.jpg — cung −u, trước/sau.
- owner/mat_khan_dai_W.jpg — tầm mắt từ W, trước/sau.
- owner/mat_duong_chay.jpg — làn 3, trước/sau.
- owner/T1_dien_thoai.jpg — T1 desktop + điện thoại 390×844 DPR 3, LITE.
- owner/tham_3_phuong_an.jpg — cỏ trơn mặc định / đỏ tối / bê tông.
- owner/hanh_lang_2_phuong_an.jpg — W đầy đủ mặc định / chỉ đoạn thẳng (R7).
- owner/iaaf_so_sanh.jpg — oval OSM và kerb IAAF s 42,195 / R 36,5 bằng nét đứt canvas.

`owner/tom_tat.txt` có 7 dòng, nêu mặc định và 5 câu lựa chọn được yêu cầu; không hỏi/chặn job. `owner/capture.json` lưu tier/gpu, source hashes, timing, matrices, pixels, errors/pageerrors/httpErrors đều [].

Camera B1 từ reference MAC_ATTACH vì tools/match4v4/b1_plan.mjs không có trên BASE: viewport 2400×1600, đúng aerial up và shift 265/2400, URL/giờ/thời tiết/seed giống nhau, ẩn UI/player. BASE sạch phục vụ cổng riêng được cấp ephemeral; AFTER cổng khác. Chặn external requests. Binary thiếu do sparse checkout được phục vụ read-only từ Git object ở ASSETS_SHA ghim `9073cf7f5a87f03794ce3aa3ba1d5ec2421d860e`; không network hay ghi assets. GPU: `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`, T3/T1 thật dưới gpulock. Không dùng SwiftShader cho pixel/perf claims của job.

## Tự kiểm ảnh và hiệu năng

| Gate | BEFORE | AFTER | Kết quả |
|---|---|---|---|
| (a) 60 điểm cách mọi surface/line/stripe/site/stand boundary > 0,3 m | — | 60/60 = 100%; min distance 0,583817 m | ≥96% |
| (b) 10–90% kerb + outer, 12 pháp tuyến ảnh NE JPEG bàn giao | max 23,247445 px, mean 5,847749 | max 1,830381 px, mean 1,571068 | ≤2 px |
| (c) 7 vạch × 2 cung | — | từng hàng 181/181 = 100% | ≥95% |
| (d) control ngoài sân T3/T1 | cùng camera | mean Δ tuyệt đối = 0/255, max = 0/255 | ≤0,5 / ≤2 |
| (f) dolly 0,25 m ở làn 3, residual sau bù projection | max 4,394009 px | max 0,004674 px, mean 0,001680 | không crawl quan sát được |

Mép đo chroma đỏ−xanh chuẩn hóa, trung bình tiếp tuyến 9 px, nội suy song tuyến bước 0,05 px trên JPEG q85 giao chủ (không lấy nearest pixel để tạo bậc giả). Line continuity lấy pixel production B1, threshold green contrast ≥3 byte, search ±0,75 px. Dolly dùng 12 vị trí kerb thẳng, scale về panel 1500 px. Chi tiết/mẫu từng điểm ở capture.json, đo lại bằng analyze.mjs.

Control chọn connected component TURF lớn nhất ngoài site: 676 cell, tâm x 1699,091716 / z 1542,346154, half 100 có phố. Đây là phần nền xa ngoài bán kính chi tiết thành phố; giữ cả ảnh thô và kết quả bằng nhau, không coi nó là chứng nhận toàn thế giới. Công thức sọc ngoài sân còn được source test kiểm nguyên biểu thức.

| (e) Trung vị 300 frame / view / tier (ms) | BEFORE | AFTER | Delta | Ngưỡng max(3%, 0,3 ms) |
|---|---:|---:|---:|---:|
| T3 làn 3 | 16,000 | 16,200 | +0,200 | 0,480 — PASS |
| T3 control | 16,600 | 16,400 | −0,200 | 0,498 — PASS |
| T1 làn 3 | 16,200 | 16,600 | +0,400 | 0,486 — PASS |
| T1 control | 16,300 | 16,100 | −0,200 | 0,489 — PASS |

T1 control lượt đầu 15,9→16,4 (+0,5) vượt tolerance 0,477 khoảng 0,023 ms trên host dùng chung. Giữ số gốc và đo thêm hai cặp: BEFORE [15,9;16,5;16,3], AFTER [16,4;15,7;16,1]; hàng cuối dùng median của ba batch 300 frame/side, không bỏ batch xấu. Mỗi row có __hp.tier + __hp.gpu và draw timing.

LinkProgram + blocking LINK_STATUS: lượt chụp đầu T3 median 9,4→186,3 ms, T1 8,8→152,4 ms (cache state khác nhau). Lượt so thêm trong Chromium mới, tắt GPU shader disk cache ở cả hai bản: T3 9,2→10,6 ms; T1 8,5→9,7 ms. Driver cache không lộ trạng thái, nên không gọi đây là chi phí cold compile tuyệt đối; giữ mọi raw samples. Spec không đặt cap cho compile time.

## Kiểm thử và selector

New regression tests/ltoval1_track.test.mjs: first statement tự nạp register; chỉ dynamic import repo sau đó. AFTER plain 5/5, preload 5/5; cùng test trỏ clean BASE fail 5/5 ở precondition nguồn analytic còn thiếu. Permanent test không gọi git show. Các test đã sửa: plain 19/19 + integration headless 20/20; preload 19/19 + integration 20/20. Existing integration dùng SwiftShader theo thiết kế audit cũ; chỉ xác nhận canvas/worker/draw counts, không dùng cho GPU/perf claim.

SELECTOR_FULL_SKIPPED: fixture survey được 81 test đọc (>40), official selector quyết định FULL; full suite bị spec cấm. Dùng chính graph/reach/modes/stem của primer để lấy union test chịu ảnh hưởng từng file, cộng regression được giao; sau đó official --run với --files-from và pinned --base. Không sửa selector, không chạy full suite. Lệnh selector đều timeout 5400 s, chờ suất không coi là lỗi.

Phạm vi cuối: 26 file thay đổi, union dependency theo từng file = 710 test đầu vào; official selection = 753/1.926 file, không FULL. Bốn lượt bao phủ đúng 753 file được chọn; chạy 752 file, một file Darwin quarantine. Không thiếu selected test (scope-final.json). Các dòng nguyên văn:

```text
TEST_SELECT pass=7969 fail=42 files=723 ms=4738412 skip=33
TEST_SELECT pass=1157 fail=12 files=83 ms=489519 skip=18
TEST_SELECT pass=1373 fail=21 files=97 ms=491854 skip=18
TEST_SELECT pass=1007 fail=12 files=77 ms=531019 skip=18
```

Lượt chính 42 lỗi gồm 40 lỗi BASE/env và hai pin shader/i18n chưa cập nhật tại lúc nhóm root/other chạy. Lượt bổ sung thứ hai có 21 lỗi: 12 BASE/env + 9 assertion qua guard baseline cũ. XB6 và NX131 đã xanh trong lượt bổ sung sau repin; cả năm tệp replay/guard xanh 39/39 plain và 39/39 preload, rồi selector cuối chỉ còn 12 lỗi BASE/env. Giữ nguyên mọi log đỏ ban đầu, không cộng trùng số test giữa các lượt. Kết quả cuối: **0 lỗi mới còn lại do LTOVAL1** (regression-summary.json, capture.json).

Các lệnh đều dùng `timeout 5400s node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base ec3cf4affbf05ece67a052cf1dc2d4ed6929ba0b --files-from E/<danh-sach> --run`; bốn danh sách lần lượt selected-tests.txt, additional-tests.txt, final-extra-tests.txt, newly-selected-guard-tests.txt. Ba lượt bổ sung in TEST_SELECT_DARWIN_SKIP cho tests/fix2fu_watchdog.test.mjs vì watchdog cũ đọc /proc trên macOS; base/env theo quarantine chính thức, CI Linux chạy lại. Existing browser-driven tests được chạy headless theo selector, không dừng vì giới hạn Node của test mới.

Lỗi BASE/env đã đối chiếu: E10/CIFIX73/84/94/NX20/NX225 cùng hai ACTGEAR2 undeclared historical inputs; XB5bSLFU cùng digest last-bit; G5b cùng sai khác float ~2e−16; NX188 thiếu memory evidence trên Darwin; NX86 thiếu prctl; I1e thiếu /proc (cùng test fail và treo trên BASE); NX07/NX75 cần Linux supervisor; NX08/NX76 thiếu /opt/box/game-shot.mjs; server/test/i1a_economy.test.js:50 thiếu /work để mkdtemp, server/test/i1e_internal.test.js:24 đọc /proc/self/task/.../children. Hai test server được chạy focused trên BASE, cùng 2/2 lỗi ENOENT (base-red-server.log). `tests/pages/build_pages.test.mjs:175` cũng fail giống BASE (33 pass/1 fail): working binary assets/art/cde/D_portrait_man_ga.webp có 10.650 byte trong checkout, test chờ blob 42.648 byte; không đổi asset/test để giấu khác biệt môi trường. Không sửa những test này. I1e của selector tiếp tục sau dọn đúng hai fixture PID do lượt này sinh; ancestry + cwd đã xác minh, lưu owned-fixture-cleanup.json. Không signal process job khác.

| File BASE/env | Cùng nguyên nhân trên BASE | Log đối chứng ở E/logs |
|---|---|---|
| tests/cifix73_hermetic_fixtures.test.mjs:58 | ACTGEAR2 historical inputs | base-red-first.log |
| tests/cifix84_nqoc_env_gate.test.mjs:75 | cùng hai input thiếu | base-red-first.log |
| tests/cifix94_nqocq3_input_contract.test.mjs:75 | cùng hai input thiếu | base-red-first.log |
| tests/e10_hermetic_census.test.mjs:97 | cùng hai input thiếu | base-red-first.log, e10-base.log |
| tests/gfx_xb5bsl_slices.test.mjs:105 | digest c665cb47… thay vì 8344… ở cả hai bản | base-red-first.log |
| tests/net/nx77_traffic_fixture_isolation.test.mjs:99 | memoryEvidence unavailable-on-darwin | base-red-first.log |
| tests/nx20_hermetic_inputs.test.mjs:42, :142 | census + G5b float −0,7253087079993067/69 | base-red-first.log |
| tests/nx225_hermetic_census.test.mjs:66, :77 | census E10/NX20 | base-red-first.log |
| tests/nx86_mackit_negative_fixture.test.mjs:8, :34 | Linux prctl supervisor, bốn ca | base-red-first.log |
| tests/v2/i1e_activation.test.mjs:153 | /proc + fixture chưa thoát sau assertion, BASE timeout 300 s | base-i1e.log |
| tests/v2/nx07_migration_scope.test.mjs:12, :17 | Linux supervisor | base-red-v2.log |
| tests/v2/nx08_phone_contract.test.mjs:11, :23 | thiếu /opt/box/game-shot.mjs | base-red-v2.log |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs:32, :88, :107, :207 | Linux supervisor / startup | base-red-v2.log |
| tests/v2/nx76_phone_fixture_ownership.test.mjs:26 | thiếu /opt/box/game-shot.mjs, tám ca | base-red-v2.log |
| tests/pages/build_pages.test.mjs:175 | sparse checkout binary size 10.650/42.648 | base-pages-build.log |
| server/test/i1a_economy.test.js:50 | ENOENT /work/i1a-restart-* | base-red-server.log |
| server/test/i1e_internal.test.js:24 | ENOENT /proc/self/task/.../children | base-red-server.log |
| server/test/nx140_gateway_seq_fuzz.test.js:9, :24, :39 | minimized replay false tại :18/:33; child-rss-ceiling/resource-baseline | base-nx140-parity.log, base-nx140-throw-{1,2,3}.log |

NX140: lượt BASE đầu thiếu node_modules nên không dùng làm chứng cứ tương đương. Đã thêm đúng ignored symlink server/node_modules như candidate, không đổi byte tracked BASE (base-dependency-parity.json). Sau cân bằng: rejection fail đúng assertion :33 và positive fuzz cùng child-rss-ceiling/resource-baseline ở cả hai bản; throw probe có một lượt BASE pass, nên chạy thêm đúng ba lượt focused cố định và giữ toàn bộ kết quả — 3/3 fail đúng assertion :18 như candidate. Đây là lỗi/flaky BASE/env; không nới RSS cap, không sửa backend/test. Lượt standalone candidate và các log BASE ban đầu đều được giữ.

`node tools/diag.mjs`: 0 JS errors, exit 0; `node tools/waterbfs.mjs`: exit 0; `node tools/tour.mjs`: exit 0, đã xem cả 27 frame trong ba contact sheet, không thấy hồi quy LTOVAL1. `gates.json`, logs và tour/*.png ở E. lm_check T1/T3 PASS. BASE không có match4v4 field module/test LT4V4A0 nên điều kiện test giữ xanh đó không áp dụng; deny paths không đổi.

`planBuild({repo, commit: HEAD})` trên commit mã cuối `9d4b0b3a476596e5f40141a2af8d9aa410ad8c50`: mặc định 4.479 file, 56.968 ms, errors=[]; targetProject phocang 4.479 file, 55.965 ms, errors=[]. Lượt trước trên 5a2323302 cũng errors=[] ở cả hai đích (plan-build-first.json). Chỉ lập kế hoạch đọc Git; không build ra dist và không phát hành. Chi tiết plan-build.json. ASSETS_SHA giữ nguyên `9073cf7f5a87f03794ce3aa3ba1d5ec2421d860e`.

Baked street plans: chưa có test so hash baked/source đỏ do thay đổi này; theo R2 không ghi js/gfx/**. Các bộ baked đang dùng hash landuse cũ cần re-bake bằng official tools/gfx/street_bake.mjs trước khi sử dụng; không repin manifest bằng tay.

## Danh mục file thay đổi

| File:line AFTER | Nội dung |
|---|---|
| js/shared/lachtray_track.js:1 | pure constants/site ring/transforms/SDF/CPU classifier và sáu uniform values |
| js/landuse.js:575, :584, :599, :671, :681, :710, :734, :737, :790, :797 | overlay/AA/paint, stripe hook, hai nhánh, uniforms/cache key |
| js/landuse_data.js:4 | file sinh bằng CLI; header/pass/meta/payload (không sửa tay) |
| tools/landuse_stadium.mjs:1 | pass, decode/encode, CLI --apply |
| tools/gen_landuse.mjs:13, :225, :234 | import, pass cuối và encoder chung |
| js/lm/lachtray_exterior.js:25, :294 | plan.track và bỏ đúng part track.lanes; FIELD dòng 7 giữ nguyên |
| tests/ltoval1_track.test.mjs:1 | fit, clearances/rays, raster, jitter, shader/parity/classes |
| tools/qa/ltoval/geometry.mjs:1 | fit độc lập và 720 normal rays |
| tools/qa/ltoval/pixels.mjs:1 | PNG decode/projection/so sánh màu |
| tools/qa/ltoval/capture.mjs:1 | capture Metal, A/B perf, camera, owner sheets/options/compile |
| tools/qa/ltoval/analyze.mjs:1 | đo 60 mẫu, transition/continuity/dolly/control trên frame thật |
| tools/qa/ltoval/job_checks.mjs:1 | BASE byte equality, parcelVeto dry-run, protected hashes |
| tools/qa/ltoval/gates.mjs:1 | cổng ephemeral, assets Git read-only, diag/waterbfs/tour |
| tests và audit/pin/survey ở bảng Test oracles updated | chỉ thay pin/contract của đường chạy |
| KNOWLEDGE.md:1574, :15932, :28944 | cập nhật hai bullet generator và section LTOVAL1 |
| docs/LTOVAL1_REPORT.md:1 | cùng nội dung E/LTOVAL1_REPORT.md |
| E/owner, E/logs, E/*.json, E/tour | ảnh và bằng chứng; không commit binary evidence vào repo |

## Incidental

tools/i18n_js_baseline.json có bốn dòng giá trị hash đổi vì shader đã đổi; hai guard lịch sử có tổng hai dòng expected hash riêng file đó cập nhật theo (6 dòng tổng). Ngoại lệ red pin §4 và Test oracles outside WRITE_SET, đủ diff/proof ở trên. Ngoại lệ pin XB6 cũng được §4 cho phép. Không sửa js/gfx/**, renderer khác, ASSETS_SHA hoặc assets. git diff --check PASS. Không gọi mạng ngoài máy, Meshy, child agent, push, deploy hay release.

Commit mã tiếng Việt trên nhánh riêng `mac/LTOVAL1`: `5a2323302522ebefde24d6d22047d8804912a52d` — Làm mượt đường chạy Lạch Tray bằng SDF và giữ nền ngoài sân. Commit pin guard tiếp theo `9d4b0b3a476596e5f40141a2af8d9aa410ad8c50` — Cập nhật đúng pin bảo vệ i18n cho shader đường chạy (hai dòng expected value). Báo cáo được commit riêng sau khi chốt selector. Renderer và generator trong capture giữ đúng hash của mã đã commit (deliverable-integrity.json).

Worktree BASE tạm E/base và ignored dependency symlink đã được gỡ sau khi xong mọi capture/đối chứng; các server capture đã đóng và lease GPU đã trả. Báo cáo repo và bản E cùng byte.

STATUS: GO
