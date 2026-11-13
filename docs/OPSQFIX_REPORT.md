# OPSQFIX — bản ứng viên NO-GO

Nền mặc định đã đổi thành một mesh granite xám, vòng đài phun cùng cao độ, bể mở có nước thấp hơn coping, Quán Hoa còn một sàn đỏ/xám core. Các gate bắt buộc còn FAIL; không đề nghị merge hoặc phát hành bản này. Không push, deploy, cài đặt, tải asset mới hoặc dùng tác tử con.

## SHA, phạm vi và dữ liệu

- Base ghim: `d765e7143a99711cbbd64f7a3f16665bb4df605c`; không dùng local noibo làm diff target.
- Code: `fede687be9bba5bc9a727d56c01095dc925f9f94` (trước commit báo cáo/dữ liệu cuối). Các commit trước: b9c3cee18 (ứng viên), e0495d03e (khóa UV chuẩn).
- SHA-256 ba file sản phẩm: `ce5e59426ba69e3e32ec3e3e8c09d1945452f2084e08c904b0d26d8290d2dde1`. Cả hai capture sau mang sourceSha của commit code trên và hash khớp byte source hiện tại.
- Native arm64, Node 24.22.2; GPU mọi lượt A3/A5/A6: `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`. gpulock giữ một lease cho job, các Chrome phần cứng chạy tuần tự, ANGLE Metal.
- Chỉ WRITE_SET thay đổi. Không có Incidental cuối cùng. Thử sửa một số snapshot NX142 đã được hoàn nguyên trước commit vì đây là test read-only và thay đổi tổng đến từ bỏ quad, không phải census file mới.
- Đọc CLAUDE.md và các phần KNOWLEDGE về tọa độ, địa hình, LM thủ tục và mục 2026-07-13(as). A0 đạt 16/16 REQUIRES trên BASE; [requires](/Users/macstudio/hp-world-work/jobs-out/OPSQFIX/requires.json), [census](/Users/macstudio/hp-world-work/jobs-out/OPSQFIX/census.txt). Census chỉ dẫn tới test foot_surface hiện có, không cần sửa.

## Vòng và thay đổi

Vòng CCW đơn, frozen cả từng cặp điểm, **10 đỉnh, 19944.55 m²**, dưới 24.000 m². Toàn bộ mẫu OPEN của R trong capture base nằm trong vòng: **missed=0**. Các điểm bắt buộc và khoảng cách đài phun ≥8 m đạt unit test.

```json
[[-32,-13],[29,-13],[43,28],[65,58],[80,140],[20,156],[-47,169],[-64.9,85],[-64.9,30],[-50,15]]
```

| Hạng mục | BASE | Sau |
| --- | --- | --- |
| Mesh nền quảng trường | S1 disc + S2 quad: 2 | 1 mesh, 2 nhóm vật liệu |
| Draw calls riêng nền | 2 | 2 |
| Cao độ nền | 2.060 / 2.045 m | 2.045 m, chung với footSurfaceY |
| Granite / border | cream + grey chồng nhau | opera_plaza_stone / opera_plaza_border; UV thế giới /4.2; polygonOffset(1,1); receiveShadow |
| Bóng nền T3 | hai mesh castShadow=true | castShadow=false |
| Quán Hoa | core 2.030 + near 2.038 m | một quad qh_pave core 2.065 m; chân 2.045 m |
| Nước / coping | 3.070 / 3.000 m | 2.920 / 3.080 m |
| Lòng bể | cylinder có cap | outer r5 openEnded + coping r4.4…5.4 + inner r4.4, một geometry trắng |
| Tam giác Quán Hoa T3 / T1 | 6832 / 3846 | 6830 / 3844; calls vẫn 6 / 6 |

Granite dùng nguyên painter S2 256² và sampler riêng, bốn phiến mỗi chu kỳ 4,2 m; bỏ repeat theo đường kính để giữ phiến lớn. Border r4.6…7 và lỗ dùng cùng 48 vị trí danh định; hai nhóm cùng y. Không có updater mới, texture mới >256², hoặc nhánh GFX2 mới. LITE dùng cùng đường code. Collider r5.5, jet, cờ, bồn hoa và FOUNT[0] giữ hành vi/vị trí. FOUNT literal toàn mảng khớp base, SHA-256 `a8297d0d052d0147735f787619439a19d1b5468be7d127d27f6f1a382b8958fa`.

## Checker C1–C8

Checker là ESM thuần không import; probe đọc hình học scene thật kể cả mesh gộp, 1 m, y mm, material/group, near-band, polygonOffset, occupancy, road surface và footSurfaceY từ module trong trang. Ba JSON 104.950 / 107769 / 107034 byte, đều <700 KB, không thiếu CPU buffer. Unit synthetic bắt đủ C1–C8. [Facts](/Users/macstudio/hp-world-work/jobs-out/OPSQFIX/facts-final.json), [T3](/Users/macstudio/hp-world-work/jobs-out/OPSQFIX/after_t3-final.check.json), [T1](/Users/macstudio/hp-world-work/jobs-out/OPSQFIX/after_t1-final.check.json).

| Rule: số FAIL | BASE T3 | Sau T3 | Sau T1 |
| --- | ---: | ---: | ---: |
| C1 | 7867 | 478 | 478 |
| C2 | 0 | 0 | 0 |
| C3 | 589 | 104 | 104 |
| C4 | 362 | 0 | 0 |
| C5 | 0 | 452 | 645 |
| C6 | 2 | 0 | 0 |
| C7 | 130 | 0 | 0 |
| C8 | 0 | 88 | 93 |

C2/C4/C6/C7 đạt. T1/T3 có 9151 mẫu OPEN so sánh được, 0 sai khác mặt/material/cao độ. C1/C3/C5/C8 chưa đạt, giữ nguyên assertion chấp nhận capture trong test.

Các vướng mắc có bằng chứng:

- **C1/C5:** tại (-8,27), mặt bậc Nhà hát `lmp_nhahat_stone/lm_stone` y=2.300 m vẫn OPEN theo ngưỡng occupancy >2.350 m. C1 đòi granite 2.045 m ở đây, C5 đòi giữ nguyên bậc. Không sửa/lấp bậc read-only để vượt checker. Các mặt lawn, sàn và vùng nước cũng cần phân loại rõ; opaque-only ground census không coi mặt nước trong bể là ground.
- **C8:** khảo sát fringe lưu đường nối **103 mẫu OPEN** từ điểm bắt buộc (-7,45) tới điểm bắt buộc loại trừ (0,-30). Biên vòng toàn cục phải cắt đường này nếu giữ hai yêu cầu. [Đường mẫu](/Users/macstudio/hp-world-work/jobs-out/OPSQFIX/c8-open-path.json); [khảo sát](/Users/macstudio/hp-world-work/jobs-out/OPSQFIX/base-fringe-map.png). Capture giao nộp vẫn dùng ROI được yêu cầu (-80…90,-10…180).
- **C3:** còn 104 cặp, gồm 17 cặp granite/đáy plinth cùng cao độ và 87 cặp đường/ground cũ. Không sửa ground_lake, roadnet hoặc các hunk WLAKE/TRSIG. Bộ đếm nghiêm ngặt vẫn FAIL cả khi một đáy prop bị che bởi phần trên.
- **C5:** chuyển near→core làm tên mesh sàn đổi từ `lmp_quanhoa_qh_pave_near` sang `lmp_quanhoa_qh_pave`; dùng khóa chuẩn qh_pave để giữ registry UV đúng. T1 còn đổi tên mesh gộp theo ô so với BASE T3. Không nới so sánh tên để cho PASS.

## Kiểm tra và selector

| Gate | Kết quả | Lệnh / bằng chứng |
| --- | --- | --- |
| A0 | PASS | requires.json, census.txt |
| A1 | FAIL | BASE đỏ bằng assertion legacy disc/quad; cuối plain và --import: 7 pass / 1 fail / 0 skip, test capture acceptance. a1-final-plain.log, a1-final-register.log |
| A2 | PASS về 0 lỗi mới | diag BASE/sau cùng 7 resource-404, traffic invariants đều 0; waterbfs BASE/sau đạt. base-diag-corrected.log, final-after-diag.log, base/after-waterbfs.log |
| A3 | FAIL | Probe Metal T3/T1 exit 1 với các số trên; source hash khớp. probe-final-source.log |
| A4 LM | PASS | lm_check quanhoa: giảm 2 tris mỗi tier, calls không tăng |
| A4 regression bắt buộc | FAIL | 45 pass / 2 fail / 0 skip. NX142 còn tổng cố định 281874/125141; thực tế 281872/125139. BASE NX142 đạt cả hai. Snapshot read-only giữ nguyên. a4-frozen.log |
| Regression RNG/street/UV | PASS | root-fail-final.log: 47/47; hai lỗi anchor painter và key UV đã sửa trong phạm vi |
| A5 | PASS phần thu hình/flicker | 56 PNG, 8 lượt tier/GPU hợp lệ; flicker 0/122653 pixel = 0.0000% <1% |
| A6 perf | PASS | 5 cặp ABBA, 20 boot × 3 view = 60 row, hardware valid, tier1; perf_t1/perf.csv, perf-verdict.json |
| A6 tour | Đã xem; base/env asset gap | 27 frame, thiếu assets/lechan.glb; lệnh exit1. Không tải asset để che gap |
| A7 | FAIL | granite đêm tối hơn BASE; visual.md, night-brightness.json |
| A8 | PASS về file/hunk/Provides | chỉ WRITE_SET, giữ hunk WLAKE/TRSIG; kiểm tra diff và 4 Provides. self_review.md |

**SELECTOR_FULL_SKIPPED:** fixture mới được >40 test dùng khiến selector FULL; user cấm full suite. Bộ chọn gốc/qua MAC_ATTACH giống SHA-256; dùng chính buildGraph/selectTests/runTests để lấy hợp per-file + regression, **711/1696 file**. Root 223 file đã xong: 1866 pass / 22 fail / 11 skip ở phiên trước sửa key/anchor. Các lỗi key/anchor đã được retest 47/47. Lượt 40 phút dừng ở I1e /proc; tiếp nối 487 file xong v2/pages/other, nhóm server bị giới hạn 40 phút. Các kết quả rộng **chưa hoàn tất**, không báo toàn bộ 711 xanh.

Lượt cuối dùng runner nguyên bản cho đúng 7 file regression bắt buộc + OPSQ/foot:

```text
TEST_SELECT pass=52 fail=3 files=9 ms=8113
```

Dòng này thuộc **9 file lõi**, không phải tổng 711. Log rộng: selector-scoped-final.log, selector-continuation.log; thử per-file55: selector-targeted-final.log. Có một lần --run bị khởi chạy nhầm khi JSON đã FULL, đã dừng nhóm PID của chính phiên trước khi hoàn tất; không tính là full-suite PASS. Bằng chứng PID/cwd: aborted-full-ownership.json. Đây là lỗi thực thi, ghi FAIL trong self-review. Mọi lần dừng fixture đều kiểm nguồn PID/ancestry hoặc snapshot cùng birth time và cwd trong worktree/OUT; không dùng tên/port để kill.

**Base/env đã kiểm:** replay 11 file root có `TEST_SELECT pass=95 fail=11 files=11 ms=35743`; bảy file lỗi gồm a10_lm_night, cityx_traffic_data, e3b_buildings (thiếu audit JSON), gfx_xb5bsl_slices, nx78 (thiếu prlimit), nx86 (Linux supervisor), world1_ridge_dragons. FIX2FU cùng ENOENT /proc trên BASE và sau, phải dọn riêng fixture đã chứng minh sở hữu. Hai software health-world fail cả BASE và sau nhưng bản ghi lỗi chưa khớp hoàn toàn; giữ loại chưa phân định, không gán base/env chỉ từ exit code. Không dùng chúng làm chứng nhận GPU; xem base-health.log/current-health.log và health-compare.json. Lỗi street deadline không lặp lại khi retest. Lỗi v2/pages/server chưa replay không gán bừa base/env. Các lỗi môi trường không phải lý do độc lập cho NO-GO: ba lỗi lõi và C1/C3/C5/C8/A7 đã đủ để không đạt.

## Ảnh và hiệu năng

[Chỉ mục 56 ảnh](/Users/macstudio/hp-world-work/jobs-out/OPSQFIX/shots/index.md), [day](/Users/macstudio/hp-world-work/jobs-out/OPSQFIX/shots/contact-day.png), [night](/Users/macstudio/hp-world-work/jobs-out/OPSQFIX/shots/contact-night.png), [tour](/Users/macstudio/hp-world-work/jobs-out/OPSQFIX/tour/contact.png), [visual review](/Users/macstudio/hp-world-work/jobs-out/OPSQFIX/visual.md).

| Root | __hp.tier | Giờ | PNG | Thu hình |
| --- | ---: | --- | ---: | --- |
| base | 3 | day | 7 | PASS |
| base | 3 | night | 7 | PASS |
| base | 1 | day | 7 | PASS |
| base | 1 | night | 7 | PASS |
| after | 3 | day | 7 | PASS |
| after | 3 | night | 7 | PASS |
| after | 1 | day | 7 | PASS |
| after | 1 | night | 7 | PASS |

Mọi run dùng GPU Metal đã nêu; mỗi run shoot có cùng 6 lỗi resource-404 trên hai root. Ảnh after được chụp sau sửa canonical key; sửa cuối chỉ trả tên binding painter sqTex, 47 test command-hash xác nhận cùng lệnh vẽ. Capture A3 đã lấy lại trên commit cuối. Thêm hai frame T1 liên tiếp và các frame Quán Hoa 110/220 m; pose đường phố 220 m đầu bị nhà che nên có retake trên cao trong quanhoa-review.json.

| View T1 | p95 A ms (median) | p95 B ms | B/A | Draw calls A→B |
| --- | ---: | ---: | ---: | ---: |
| square | 19.450 | 19.750 | 1.0154 | 466 → 466 |
| fountain | 19.100 | 19.150 | 1.0026 | 239 → 239 |
| aerial | 18.600 | 18.550 | 0.9973 | 168 → 168 |

Dùng median của 10 lượt A và 10 lượt B mỗi view; mọi tỷ lệ ≤1.05 và draw calls không tăng. Không dùng SwiftShader hoặc D3D11 cho số đo GPU. Hardware Mac này chưa chứng nhận Radeon 890M hoặc iPhone LITE thật.

A7 đêm có số đo minh họa crop fountain x=200,y=530,w=800,h=180: luma mã sRGB sau/base T3=0.8490, T1=0.8502 (khoảng -15%). Đây là giảm độ sáng thật, cần giải quyết trước GO.

## Vướng gì / tính gì / cần quyết gì

- **Vướng:** định nghĩa OPEN/C1/C8 đụng các mặt được C5 bảo tồn và lòng bể; C3 tính các đáy prop/đường cũ; C5 định danh raw theo band/tier; NX142 snapshot cần owner cập nhật; A7 còn tối hơn.
- **Tính:** bản này giữ mặt quảng trường 2.045 m, **thấp hơn đỉnh sidewalk 0.205 m**; Quán Hoa là inset đỏ/xám cao hơn granite 0.020 m; pattern sidewalk từng phố vẫn khác theo phạm vi read-only. Không chọn phương án tất cả granite thay sàn Quán Hoa.
- **Cần quyết:** chốt ngoại lệ/phạm vi cho các mặt bảo tồn, nước và biên C1/C8; quy ước định danh C5 khi đổi band/tier; cấp scope cập nhật snapshot; chọn cách bù sáng đêm phù hợp recipe xám. Chưa có phê duyệt hình ảnh hoặc chấp nhận gate của owner.

## OPSQFIX (2026-11-14)

Một vòng hình học/cao độ chung xóa chồng nền và arc; shared 48-vertex hole/border cùng polygonOffset làm nền ổn định. Trước khi chốt GO phải thống nhất nghĩa OPEN với bậc thấp, lawn và nước; bộ đếm strict không tự cấp ngoại lệ. Khi chuyển band, giữ key registry vật liệu; khi chuyển painter, giữ anchor recipe được regression đọc. Kiểm tra FULL trước lệnh --run bằng nhánh có chặn thực thi. T+30 có BASE probe/red; code core đóng ở T+109, sửa tương thích binding painter ở khoảng T+115 đã vượt mốc feature-stop và được ghi FAIL về clock. Báo cáo không chuyển một gate chưa đạt thành PASS.

STATUS: NO-GO: C1/C3/C5/C8, acceptance capture/NX142 và độ sáng đêm A7 chưa đạt; selector rộng chưa hoàn tất.
