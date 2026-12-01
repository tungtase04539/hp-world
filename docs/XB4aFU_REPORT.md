# XB4aFU — mây, identity và gate mặt trời (2026-11-06)

Runtime dùng được manifest chỉ có 5/9 trạng thái mây authored, giữ fallback xác định cho 4 trạng thái thiếu. Fallback đạt hình thái C8; identity mặc định đạt ngoài low-sun; K07 được báo riêng là intended design delta. Gate azimuth có hiệu lực là 0,6°. Còn 9 variant KTX2 dưới ngưỡng X0e nên 5 cặp row vẫn ở quarantine.

## Đầu vào và phạm vi

Primer được đọc trước; tiền điều kiện nội dung 4/4 đạt, SHA-256 attachment 22/22 khớp. Baseline là bản sao cố định của snapshot đầu vào noibo sau XB4a; không dùng lịch sử, ancestry, ref hay kiểm commit-id. Không có tác tử con, cài gói, gọi mạng ngoài, push hay deploy.

Bốn commit đầu lần lượt xử lý nhiệm vụ 1–4; commit thứ năm hoàn thiện tài liệu, bằng chứng và đối chiếu. Mọi sửa đổi thuộc allowlist. Không đổi X0e/X0d/XB3, daynight hay game; không commit raster/KTX2. KNOWLEDGE.md chỉ nối một mục XB4aFU tại cuối. API: 25/25 regex export của snapshot còn khớp và mọi chữ ký hàm giữ nguyên, bao gồm installSky2, keyBlend, lightAt, weatherLight, fogDensityMul, createClouds, createCloudShadow, createSky2.

Bằng chứng gốc tại /work/evidence/xb4afu/: preconditions.json, input_sha256.json, provides_contract.json, check_provides.py, provides.txt, check_scope.py, scope.json, diff_stat.txt. Đối chiếu phạm vi dùng hash nội dung từng tệp của snapshot, không dựa vào lịch sử Git.

## 1. Encode và manifest mây PARTIAL

Adapter chỉ thay tham số packer X0e đã xuất: cấu hình gốc E2/Q255/lanczos3; sau đó E3, E4, E5; E5 với box/tent/mitchell/kaiser/lanczos4; cuối cùng E5/Q240/lanczos3. Input mask của packer là RGBA8; không có đường bit-depth cao hơn được xuất, Q255 đã là tối đa. Không thay ảnh/reference, alpha semantics, verifier, decoder hay ngưỡng mask ≥34 dB tại L0/L2.

Mỗi variant dừng ngay lần đầu đạt; nếu không có lần nào đạt, giữ candidate có PSNR nhỏ nhất giữa hai mip cao nhất để làm bằng chứng. encodingChoices trong xd6_rows.json ghi lựa chọn, hash và trạng thái publication của từng variant, kể cả quarantine; qc/xd6/*.attempts.json giữ mọi lần thử. Durations nằm ở encode_results.json, không đưa vào manifest xác định.

Kết quả: 16 nguồn, 32 variant, 113 lần thử; 23 variant đạt, 9 trượt. Không cứu thêm được row. Manifest publication gồm 11 row/22 file; 5 cặp bị loại hoàn toàn, kể cả FULL fx_lightning_bolts đạt nhưng LITE trượt. Command encode thoát 1 có chủ ý vì MASK_QUALITY. encode_audit.json kiểm hash/bytes của cả 32 file, lựa chọn đầu tiên đạt hoặc candidate tốt nhất khi toàn bộ trượt, và ngưỡng 34 dB của cả 113 lần; tất cả kiểm tra audit đạt.

| Row | FULL: lựa chọn | FULL PSNR L0 / L2 dB | LITE: lựa chọn | LITE PSNR L0 / L2 dB | Publication |
| --- | --- | --- | --- | --- | --- |
| cloud_clear | E2/Q255/lanczos3/8-bit | 40.941 / 36.110 | E2/Q255/lanczos3/8-bit | 38.825 / 34.363 | PASS |
| cloud_cloudy | E3/Q255/lanczos3/8-bit | 35.844 / 31.257 | E5/Q255/lanczos3/8-bit | 34.588 / 30.089 | QUARANTINE |
| cloud_overcast | E2/Q255/lanczos3/8-bit | 43.184 / 38.345 | E2/Q255/lanczos3/8-bit | 41.342 / 36.030 | PASS |
| cloud_drizzle | E2/Q255/lanczos3/8-bit | 45.621 / 41.853 | E2/Q255/lanczos3/8-bit | 44.280 / 39.535 | PASS |
| cloud_showers | E4/Q255/lanczos3/8-bit | 35.204 / 31.398 | E2/Q255/lanczos3/8-bit | 34.720 / 31.637 | QUARANTINE |
| cloud_thunderstorm | E3/Q255/lanczos3/8-bit | 35.184 / 31.396 | E3/Q255/lanczos3/8-bit | 34.793 / 31.339 | QUARANTINE |
| cloud_fog | E2/Q255/lanczos3/8-bit | 45.821 / 40.374 | E2/Q255/lanczos3/8-bit | 43.734 / 36.719 | PASS |
| cloud_cold | E5/Q255/lanczos3/8-bit | 36.070 / 31.297 | E3/Q255/lanczos3/8-bit | 34.433 / 30.223 | QUARANTINE |
| cloud_humid | E2/Q255/lanczos3/8-bit | 43.418 / 39.388 | E2/Q255/lanczos3/8-bit | 42.332 / 37.874 | PASS |
| puddle_mask_road | E2/Q255/lanczos3/8-bit | 43.817 / 38.128 | E2/Q255/lanczos3/8-bit | 41.479 / 35.186 | PASS |
| puddle_mask_paver | E2/Q255/lanczos3/8-bit | 40.795 / 36.245 | E2/Q255/lanczos3/8-bit | 38.936 / 34.356 | PASS |
| puddle_mask_scatter | E2/Q255/lanczos3/8-bit | 41.193 / 36.624 | E2/Q255/lanczos3/8-bit | 39.801 / 34.798 | PASS |
| fx_splash_sheet | E2/Q255/lanczos3/8-bit | 38.691 / 34.895 | E2/Q255/lanczos3/8-bit | 37.501 / 34.412 | PASS |
| fx_rainstreak_sheet | E2/Q255/lanczos3/8-bit | 46.122 / 39.951 | E2/Q255/lanczos3/8-bit | 42.767 / 38.783 | PASS |
| fx_lightning_bolts | E2/Q255/lanczos3/8-bit | 39.727 / 34.961 | E5/Q255/lanczos3/8-bit | 38.109 / 33.503 | QUARANTINE |
| fx_lightning_intracloud | E2/Q255/lanczos3/8-bit | 41.083 / 37.291 | E2/Q255/lanczos3/8-bit | 40.021 / 36.760 | PASS |
Bằng chứng: encode.txt, encode_audit.json, ktx2/encode_results.json, ktx2/xd6_rows.json và ktx2/qc/xd6/. Không chạy lại toàn bộ ảnh thật lần hai; kiểm tái lập của adapter chạy hai lần trên fixture tổng hợp, so byte và manifest.

createClouds tải compact array theo STATES cho clear/overcast/drizzle/fog/humid. install.ready đọc 5 lớp này một lần rồi ghép vào array chín lớp, giữ các lớp seeded cho cloudy/showers/thunderstorm/cold. Sky và shadow CPU cùng dùng các nguồn đã ghép. Manifest đủ chín trạng thái vẫn giữ array compressed; texture system sở hữu source, clouds sở hữu merged array/pair. info().fallback trả {states:[cloudy,showers,thunderstorm,cold]}, luôn truthy khi thiếu; lỗi tải array dùng toàn fallback và lưu loadError. Đổi state/blend không thêm shader variant.

## 2. Hình thái fallback

fbm tuần hoàn năm octave bắt đầu từ 160 cell/tile, tương đương khoảng 38 m/cell ở cloudy. Histogram mid-rank 256 bin mở dải giá trị cho ngưỡng coverage. Seed, remap trước blend, gió/game-time, T0 static và API giữ nguyên. Node đếm component bốn láng giềng, diện tích tối thiểu bốn pixel, trên lưới 512²/600 m có cùng projection/sun/LOD với probe. Seed probe và seed19 được kiểm cho T3/T2.

Kiểm thử mới đỏ trên thuật toán snapshot: T3/seed probe có 2 component, dưới 5; sau sửa có 7, seed19 có 8. Bằng chứng morph_experiment.json giữ cả cấu hình thử không đạt, task2_red.txt/task2_green.txt giữ kết quả trước/sau.

Probe --fallback-only bỏ riêng cloud rows khỏi input; puddle rows đã đạt vẫn được decode. Cả hai run chỉ dùng một Chromium tại một thời điểm:

| Profile | Patch ≥5 | Cạnh eye S/E/N/W ≥2 | Bước mean dome / ground ≤0,05/s | Program mới sau warm | Probe |
| --- | --- | --- | --- | --- | --- |
| T3 | 7 | 10 / 6 / 8 / 8 | 0.022762 / 0.024446 | 0 | PASS |
| T2 | 7 | 10 / 6 / 8 / 8 | 0.022762 / 0.024446 | 0 | PASS |

Nguồn: probe_fallback_t3/probe.json, probe_fallback_t2/probe.json và contact/legend JSON tương ứng. Đã xem contact T3 fallback để kiểm lớp/khung có nội dung.

## 3. Identity mặc định và K07

Bước identity chấm đúng K05, C8, overcast, thunderstorm, K12; gfx4a_lowSunEnabled=1 và lowSunWeight=0 ở cả năm. Observer bare sky tắt clouds/flash, dùng cùng live uniforms trên hai dome. Mỗi điều kiện phải mean ΔE ≤0,5 và p95 ≤1. Cả 25 cặp (năm điều kiện × năm profile) đạt mean/p95=0/0. C4_variant vẫn có ảnh composition và mirror, không đưa vào identity.

K07 được ghi riêng với nhãn intended design delta, không đi vào gate identity. Chip thiết kế XD6 khác HPSky tại 17:20; giữ hành vi cờ tương thích:

| K07, tất cả 5 profile | ΔE mean so HPSky | ΔE p95 so HPSky |
| --- | --- | --- |
| with-fix (cờ=1) | 9.402067 | 27.636087 |
| without-fix (cờ=0) | 0.000000 | 0.000000 |

Test Node mới kiểm lowSunDesat=0 trên hai miền ngoài support và tại hai biên; skyColorJS ở observer chip K05 khớp skyRadiance legacy trong 1e-12. Cờ gfx4a_lowSunEnabled=0 trả legacy ở K07. Các hợp đồng này vốn đã xanh trước sửa probe (task3_before.txt) và tiếp tục xanh sau đó (task3_after.txt); không cần thay đổi runtime cho hợp đồng này.

## 4. Gate mặt trời có hiệu lực

Binding gate: elevation ≤0,3° và azimuth làm tròn ≤0,6° trên từng quan sát. XD6 ghi azimuth nguyên; công thức builder đối với số đã làm tròn có thể lệch 0,498119°. tod.js giữ nguyên toàn bộ byte và phép toán.

| Ngày | Gate elevation / azimuth ° | Sai số elevation max ° | Sai số azimuth max ° | Đạt |
| --- | --- | --- | --- | --- |
| oct05 | 0,3 / **0,6** | 0.070950 | 0.520297 | 14/14 |
| jun20 | 0,3 / **0,6** | 0.066953 | 0.491917 | 14/14 |
| dec15 | 0,3 / **0,6** | 0.076908 | 0.582016 | 14/14 |

sun_gates.json giữ đủ 42 actual/expected, sai số và gate; 42/42 đạt. Gate này cũng là điều kiện có hiệu lực trong docs/gfx/XB4a_SKY.md.

## Probe manifest verified — các bước 3–7

Một Chromium SwiftShader, viewport 512², service worker bị block, ba run tuần tự: manifest verified đủ năm profile; fallback-only T3; fallback-only T2. Mỗi run có 0 shader error, 0 GL error, 0 pageerror, 0 request hỏng; mọi gate đều đạt. Hai program sky được warm; các golden condition không tạo program mới. Số chương trình family trước/sau patch bằng nhau.

Bước 3 identity mặc định và K07 riêng; bước 4 JS/GPU mirror; bước 5 bóng/morphology/motion/horizon; bước 6 cross-fade; bước 7 decode array. Tất cả đạt trong các run được liệt kê.

Các số readback/ΔE dưới đây chỉ kiểm consistency giữa các observer trên cùng SwiftShader. Không kết luận màu hiển thị, aesthetics, FPS, frame-time hay GPU performance.

| Profile | Lit family trước / sau | Program mới | Mirror max byte ≤3 | Shadow mean byte ≤3 | Patch | Cạnh eye max | Crossfade dome / ground ≤0,05/s |
| --- | --- | --- | --- | --- | --- | --- | --- |
| T3 | 12 / 12 | 0 | 2 | 0.10806 | 7 | 10 | 0.025110 / 0.025865 |
| T2 | 12 / 12 | 0 | 2 | 0.10806 | 7 | 10 | 0.025110 / 0.025865 |
| T2M | 12 / 12 | 0 | 1 | 0.10423 | 7 | 10 | 0.025451 / 0.025855 |
| T1 | 9 / 9 | 0 | 2 | 0.09051 | 9 | 12 | 0.024971 / 0.024997 |
| T0 | 8 / 8 | 0 | 2 | 0.09051 | 9 | 12 | 0.024876 / 0.024919 |

Dịch chuyển trong 10 giây game: 50,390625 m ở T3/T2/T2M/T1, T0=0 theo thiết kế. Đây là đo không gian từ hai mask; horizon cutoff đều đạt. Step 7 xác thực compact authored array và merged nine-layer array riêng; không đánh đồng 5 lớp publish với 9 lớp authored:

| Profile | Cloud decoded w / levels / authored | Merged layers | Fallback states | Puddle w / levels / layers | Format predicted=actual | Step 7 |
| --- | --- | --- | --- | --- | --- | --- |
| T3 | 1024 / 11 / 5 | 9 | 4 | 1024 / 11 / 3 | BC7 | PASS |
| T2 | 1024 / 11 / 5 | 9 | 4 | 1024 / 11 / 3 | BC7 | PASS |
| T2M | 512 / 10 / 5 | 9 | 4 | 512 / 10 / 3 | BC7 | PASS |
| T1 | 256 / 9 / 5 | 9 | 4 | 256 / 9 / 3 | BC7 | PASS |
| T0 | 256 / 9 / 5 | 9 | 4 | 256 / 9 / 3 | BC7 | PASS |

Nguồn: probe_verified/probe.json, probe_inputs.json, cost.json, composition_console.json, composition_*_contact.png, arrays_*_contact.png. Đã xem contact composition T3, authored/puddle arrays T3 và fallback T3; legend lưu thứ tự panel. Toàn bộ probe dùng publication manifest, không dùng --include-quarantine.

## Kiểm thử trước/sau và suite theo tên

Lệnh focused:

    node --import ./tests/net/register.mjs --test tests/gfx_xb4a_*.test.mjs

Snapshot có 25/25 đạt (unit_base.txt, 5,297 s). Task1 red có ba lỗi thực: subset không được tải, lỗi decoder subset bị bỏ qua, thiếu encodingChoices; task1_green.txt đạt 11/11. Task2 red không đạt số component; task2_green.txt đạt 28/28. Final focused đạt 29/29, 0 fail/skip, 17,130 s <90 s (unit_final.txt). Test low-sun vốn xanh trước thay đổi probe như ghi ở trên.

Whole-suite gate giữ cùng phạm vi với XB4a: tất cả tests/*.test.mjs, chạy tuần tự cùng dependencies được cấp, preload giống nhau. Không gộp số của server/nested suites vào kết quả này.

    node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-reporter=/work/evidence/xb4afu/reporter.mjs tests/*.test.mjs

Baseline chạy trên bản sao cố định ngoài repo hiện tại. Lượt live-tree ban đầu đã dừng trước sửa runtime để tránh lẫn code; interrupted_suite_base.* được giữ nhưng không dùng làm baseline. Suite final chạy sau khi các Chromium/encoder đã đóng. JSONL reporter giữ tên đầy đủ, file, trạng thái, lỗi và summary; compare_suites.py đối chiếu theo file + chuỗi tên cha/con.

| Cây | Tests | Pass | Fail | Skip | Todo | Thời lượng suite s |
| --- | --- | --- | --- | --- | --- | --- |
| Snapshot | 2297 | 2182 | 9 | 105 | 1 | 756.525 |
| Final | 2301 | 2186 | 9 | 105 | 1 | 638.171 |

Theo tên: 0 lỗi mới, 0 lỗi được giải quyết, 0 tên bị mất, 4 test mới đều pass.

| Lỗi có sẵn trên snapshot | Final |
| --- | --- |
| tests/a9_trees.test.mjs :: J5 corridor sites, all placement records and total TIER 1 triangles retain the base contract | fail |
| tests/d5_brand.test.mjs :: all shipped VI/EN keys and text are complete and intact | fail |
| tests/e10_hermetic_census.test.mjs :: E10 every pinned Git, host or box input declares its environment contract | fail |
| tests/e15_vehicle_lamps.test.mjs :: E15 allowed shader statements are pinned; interfaces and texture reads equal base | fail |
| tests/e3b_buildings.test.mjs :: E3b A: toàn bộ hero keep có số phận, không còn mất không giải thích | fail |
| tests/gfx_capture_gate.test.mjs :: X0aF parity refuses mismatched noise tier, MSAA, state and incomplete captures | fail |
| tests/gfx_patch_audit.test.mjs :: X0a all static shader targets exist | fail |
| tests/j11_phone_fit.test.mjs :: every J11 CSS rule excludes the desktop HUD | fail |
| tests/j12b_spots.test.mjs :: two generator runs produce byte-identical checked-in outputs | fail |

Bằng chứng: suite_base.jsonl, suite_final.jsonl, suite_base_summary.json, suite_final_summary.json, suite_comparison.json. Các skip/todo được giữ nguyên trạng thái, không coi là pass.

Water graph: node tools/waterbfs.mjs đạt **5/5** — Cửa sông Cấm, Bến Nghiêng Đồ Sơn, Hòn Dấu, Bến Cát Bà, Vịnh Lan Hạ. Log waterbfs.txt và water_debug.png. Chưa nối game nên không chạy diag/tour toàn game; integration và GPU thật thuộc XB4H.

## Bàn giao

Mã hỗ trợ subset đã hoàn tất; chỉ những row/file trong ktx2/xd6_rows.json mới được phép đưa vào quy trình publication của chủ sở hữu. Bốn cloud state còn thiếu và fx_lightning_bolts tiếp tục cách ly vì QC. Không repin ASSETS_SHA hoặc publish từ hộp. Muốn có toàn bộ chín cloud authored cần giải pháp encoder/pipeline khác vẫn qua nguyên gate X0e.

Các lệnh probe đã chạy:

    node tools/qa/gfx/xb4a_probe.mjs --ktx2 /work/evidence/xb4afu/ktx2 --out /work/evidence/xb4afu/probe_verified
    node tools/qa/gfx/xb4a_probe.mjs --fallback-only --profile T3 --ktx2 /work/evidence/xb4afu/ktx2 --out /work/evidence/xb4afu/probe_fallback_t3
    node tools/qa/gfx/xb4a_probe.mjs --fallback-only --profile T2 --ktx2 /work/evidence/xb4afu/ktx2 --out /work/evidence/xb4afu/probe_fallback_t2

STATUS: PARTIAL: 9/32 variant KTX2 vẫn trượt QC X0e, 5 cặp row còn quarantine; runtime PARTIAL manifest và các gate code/probe đã đạt.
