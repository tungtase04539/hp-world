# CVHKHU2GFUFU — bản xem trước B3 cho chủ dự án

Đã hoàn tất hai chỉnh sửa có thể kiểm chứng độc lập: glyph PHỐ ĐÊM lớn hơn 2 lần trong khung điện thoại 21:00, mực tối có contrast trên 11:1; mặt sau podium được phủ canvas cùng hai hông đã có. Chưa đủ điều kiện GO cho toàn bộ photo-match: MAC_ATTACH vẫn chỉ có README PHOTOREF, không có JPG gốc hoặc bộ freeze G để khảo sát lại V4 và chấm A4. V2/V8 cùng các mục photo còn mở được giữ công khai.

- BASE duy nhất: `8687e6620c8a3b7fccd91104d61b8c30df2784f6`; không dùng ref noibo trên Mac.
- Nhánh riêng: `mac/CVHKHU2GFUFU`.
- Commit production: `713409ec49c1c69b1a7549fd2260421c7ecf5cbf` — `CVHKHU2GFUFU: tăng chữ phố đêm và phủ mặt sau podium`.
- Evidence hiện tại: `/Users/macstudio/hp-world-work/jobs-out/CVHKHU2GFUFU` (E trong báo cáo này). Theo yêu cầu Mac lane cũ, báo cáo có hai alias ở `jobs-out/CVHKHU2GFU`; toàn bộ evidence được giữ thêm trong thư mục con `jobs-out/CVHKHU2GFU/CVHKHU2GFUFU`. Ảnh/log predecessor ở gốc E cũ giữ nguyên.
- Không push/deploy/release/restart dịch vụ, không cài dependency, không fetch mạng, không child agent. `HPW_NO_DEPLOY=1` khi build. Chỉ preview B3, không chứng nhận phát hành.

## Thay đổi và các mục còn mở

| Mục follow-up | Kết quả | Bằng chứng / giới hạn |
|---|---|---|
| V7 night sign | PASS | Panel 11,7×3,55 m dùng hết hàng atlas, vẫn nằm trong silhouette dưới 4,5 m; fit theo cả ascent/descent. Diffuse #1b2a3a, glyph emissive đen trên backing sáng. Phone 21:00 đạt 2,060× chiều cao ink, contrast 11,946:1, không clipping. |
| Podium | PASS bề mặt | Thêm đúng một quad ở shoulder mặt sau không bị tháp che; hai hông giữ canvas đã có. Mặt ngoài đúng normal, lệch khỏi wall box 4 cm, che phủ 231,945 m²; chung bucket cvh_signs. Ảnh detail T1/T3 trước/sau đã duyệt. Không suy ra photo-match khi thiếu JPG. |
| GFU 4 — V5 arch relief | Geometry giữ PASS; photo NOT RUN | Giữ trụ vát/thu đầu, hoa nổi năm cánh, vòm dày, collider/lối đi. Frame FB bị cây che; eye còn trên nước. Không dựng thêm motif hoặc refit theo candidate khi không có ảnh. |
| GFU 5 — V4 khảo sát trên đất | FAIL điều kiện | FB có bốn ties nhưng eye [1088,5965;3,65;788,6694] trên mapped water. Chưa có ≥4 ties độc lập từ originals và residual ≤5% ở eye đất mới. Không tạo ties giả. |
| GFU 6 — V6 shelter/V8 | V6 geometry giữ; V8 photo FAIL | Canopy 6,4×1,7 m, panel 5,4×2,05 m không đổi. V8 frame nhìn sát fabric lân cận, không đủ bằng chứng để dời frontage/cây. |
| GFU 6 — V2 size | FAIL photo mục tiêu | Uprights/plinth giữ kích thước BASE hiện tại; neutral area proxy vẫn >2,0. Mask nhận cả nền, nên không dùng số này để tùy ý thu tượng khi thiếu ảnh/camera độc lập. |
| GFU 7 — A4 palette/massing | NOT RUN đủ | Thiếu RGB tham chiếu; không chấm ordinal/ΔE mới, không nhận render FB làm ảnh owner. Có đủ 16 diagnostic trước/sau bên dưới, kể cả proxy xấu đi. |
| GFU 8 — B3 sheets | PASS tạo lại | Hai cột BASE/SAU; chưa có cột PHOTOREF vì thiếu JPG. JPEG ngày 1800×12570 và đêm 1800×1299; caption Việt, font Be Vietnam Pro đã load, đúng BASE/job hiện tại, không SVG text. |
| GFU 9 — gates/census | Đã đo và chạy; selector bên dưới | NX142/CIFIX108/caps dùng số thật, không nới trần. Các lỗi nền phân loại riêng, không dùng chờ slot làm NO-GO. |

Chữ sản phẩm vẫn qua JSON hiện có → contentTable → contentText → drawUiText. `paintLetter` chỉ dùng uiPlain để đo, còn sink giữ UiText; không đổi nội dung biển/scanner/manifest. Tất cả geometry/texture mới là thủ tục tự vẽ; không dùng ảnh thật làm texture, không đèn hoặc callback mỗi frame mới.

## Khung 21:00 và bề mặt podium

Native Chrome qua gpulock, ANGLE Metal / Apple M5 Ultra. Phone có viewport 844×390, mobile UA, device DPR3; renderer T1 DPR1 được ghi riêng. PC T3 1280×720 DPR1. `rotateHint` tồn tại và ẩn ở landscape; giờ thật đã assert đúng 21:00. Cùng máy bổ sung trước/sau: eye [991;4,8;736], target [962;4,8;758], FOV52. Máy này không thay máy A4.

| Profile | Ink height CSS BASE → SAU | Tỉ lệ | Native median contrast BASE → SAU |
|---|---:|---:|---:|
| Phone T1 | 18,740 → 38,603 px | 2,0599× | 5,075 → 11,946:1 |
| PC T3 | 34,830 → 71,660 px | 2,0575× | 9,631 → 12,207:1 |

Số đo chiếu bounding box font thật của atlas vào quad đã phát, kiểm ink nằm trong UV row; core glyph/background mask erode 2 texel được chiếu vào screenshot gốc để lấy median RGB/luminance. Đây là phép kiểm chữ trong frame, không phải phóng crop atlas hoặc điểm photo. Glyph T1 đi từ median RGB [90,89,84] sang [31,31,31]; backing giữ [228,219,195]. `night-acceptance.json`, `native-night-deliverable.json` và các PNG giữ số liệu/pose/hash nguồn.

Ảnh `deliverable-{BASE,final}-detail-T{1,3}.png` có máy riêng `detail-view.json`, chỉ kiểm coverage của mặt sau podium. Máy được suy từ hình học, ghi rõ supplemental/photoCalibration=false, không làm camera/ties A4. Mặt sau cũ phẳng, mặt sau mới có joints/floor bands/window grid, cùng canvas tự vẽ đã dùng ở hai hông. Tổng module chỉ thêm 2 tris/tier, không thêm material/texture/call.

## Đầu vào và A4

Đã đọc CLAUDE.md, KNOWLEDGE §tọa độ/§5b/§CVHKHU2, spec FB/follow-up và APPROACH qua MAC_ATTACH. README PHOTOREF mô tả originals nhưng directory attachment thực tế chỉ có `README.md`; owner FB là render, không phải nguồn photo độc lập. Đã hỏi optional đường dẫn được phép, chưa có bổ sung. Không quét home, checkout khác hoặc tải ảnh mạng.

`session.json`/`freeze.json` ghi hash cameras/features/route FB trước production edit của job này; files giữ read-only và hash qua toàn bộ capture. Đây là freeze của dữ liệu kế thừa, không phải khảo sát mới hoặc thay receipt pre-modelling còn thiếu từ G. `features.csv` gốc vẫn ghi receipt sau modelling của vòng cũ. `survey-assessment.json` rút qualification độc lập của mọi view: V4/V5 trên water, V2/V6/V7/V8 chưa xác minh, những view khác cũng không thể kiểm ties khi thiếu originals. Máy FB không được refit theo ảnh candidate.

Scorer gốc `photo_metrics.mjs` đã chạy với freeze/hash hợp lệ rồi dừng ENOENT ở JPG V1. Không sửa ROI/mask/exposure/ngưỡng aspect≤0,10 / area≥0,90 / ΔE2000≤15. `partial-mask-metrics.json` chỉ dùng đúng masks/ROI của scorer và reference count/aspect FB đính kèm; không có reference RGB nên ΔE/colourPass=null, completeA4=false. Đây không phải điểm A4. Các thay đổi proxy do palette/geometry/background đều được giữ, không gọi camera chưa qualified là lý do để xóa số xấu.

| View | TIER | Area BASE → SAU (≥0,90; V2 cần ≤1,20) | Aspect error BASE → SAU (≤0,10) |
|---|---:|---:|---:|
| CVH_V1 | 1 | 1.476 → 1.476 | 0.000 → 0.000 |
| CVH_V1 | 3 | 1.458 → 1.458 | 0.000 → 0.000 |
| CVH_V2 | 1 | 2.012 → 2.013 | 0.067 → 0.067 |
| CVH_V2 | 3 | 1.979 → 1.982 | 0.086 → 0.086 |
| CVH_V3 | 1 | 0.906 → 0.906 | 0.356 → 0.356 |
| CVH_V3 | 3 | 0.907 → 0.907 | 0.358 → 0.358 |
| CVH_V4 | 1 | 0.988 → 0.989 | 0.406 → 0.400 |
| CVH_V4 | 3 | 0.984 → 0.984 | 0.280 → 0.299 |
| CVH_V5 | 1 | 0.841 → 0.840 | 0.143 → 0.134 |
| CVH_V5 | 3 | 0.834 → 0.834 | 0.119 → 0.218 |
| CVH_V6 | 1 | 0.975 → 0.975 | 1.111 → 1.111 |
| CVH_V6 | 3 | 0.990 → 0.990 | 1.146 → 1.146 |
| CVH_V7 | 1 | 0.006 → 0.006 | 2.878 → 2.878 |
| CVH_V7 | 3 | 0.004 → 0.004 | 2.771 → 2.771 |
| CVH_V8 | 1 | 0.359 → 0.359 | 0.000 → 0.000 |
| CVH_V8 | 3 | 0.079 → 0.079 | 0.023 → 0.023 |

V4 T3 và V5 T3 aspect proxy xấu đi, V2 chưa ≤1,20, V8 không phục hồi coverage. Không chứng nhận không hồi quy photo gate hoặc điểm 16/20. Các điểm G cũ (V1/V3=11, V2=8, V4=1, V5=7, V6=9, V7=8, V8=5 ở cả hai tier) chỉ là lịch sử trong báo cáo predecessor; không được gán thành điểm của BASE hiện tại hoặc SAU. Chưa có view nào được nhận PASS A4 mới.

Đã duyệt 16 cặp ngày trong `private/review-V1..8.png` (trên T1, dưới T3; trái BASE, phải SAU), phone/PC đêm, detail podium và sheet B3. V1/V3 giữ hình dạng/độ rõ đã được reviewer xác nhận; phần nhìn thấy khác của V5 là biển lớn hơn. V6 không đổi; V7/V8 FB vẫn không phải máy đủ điều kiện. Receipt `visual-review.json`, `self_review.md` ghi giới hạn từng mục.

## Census và deterministic gates

| Ledger | T1 BASE → SAU | T3 BASE → SAU | Cap |
|---|---:|---:|---:|
| Việt–Tiệp | 1213 → 1213 | 1341 → 1341 | 3500 / 9000 |
| cvhkhu | 6413 → 6415 | 8745 → 8747 | 6500 / 18000 |
| Gói hai module | 7626 → 7628 | 10086 → 10088 | 10000 / 27000 |
| Toàn landmark RAW | 141100 → 141102 | 323220 → 323222 | 142000 / 340000 |
| RAW + flame thật | 141662 → 141664 | 324276 → 324278 | 142000 / 340000 |
| Headroom gồm flame | 336 | 15722 | Trần giữ nguyên |
| Audit gồm cây queued | 160372 → 160374 | 363527 → 363529 | Thông tin theo CVHKHU2F finding9 |

NX142 chạy cả plain riêng và cùng release gates có preload; cả hai T1/T3 PASS. `server/test/helpers` sẵn trong checkout, không miễn assertion vì thiếu setup. Upstream subtotal, OLD_COUNTS/OLD_BUDGETS, HVT separate, opt-in/frustum/flames giữ nguyên. NHAKEN2G/CIFIX108 4/4 ở plain và preload, gồm 26 mutation controls, không nới cap. Node checker touched/all T1/T3, tier0/tier2 đều PASS, 0 NaN/bad normals/footprint violation.

`audit-final.log`/`budgets.json`: 11/11 gate true mỗi tier. Thêm đúng 2 tris, city calls delta0, texture+mips delta0, cây delta0, external meshes added0, đường/vỉa hè/neighbours và các capsule routes không đổi, square một draw, zero new updater. Queued vegetation 19272/40307 tris giữ nguyên; vẫn có một record upstream không match trên cả hai source. Audit gồm cây không tự đổi RAW cap.

Native `counts` đếm counter delta quanh renderBufferDirect trên mọi pass, 12 full frames/view. Cả 16 envelope BASE/SAU bằng nhau, delta max0, own max8≤12. Materials/program thực submit mỗi view bằng nhau. Không dùng renderer.info cuối pass T3 làm tổng city draw.

| View/tier | BASE calls | SAU calls | Own max |
|---|---:|---:|---:|
| CVH_V1 T1 | 63..63 | 63..63 | 6 |
| CVH_V2 T1 | 170..170 | 170..170 | 3 |
| CVH_V3 T1 | 806..806 | 806..806 | 2 |
| CVH_V4 T1 | 214..214 | 214..214 | 2 |
| CVH_V5 T1 | 618..618 | 618..618 | 2 |
| CVH_V6 T1 | 61..61 | 61..61 | 7 |
| CVH_V7 T1 | 134..134 | 134..134 | 5 |
| CVH_V8 T1 | 395..395 | 395..395 | 8 |
| CVH_V1 T3 | 77..118 | 77..118 | 6 |
| CVH_V2 T3 | 166..201 | 166..201 | 3 |
| CVH_V3 T3 | 645..680 | 645..680 | 2 |
| CVH_V4 T3 | 197..228 | 197..228 | 2 |
| CVH_V5 T3 | 520..546 | 520..546 | 2 |
| CVH_V6 T3 | 76..115 | 76..115 | 7 |
| CVH_V7 T3 | 157..198 | 157..198 | 5 |
| CVH_V8 T3 | 330..365 | 330..365 | 8 |

Native scene census 1431/1338 mesh calls T1/T3 giữ nguyên; texture count236/240, materials691/528. Texture+mips bytes giữ nguyên 224726826,67 / 721527936,00, delta0 (≤8/32 MiB). Tổng compiled-program cache T1 112→114, T3 240→240; không gọi cache T1 là không tăng. Số program đang submit từng view vẫn bằng BASE. Timing/noise/FPS không chứng nhận theo APPROACH (MEASURE=0); PHOTOPERF trên máy yên tĩnh là lượt riêng.

Worker cold/cache/fallback geometry+metadata PASS; cold/cache textures exact PASS. Exact fallback texture parity vẫn FAIL trên BASE và SAU: 12 drift pairs/tier/root; tám shared cold/fallback hash pairs giống BASE, bốn custom atlas pairs thay theo art. `dedup.json` giữ đầy đủ. Không sửa shared codec hoặc tuyên bố đã chữa drift.

## Kiểm thử và đóng gói

| Nhóm | Kết quả |
|---|---|
| Geometry/integration/photo-features/GFU + regression mới | 70/70 PASS plain, 70/70 PASS preload; 0 skip |
| Regression mới trên đúng BASE | 0 PASS / 6 assertion FAIL ở cả plain và preload; không setup/import failure |
| NX142 riêng plain | 2/2 PASS; BASE plain cũng 2/2 PASS |
| Caps + CIFIX108 | 4/4 PASS plain, 4/4 PASS preload; 26 mutation controls |
| A1/A10/A11/NX142/REL2/RG2/caps | 66 PASS / 1 base/env FAIL A10; không skip |
| CENTRALSTRIP năm tệp | 23/23 PASS |
| czp2_release_refs/glb_parts/cifix116 | 21/21 PASS |
| lm_check touched/all/tier0/tier2, waterbfs, brand grep | PASS |
| offgraph | Exit0, unknown0, missing0, unverified guards0; source pins giữ byte BASE |
| syntax / git diff --check | PASS |

Regression `tests/cvhkhu2_gfufu_sign_podium.test.mjs` self-register ở statement đầu, mọi product import/probe qua CVHKHU2_ROOT. Cùng byte test đo emitted geometry/UV và painter sink thật; red BASE vì glyph cũ nhỏ, glyph emissive chưa đen, rear podium trống. Final green cả plain/preload, không skip.

A10 geometry helper hash có cùng hai drift spire/roseWindow trên BASE/candidate arm64, cùng source kit; ghi base/env và giữ oracle (`a10-comparison.json`). Diag BASE/SAU cùng exit1, cùng bảy missing-resource console errors; invariants khác không lỗi. Native capture/counts mỗi root/tier có11 console errors, night/detail7; không page/shader error mới. Có path footstep random khác giữa root ở capture/counts: kiểm từng path cho thấy đều thiếu trên cả BASE/SAU, không nhận exact multiset path là giống. `native-error-comparison.json`, `diag-comparison.json`.

Build thật đã chạy `HPW_NO_DEPLOY=1 timeout900 node tools/build_pages.mjs --out <owned tmp>/pages-final`, exit0. `version.json.sha` = `713409ec49c1c69b1a7549fd2260421c7ecf5cbf`; signs JSON hash `4ad77aa42050eec2cec67416b91115ef6d5509697a3f3c5e838eba589ffa8494`, byte-identical. QA/detail/readme/report edits sau build không thay production/manifest; packaging-source-equality.json xác nhận cả tám source bytes trùng commit build, capture native và working tree. Output chỉ local, không deploy. Receipt `packaging-receipt.json`, `build-version.json`, `build-pages.log`.

## Test selector

Lệnh bắt buộc, đúng primer ngoài checkout và BASE ghim; timeout7200 s (≥90 phút), không chạy full suite:

```text
timeout 7200 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 8687e6620c8a3b7fccd91104d61b8c30df2784f6 --run
TEST_SELECT pass=8463 fail=30 files=782 ms=4529844 skip=27
```

Exit1 do 30 failure ở 15 tệp đã đối chứng BASE. Selector chọn783/2031, full=no; một Darwin quarantine `tests/fix2fu_watchdog.test.mjs` được ghi TEST_SELECT_DARWIN_SKIP (base/env), 782 file thực chạy. Preview cuối gồm cả README/report vẫn đúng cùng tập783, không additions/removals (`selector-coverage.json`). Đã reconstruct đúng mười changed paths ban đầu để so tập với bản cuối, không suy diễn từ chỉ số đếm. Không có SELECTOR_FULL, không chạy full suite.

Chờ slot818423 ms rồi lấy slot4/6; thời gian chờ không phải NO-GO. Các browser regression có sẵn đã chạy headless theo selector. SwiftShader trong compatibility tests không được dùng làm chứng cứ native art/perf; chứng cứ của job dùng gpulock/Metal riêng. Main run đã hoàn tất, không timeout hoặc tiếp tục dở dang.

| Nhóm | File | PASS | FAIL | Skip / todo |
|---|---:|---:|---:|---:|
| root+net (register) | 233 | 2007 | 10 | 5 / 1 |
| v2 | 173 | 2709 | 15 | 2 / 0 |
| pages+wave7+mapdata | 39 | 441 | 1 | 0 / 0 |
| other | 88 | 1197 | 0 | 15 / 0 |
| server | 249 | 2109 | 4 | 4 / 0 |

Tổng Node là8463 PASS/30 FAIL, 26 skip +1 todo; primer gộp hai loại thành skip27 ở dòng cuối. Các skip/todo có sẵn; regression mới và gói riêng70/70 không skip. Không gọi dòng selector là xanh hoàn toàn.

| Tệp | FAIL main / BASE | Nguyên nhân và bằng chứng |
|---|---:|---|
| tests/a10_lm_night.test.mjs | 1 /1 | Hai helper hash spire/roseWindow trên arm64 giống BASE; kit source giữ nguyên. a10-comparison.json, base-a10.log. |
| tests/gfx_xb2c_health_world_t1.test.mjs | 1 /1 | Cùng sáu404 assets_lite/horizon/land.png; mọi phase timing/worker khác hoàn tất. world-cache-comparison.json. |
| tests/gfx_xb2c_health_world_t3.test.mjs | 1 /1 | Cùng sáu404 assets/horizon/land.png; normalized cause JSON bằng BASE. Cùng receipt. |
| tests/gfx_xb5bsl_slices.test.mjs | 1 /1 | Cùng206449 bytes, actual tape hash c665cb47… vs pin8344fb6b…; base-xb-slices-mapping.log và selector-0-failure-3.txt. |
| tests/gfx_xb9_mapping.test.mjs | 1 /1 | Cùng unlisted gear_kiosk:gear_gate_body, không liên quan quad cvh_signs; cùng log BASE và selector-0-failure-4.txt. |
| tests/nx86_mackit_negative_fixture.test.mjs | 4 /4 | Darwin thiếu prctl; base-nx86-ridge.log, bốn failure source không đổi. |
| tests/world1_ridge_dragons.test.mjs | 1 /1 | Cùng ridge Chùa Dư Hàng hash trên Mac khác historical pin; base-nx86-ridge.log. |
| tests/v2/i1e_activation.test.mjs | 1 /1 | Cùng ENOENT scandir /proc; BASE có qualification cwd riêng dưới đây. |
| tests/v2/nx07_migration_scope.test.mjs | 2 /2 | NX75 supervisor yêu cầu Linux /proc/prctl; base-v2-linux.log. |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | 4 /4 | Cùng supervisor unsupported Darwin và startup wait; hai ca khác PASS. Cùng log BASE. |
| tests/v2/nx76_phone_fixture_ownership.test.mjs | 8 /8 | Cùng hook thiếu /opt/box/game-shot.mjs; base-v2-linux.log. |
| tests/pages/build_pages.test.mjs | 1 /1 | assets/art/cde/D_portrait_man_ga.webp10650 !=42648; blob và ledger byte-identical. pages-art-pin-comparison.json. |
| server/test/i1a_economy.test.js | 1 /1 | Cùng ENOENT /work/i1a-restart-*; base-server-i1-comparison.json. |
| server/test/i1e_internal.test.js | 1 /1 | Cùng ENOENT /proc/self/task/<pid>/children trước timeout fixture; cùng receipt. |
| server/test/nx140_gateway_seq_fuzz.test.js | 2 /3 | Sync control cùng false!=true tại line18; seeded-valid cùng child-rss-ceiling/resource-baseline. Async control main PASS nhưng BASE FAIL line33; giữ công khai khác biệt này, không tính nó thành lỗi mới. nx140-comparison.json. |

Cả15 test files có failure giữ nguyên byte BASE (`base-failure-test-byte-proof.json`). Nhãn base/env theo quy tắc Mac nghĩa là lỗi đã tái hiện trên BASE; không khẳng định mọi mapping/hash/art finding đều do Darwin gây ra. Không sửa các test hoặc feature không thuộc nhiệm vụ để làm xanh.

NX140 seeded-valid có đủ detail main lần này: failure/caseName/faults/child runtime JSON giống BASE, chỉ khác evidence directory; không thiếu assertion như lượt predecessor. Cả hai có handler/logger/uncaught faults0, child exit1, không timeout và stderr0. Raw sanitized result/trace được lưu ở raw-nx140-BASE và raw-nx140-final, rồi dọn đúng hai temp directories có receipt. Không nới RSS cap hoặc bỏ control.

Riêng I1e v2: Mac /proc error để lại hai fixture nodes. Đã kiểm fresh ancestry từ shell timeout riêng và cwd trong worktree ngay trước từng SIGTERM, dọn từ lá lên. BASE giữ nguyên byte test/implementation và dùng evidence-only adapter chỉ chuyển cwd của detached timeout fixture từ archive về worktree để đáp ứng luật host; không shim /proc, đổi errno hoặc assertion. Cùng test đỏ ENOENT /proc. Adapter/runner/hash/result tại base-i1e-comparison-setup.json; hai cleanup proof riêng cho main/BASE giữ đủ PID/cwd/ancestry.


## Test oracles updated

Căn cứ owner test-oracle rule 14/11 và task CVHKHU2GFUFU mục1–2/4: glyph phải ≥2×, podium thêm facade, chạy lại NX142/full list task9 với totals thật. Không bỏ test/negative control, không nới cap hoặc sửa assertion không liên quan.

| File:line | Trước → Sau | Căn cứ |
|---|---|---|
| tests/cvhkhu2_gfu_legibility.test.mjs:28 | Probe nhận sign triangles khi mọi vertex y>2 → đúng hai triangle đầu của sign span | Glyph cao hơn làm board xuống dưới 2 m nhưng vẫn trên plinth; lọc theo cao độ cũ bỏ mất board. Giữ nguyên mọi assertion về silhouette<4,5 m, glyph aspect, calls và các feature khác. |
| tests/nx142_lm_budget.test.mjs:26 | cvhkhu T1/T3 6413/8745 →6415/8747 | Một podium quad thật +2 tris mỗi tier; subtotal/caps/old rows không đổi. |
| tests/lm/nhaken2g_caps.test.mjs:25 | Tổng gồm flame T1/T3 141662/324276 →141664/324278 | Cùng census +2, cap142000/340000 và 26 mutation controls giữ nguyên. |

## Scope, Incidental và cleanup

`protected-files.json` xác nhận world/index/registry/idle/site/kit/polygons, signs/material JSON, scanners/build/manifest giữ byte BASE. Activities tabs, Board host APIv1 và fishing/kite split không đổi; không tạo import/callback mới trong runtime. KNOWLEDGE chỉ thêm hai dòng trong mục CVHKHU2; các file khác ngoài hai builder là test census/regression, QA riêng và báo cáo.

Incidental: không có census/registry/count fixture edit chỉ vì thêm file. Ba oracle ở trên là thay đổi có chủ đích để theo feature/census thật, không blanket repin. Evidence/ảnh owner không commit. BASE được export từ đúng Git object vào temp riêng dưới `hp-world-work/tmp`, link cùng node_modules/server/node_modules có sẵn; Git alternates chỉ đọc, không fetch.

Đã dọn đúng export BASE, output build và temp root do job tạo: `/Users/macstudio/hp-world-work/tmp/CVHKHU2GFUFU-ebvry9db`; symlink E/base đã tháo. Hai NX140 seed temp folders có đường dẫn từ assertion cũng đã archive rồi dọn; không quét/dọn TMP chung. Native capture/night/counts/worker/owner/detail đều closed=true, sourceStable=true, harness errors rỗng; server/Chrome riêng đã đóng. cleanup.json giữ receipt, ảnh/log/JSON còn trong E.

Mọi signal thủ công chỉ áp dụng process do session này sinh, sau kiểm ancestry/cwd: hai fixture main, hai fixture BASE, và một evidence watcher riêng được restart. Không signal theo tên/port/base SHA hoặc chạm process job khác. Watcher main sau khi dọn thành công đã thử ps một PID vừa thoát và trả exit1; đó là lỗi inspection sau cleanup, không có signal thêm hoặc fixture còn sống (i1e-watcher-result.json). Không biến lỗi support script này thành kết quả test xanh giả.

Báo cáo canonical nằm ở docs và E hiện tại; hai tên report theo yêu cầu Mac lane được ghi cùng nội dung ở E cũ. Bằng chứng hiện tại có bản hardlink trong E cũ/CVHKHU2GFUFU, giữ nguyên ảnh/log predecessor ở ngoài thư mục con đó. Bản predecessor report đã được lưu riêng trước khi cập nhật alias.

Cần originals PHOTOREF cùng freeze G hợp lệ để xử lý V4 trên đất, đối chiếu relief V5, shelter/avenue V6/V8, kích thước V2 và palette/massing V1/V3/V5, rồi chấm lại đủ16 combo bằng scorer/ngưỡng cũ. Không dùng chữ đẹp hơn, geometry pass hoặc chờ slot để thay photo-match gate.

STATUS: NO-GO: thiếu ảnh gốc/freeze G để khảo sát V4 trên đất và chấm A4; V2/V8 cùng các photo gate còn mở, chưa chứng minh không hồi quy photo-match.
