# GPUHELP1 — Trợ giúp tăng tốc đồ hoạ cho máy tính

Base ghim: `32ef7417e4f04e4e05337fb98557b674cb937056`. Nhánh riêng: `mac/GPUHELP1`. Runtime đã kiểm: `10f4838f184c71826abd53c224034c048cd23478`. Chỉ commit cục bộ; không push/deploy/release.

## Kết quả và phạm vi

Thẻ nhỏ không chặn chơi, xuất hiện tối đa một lần mỗi phiên cho software trên máy tính hoặc integrated chậm trên Windows. Có sao chép địa chỉ cài đặt, hướng dẫn VI/EN đúng trình duyệt, mở Windows Settings kèm đường dẫn thủ công, tải lại để kiểm tra, Đừng nhắc lại, và hướng dẫn tĩnh tại `cam-nang/#tang-toc-do-hoa` (English: `cam-nang/?lang=en#tang-toc-do-hoa`). Nội dung dùng chung trong `js/ui3/gpu_help_copy.js`, cùng mẫu bảng i18n JS của UI3/outgame; không lấy chữ từ JSON hoặc người chơi.

Hook `js/brand.js` thêm một dòng sau `hp3d:world-started`. Guide thêm hai dòng. CSS chỉ append khối GPUHELP1; KNOWLEDGE chỉ append. `js/main.js` giữ nguyên byte và đúng 1798 dòng. `js/device.js`, tiers/defaults, server/protocol, js/lm, js/nq và manifest đều không đổi. Manifest đã chứa `js/**/*.js`. Không có thay đổi incidental hoặc test oracle cũ.

## Dò và xếp lớp

- Đọc renderer từ context đang vẽ (`WEBGL_debug_renderer_info`, fallback `gl.RENDERER`/`__hp.gpu`); probe strict trên canvas riêng với `failIfMajorPerformanceCaveat:true`, nhả context ngay. Không tạo context trên canvas đang chơi.
- `software`: SwiftShader/SwANGLE, llvmpipe/softpipe, Software, Microsoft Basic Render, Mesa OffScreen, WARP. Strict probe thất bại chỉ bổ sung kết luận khi WebGL vẫn có và tên renderer bị che; không quy tội GPU có tên rõ chỉ vì probe thất bại.
- `integrated`: chỉ Windows + Intel UHD/Iris/HD/Xe Graphics hoặc Radeon Graphics/xxxM/Vega + mẫu chậm. NVIDIA, AMD RX/Pro/VII, Intel Arc và Apple luôn tránh gợi ý integrated. Không khẳng định có card rời thứ hai.
- Mẫu 2 giây bằng đồng hồ thật trên hook frame đã render, reset khi tab ẩn, modal, ảnh hoặc cinematic. Mục tiêu tư vấn thận trọng T0/T1 = 30 fps, T2/T3 = 60 fps; FPS30 hoặc pin cũng = 30. Chỉ gợi ý nếu frame time vượt 120% mục tiêu. Không thay trần render hoặc chất lượng.
- Mobile/tablet UA, desktop-mode iOS và thiết bị chỉ cảm ứng đều bỏ qua. Laptop Windows có cảm ứng và chuột vẫn được xét.
- `hp3d.gpuHelp.seen` / `recheck` ở sessionStorage, `quiet` ở localStorage, tất cả try/catch và fallback bộ nhớ. Recheck rõ ràng được phép vượt seen/quiet một lần. Thẻ xếp hàng khi UI bận, ẩn nếu modal mở sau đó; nonmodal region, nút/địa chỉ dùng bàn phím, Escape đóng; đổi ngôn ngữ trong phố được cập nhật.
- `recordDiagnostic` ghi `gpu_help detected=…`, `shown=…`, `dismissed=later|quiet`, `recheck`. Các dòng nằm trong log chẩn đoán sẵn có mà feedback có thể xuất; không thêm mạng, không thêm tên renderer/platform hay thông tin cá nhân vào log.

**powerPreference:** đã có `high-performance` tại `js/main.js:115` (renderer thật) và `js/device.js:28–29` (probe cũ); không cần sửa. Đây là gợi ý cho trình duyệt, không bảo đảm đổi adapter Windows.

## Copy chính xác

- **software:** VI: Máy bạn đang chạy đồ hoạ bằng phần mềm / EN: Your computer is rendering graphics in software
- **integrated:** VI: Trình duyệt đang dùng card đồ hoạ tích hợp / EN: Your browser is using integrated graphics
- **benefit:** VI: Bật tăng tốc phần cứng để thành phố mượt và nét hơn. / EN: Enable hardware acceleration for a smoother, clearer city.
- **suspect:** VI: Nếu máy có card rời, bạn có thể chọn card đó. Phố Cảng không biết máy có card thứ hai hay không. / EN: If your computer has a separate graphics card, you can select it. Phố Cảng cannot tell whether a second card exists.
- **recheck:** VI: Tôi đã bật — kiểm tra lại / EN: I enabled it — check again
- **success:** VI: Đã dùng card đồ hoạ: / EN: Now using graphics:
- **still:** VI: Vẫn chưa bật / EN: Acceleration still needs attention
- **unknown:** VI: Chưa xác nhận được card đồ hoạ / EN: Could not confirm the graphics card
- **quiet:** VI: Đừng nhắc lại / EN: Don’t remind me again
- **lite:** VI: Vẫn chơi ở chế độ nhẹ / EN: Continue in Lite mode
- **reloadNote:** VI: Nút kiểm tra sẽ tải lại trang. Nếu vừa đổi cài đặt, hãy khởi động lại trình duyệt trước. / EN: Checking reloads this page. If you changed settings, restart the browser first.
- **limitation:** VI: Trang web không thể tự đổi cài đặt này. Nếu tuỳ chọn bị khoá hoặc vẫn chưa bật, hãy nhờ người quản lý máy kiểm tra; bạn vẫn có thể dạo phố. / EN: A website cannot change this setting. If it is locked or acceleration remains unavailable, ask the computer administrator to check; you can still explore.
- **caseCBody:** VI: GPU đang hoạt động vẫn có thể chưa đủ mạnh cho cảnh đông. Đóng thẻ nặng, mở Cài đặt của Phố Cảng và chọn chất lượng Nhẹ nếu muốn. Không cần đổi card khi máy đang chạy mượt. / EN: An active GPU may still struggle in busy scenes. Close demanding tabs and choose Lite quality in Phố Cảng settings if you wish. No need to change cards when the city runs smoothly.

### Chrome / Cốc Cốc / Opera — Windows, macOS, Linux, ChromeOS

Địa chỉ chọn được / clipboard: `chrome://settings/system`.

1. **VI:** Sao chép địa chỉ bên dưới, dán vào thanh địa chỉ trình duyệt rồi nhấn Enter. **EN:** Copy the address below, paste it into the browser address bar and press Enter.
2. **VI:** Bật “Sử dụng chế độ tăng tốc đồ hoạ khi có thể / Use graphics acceleration when available”. **EN:** Turn on “Use graphics acceleration when available / Sử dụng chế độ tăng tốc đồ hoạ khi có thể”.
3. **VI:** Nhấn “Khởi chạy lại / Relaunch”, rồi mở lại Phố Cảng. **EN:** Select “Relaunch / Khởi chạy lại”, then reopen Phố Cảng.

### Edge — Windows, macOS, Linux, ChromeOS

Địa chỉ chọn được / clipboard: `edge://settings/system`.

1. **VI:** Sao chép địa chỉ bên dưới, dán vào thanh địa chỉ trình duyệt rồi nhấn Enter. **EN:** Copy the address below, paste it into the browser address bar and press Enter.
2. **VI:** Bật “Sử dụng tăng tốc đồ hoạ khi khả dụng / Use graphics acceleration when available”. **EN:** Turn on “Use graphics acceleration when available / Sử dụng tăng tốc đồ hoạ khi khả dụng”.
3. **VI:** Nhấn “Khởi động lại / Restart”, rồi mở lại Phố Cảng. **EN:** Select “Restart / Khởi động lại”, then reopen Phố Cảng.

### Firefox — Windows, macOS, Linux, ChromeOS

Địa chỉ chọn được / clipboard: `about:preferences`.

1. **VI:** Sao chép địa chỉ bên dưới, dán vào thanh địa chỉ trình duyệt rồi nhấn Enter. **EN:** Copy the address below, paste it into the browser address bar and press Enter.
2. **VI:** Vào Chung / General → Hiệu suất / Performance; bỏ “Dùng thiết lập hiệu suất được đề xuất / Use recommended performance settings”, rồi bật “Dùng tăng tốc phần cứng khi khả dụng / Use hardware acceleration when available”. **EN:** Go to General / Chung → Performance / Hiệu suất; clear “Use recommended performance settings / Dùng thiết lập hiệu suất được đề xuất”, then select “Use hardware acceleration when available / Dùng tăng tốc phần cứng khi khả dụng”.
3. **VI:** Đóng rồi mở lại trình duyệt, sau đó mở Phố Cảng. **EN:** Close and reopen the browser, then open Phố Cảng.

### Safari — macOS

1. **VI:** Safari trên macOS tự quản lý tăng tốc đồ hoạ, không có công tắc để bật. **EN:** Safari on macOS manages graphics acceleration automatically; there is no switch to turn on.
2. **VI:** Đóng các thẻ đang chạy nặng và cập nhật macOS, rồi mở lại Phố Cảng. **EN:** Close demanding tabs and update macOS, then reopen Phố Cảng.

### Card tích hợp — Windows 10/11

1. **VI:** Mở cài đặt đồ hoạ của Windows bằng liên kết bên dưới; đồng ý mở Cài đặt khi trình duyệt hỏi. **EN:** Use the link below to open Windows graphics settings; allow the browser to open Settings when asked.
2. **VI:** Thêm hoặc chọn trình duyệt → Tuỳ chọn / Options → Hiệu suất cao / High performance → Lưu / Save. **EN:** Add or select your browser → Options / Tuỳ chọn → High performance / Hiệu suất cao → Save / Lưu.
3. **VI:** Đóng rồi mở lại trình duyệt, sau đó mở Phố Cảng. **EN:** Close and reopen the browser, then open Phố Cảng.

`ms-settings:display-advancedgraphics` — Mở cài đặt đồ hoạ của Windows / Open Windows graphics settings

Nếu liên kết không mở: Cài đặt / Settings → Hệ thống / System → Màn hình / Display → Đồ hoạ / Graphics (Windows 10/11). / If the link does not open: Settings / Cài đặt → System / Hệ thống → Display / Màn hình → Graphics / Đồ hoạ (Windows 10/11).

Máy tính xách tay: cắm sạc khi dạo phố. / On a laptop, plug in the charger while exploring.

### Trình duyệt khác

1. **VI:** Mở phần cài đặt hiệu suất của trình duyệt và tìm mục tăng tốc phần cứng; xem Cẩm nang bên dưới để chọn đúng trình duyệt. **EN:** Open your browser performance settings and look for hardware acceleration; use the guide below to choose your browser.
2. **VI:** Đóng rồi mở lại trình duyệt, sau đó mở Phố Cảng. **EN:** Close and reopen the browser, then open Phố Cảng.

Các nhãn thao tác giữ cả VI/EN theo task; nội dung giải thích tự viết, không logo. Đối chiếu tài liệu chính thức: [Firefox performance](https://support.mozilla.org/vi/kb/cai-dat-hieu-suat-cua-firefox), [Edge graphics acceleration](https://learn.microsoft.com/en-us/troubleshoot/microsoft-edge/performance/edge-high-cpu-memory).

## Kiểm thử

Ba file mới `tests/gpuhelp1_detection.test.mjs`, `gpuhelp1_card.test.mjs`, `gpuhelp1_release.test.mjs`: bản cuối **17/17 mỗi mode**, plain và `--import ./tests/net/register.mjs`. Register là statement đầu tiên; import module repo sau đó. Bảng 44 renderer, 24 tổ hợp browser/OS, mobile, probe cleanup, mẫu/thời gian nghỉ, storage lỗi, once/quiet/recheck, clipboard lỗi, DOM dismiss/Windows/Lite/success/current language, guide, main 1798 và `releaseText/checkContent` thật đều PASS. Cả ba file đỏ khi trỏ `GPUHELP1_ROOT` vào checkout base ghim; hook/source gate cũng xác nhận base chưa có tích hợp. Log: `E/new-final-{plain,register}.log`, `E/new-base-{plain,register}.log`. ESM check tất cả JS đổi bằng `node --input-type=module --check < file` PASS.

Ma trận ban đầu gồm 28 file tham chiếu trực tiếp/UI/hygiene, từng file riêng và cả hai mode: 56 lượt, 836 pass, 2 fail, không skip. Hai fail là cùng một assertion cũ trong hai mode: `tests/entry1_release.test.mjs:109`, “exactly one reviewed sign include”, 0 != 1; tái hiện nguyên tên/lý do trên base. Đây là base/env (pin manifest đã đỏ), không sửa. Sau chỉnh vị trí thẻ/chữ, kiểm lại các test mới, UI3 integration và tokens đều xanh; baseline Node mới chạy lại trên mã cuối.

Browser-driven regression `tests/ui3_integration.test.mjs` chạy headless thật ở cả hai mode, 3/3 mỗi mode; không bỏ vì yêu cầu gate Node. Chi tiết từng file/base: `E/matrix/results.json`. Base checkout dùng cùng dependency symlink server/tools với nhánh; lượt NX07 đầu thiếu dependency được giữ riêng tại `E/selector-base/missing-deps/`, sau khi đồng nhất dependency thì còn đúng hai lỗi Linux như nhánh.

Selector mặc định cho toàn bộ diff chọn 611/2206 test qua scanner chung (`server core_util → ci_brand_grep → brand.js`). Theo lệnh task “Do NOT run the 53-minute test selector or the full suite”, không chạy tập rộng đó. Chạy selector có `--base 32ef7417e4f04e4e05337fb98557b674cb937056 --files-from E/direct-test-files.txt --run --concurrency 1`, timeout 5400 giây; tập hẹp vẫn mở rộng thành 110 test. Base so sánh mọi lỗi luôn là SHA ghim; không dùng local noibo. Không có FULL decision nên SELECTOR_FULL_SKIPPED không áp dụng. Chờ slot Mac được giữ nguyên, không coi là lỗi.

```text
TEST_SELECT pass=1317 fail=44 files=109 ms=990809 skip=18
```

Selector ghi 1317 pass / 44 fail / 18 skip; 35 failure tái hiện trên base, 9 failure Git lúc nạp module được chạy lại xanh từng file trên base và nhánh ở cả hai mode; 18 lượt chạy lại trên nhánh đạt 170 pass / 0 fail. Không có regression mới còn đỏ. Các TEST_SELECT_DARWIN_SKIP và đối chiếu selector/base: xem `E/selector-run.log`, `E/selector-base/` và bản phân loại bên dưới. Không chạy full suite.

### Đối chiếu các lỗi selector với base ghim

| File | Fail selector/base | Mode so sánh | Phân loại |
|---|---:|---|---|
| tests/entry1_release.test.mjs | 1/1 | register | base/env — Pin manifest cũ: exactly one reviewed sign include, 0 != 1. |
| tests/nx86_mackit_negative_fixture.test.mjs | 4/4 | register | base/env — macOS không có prctl (Linux child-subreaper). |
| tests/rel2fix1_regression.test.mjs | 2/2 | register | base/env — Các oracle manifest/auth đã đỏ trên hotfix base, không đổi manifest. |
| tests/v2/nx07_migration_scope.test.mjs | 2/2 | register | base/env — Fixture cần /proc + prctl trên Linux; negative mutations vẫn PASS khi dùng cùng dependencies. |
| tests/v2/nx08_phone_contract.test.mjs | 4/4 | register | base/env — Thiếu owner browser fixture /opt/box/game-shot.mjs trên Mac. |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | 4/4 | register | base/env — Fixture lifetime cần Linux /proc/prctl; một assertion đợi startup không thể xảy ra trên Darwin. |
| tests/pages/build_pages.test.mjs | 1/1 | plain | base/env — Provenance ảnh cũ: assets/art/cde/D_portrait_man_ga.webp là 10650 byte, ledger đòi 42648; cùng assertion :263 ở base/nhánh. Chạy lại riêng assertion này trên base cả hai mode. |
| tests/pages/cifix112_registered_school_oracles.test.mjs | 2/2 | plain | base/env — Oracle RGCLEAN3d lồng bên trong còn pin manifest cũ: exactly one reviewed sign include, 0 != 1. |
| tests/pages/cifix116_cultural_sign_manifest.test.mjs | 6/6 | plain | base/env — Pin manifest văn hoá/trường học đã đỏ trên base; manifest không đổi. |
| tests/pages/cifix127_entry_manifest.test.mjs | 6/6 | plain | base/env — Oracle ENTRY1OR manifest/auth cũ đã đỏ trên base; manifest không đổi. |
| tests/pages/rgclean3b_slice.test.mjs | 1/1 | plain | base/env — Pin manifest cũ: exactly one reviewed sign include, 0 != 1. |
| tests/pages/rgclean3c_slice.test.mjs | 1/0 | plain | env tạm thời, đã PASS lại — Selector gặp Git “this operation must be run in a work tree” trước khi test bắt đầu. Chạy lại từng file trên nhánh và base: PASS cả plain/register, không sửa mã/config. |
| tests/pages/rgclean3e_slice.test.mjs | 1/0 | plain | env tạm thời, đã PASS lại — Selector gặp Git “this operation must be run in a work tree” trước khi test bắt đầu. Chạy lại từng file trên nhánh và base: PASS cả plain/register, không sửa mã/config. |
| tests/pages/rgclean3g_slice.test.mjs | 1/0 | plain | env tạm thời, đã PASS lại — Selector gặp Git “this operation must be run in a work tree” trước khi test bắt đầu. Chạy lại từng file trên nhánh và base: PASS cả plain/register, không sửa mã/config. |
| tests/pages/rgclean3h_slice.test.mjs | 1/0 | plain | env tạm thời, đã PASS lại — Selector gặp Git “this operation must be run in a work tree” trước khi test bắt đầu. Chạy lại từng file trên nhánh và base: PASS cả plain/register, không sửa mã/config. |
| tests/pages/rgclean3i_slice.test.mjs | 1/0 | plain | env tạm thời, đã PASS lại — Selector gặp Git “this operation must be run in a work tree” trước khi test bắt đầu. Chạy lại từng file trên nhánh và base: PASS cả plain/register, không sửa mã/config. |
| tests/pages/rgclean3k_slice.test.mjs | 1/0 | plain | env tạm thời, đã PASS lại — Selector gặp Git “this operation must be run in a work tree” trước khi test bắt đầu. Chạy lại từng file trên nhánh và base: PASS cả plain/register, không sửa mã/config. |
| tests/pages/rgclean3l_slice.test.mjs | 1/0 | plain | env tạm thời, đã PASS lại — Selector gặp Git “this operation must be run in a work tree” trước khi test bắt đầu. Chạy lại từng file trên nhánh và base: PASS cả plain/register, không sửa mã/config. |
| tests/pages/rgclean3m_slice.test.mjs | 1/0 | plain | env tạm thời, đã PASS lại — Selector gặp Git “this operation must be run in a work tree” trước khi test bắt đầu. Chạy lại từng file trên nhánh và base: PASS cả plain/register, không sửa mã/config. |
| tests/pages/rgclean3n_slice.test.mjs | 1/0 | plain | env tạm thời, đã PASS lại — Selector gặp Git “this operation must be run in a work tree” trước khi test bắt đầu. Chạy lại từng file trên nhánh và base: PASS cả plain/register, không sửa mã/config. |
| tests/nqo/nqoc_build.test.mjs | 1/1 | plain | base/env — Harness CPU runtime_motion thiếu binding remoteSoleMatrices; cùng ReferenceError trên base/nhánh. |
| tests/shuttle/a_manifest.test.mjs | 1/1 | plain | base/env — Replay pin manifest cũ: exactly one reviewed sign include, 0 != 1. |

Các assertion đỏ còn lại khớp tên và lý do trên base; log lưu cả plain/register. Các lỗi Git lúc nạp module được kiểm lại toàn bộ từng file trên cả hai checkout, không chỉ chạy import. Kết quả máy đọc ở `E/selector-classification.json`, `E/selector-base/results.json`, `E/selector-retry/results.json`. Không sửa hoặc nới oracle.


## Bản đóng gói và ảnh

`HPW_NO_DEPLOY=1 HPW_WRANGLER=/usr/bin/false node tools/deploy_pages.mjs --project phocang --commit HEAD --dry-run --out E/dist` dựng 4645 file, 0 lỗi nội dung; base dựng 4641 file. Wrapper trả 2 vì `/usr/bin/false whoami` theo chỉ thị; bản dist vẫn dựng xong, không đọc auth và không deploy. `E/dist/version.json` ghim runtime được kiểm.

Chrome headless từng chiếc một qua `node tools/qa/gpulock.mjs run -- …`, chỉ HTTP loopback cổng 0; `server=off&assetsrc=pages`, chặn mọi request ngoài loopback. Bản base và nhánh đều dùng dist thật. Software chạy `--disable-gpu --use-angle=swiftshader --enable-unsafe-swiftshader`; hardware dùng ANGLE Metal trên Apple M5 Ultra. Chất lượng Lite chỉ là lựa chọn URL cho proof, không sửa mặc định sản phẩm.

- **software: PASS** — renderer `ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (LLVM 10.0.0) (0x0000C0DE)), SwiftShader driver)`; page errors 0, console errors 0, HTTP errors 0. Thẻ tự hiện; clipboard thật đúng chrome://settings/system; ẩn/resume theo modal; đổi ngôn ngữ; recheck vẫn software; dismiss; reload cùng phiên không nhắc lại.
- **normal: PASS** — renderer `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`; page errors 0, console errors 0, HTTP errors 0. Không thẻ tự động; kiểm tra lại hiện tên GPU thành công. Hai ảnh thẻ là fixture trình bày software trên Metal, không phải bằng chứng dò software.
- **phone: PASS** — renderer `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`; page errors 0, console errors 0, HTTP errors 0. Viewport 390×844 + Android Mobile UA + touch: không thẻ.

- **base-city-metal: PASS**, page errors 0.
- **guide-vi: PASS**, page errors 0.
- **guide-en: PASS**, page errors 0.
- **guide-base-before: PASS**, page errors 0.

- [GPUHELP1_software_day.png](/Users/macstudio/hp-world-work/jobs-out/GPUHELP_SHARED/GPUHELP1_software_day.png)
- [GPUHELP1_software_night.png](/Users/macstudio/hp-world-work/jobs-out/GPUHELP_SHARED/GPUHELP1_software_night.png)
- [GPUHELP1_normal_day.png](/Users/macstudio/hp-world-work/jobs-out/GPUHELP_SHARED/GPUHELP1_normal_day.png)
- [GPUHELP1_metal_card_fixture_day.png](/Users/macstudio/hp-world-work/jobs-out/GPUHELP_SHARED/GPUHELP1_metal_card_fixture_day.png)
- [GPUHELP1_normal_night.png](/Users/macstudio/hp-world-work/jobs-out/GPUHELP_SHARED/GPUHELP1_normal_night.png)
- [GPUHELP1_metal_card_fixture_night.png](/Users/macstudio/hp-world-work/jobs-out/GPUHELP_SHARED/GPUHELP1_metal_card_fixture_night.png)
- [GPUHELP1_recheck_success.png](/Users/macstudio/hp-world-work/jobs-out/GPUHELP_SHARED/GPUHELP1_recheck_success.png)
- [GPUHELP1_phone_no_card.png](/Users/macstudio/hp-world-work/jobs-out/GPUHELP_SHARED/GPUHELP1_phone_no_card.png)
- [GPUHELP1_base_day.png](/Users/macstudio/hp-world-work/jobs-out/GPUHELP_SHARED/GPUHELP1_base_day.png)
- [GPUHELP1_base_night.png](/Users/macstudio/hp-world-work/jobs-out/GPUHELP_SHARED/GPUHELP1_base_night.png)
- [GPUHELP1_guide_vi.png](/Users/macstudio/hp-world-work/jobs-out/GPUHELP_SHARED/GPUHELP1_guide_vi.png)
- [GPUHELP1_guide_en.png](/Users/macstudio/hp-world-work/jobs-out/GPUHELP_SHARED/GPUHELP1_guide_en.png)
- [GPUHELP1_guide_base.png](/Users/macstudio/hp-world-work/jobs-out/GPUHELP_SHARED/GPUHELP1_guide_base.png)

Ảnh/vết JSON ở `~/hp-world-work/jobs-out/GPUHELP_SHARED/`. Lượt đầu phát hiện minimap đè nút đóng; đã giữ log/ảnh lỗi tại `E/proof-initial/`, sửa top thẻ xuống 220 px và đo không chồng minimap trong lượt cuối. Một lượt QA khác chạm deadline mặc định 300 giây của gpulock sau refresh tự động không đánh dấu navigation; log giữ tại `E/proof-reload-harness/`. Harness cuối dùng markBootNavigation trước refresh và gpulock --timeout-sec 1800; cả ba case hoàn tất exit 0. Không lấy lượt lỗi làm chứng nhận.

## Dung lượng

Đơn vị byte; gzip/Brotli tính trên byte dist, server loopback proof không nén. Thẻ và copy chỉ lazy-load khi có cảnh báo hoặc recheck rõ ràng; guide chỉ ở trang Cẩm nang.

| Tệp mới | Dist | gzip | Brotli |
|---|---:|---:|---:|
| js/ui3/gpu_help.js | 5765 | 2524 | 2270 |
| js/ui3/gpu_help_card.js | 4320 | 1753 | 1447 |
| js/ui3/gpu_help_copy.js | 7616 | 2902 | 2525 |
| js/ui3/gpu_help_guide.js | 1353 | 644 | 523 |

| Tệp chung | Δ dist | Δ gzip | Δ Brotli |
|---|---:|---:|---:|
| js/brand.js | 68 | 24 | 23 |
| js/guide.js | 80 | 36 | 36 |
| css/ui3/components.css | 1140 | 315 | 275 |

Landing chỉ tăng hook + CSS: 339 byte gzip. Khi thành phố hiện, thêm classifier 2524 byte gzip. Tổng đường vào phố bình thường tăng 2863 byte gzip; phần thẻ/copy chỉ khi cần thêm 4655 byte gzip. Request thực tế lưu trong GPUHELP1_proof.json.

Bản sao log và script QA gọn ở `/Users/macstudio/hp-world-work/jobs-out/GPUHELP1/evidence/`; không chép dist/base vào bộ evidence gọn. Các report `docs/GPUHELP1_REPORT.md`, `E/GPUHELP1_REPORT.md` và report jobs-out giống byte.

## Giới hạn

Trang web không thể tự bật acceleration, mở chrome:// hoặc edge://, xác định mọi adapter đang có, đổi driver/blocklist/policy hay tự restart trình duyệt. Địa chỉ được copy/chọn bằng tay; Windows protocol vẫn do trình duyệt/OS quyết định có mở hay không, nên đường dẫn thủ công luôn hiện. GPU tích hợp chậm chỉ là nghi vấn; máy thật sự yếu có thể vẫn chậm. Không benchmark hoặc hứa tăng FPS. WebGL bị tắt hoàn toàn trước khi thành phố dựng vẫn do màn lỗi boot hiện có xử lý. Guide cung cấp hướng dẫn ngay cả khi không vào được phố. Link Nhẹ sau recheck là opt-in URL, không tự lưu/đổi chất lượng.

## Commit và bàn giao

- `735c0aa29`: trợ giúp, guide, CSS, kiểm thử và KNOWLEDGE.
- `e67307177`: giữ thẻ dưới minimap, tách nhãn restart Edge.
- `10f4838f1`: theo ngôn ngữ đang chọn trong phố; regression bổ sung.
- Commit báo cáo riêng chỉ thêm tài liệu; runtime dist vẫn đúng các commit trên.

Đã dọn checkout base tạm `E/base`, bản dist trung gian `E/dist-final` và đúng thư mục temp riêng `/Users/macstudio/hp-world-work/tmp/GPUHELP1`; giữ dist cuối, dist base dùng so sánh và log/ảnh. Không tác động tiến trình hay thư mục của job khác.

Không có item NOT DONE trong chức năng. Không test Windows Settings thật trên Mac; protocol/path có kiểm tra DOM và hướng dẫn fallback. Không sửa các pin manifest đã đỏ, không sửa test ngoài WRITE_SET.

STATUS: GO
