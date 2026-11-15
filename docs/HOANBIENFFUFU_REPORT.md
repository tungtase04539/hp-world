# HOANBIENFFUFU — Hồ An Biên, second follow-up

**A4 vẫn NO-GO.** Đã sửa hình cầu đèn, làm lại geometry lá/tán và albedo đêm, bổ sung phép đo, nhưng association ảnh–trụ chưa được xác minh, bố cục/tỷ lệ và điểm ảnh chưa đạt. Không nhận thay đổi này là nghiệm thu A4.

- Nhánh `mac/HOANBIENFFUFU`; base duy nhất `011cd17a268dd7f575c64651f926dbfdf3ed09da`.
- Code đã commit `e8c8ce3fd1986ff0193a1816769aea842c255206`; commit bàn giao kèm report được ghi sau cùng ở `E/delivery.json`.
- Worktree `/Users/macstudio/hp-world-work/macq/wt/HOANBIENFFUFU`; E `/Users/macstudio/hp-world-work/jobs-out/HOANBIENFFUFU`.
- macOS arm64 / Node 24.22.2. Không install/fetch, không push/deploy/restart, không tác tử con. Chỉ đọc ảnh MAC_ATTACH để đối chiếu riêng; không commit ảnh.
- Đủ bốn tiền điều kiện. `scope-audit.json` xác nhận index/registry/kit/idle_build/mapdata, A11 và material registry giữ nguyên base; Activities, Board API v1, fishing/kite split không đổi. Shadows vẫn deferred.

## Runtime và ART

Cột globe giữ chân đế nhỏ và trục **0,12 m** không taper suốt thân; sphere trắng đường kính **0,42 m**, 10×6 đoạn T1 / 16×10 T3. Globe có vùng UV và emissiveMap riêng trong bucket weather, không thêm call hay Light. Các UV gỗ/đá nằm ngoài vùng phát sáng. Mask glow không mip để mip xa không làm cọc sáng lốm đốm.

Oleander cao 2,8 m, các nhánh xòe, lá lanceolate riêng với tilt/azimuth khác nhau; không còn một oval kín. Cọc gỗ dừng ở 48% chiều cao. T3 có 28 lá/nhánh ×12; T1 có 15×6, cộng cụm hoa. Tán ô T1 8→12 cạnh; T3 16→24, các vòng có hai nhiễu radial và lệch y nhỏ. UV tán dùng chiếu không gian cố định; các tip trùng trục loại tam giác diện tích bằng 0. T1 bù bằng bỏ blend strip cỏ, dải trang trí mép 8 cm và ribs rời của cột, giảm một latitude cây non. Không trừ credit cây world.

**Còn thiếu:** sọc tối T3 vẫn thấy trên tán 111/112; đổi UV và shadowSide chưa loại được sọc nhận từ bóng lan can. Không sửa kit/shadow owner hoặc nhận đó là PASS. Plate108 cuối cho thấy crown mới **quá thưa, giống nhánh lá rời**, chưa có mật độ/khối tự nhiên của trúc đào ảnh thật; không chấm tăng điểm V chỉ vì đã bỏ oval. Tán ô có thêm segments/noise nhưng vẫn đọc như khối thủ tục với đường viền cứng. Đường dẫn owner `jobs-out/HOANBIENFFU/owner/art-*.png` không tồn tại trên host này; không nhận đã xem các frame owner bị thiếu. Đã xem đủ sáu frame bổ sung1280×720 qua lease Metal và sáu plate để ghi đúng thiếu hụt.

Vệt dọc rõ trong raw1448×1086/plate T3; frame ART1280×720 không tái hiện cùng cường độ sọc. Giữ cả hai aspect ratio làm bằng chứng, không chọn frame rộng để kết luận đã hết artifact.

Brick có albedo đêm giữ joint/grain riêng, qua **facadeMats controller sẵn có**, được worker/cache serialize. Ban ngày vẫn dùng albedo đỏ nâu; không có callback mới. Lawn dùng emissiveMap cùng texture mottle. 21:00 phone đã đo pixel thật, không chuẩn hóa phơi sáng: xem bảng pixel ở phần bằng chứng cuối.

## Layout/scale

Thêm đảo cỏ hẹp ở đoạn bờ bắc station22–46, có granite ở cả hai phía và hai đầu cong; preclaim/site ngoài cùng giữ nguyên. Dải gạch/lawn hiện hữu giữ bề rộng1,5 m; không thu hẹp đường đi hoặc đổi shoreline/đường để ép khớp ảnh. Vị trí cây/trúc đào, chiều rộng/curve, crossing brick và sơn xe đạp/mũi tên **chưa được xác nhận bằng calibration**. Không nhận hoàn tất mục2. Arrow/bicycle giữ nguyên vì chưa có oracle ảnh độc lập chứng minh một dịch chuyển cụ thể.

## Association và camera

35 ties (34 cũ + cap trụ giữa view111 ở [1076,405]); view111 nay có ba trụ. Base giữa bị bụi che nên không bịa thêm pixel. `uniqueObservations` lưu vị trí lamp/curb bend/lawn edge/crossing thấy trên ảnh, với worldVerified=false. Đèn từng được đặt bằng back-projection của camera cũ là bằng chứng vòng tròn, không phải anchor độc lập.

Fitter mới có roll; cùng eye/target/FOV/roll dùng cho model mask và BASE/FINAL. Miền handheld1,5–2,4 m trên paving và roll±0,06 rad tránh giảm residual bằng viewpoint cao hoặc nghiêng quá mức. Gate nghiệm thu vẫn kiểm eye1,5–6 m, FOV<75°, RMS<8 px, ít nhất ba trụ và anchor độc lập đã xác minh. **cameras.json frozen=false**; đây là candidate chẩn đoán, không phải camera đã khóa nghiệm thu. Bốn fit vẫn chạm trần search74,9°, không dùng việc đặt trần dưới75° làm bằng chứng đúng lens.

|View|Trụ|FOV °|Eye trên paving m|RMS px|Max px|
|---|---:|---:|---:|---:|---:|
|100|3|74.900|1.500|16.919|22.046|
|103|3|74.900|2.397|19.955|28.183|
|104|3|74.900|1.500|6.114|9.472|
|108|3|63.811|2.400|8.295|12.446|
|111|3|57.592|2.400|30.232|37.776|
|112|3|74.900|1.581|35.674|45.100|

`association_audit.mjs` refit các dịch số trụ trong vùng liên quan. `association-candidates.json`/`association-audit.log`: có15/24/3/2/2/29 giả thuyết tương đương trong1 px theo thứ tự100/103/104/108/111/112. Không chọn số hiệu theo minimum residual rồi tự nhận đã xác minh bằng ảnh. Cần mốc world độc lập cho các quan sát duy nhất trước khi freeze.

## Visible-pixel masks và tile scale

Mask ảnh đánh dấu riêng từ PHOTO: surface holes và cây/cột bị che được trừ, có grass100/103. Model dùng tam giác buffer thật, z-buffer và alpha rail, không chỉ silhouette site. Xuất PGM riêng PHOTO/model cho paving/grass và PPM overlay đỏ/photo-only, xanh dương/model-only, xanh lá/intersection; không crop chung ROI để che bố cục sai.

Đường biên thủ công có sai số khoảng3–5px; khe lá nhỏ chưa tách hết. Model chưa bao gồm mọi occluder shared-world. `reviewed=false`, mọi row qualified=false vì camera/mask chưa đủ điều kiện nghiệm thu. Đây là phép đo có occlusion thật trong module, **không phải chứng nhận mask ảnh hoàn hảo**. Chiều dài tile0,40/0,24m và endpoints vẫn ước lượng; giữ số lỗi thật.

|View|Paving IoU|Grass IoU|Photo grass px|Tile error|
|---|---:|---:|---:|---:|
|100|0.1575|0.0000|27119|30.55%|
|103|0.3065|0.0000|13675|52.13%|
|104|0.5379|0.0000|0|74.53%|
|108|0.4507|N/A|0|16.50%|
|111|0.0447|0.3053|352111|48.63%|
|112|0.1572|0.2298|226999|22.54%|

Grass100/103 không còn mask PHOTO rỗng; IoU vẫn0 vì model/camera/layout không khớp, không phải được sửa thành một PASS giả. Không view nào đạt paving0,80; không coi ngưỡng tile10% là đã đạt.

## PHOTO | BASE | FINAL

Điểm chủ quan S/L/M/V, mỗi trục tối đa5: cấu kiện, layout/tỷ lệ, mặt lát/palette/scale, vegetation/context. Đích17/20; mọi hàng còn thấp. Plate giữ nguyên phối cảnh 1448×1086, PHOTO|BASE|FINAL, T1 trên/T3 dưới. Ngày dùng giờ game13:53 theo timestamp ảnh; phone dùng10:00/21:00.

Đã xem `plate-{100,103,104,108,111,112}.png`; mỗi hàng dưới đây có PHOTO tham chiếu, BASE và FINAL cùng camera. Điểm không so trực tiếp với báo cáo FFU vì candidate camera vòng này đã đổi. Vector là S/L/M/V; không suy điểm tự động từ IoU.

|View|Tier|BASE S/L/M/V|BASE /20|FINAL S/L/M/V|FINAL /20|Residual thấy ở FINAL|
|---|---:|---|---:|---|---:|---|
|100|1|3/1/2/0|6|3/1/2/1|7|Đảo cỏ thành dải ngang sai chỗ; thiếu cụm cây, đường/curb tiền cảnh và bờ xa|
|100|3|4/1/2/0|7|4/1/2/1|8|Rail mảnh hơn T1; dải lát vẫn chiếm khung quá lớn, đảo cỏ sai silhouette|
|103|1|2/1/2/0|5|3/1/2/0|6|Globe trắng tròn hơn, trục mảnh hơn; cột vẫn phẳng/đen, thiếu chi tiết gang và cây bên trái|
|103|3|3/1/2/0|6|4/1/2/0|7|Sửa globe cục bộ; perspective/scale, curb và context vẫn khác ảnh|
|104|1|3/2/2/0|7|3/2/2/0|7|Thiếu cột tiền cảnh, tuyến đường/paint và tỷ lệ paving; bờ xa trống|
|104|3|4/2/2/0|8|4/2/2/0|8|Cùng residual layout; sửa đèn/lá xa không đủ tạo khác biệt chấm điểm|
|108|1|3/1/2/1|7|3/1/2/1|7|Oval đã bỏ nhưng lá quá thưa; scale/mật độ/cụm cây và đèn cao không khớp|
|108|3|4/1/2/1|8|4/1/2/1|8|Crown xòe có khe nhưng thiếu khối lá; không nhận sửa mật độ trúc đào đạt|
|111|1|3/1/2/1|7|3/1/3/2|9|Tán bớt góc, gạch sáng hơn; cây cắt góc phải, thiếu cọc/bụi và mép đường|
|111|3|4/1/2/1|8|4/1/3/1|9|Vệt dọc vẫn rõ trên cả tán ô/bụi; bố cục cỏ/gạch/cây chưa đúng|
|112|1|3/1/2/1|7|3/1/3/2|9|Crossing có nhưng góc/bề rộng sai; tán quá lớn ở góc, thiếu support/context|
|112|3|4/1/2/1|8|4/1/3/1|9|Vệt bóng dọc và silhouette cứng còn nguyên; scale/camera chưa đúng|

**0/12 hàng đạt17/20.** Đây là điểm review thiếu hụt, không phải nghiệm thu các candidate camera/mask chưa xác minh.

## Phone21:00 và ART6

Phone T1 có viewport844×390 CSS px, DPR/pixelRatio3, PNG2532×1170; eye1,60m trên walk được terrace thật hỗ trợ. Giữ nguyên camera, giờ21:00 và không chuẩn hóa exposure giữa hai revision. `night_pixels.mjs` đọc trực tiếp PNG, đổi sRGB sang linear luminance; mask ground z/alpha và ROI cố định `[633,644,1899,1112]`. Shared-world occluders chưa được segment độc lập, nên số đo chỉ chứng minh ROI này.

|Đại lượng trong ROI|BASE|FINAL|
|---|---:|---:|
|Median L paving|0.01603|0.61615|
|Median L grass|0.04010|0.04808|
|(L paving median+0,05)/(L grass median+0,05)|0.733|6.792|
|(L paving p10+0,05)/(L grass p90+0,05)|0.699|5.570|

FINAL vượt4,5:1 ở hai thống kê này; BASE paving tối hơn grass. Brick joints và grass mottle thấy ở ảnh cuối. **Palette đêm vẫn chưa đẹp:** path đọc màu kem quá sáng, mất sắc gạch đỏ nâu; không nhận chỉ số contrast là ART6(c) đã duyệt toàn ảnh. Hai pixel JSON giữ min/p10/median/p90/max và số pixel, không tuyên bố mọi pixel đạt4,5:1.

|ART owner|Kết quả thực tế|
|---|---|
|6(a) ticks trên crown108|Woody supports kết thúc dưới foliage; không còn cọc đen nhô trên oval. Leaf tips/card góc cạnh vẫn thấy; crown quá thưa, còn thiếu duyệt nghệ thuật|
|6(b) silhouette T3|24 segments và hai radial noise thay16; chưa đạt silhouette lá tự nhiên, vẫn cứng/thủ tục|
|6(c) phone21:00|Đạt contrast thống kê ROI, joint/mottle có; palette path quá nhạt nên chưa nhận ART PASS|
|6(d) lamp103|Trục0,12m, sphere trắng emissive0,42m; hình cầu cải thiện rõ. Vẫn thiếu texture/chi tiết gang và calibration scale độc lập|

## Ngân sách và test

|Tier|Base → final tris|Cap|Calls|Texture+mips|Cap texture|
|---|---:|---:|---:|---:|---:|
|T3|8635 → 9983 (+1348)|14000|6/6|10,333 MiB|12 MiB|
|T1|4979 → 4963 (-16)|5000|6/6|2,417 MiB|4 MiB|

T1 còn37 tris. Count từ index buffer độc lập rồi mới cập nhật hàng hoanbien NX142. LM_TOTAL_BUDGETS340000/142000, upstream subtotals/caps không đổi. Buffer audit/terrace/capsule và tier0..3 giữ xanh; không dùng wall-clock làm cổng NO-GO (APPROACH_HOANBIEN).

Required Node subset cuối **71 pass,0 fail,0 skip**, `required-tests-final-source.log`: toàn bộ hoanbien_*, gfx_xb9_mapping, nhaken2_integration, ltstadafu_artifacts, lm/m2l5_ben_nghieng, A11/NX142 budgets. Test mới self-load register ở statement đầu, imports repo động; plain/preload cho cả T1/T3. Loader đối chứng thay đúng ba nguồn runtime từ pinned base ở URL gốc; red proof là assertion globe/support/crown, không phải import error.

Regression mới **5/5** trong từng lượt plain/preload ×T1/T3 (`regression-plain.log`, `regression-T1-plain.log`, `regression-preload.log`, `regression-T1-preload.log`). Cùng test mới và helper đo mới trên runtime base: **2 pass/3 fail**, `regression-base.log`; ba assertion đỏ kiểm globe, supports/crown open và rounder rings. Các ca gate/mask là helper mới nên vẫn xanh; không gọi đây là toàn checkout base.

## Selector và đối chứng base/env

Lượt cuối chạy trên code commit e8c8ce3fd; wrapper có timeout7200s, child chạy đúng selector bắt buộc, plan có timeout5400s. Không bỏ qua hàng đợi slot:

```text
timeout 7200 node E/run-final-selector.mjs
node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 011cd17a268dd7f575c64651f926dbfdf3ed09da --run --concurrency 2 --test-timeout 180000
TEST_SELECT_INFO base=011cd17a268dd7f575c64651f926dbfdf3ed09da changed=17 selected=714/1866 full=no graph_ms=665 parsed=5342 reparsed=0
TEST_SELECT_WAIT 2 slot=5/6
```

Lượt cuối đã kết thúc, exit1; không timeout. Dòng kết quả nguyên văn:

```text
TEST_SELECT pass=8042 fail=59 files=713 ms=2774734 skip=27
```

23 tệp đỏ; danh sách và phân loại từng tệp ở test-select-final-result.json. Không có tệp thuộc required subset/hoanbien_* đỏ ở lượt cuối. Chỉ27 assertion có đối chứng identical/base-env được nêu dưới đây; các lỗi còn lại giữ nguyên log, không nhận toàn regression xanh.

`test-select.log` là lượt sơ bộ trước leaf-card/count edits, đã được supersede; có hai assertion hoanbien/NX142 từ source trung gian, không dùng làm kết quả cuối. `test-select-preliminary-result.json` giữ footer/phân loại này. Các assertion đó đã xanh trong required subset và root group của lượt cuối. `test-select-final.log`/`test-select-final-meta.json` là log/metadata của code bàn giao. Kế hoạch delivery đọc lại vẫn cùng714 tệp, full=false; `test-select-plan-parity.json` so chính tập tên tệp, không chỉ số lượng. Không có FULL decision nên không cần SELECTOR_FULL_SKIPPED.

Không chạy full suite. Browser tests có sẵn được selector chọn đã chạy headless; kết quả functional SwiftShader của chúng không dùng cho bằng chứng GPU thật. `TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` là base/env do `/proc` không có trên Mac, Linux CI chạy lại. Không dùng thời gian wall-clock hoặc chờ slot làm lý do NO-GO.

Đối chứng Node trong `geometry-{current,base}.log` và `unowned-{current,base}.log` dùng loader base truyền qua NODE_OPTIONS xuống Node children. Mọi runtime thay đổi được trả về đúng byte base; các nguồn test/helper khác không đổi. Hai bên lần lượt cùng **5 pass/3 fail** và **25 pass/5 fail**. `base-env-parity.json` so error body/hash, bỏ duration/build stdout/stack scheduling; **8 signature giống nhau**:

- A10 geometry snapshot ở `tests/a10_lm_night.test.mjs:52` (mismatch hash tái hiện cùng base).
- CENTRALSTRIP T1/T3 outside-tree hashes; cùng count7346 và cùng actual/expected hash từng tier.
- Bốn ca NX86 ở `tests/nx86_mackit_negative_fixture.test.mjs:8/:34`, Python `prctl` không tồn tại trên macOS.
- Chùa Dư Hàng hash ở `tests/world1_ridge_dragons.test.mjs:56`.

Tám lỗi trên được nhận đối chứng identical/base-env; không blanket-waive mọi lỗi selector. Hai ca GBRc CLI đỏ trong selector vì cổng fixture cố định18270 đang bận/thiếu row sau boot; khi replay nguyên test, cả candidate/base đều **23/23 pass**. Không free port, không signal process lạ, không sửa fixture để ép xanh.

Đối chứng ledger (`ledger-{current,base}.log`) thay thêm oracle NX142 bằng byte base để counts cũ/candidate không trộn nhau. Cả hai cùng **9 pass/19 fail**. Sau loại dòng ledger/profile thành công khỏi error wrapper, **17 assertion giống nhau**: hai CIFIX93 ghim metadata `nhahat` cũ và15 NX142 activation thiếu `hoanbien` trong danh sách cũ. `ledger-parity.json` giữ từng signature. Tổng cộng25 assertion đã đối chứng identical/base-env.

Hai NHAKEN2G count pins còn đỏ trên cả hai nhưng actual khác nhau, **không nhận identical waiver**: expected301807/132771, base302795/133011, final304143/132995. Chênh final–base đúng+1348/-16 tris hoanbien. Ledger đầy đủ gồm queued flames vẫn dưới340000/142000; giữ nguyên assertion/caps của feature khác.

Hai browser world-cache tests T1/T3 đã replay nguyên test trên runtime base, cả Node import lẫn HTTP serve thay đúng ba module bằng byte pinned. `health-base.log`, `health-base/world/T{1,3}/health.json`, `health-base-parity.json` và `health-base-served-*.json` ghi nguồn và kết quả. Cùng failure signature sau bỏ origin cổng ephemeral/duration: mỗi tier6 HTTP404 horizon `assets[_lite]/horizon/land.png` và console tương ứng; tất cả phases OK, không page/worker/cache/upload error, reload có cache hits. Đây là **2 base/env** nữa, tổng27 assertion đã xác nhận. Fixture dùng functional SwiftShader headless; không nhận đó là bằng chứng GPU native.

Fixture I1e `/proc` để lại hai interval process32435/32436 của lượt cuối. Trước mỗi SIGTERM kiểm start identity, chuỗi PPID qua test→selector81685→driver81442→own timeout81439 và cwd đúng worktree; chỉ hai fixture này bị dừng, test vẫn FAIL. Tạm SIGSTOP riêng monitor của job để predicate rộng của nó không đụng fixture về sau; selector child tiếp tục, driver được SIGCONT sau footer. `final-i1e-process-audit.json`, `final-owned-cleanup-manual.json` lưu checks/actions; không signal process job khác. Lượt selector sơ bộ có cùng lỗi và cleanup30360/30361 đã kiểm ancestry/cwd riêng, giữ ở `selector-process-audit.json`/`selector-owned-cleanup.json`.

## Diag và bằng chứng GPU

Native full-game captures dùng gpulock, server sở hữu riêng listen(0), request mạng ngoài localhost bị chặn, service worker bị chặn; không tải asset bù. Identity cuối: `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`, T1/T3. Runner đợi own published hoanbien với đúng tris4963/9983 FINAL và4979/8635 BASE, sáu mesh/call, trước khi chụp. Hai revision dùng cùng candidate eye/target/FOV/roll/seed1411. Các candidate camera không được nhận đã freeze nghiệm thu.

`native-evidence-manifest.json` và `native-evidence-verification.json` kiểm **43 tệp/40 PNG**, đủ24 full-photo frames1448×1086,4 phone frames2532×1170,6 ART frames1280×720 và6 plates1800×900. SHA nguồn FINAL khớp metadata, camera khớp pose và hash; ba file `base-source` khớp git show base ghim. Metadata BASE được tạo trước khi thêm trường source-hash, nên provenance đó được ghi riêng trong manifest thay vì bịa trường vào capture cũ. SHA-256 manifest `3e9834f0f879b4d8d603e70a4bb16149b101db67fab1168bcc0350a25edf19ce`.

Lượt plates đầu thiếu MAC_ATTACH_DIR và thất bại trước khi tạo ảnh; đã chạy lại qua gpulock với đúng attachment root, exit0, `plates-final.log`. Ảnh chủ chỉ được đọc để tạo plate riêng ở E; không đưa bitmap vào Git.

`tools/diag.mjs` chạy qua cùng wrapper/lease/ephemeral server: **FINAL exit1, BASE exit1**, T3/Metal. Cả hai có đúng **7 generic resource404 messages** và không có vấn đề bất biến entity/traffic/NPC; `diag-final.log`, `diag-base.log`, `diag-parity.json` giữ đối chứng. Log không có URL của generic errors nên không nhận đã so từng resource. Native capture metadata giữ7–9 resource errors/lượt. Không tuyên bố zero error toàn scene hoặc perf/FPS cải thiện.

## Test oracles updated

Tất cả trong WRITE_SET. Không thay oracle ngoài phạm vi.

|File:line|Trước → sau|Quyết định được viện dẫn|
|---|---|---|
|tests/nx142_lm_budget.test.mjs:21|hoanbien8635/4979 →9983/4963|Mục4/6 ART: cải thiện trong allocation14000/5000,6calls; count độc lập, không đổi cap/upstream|
|tests/hoanbien_geometry.test.mjs:189|facadeMats.length0 → đúng [brickMaterial]|Owner ART6(c) đòi floor đêm có joint/mottle; controller chuẩn bảo toàn daylight và worker/cache; giữ zero Light|

## Incidental

Không có incidental edit ngoài WRITE_SET. KNOWLEDGE.md thêm đúng7 dòng theo yêu cầu kỹ thuật mới; giữ nguyên byte/line endings của phần cũ. Không thay census/registry assertion hoặc tools text để làm gate pass.

## Việc chưa đạt

- Xác minh association với mốc duy nhất của địa điểm; refit RMS<8px và lens không chạm bound trước freeze.
- Paving/grass silhouette, tree positions, brick/crossing và paint layout chưa đạt; masks cần review và shared-world occlusion. Paving IoU>=0,80, tile<=10% và12 hàng>=17/20 chưa đạt.
- Sọc bóng dọc T3 và chất lượng tán/trúc đào còn thiếu. Shadows deferred không được dùng làm lý do phủ nhận các thiếu hụt A4 này.

STATUS: NO-GO: A4 association, layout, visible-mask IoU, tile scale and photo scores remain unmet
