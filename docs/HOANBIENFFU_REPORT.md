# HOANBIENFFU — Hồ An Biên, follow-up

Đã cải thiện nét lan can T1, tán cây/bụi, albedo lá/cỏ và vật liệu lát trong ngân sách. Đèn cầu view 103 và hai cụm trúc đào view 108 đã vào khung. **A4 vẫn NO-GO**: association ảnh–trụ chưa được xác minh, tỷ lệ/bố cục còn sai, chưa có phép đo IoU ảnh hợp lệ đạt 0,80 và các điểm ảnh đều dưới 17/20. Các thay đổi và bằng chứng dưới đây không phải chứng nhận nghiệm thu A4.

- Nhánh: `mac/HOANBIENFFU`; base ghim duy nhất: `b43fb259f08e75624c0c6b56b0e64adbfb545c6e`.
- Worktree: `/Users/macstudio/hp-world-work/macq/wt/HOANBIENFFU`.
- E: `/Users/macstudio/hp-world-work/jobs-out/HOANBIENFFU`. Báo cáo này được mirror cùng byte tại `E/HOANBIENFFU_REPORT.md`; SHA bàn giao ghi ở `E/delivery.json` sau commit.
- macOS arm64, Node 24.22.2; không cài package hoặc tải dữ liệu/mô hình. Chỉ dùng ảnh chủ cung cấp qua MAC_ATTACH để đối chiếu riêng; không đưa ảnh/PNG vào Git.

## Phạm vi và thay đổi

Tiền điều kiện đủ: ba module `hoanbien*.js` tồn tại, registry có `hoanbien: 'hoanbien.js',`, mapping có `hoanbien:hoanbien_rail`, và đã đọc báo cáo HOANBIENF cũ. `scope-audit.json` kiểm các tệp cấm sửa với đúng base: `js/lm/index.js`, `registry.js`, `kit.js`, `idle_build.js`, `js/mapdata.js` và test A11 đều giữ nguyên. Không sửa Activities, Board API v1 hay fishing/kite split. Không thêm brand, text UI hoặc tài sản ảnh.

Lan can vẫn dùng alpha-test card và thanh thật sẵn có. Atlas T1 đổi sang nét arch rộng **0,08 m**: ở FOV dọc 55°, cao 390 CSS px, độ sâu 8 m, nét lý thuyết **3,75 CSS px tại 1x**. T1 dùng LinearFilter, không sinh mip alpha để tránh trung bình xóa nét; Cấu hình material bật alphaToCoverage nhưng chỉ hỗ trợ khi render target có MSAA. Không dùng DPR để thay cho độ rộng CSS. Ảnh phone xác nhận nét gần liên tục hơn base; chưa chứng nhận mọi cự ly/chuyển động hoặc hết shimmer ở xa. Nét T1 dày hơn ảnh thật, là một đánh đổi đọc hình cần tiếp tục đánh giá.

Tán ô/cây non/bụi có nhiều vòng latitude, normal nội suy và tint đỉnh sáng hơn; giữ đáy phẳng của tán ô. Bụi tròn/lớn hơn, trúc đào thêm khối lá trong và lá hẹp. Một canvas albedo gốc tự vẽ có noise nội suy/blade, sRGB và cache riêng theo tier; vegetation dùng Lambert với emissive cố định nhỏ để giữ màu đêm, không thêm Light hoặc callback theo frame. Mọi cây/lá/cỏ tính vào buffer thứ sáu `hoanbien_vegetation`; chỉ thêm mapping hoanbien tương ứng.

Cỏ đổi từ màu phẳng sang mottled, giảm bão hòa; mép cỏ–gạch có dải nội suy opaque rộng 12 cm, không overlay trùng mặt. Gạch có joints tối và biến thiên tone, granite giảm trắng. Dải gạch dọc hồ thu từ **2,25 xuống 1,50 m**. Oleander chuyển station **18/156 → 128/135**; tán ô **164/195/243 → 170,5/200/243**; cây non giữa **167 → 227** để tránh cây giữ lại. Đèn `globe_1` chuyển tới `(1186,2273; 1006,0341)`, station metadata 72: hiện lớn hơn trong khung 103 nhưng kích thước thật vẫn cầu 0,42 m/cột 3,35 m. Chưa đạt tỷ lệ ảnh; không nhận việc dịch đèn là hiệu chuẩn xong.

Sơn xe đạp/mũi tên giữ nguyên: chưa chứng minh hướng/vị trí/kích thước theo ảnh trong tolerance. Nhánh kerb skip + `roadChecks.skipped:true` đã có ở base và giữ nguyên. Không lấy việc đó làm thay đổi mới của follow-up.

## A4 — fit camera và residual

`docs/hoanbien/photo_ties.json` có **34 ties**, ít nhất bốn/view, là cap/base trụ đánh dấu tay ở ảnh 1448×1086. `calibrate.mjs` fit eye XYZ, yaw/pitch và FOV, roll=0; `cameras.json` khóa eye/target/FOV, tọa độ world/photo/projected và residual từng điểm. Cùng camera/seed dùng cho base và final, cả hai tier.

**Các số hiệu trụ được ước lượng trên cấu trúc lặp, chưa có mốc khảo sát độc lập.** View 111 chỉ có hai trụ (bốn điểm). Bốn fit chạm FOV tối đa 85°; eye Y của 100/103 chạm cận 3,2 m, 108/111 chạm cận 4,5 m. Vì vậy residual nhỏ không chứng minh đúng camera hoặc đúng tương ứng world/photo. File camera ghi rõ provisional; đây là fit chẩn đoán được đóng băng, chưa phải calibration được nghiệm thu.

|View|Ties|FOV dọc °|RMS px|Max px|Max / đường chéo ảnh|
|---|---:|---:|---:|---:|---:|
|100|6|85,000|16,932|27,811|1,537%|
|103|6|85,000|20,906|28,568|1,578%|
|104|6|85,000|3,897|5,450|0,301%|
|108|6|70,257|9,405|13,211|0,730%|
|111|4|46,900|24,639|36,822|2,034%|
|112|6|85,000|32,886|39,347|2,174%|

Các max đều dưới 5% về số học, nhưng **không PASS cổng hiệu chuẩn** vì association chưa xác minh và silhouette/scale độc lập không khớp. `cameras.json`, `E/calibration.log` giữ toàn bộ số không làm tròn. SHA-256 camera đóng băng: `b2c65abca78df4dd5b1436a2f39f78236e5453bf665a95660dd40d9eac39ab4e`.

## A4 — mặt lát, cỏ và tile scale

`photo_masks.json` lưu outline mặt lát/cỏ đánh dấu tay và hai đầu mortar joint. `measure.mjs` chiếu/clip/raster các polygon site trên CPU rồi tính intersection/union; tile length back-project xuống mặt phẳng y=2,35 m. Đây là **chẩn đoán silhouette hình học thô**, chưa tách occlusion của cây/lan can, chưa phải mask visible-pixel đủ điều kiện nghiệm thu. Đầu joint có sai số khoảng 4 px và chiều dài chuẩn 0,40/0,24 m là ước lượng. Không dùng các số này thay cho phép đo ảnh hợp lệ.

|View|Paving IoU thô|Grass IoU thô|Sai số tile scale thô|
|---|---:|---:|---:|
|100|0,2367|0,0000|11,21%|
|103|0,3289|0,0000|8,62%|
|104|0,5365|0,0000|50,96%|
|108|0,4611|N/A: cả hai mask rỗng|28,24%|
|111|0,2245|0,3980|43,91%|
|112|0,1914|0,3159|32,03%|

Không view nào đạt paving IoU 0,80 ngay cả ở diagnostic này. View 103 có số tile error dưới 10% nhưng chưa được nhận PASS vì camera và joint chưa được xác minh. `E/photo-measurements.json`, `measurements.log`, `surface-mask-*.ppm` giữ kết quả. Camera, bề rộng/độ cong dải lát, bố trí cây và tile scale vẫn phải làm tiếp; không chỉnh shared world/đường để che sai số.

## A4 — chấm ảnh lại

Đã xem sáu plate `E/plate-{100,103,104,108,111,112}.png`: mỗi plate có PHOTO | BASE | FINAL, hàng trên T1, hàng dưới T3; không crop sửa phối cảnh. Raw ở `E/{base,final}-T{1,3}-<view>.png`. Điểm review chủ quan theo bốn trục, mỗi trục tối đa 5: **S** hình/cấu kiện, **L** layout/tỷ lệ, **M** mặt lát/palette/scale, **V** cây/cảnh nền. Đích tổng ít nhất 17/20; camera provisional nên điểm này là đánh giá thiếu hụt, không chứng nhận calibration.

|View|Tier|S|L|M|V|Tổng /20|Thiếu hụt thấy trên plate|
|---|---:|---:|---:|---:|---:|---:|---|
|100|1|3|1|2|1|7|Dải lát chiếm tiền cảnh quá lớn; thiếu đảo cây/mép đường và cảnh bờ xa|
|100|3|4|1|2|1|8|Cùng sai bố cục; nét rail thanh hơn nhưng paving/context chưa khớp|
|103|1|3|2|2|1|8|Đã có globe foreground; cột/cầu còn lớn, nền lát và framing sai|
|103|3|4|2|2|1|9|Đã có globe; scale, cây trái và đường chân trời chưa khớp|
|104|1|3|2|2|1|8|Thiếu cột tiền cảnh đúng ảnh, bề rộng dải lát/đường khác ảnh|
|104|3|4|2|2|1|9|Cùng thiếu framing/cột tiền cảnh và context bờ xa|
|108|1|3|2|2|2|9|Hai cụm vào khung nhưng dạng oval đặc, thiếu độ xòe và mật độ như ảnh|
|108|3|4|2|2|2|10|Cụm lá còn khối đặc/vệt dọc; thiếu đèn cao và bố cục ảnh|
|111|1|3|2|3|2|10|Lá/cỏ sáng và tán tròn hơn; cây bị lệch/cắt khung, thiếu số lượng bụi|
|111|3|4|2|3|2|11|Có vệt tối dọc trên tán; tỷ lệ lawn/path/cây và nền chưa khớp|
|112|1|3|1|2|2|8|Tán lớn bị cắt ở góc; cỏ/gạch chiếm khung sai, thiếu cây có cọc như ảnh|
|112|3|4|1|2|2|9|Cùng sai layout, tán/vệt dọc và background khác ảnh|

**Cả 12 hàng FAIL ngưỡng 17/20**. Đèn 103 và trúc đào 108 vào khung là cải thiện cục bộ; không đủ biến A4 thành GO. Tán T1 vẫn có cạnh do tám segments, oleander còn dạng khối đặc; chưa nhận đã hoàn thiện nghệ thuật cây.

## Phone T1 — vị trí, ngày và 21:00

Ảnh được chụp từ browser context DPR3 ngay khi tạo. Hai PNG được nhận là `E/final-T1-phone-day.png` và `final-T1-phone-2100.png`; baseline cùng pose ở `base-T1-phone-*.png`.

- `__hp.tier=1`; `__hp.gpu=ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`.
- Viewport **844×390 CSS px**, devicePixelRatio/pixelRatio **3**, drawing buffer và PNG **2532×1170**.
- Eye `[1226.1268836627637,3.95,1125.6197492328615]`, target `[1255.6990592606737,3.65,1144.3410320523258]`, FOV55°.
- `standingOnWalk=true`, terrace y=2,35 m, eyeAboveTerrace=**1,60 m**; camera nằm trên polygon lối lát, không đứng trên lawn.
- Giờ game 10:00 và 21:00. `final-phone-captures.json`/`base-phone-captures.json` là metadata phone được nhận sau khi chờ module publish đúng count; `final-captures.json` cũng chứa cùng hai record phone hợp lệ.

Nét arch gần dễ đọc hơn base cả hai giờ; lawn và đường gạch hiện ở T1. Ba patch nội bộ chọn tay (crown 400 px, shrub 196 px, lawn 7000 px) trên PNG native có min luminance sRGB8 ngày **63,22 / 52,00 / 125,78**, đêm **48,93 / 44,15 / 50,65**; không pixel nào có max(R,G,B)<16. Đây chỉ là patch diagnostic, không phải segmentation toàn bộ vegetation hoặc chứng nhận mọi pixel T3 không gần đen. Rect/min RGB/median giữ ở `phone-pixel-samples.json`.

Lượt đổi DPR sau boot nhưng PNG còn 844×390, lượt đứng trên lawn và lượt chờ nhầm inherited planned entry đều đã bị loại. Các PNG/metadata phone cuối có kiểm tra kích thước và vị trí như trên. Không lấy bằng chứng sai đó để báo PASS.

## Ngân sách

|Tier|Tris base → final|Allocation|Calls|Texture + mips|Cap texture|
|---|---:|---:|---:|---:|---:|
|T3|7647 → **8635** (+988)|14000|**6/6**|**8,000 MiB**|12 MiB|
|T1|4739 → **4979** (+240)|5000|**6/6**|**1,833 MiB**|4 MiB|

T1 còn **21 tris**; không có dư cho việc thêm geometry lớn mà không tái phân bổ trong module. Buffer audit: zero NaN/bad normals, không face trùng; footprint max6,52 m trong margin15 m. Chi phí gồm toàn bộ cây/lá/cỏ, sơn và flat buffer; không trừ credit cây world cũ.

NX142 tổng gồm queued flames: **302137/340000 T3**, **132081/142000 T1**; flames2112/1124, upstream subtotals291390/125978 giữ nguyên. LM_TOTAL_BUDGETS340000/142000 và các cap/assertion upstream không đổi. `E/module-budget.json`, `module-budget.log`, `ledger-T3.log`, `ledger-T1.log` là bằng chứng.

## Test bắt buộc và regression mới

Lượt cuối sau runtime edits: **66 pass, 0 fail, 0 skip**, `E/required-tests.log`, gồm:

`tests/hoanbien_geometry.test.mjs`, `hoanbien_integration.test.mjs`, `hoanbien_followup.test.mjs`, `gfx_xb9_mapping.test.mjs`, `nhaken2_integration.test.mjs`, `ltstadafu_artifacts.test.mjs`, `lm/m2l5_ben_nghieng.test.mjs`, `a11_lm_budget.test.mjs`, `nx142_lm_budget.test.mjs`.

Lệnh: `timeout 900 node --import ./tests/net/register.mjs --test --test-concurrency=1 <các tệp trên>`. M2L5 release content gate xanh ở pinned base này/candidate; không viện lỗi lịch sử trong spec làm skip. Hoanbien plain subset **20/20** (`hoanbien-tests.log`). Test mới tự load register ở statement đầu và dùng dynamic import: **3/3** cả plain và với `--import ./tests/net/register.mjs` (`regression-plain.log`, `regression-preload.log`).

Regression mới chạy cùng oracle trên nguồn ba module lấy bằng `git show` đúng base, loader thay byte tại URL gốc: **0 pass / 3 fail / 0 skip** (`regression-base.log`). Hai lỗi đầu là nét thực tế không đủ 3 CSS px và crown thiếu vòng tròn; lỗi thứ ba là chưa có albedo mới. Red proof không dựa vào import error/missing file. `E/base-source/`, `base-loader.mjs`, `base-preload.mjs` giữ đối chứng. Các runtime khác giữ nguyên từ base; mapping thêm một dòng vegetation không tham gia oracle này.

## Selector và lỗi base/env

Lệnh selector có timeout **5400 s (90 phút)**, không chạy full suite:

```text
timeout 5400 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base b43fb259f08e75624c0c6b56b0e64adbfb545c6e --run --concurrency 2 --test-timeout 180000
TEST_SELECT_INFO base=b43fb259f08e75624c0c6b56b0e64adbfb545c6e changed=13 selected=737/1857 full=no graph_ms=623 parsed=5324 reparsed=0
TEST_SELECT_WAIT_QUEUED 0 slots=5/6
TEST_SELECT_WAIT 108295 slot=4/6
```

Selector kết thúc, exit **1**, không timeout. Dòng kết quả nguyên văn:

```text
TEST_SELECT pass=8332 fail=62 files=736 ms=2974512 skip=27
```

Có 25 tệp đỏ; `E/test-select-result.json` liệt kê đủ đường dẫn, `test-select.log` giữ assertion/log gốc. 737 tệp được chọn, 736 chạy sau một Darwin skip. Không nhận toàn regression xanh. Kế hoạch read-only cuối (`test-select-final-plan.json/.log`) bao phủ cả **18** tệp bàn giao, vẫn chọn **737/1857**, full=no. Kế hoạch ban đầu lưu riêng có 12 thay đổi/734 tệp; ba tệp test phụ thuộc KNOWLEDGE được kiểm lại riêng: **24/24 pass**, `final-doc-regressions.log`, để không dựa vào số lượng bằng nhau làm bằng chứng tập tệp bằng nhau.

NX112 có hai lỗi guard `worktree sources must equal the tracked Git blobs`: material mapping đang sửa chưa commit làm `git diff HEAD -- content` dài 30 byte. Sau khi commit mapping, chạy lại cả tệp `server/test/nx112_u18_cohort.test.js`: **6/6 pass**, exit0, `E/nx112-postcommit.log`; artifacts ở `E/nx112-postcommit/`. Giữ nguyên guard. Sau lượt này chỉ chỉnh comment và báo cáo, content/server/js/shared giữ nguyên byte của lượt đã đạt.

`TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` do selector tự ghi: /proc không có trên macOS, **base/env**, Linux CI chạy lại. Các test browser có sẵn được selector chọn đã chạy headless; renderer phần mềm của functional fixtures không được dùng cho tuyên bố GPU thật. Không có FULL decision, nên không cần SELECTOR_FULL_SKIPPED.

Hai log `base-env-candidate.log`/`base-env-baseline.log` đối chứng cùng ba lỗi geometry hash A10/centralstrip T1/T3 khi dùng nguồn base. Chỉ các lỗi tái hiện tương đồng này được ghi base/env (pin hash trên Mac này); không sửa hash oracle để lấy xanh. Các lỗi selector khác chỉ được phân loại khi có chứng cứ riêng; giữ nguyên chi tiết trong `E/test-select.log`.

Đối chứng bổ sung `selector-extra-current.log`/`selector-extra-base.log`: cùng **14 pass/6 fail** trên 20 case, cùng assertion/error text và actual/expected hashes. Một stack callback Node thoát child khác nhánh Socket/Pipe với `_handle.onexit`; không nhận toàn bộ log giống byte. Hai lỗi pin hash ở `gfx_xb5bsl_slices.test.mjs:113` và `world1_ridge_dragons.test.mjs:56`, cùng bốn lỗi NX86 (`nx86_mackit_negative_fixture.test.mjs:8/:34`, fixture Python gọi `prctl` không tồn tại trên macOS) là **base/env**, không phải thay đổi hoanbien. Giữ nguyên assertion; `selector-extra-parity.json` lưu cách so. Như vậy có chín lỗi assertion đã đối chứng; không suy rộng waiver cho mọi lỗi selector.

Đối chứng ledger/registry cuối (`selector-ledger-current.log`, `selector-ledger-base.log`) cùng **9 pass/19 fail**. Lần base thay cả ba module hoanbien và oracle NX142 bằng byte đúng base tại URL gốc, để measurement không vướng count của candidate. **17 assertion giống nhau** sau bỏ duration và dòng ledger thành công: hai lỗi CIFIX93 về metadata `nhahat` và 15 lỗi NX142 activation thiếu `hoanbien` trong danh sách kỳ vọng cũ. Đây là lỗi có sẵn ở base, không sửa metadata/registry hoặc test ngoài scope. Hai assertion NHAKEN2G còn lại ghim tổng cũ 298930/129970: base thực tế **301149/131841**, candidate **302137/132081**. Chênh candidate–base đúng **988/240 tris** của module; cả hai vẫn dưới cap. Hai lỗi pin tổng này đã đỏ ở base nhưng **không giống giá trị actual**, nên không gọi là identical/base-env waiver. `selector-ledger-parity.json` giữ so sánh từng case. Tổng cộng có **26** assertion đã đối chứng giống base; không suy ra 62 lỗi đều base/env, và không sửa assertion của tính năng khác để lấy xanh.

I1e cleanup báo lỗi rồi hai fixture setInterval giữ pipe. Trước SIGTERM đã kiểm PID **16620** và **16613** còn có ancestry tới timeout/selector của phiên này, start identity khớp và cwd đúng worktree. Chỉ hai fixture đó bị dừng; runner tiếp tục và kết quả test vẫn FAIL. Không tín hiệu process khác hoặc xóa temp/lock dùng chung. `selector-process-audit.json`/`selector-owned-cleanup.json` giữ chuỗi PPID và kiểm tra trước từng signal. Không coi việc giải phóng pipe là sửa test hoặc waiver.

## Diag và GPU evidence

Tất cả native shots dùng `timeout 3600 node tools/qa/gpulock.mjs run -- node docs/hoanbien/capture.mjs E ...`, server do job sở hữu listen(0), không chiếm cổng cố định. Browser đóng trong finally. Mười hai full views mỗi revision (6×T1/T3), phone ngày/21:00 và plates được tạo ở E. Metadata full views ở `base-photo-captures.json`/`final-photo-captures.json`; ghi tier1/3 và renderer Apple Metal trên. `native-evidence-manifest.json` giữ SHA-256 ảnh/camera/metadata; đã kiểm lại hash/size đủ **50 tệp**, gồm kích thước **34 PNG**, tất cả khớp (`native-evidence-verification.json`). Lượt cuối chờ `Object.hasOwn(built, 'hoanbien')` và tris hữu hạn, đối chiếu đúng 4979/8635 final và 4739/7647 base trước chụp. Metadata cuối ghi sáu mesh final, alphaToCoverage rail=true và vegetation sRGB/emissive0x253321 intensity0,65, texture256²/512². Các record có census rỗng của lượt trước chỉ phản ánh lúc còn plan, bị loại; không nhận chúng là census sau merge. Các request HTTP(S) ngoài localhost bị chặn, service worker capture bị chặn; thiếu asset cục bộ gây 404 được giữ nguyên trong log, không fetch bù.

`tools/diag.mjs` đã chạy thực qua cùng ephemeral server/CLI gpulock: **candidate exit1, base exit1**, cả hai tier3/Metal, mỗi bên cùng **7 generic resource404 messages**, không có vấn đề bất biến thực thể/giao thông/NPC. Tập generic error tương đồng là base/env, tool vẫn đỏ; log không ghi resource path nên không nhận đã so từng URL. `diag-final-retry.log`, `diag-base-retry.log`, `diag-parity.json` lưu kết quả. Lượt đầu bị timeout ở nested GPU child lease đã loại; wrapper cuối dynamic-import diag cùng process để không tạo tầng lease thừa, không sửa helper chung hoặc dọn shared lock.

Không tuyên bố zero error toàn scene, FPS/perf cải thiện hoặc full release gate xanh. Các capture được nhận có 7–11 lỗi resource404 kế thừa tùy lượt; không che chúng khỏi metadata. Phép đo phần cứng chỉ dựa trên native Metal đã xác nhận, không dùng D3D11/SwiftShader làm chứng cứ GPU thật.

## Test oracles updated

Tất cả nằm trong WRITE_SET đã cho phép; không dùng ngoại lệ sửa oracle ngoài phạm vi. Quyết định được viện dẫn là nhiệm vụ HOANBIENFFU mục2–3: cải thiện lan can/vegetation trong cap **T3 14000/T1 5000, 6 calls**, và cho sửa riêng hoanbien counts/rows của NX142.

|File:line|Trước → sau|Lý do|
|---|---|---|
|`tests/hoanbien_geometry.test.mjs:139`|Nhãn five → six calls|Buffer vegetation riêng, đếm đủ calls|
|`tests/hoanbien_geometry.test.mjs:146`|buffers.length5 → 6|Giữ mọi kiểm tra chỉ số/normal/face trùng và caps|
|`tests/hoanbien_integration.test.mjs:36`|on?5:0 → on?6:0|Mesh calls thực của fallback|
|`tests/hoanbien_integration.test.mjs:63`|scene.children.length5 → 6|Roundtrip packet/cache có buffer vegetation|
|`tests/nx142_lm_budget.test.mjs:21`|7647/4739 → 8635/4979|Count thu độc lập từ index buffer trước cập nhật oracle|
|`tests/nx142_lm_budget.test.mjs:86`|m.calls5 → 6|Tính buffer thứ sáu trong allocation6 giữ nguyên|

Không sửa A11. Upstream subtotal assertion ở NX142:101 và caps ở registry/NX142 đều giữ nguyên.

## Incidental

Không có incidental edit ngoài WRITE_SET. `KNOWLEDGE.md` thêm bảy dòng về stroke theo mét/DPR, floor albedo, chờ own published entry và giới hạn fit trụ lặp theo chỉ dẫn cập nhật kỹ thuật mới của task. Không có census/registry snapshot phải đổi theo.

## Việc còn mở

1. **A4 bắt buộc:** xác minh tie identity bằng mốc không lặp; fit lại camera độc lập; sửa layout/scale của lối lát và cây, đo mask visible-pixel paving/grass>=0,80 và tile<=10%, đạt ít nhất17/20. Globe103 hiện trong khung nhưng scale còn sai; oleander108 cần silhouette và mật độ tự nhiên hơn.
2. Xác minh vị trí/hướng/kích thước sơn xe đạp và mũi tên theo ảnh; chưa có bằng chứng dung sai.
3. Tiếp tục tinh chỉnh tán/UV hoặc vệt tối dọc và kiểm motion/cự ly xa cho railing T1. Patch sáng T1 không thay cho kiểm toàn bộ vegetation T3 ngày/đêm.
4. **Shadows DEFERRED theo owner:** sáu mesh final vẫn castShadow=true trong metadata native sau khi xác nhận publish; helper chung đặt cờ này. Không sửa kit/idle_build/registry/index; opt-out per-module thuộc job sau sở hữu shared files. CVHKHU/THCSNQ2/CVHKHU2/RGBUILD2 không bị giữ vì mục deferred này; đây không phải lý do NO-GO của follow-up.

STATUS: NO-GO: A4 photo calibration, surface IoU and scale/score gates remain unmet
