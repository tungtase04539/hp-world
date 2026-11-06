# XB6FFU — theo sau XB6F, 06/11/2026

Đối chứng bất biến được cấp trong hộp: `e01f3b1aaef31d763b0daa65fb6b0581348f20d7` (`base`, snapshot noibo sau XB6F). Hộp ban đầu chỉ có một commit, không có object noibo/XB6 trước merge. Giữ nguyên lịch sử squashed XB6F; không tách H1..H4 hoặc đổi pin shader `tools/qa/gfx/xb6_base_sha.json` đã được re-archive trên noibo tại a9b65b1f.

## Thay đổi đã kiểm theo mục

1. Phượng: đỉnh bloom `.8` cho coverage `.70` đỏ, `.25` xanh non; `flush` và `turn` được chặn theo phần còn lại. Near/depth/impostor dùng cùng aSeason. Ramp `veg.flower_phuong.light` đổi `#E2452C` → cam đỏ `#E65C3E`, luma linear `.2483`. Hoa rụng đã có trong hệ litter hiện tại. Không thay lịch nở hoa.
2. Ảnh xa: harness đặt camera gần ngang cao hơn điểm ngắm 12 m, khoảng cách 3D đúng 300 m; giữ riêng góc cao hơn 70 m. Cần xem ảnh thực trước khi kết luận thấy tán mục tiêu.
3. Nhựa ướt: riêng asphalt T3, `wetAlbedoMul=.88`, `wetSpecular=.08`, `puddleContrast=.9`, mask noise `.46–.70` (cũ `.54–.78`). Giữ rãnh và loại vạch; các lớp khác dùng mask mặc định. `surface_data.js` chỉ sinh bằng `node tools/gfx/xb6_data.mjs`.
4. Identity: chụp base/candidate tắt cờ trên cùng Chromium, shared asset root và manifest SHA-256 từng GLB thực phục vụ. Harness hỗ trợ hai view yêu cầu và route revert riêng road/grass/tree_season nếu còn lệch. So sánh này xác minh thay đổi FFU so snapshot được cấp; không thay thế cặp gốc trước XB6 đang thiếu.
5. Cỏ: vertex colour linear từ lawn `ground.grass.typ #58743A` ở gốc tới `light #7A9452` vàng xanh ở ngọn, material trắng để không nhân màu hai lần. Giữ hình học hai quad/4 tam giác, sampler, density, fade và cỏ khô theo mùa.
6. Hai hàng bàng `01-15` (tổng 1.074) / `12-15` (1.039) giữ nguyên theo quyết định owner/Claude Design. Đây là dữ liệu thiết kế đã được chấp thuận, không coi là yêu cầu sửa hoặc chờ duyệt.

## Kiểm ban đầu và bằng chứng

- Canopy: hồi quy mới trượt trên XB6F trước sửa; sau sửa 10/10 test cây + generator + shader identity đạt, gồm 10/06, 12/01 và chuyển tiếp 365 ngày × ba jitter.
- Wet: 8/8 surface/water/generator/shader identity đạt.
- Grass: 8/8 grass/paving/generator/shader identity đạt. `grass-colours.json` xác minh màu thực trong BufferAttribute và material trắng.
- `/opt/box/game-shot.mjs --name xb6ffu-initial --path '/index.html?quality=lite&aq=0&timefreeze=1' --shots 1 --w 640 --h 360 --settle-s 8 --time 10 --hud off`: đạt, vào game T1, 0 pageerror / console error / JS-GLB request lỗi. Bằng chứng `/work/evidence/shots/xb6ffu-initial/`.
- Waterbfs base/candidate 5/5, output khớp byte; brand grep base/candidate khớp byte.

Toàn bộ log, manifest, raw RGBA gzip và ảnh đặt `/work/evidence/xb6ffu/`. `/work/evidence/xb6ffu/PROGRESS.md` ghi dần kết quả. Full gate sẽ chạy sau khi đóng Chromium để kiểm j13b_ai và textfilter p99 trong điều kiện không tranh CPU với game.

## Giới hạn môi trường

Không có `/dev/dri`: Chromium 156 dùng SwiftShader, chỉ kiểm chức năng/hình ảnh. Không có ảnh GPU thật 1280×720; ảnh hộp giữ 480×270 identity / 640×360 review. Không suy FPS/thời gian khung/draw-call từ hộp. Có 92 GLB lite (302,549,236 bytes), không GLB full; T3 dùng lite twins từ cùng asset root có ghi fallback. Không có node_modules gốc/server; không cài gói. Không chạy launcher Windows/GPU `tools/diag.mjs`/`tools/tour.mjs` trong hộp theo chỉ dẫn; lấy `__hp.diag()` trong harness, không nhận đã chạy hai tool đó.

STATUS: HOÀN TẤT PHẦN DỮ LIỆU/TEST — identity flag-off 24/24 khớp byte (identity-sync/final.json). Còn mở (xem jobs/XB6FFU-FOLLOWUP.md): ảnh GPU thật cho phượng/nhựa ướt/cỏ, ảnh 300 m có cây, full gate (j13b_ai, textfilter p99).


# XB6FFUFU — vòng theo sau merge noibo, 06/11/2026

Phần trên là lịch sử XB6FFU. Vòng này dùng snapshot noibo đã gộp được cấp trong hộp, `d4e3b4a` (`base`, không có Git ancestors upstream), candidate mã `5c7c986`. Năm commit nhỏ tách compute mùa, normal cỏ, cánh hoa, nhựa ướt và harness/bằng chứng. Không push, không sửa Activities/chess Board API v1/fishing/kite; không cài dependencies hay thêm asset. `surface_data.js` chỉ sinh bằng `node tools/gfx/xb6_data.mjs`; `veg_data.js` không đổi.

## Kết quả hình ảnh và thay đổi

**Nhựa ướt T3:** `wetSpecular=.13`, `puddleContrast=1.0`, albedo vũng `.03`, mask `[.40,.62]` ở thang 5 m. Low-point spread 1.6 và floor .2 mở rộng vũng; coat Phong .32 remap coverage vũng, tăng phản xạ trời/đèn, có màu phản xạ trời đêm. Các hệ số mới chỉ dùng trên asphalt T3, sau loại vạch sơn và mặt đứng. Không thêm material/pass/mesh. Đã xem trực tiếp cặp `/work/evidence/xb6ffufu/wet-final/C5_showers_2030_side_by_side.png` và `C5_pool_mask.png`: vũng sáng xanh và vệt đèn có thể phân biệt trên mặt nhựa. Cùng pose `(220.7,-456.5)`, hướng đông, 20:30 showers, wetness/rain .85, fill 1. Road ROI cố định `[96,288,448,61]` trên ảnh 640×360 (tọa độ từ góc trên trái), luma Rec.709 trên RGB 8-bit: **28.10135 → 30.11139, Δ +2.01004/255** (27.328 pixel). Đối chứng thay đúng road.js/surface_data.js baseline trong cùng cảnh đang pause; hai phía dùng cùng QA shader overrides. Đây là luma ảnh, không phải linear albedo hoặc số đo hiệu năng; không so giá trị tuyệt đối với ROI/GPU của lượt cũ. Hai lần thử trước quá kín đáo vẫn được giữ trong `diagnostic/` và `final-visual/`; chỉ cặp `wet-final/` là kết quả mã cuối.

**Ảnh phượng 300 m:** thay bằng ảnh `/work/evidence/xb6f/far/phuong_300m_ha.png`. Cây phượng sp2/kit4, hero=-1, `(1015.25555,2,643.78884)`; camera `(1065.58675,9.118,348.04102)` trên tim Đường vòng Hồ An Biên, **7 m trên mặt đường**, khoảng cách ngang 300 m / 3D 300.00059 m. Target đúng `(tree.x,tree.y+H*.7,tree.z)` với H=9.31782. `review.json` lưu lift=.20736, cs=.87933, sy=.87647, crown y=6.55141…11.31782 và bbox pixel `[313.57,177.05,326.62,182.11]`. Tạm ẩn đúng instance rồi render lại: **46 pixel tán thay đổi, 28 đỏ / 14 xanh**, toàn bộ bbox trong khung. Các góc có cây đỏ khác nhưng không thấy cây mục tiêu đều bị loại. Có crop ×8 và mask để xem rõ pixel; ảnh toàn cảnh gốc không bị sửa. Giữ riêng `phuong_300m_high_ha.png` theo pose cao cũ của cây gần Lê Chân và `phuong_300m_selected_high_ha.png` của cây được chọn. PNG cũ không được đính kèm trong hộp nên góc cao được dựng lại từ pose trong harness cũ, không nhận là ảnh gốc được mang sang.

**Tán phượng cận:** cùng cây `(-328.2508,203.2447)`, cách 24 m, target theo crown đã tính lift/cs. Mỗi lần đổi ngày đều gọi preview, `state.flush()`, `hp.world.trees.gfx2.update(camera,performance.now())`, rồi render hai lần. Ảnh và raw RGBA/ảnh bỏ cây ở `/work/evidence/xb6ffufu/final-visual/`.

| Ngày / hướng | Pixel tán mục tiêu | Đỏ | Xanh |
| --- | ---: | ---: | ---: |
| 06-10 tây | 9.740 | 7.356 | 1.993 |
| 06-10 bắc | 9.661 | 6.346 | 2.936 |
| 12-01 tây | 8.362 | 99 | 5.960 |
| 01-12 tây (giữ kiểm ngày cũ) | 6.922 | 0 | 198 |
| 05-10 tây (chuyển mùa) | 9.621 | 6.994 | 2.298 |

Tổng hai góc tháng 6: **70.63% đỏ, 25.41% xanh**, còn 3.97% màu khác/bóng/cành; aSeason `[1,.25,0,.7]`. Từng góc lệch theo che khuất/card, nên không suy tỷ lệ diện tích từ một góc duy nhất. Pixel đỏ dùng R>1.3G, R>1.4B, hue<25.2°, R>35; pixel xanh dùng G>1.05R, G>1.15B, G>25. Mask chỉ tính pixel đổi RGB tổng ≥18 khi bỏ đúng cây, trong crown bbox. Tháng 1 chủ yếu vàng/turn nên nhóm đỏ và xanh không phủ toàn bộ tán. `seasons.json` giữ nguyên cả hai hàng bàng đã được owner duyệt.

**Cỏ 2 m:** normal hai quad đều `(0,1,0)`; fragment hoàn tác flip của DoubleSide để không chiếu sáng mặt sau bằng normal hướng xuống. Root/tip vẫn #58743A/#7A9452 linear, material trắng, hình học ngoài normal và sampler không đổi. Đã xem `/work/evidence/xb6ffufu/diagnostic/C7_lawn_2m_side_by_side.png`. Trong ROI `[128,72,384,216]`, pixel luma<60 **218 → 0**, luma<75 **540 → 136**. `grass-colours.json` kiểm trực tiếp màu/normal, shader flip và byte geometry; không gọi các màu tối do bóng bình thường là lỗi.

**Compute:** flush clamp theo phần còn lại chỉ áp dụng sp2. Test mới đối chiếu Float32 cả bốn kênh của 12 loài khác với công thức cũ, 365 ngày × ba jitter: đạt. Không thay lịch/bloom curve hay công thức các loài khác.

**Cánh hoa:** `js/gfx/veg/petals.js` tạo alpha texture 64×48 bo tròn, thuôn dài, gradient #D9442A→#E2623E; cánh bay ở `js/petals.js` dùng plane 9×5.5 cm, width thực 5.85–11.25 cm và aspect/rotation đa dạng tất định. Đã xem cặp `diagnostic/phuong_petals_side_by_side.png`; không còn tờ giấy đỏ hình chữ nhật. Giữ 170 instance, lịch, chuyển động và ba buffer ma trận. Kết quả BufferAttribute/alpha/scale trong `petals.json` và `grass-colours.json`.

## Giới hạn của bằng chứng

Không có `/dev/dri`; tất cả ảnh hộp là **Chromium 156 / SwiftShader, T3 override, 640×360**, dùng lite twins có log fallback. Không có ảnh GPU thật 1280×720. Harness thêm `--hardware` mặc định 1280×720 và từ chối software renderer. Không đo FPS/frame time/draw-call để kết luận perf.

Lượt T3 nguyên trạng tái hiện lỗi `getShadow` trong `js/gfx/veg/leaf_light.js` và vec4→vec3 trong `js/gfx/street/materials.js`; cả hai tệp giữ nguyên hash baseline. Chưa thể khẳng định lỗi trên GPU thật. Note riêng: `docs/gfx/XB6FFUFU_SHADER_NOTES.md`. Các ảnh cận/xa/cỏ/ướt/cánh hoa nêu trên là **ảnh chẩn đoán** với `--compat-preexisting` chỉ sửa response module trong QA, có `compatibilityOnly=true`, `hardwareProof=false`. Không nhận là shader sản phẩm đã sạch. Lượt review còn thiếu `assets/n2s/N1_body_male.glb` (404, cũng là lỗi asset không được cấp), nên JSON vẫn `pass=false` dù không còn lỗi shader trong phiên chẩn đoán.

Smoke gốc bằng `/opt/box/game-shot.mjs` vào game T1, 0 pageerror / console error / JS-GLB request hỏng, PASS; ảnh `/work/evidence/shots/xb6ffufu-initial/`. `hp.diag()` trong review trả `[]`. Không chạy launcher GPU/Windows `diag.mjs`/`tour.mjs` trong hộp. Waterbfs 5/5, output base/final khớp byte; brand grep cùng lỗi kế thừa `js/gfx/profile.js:4 iPhone`, output khớp byte.

## Full gate

Kiểm mục tiêu cuối: **29/29 pass, 0 skip** (`logs/targeted-final.tap`). Toàn bộ bằng chứng nằm ngoài Git tại `/work/evidence/xb6ffufu/` và ảnh xa ở `/work/evidence/xb6f/far/`.

Runner `node /work/evidence/xb6ffufu/run-gate.mjs` chạy hết **611 file client + 218 file server**, cùng loader root/net, `--test-concurrency=1`, `--test-timeout=180000`, TAP và reporter JSONL. Sáu file browser được chạy riêng trước; Chrome đã đóng khi root/net và server bắt đầu (`chromiumProcesses=[]`). Không có Chromium trong các phần timing. Các file trượt được replay từ immutable baseline, cùng flags và dependency/fixture sẵn có; đây là đối chứng theo file trượt, không phải full baseline suite. Danh sách file và command đầy đủ nằm trong `gate/*-files.txt` / `gate/summary.json`.

| Gate candidate | Tổng | Pass | Fail | Skip | TODO |
| --- | ---: | ---: | ---: | ---: | ---: |
| Browser (6 file) | 20 | 18 | 2 | 0 | 0 |
| Root/net (458 file) | 2.674 | 2.603 | 20 | 44 | 7 |
| Nested còn lại (147 file, gồm pages/v2/char/talent/ds…) | 1.371 | 1.297 | 9 | 65 | 0 |
| Server (218 file, đúng tập `test/*.test.js` của npm test) | 644 | 365 | 275 | 4 | 0 |
| **Tổng** | **4.709** | **4.283** | **306** | **113** | **7** |

**j13b_ai:** **11/11 pass** ngay trong full gate, không chạy lại để lấy số đẹp. 20 L3 searches / 721 slices, attempt 0: p95 **3.007890 ms**, max **3.101084 ms** (ngưỡng 8/16 ms). Tự chơi 200 ply mỗi level cũng đạt. **Textfilter:** `server/test/safety_filter.test.js` **8/8 pass**, gồm speed/determinism; 7.700 mẫu, p99 **0.954526 ms** (<1), mean **0.162960 ms** (<.3). Loader chỉ in số đo sau workload gốc và trước assertions gốc; không đổi corpus, warmup hay ngưỡng. `timing-results.json` giữ số thô và hash chứng minh AI/textfilter/test không đổi so baseline. Lượt quiet này hoàn tất hai mục timing còn mở từ XB6FFU; không nhận là sửa mã AI/textfilter.

Replay baseline theo file trượt: browser 9 pass/2 fail; root/net 89 pass/20 fail/7 skip/1 TODO; nested 0 pass/9 fail; server 33 pass/275 fail. Đối chiếu `(file,tên test)` tái hiện toàn bộ tên test trượt của candidate, kể cả sự kiện TODO trượt đã có; không có tên lỗi mới trong phép đối chứng này. Riêng E10, archive baseline không có `.git` nên replay đầu dừng khi gọi `git ls-files`. Lượt bổ sung chỉ đọc danh sách tracked từ Git hiện tại bằng `GIT_DIR=/work/repo/.git GIT_WORK_TREE=/work/xb6ffufu-base`, còn nội dung đều đọc từ baseline: **2 pass/1 fail**, đúng assertion và ba đầu vào `gfx_street_data`, `g5a_data`, `g5b_integration` như candidate. Đã kiểm tra danh sách tracked tests và source E10 giống baseline. Giữ nguyên log gốc; đối chứng bổ sung ở `gate/baseline-e10-git-context.tap`, tổng hợp ở `gate/baseline-comparison-final.json`.

Gate có các lỗi kế thừa do thiếu PGlite/ws/pg/sharp, fixture/Git objects, cùng assertion cũ về corridor cây/layout, shader pins, bản dịch/brand, CSS điện thoại, bridge signal, cấp phát nametag và mapdata. Các số **306 fail / 113 skip / 7 TODO** giữ nguyên; thiếu đầu vào chưa được kiểm chứng. Không sửa các vùng ngoài nhiệm vụ để làm xanh gate. Không còn Chromium hoặc tiến trình test khi chốt báo cáo; hai suite timing đã chạy sau khi đóng browser.

STATUS: **PARTIAL / NO-GO PHÁT HÀNH** — đã hoàn tất sửa cục bộ, bằng chứng chẩn đoán, hồi quy mục tiêu và hai phép đo timing. Full gate còn lỗi kế thừa/ENV; chưa có nghiệm thu GPU thật 1280×720, hai lỗi shader sản phẩm đã ghi note và body GLB chưa được cấp.
