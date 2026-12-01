# GPUHELP2 - Kiểm tra và bật GPU cạnh gợi ý chất lượng Nhẹ

Base ghim: `aa66c308f1ab4d5d4d67b7fe31fc00368c5aaab3`. Nhánh: `mac/GPUHELP2`. Runtime đóng gói và chụp: `3588058e3144ecb5e2ec7f06d6b49b4fe7c4d1a4`. Commit bàn giao cuối chỉ thêm báo cáo; runtime trong ảnh là runtime được bàn giao. Không push, deploy hoặc release.

## Kết quả và các vị trí gợi ý Nhẹ

Một disclosure dùng chung trong `js/ui3/gpu_help_block.js` hiển thị kết quả GPU hiện tại trước, rồi cách kiểm tra thủ công và cách bật đúng trình duyệt. Có địa chỉ chọn được/sao chép, kiểm tra lại, hướng dẫn Windows hai GPU, driver, khởi động lại và giới hạn trung thực của trang web. Dùng lại bộ phân loại và bảng chữ GPUHELP1; không đổi tier, mặc định chất lượng hoặc renderer của thành phố.

| Vị trí hiện tại | Gợi ý/lựa chọn có sẵn | GPUHELP2 trên desktop |
|---|---|---|
| `js/boot_dialog.js:7`, `js/boot_dialog.js:79` | Hộp tải lại nhiều lần, nút Dùng chất lượng Nhẹ | Block tĩnh trong chính module boot, nâng cấp bằng lazy import khi mở |
| `js/boot_dialog.js:9`, `js/boot_dialog.js:79` | Hộp chưa tải được phố, gợi ý Nhẹ khi thiếu bộ nhớ | Cùng block; cả bản dịch lẫn module GPU hỏng vẫn giữ hướng dẫn và hai nút hồi phục |
| `js/brand.js:170`, `js/brand.js:172` | Máy hết bộ nhớ lúc tải, đã chuyển sang Nhẹ | Nút Kiểm tra GPU mở dialog chủ động, độc lập vòng luân phiên thông báo |
| `js/graphics_settings.js:47` | Chọn chất lượng trong `#graphicsSettings` | Disclosure ngay dưới lựa chọn chất lượng |
| `js/graphics_settings.js:50` | Chọn Nhẹ trong `.quality-row` của màn tải | Cùng disclosure ở dưới lựa chọn |
| `js/phone/settings4.js:119`, `js/phone/settings4.js:121` | Tóm tắt chất lượng trong ứng dụng Cài đặt, cũng dùng trên PC | Block trong nhóm đồ hoạ khi mở bằng desktop |
| `js/ui3/gpu_help_card.js:69`, `js/ui3/gpu_help_card.js:72` | Sau lần kiểm tra chưa thành công, link tiếp tục ở chế độ nhẹ | Cùng block kiểm tra/bật bên cạnh gợi ý |
| `js/ui3/gpu_help_copy.js:63`, `js/ui3/gpu_help_guide.js:28` | Mục Cẩm nang: máy vẫn chậm dù GPU hoạt động, có thể chọn Nhẹ | Cùng block dưới lời khuyên hiệu năng |
| `js/guide.js:23`, `js/guide.js:101` | Cẩm nang điều khiển: nếu tải lâu dùng Nhẹ | Link Kiểm tra và bật GPU tới `#tang-toc-do-hoa` |
| `js/guide.js:82`, `js/guide.js:103` | FAQ: Máy tải lâu thì làm gì? | Link tới cùng mục GPU |
| `js/i18n.js:237`, `js/i18n.js:474` | Nhãn Nhẹ được mirror trong i18n | Thêm cặp nhãn lead/disclosure/action VI và EN; không tạo UI riêng |

Dò các chuỗi Nhẹ/Lite, giảm chất lượng và lower quality trong mã. Các chuỗi còn lại thuộc lựa chọn/default nội bộ (`device.js`, `boot_session.js`, `ui/firstload.js`), không phải lời nhắc hiệu năng khác. Tuỳ chọn nền đặc trong `js/phone/settings4.js:196` nói nhẹ máy hơn, không đề nghị chất lượng Nhẹ; nhóm đồ hoạ trong cùng Cài đặt đã có block. Dòng giới hạn mới có nhắc Nhẹ nằm bên trong chính hướng dẫn GPU.

Gate `desktopEnvironment` được chuyển nguyên quy tắc sang module boot sớm rồi re-export từ `gpu_help.js`. Điện thoại, tablet, iOS ở chế độ desktop, UA mobile và thiết bị chỉ cảm ứng không có block/action/link mới. Laptop Windows có chuột và cảm ứng vẫn có. Không suy thiết bị cảm ứng là máy yếu.

## Dò GPU, truy cập và hồi phục

| Key | VI | EN |
|---|---|---|
| `liveHardware` | Trình duyệt đang dùng GPU: | Your browser is using the GPU: |
| `liveSoftware` | Trình duyệt đang vẽ bằng phần mềm (chưa dùng GPU) | Your browser is rendering in software (not using the GPU) |
| `liveUnknown` | Chưa xác định được GPU: ngữ cảnh 3D chưa sẵn sàng hoặc trình duyệt đang ẩn thông tin. | Could not determine GPU use: the 3D context is not ready or the browser is hiding its details. |

Hardware nối tên renderer rút gọn tối đa 64 ký tự sau dấu hai chấm; ảnh Metal ghi `Apple M5 Ultra`. Software có WebGL2 hoạt động nhưng renderer/phép dò cho thấy phần mềm. Unknown gồm không có context, context đã mất hoặc tên renderer bị che mà chưa đủ bằng chứng phân loại.

Đọc context đang vẽ nếu có; trước khi thành phố sẵn sàng dùng canvas WebGL2 riêng. Nhả cả context riêng thường và strict bằng `WEBGL_lose_context`; không đụng context đang vẽ. Không tạo WebGL1. Renderer bị che hoặc chưa có context được báo chưa xác định, không suy thành GPU tắt. Kiểm tra lại chạy phép dò mới tại chỗ; người dùng được hướng dẫn khởi động lại trình duyệt/tải lại trang sau khi thay cài đặt.

Disclosure dùng `details/summary`, nút thật, địa chỉ `code` chọn được bằng bàn phím, vùng kết quả `role=status`/`aria-live=polite`, Escape thu gọn và trả focus. Dialog mở từ action hồi phục dùng native dialog, Escape đóng và trả focus cho nút mở. Vòng Tab hộp lỗi bao gồm các nút sao chép/kiểm tra, chỉ tính điều khiển đang hiện. CSS token ngày/đêm, cuộn bên trong hướng dẫn; hộp lỗi giữ trọn trong viewport 1280x720. Override màu dialog được scope vào `#gpuCheckDialog`; kích thước hộp lỗi chỉ đổi khi có block desktop.

Boot không nhập renderer/scene. Bảng fallback VI/EN và gate môi trường nằm ngay trong `boot_dialog.js`; lazy import hoặc i18n thất bại đều được catch. Fallback vẫn có kết quả chưa xác định, địa chỉ GPU/cài đặt đúng trình duyệt, nút copy, kiểm tra lại để thử nạp module và link Cẩm nang. Safari có hướng dẫn riêng, không đưa công tắc giả.

## Copy VI và EN

Chữ do tác vụ tự viết trong các bảng JS `{vi,en}` có sẵn, không lấy từ JSON hoặc dữ liệu người chơi; vì vậy không có đường content/player text cần chuyển qua UiText. Không logo, không từ cấm trong copy VI mới. Tên trình duyệt/menu là chữ thường trong nội dung hướng dẫn. Các chuỗi cũ không thuộc thay đổi giữ nguyên.

| Key | VI | EN |
|---|---|---|
| `checkLead` | Máy tính chạy chậm thường do trình duyệt chưa bật tăng tốc đồ hoạ (GPU). | A slow computer often means browser graphics acceleration (GPU) is off. |
| `checkLabel` | Kiểm tra và bật GPU | Check and enable the GPU |
| `checkAction` | Kiểm tra GPU | Check GPU |
| `checkAgain` | Kiểm tra lại | Check again |
| `copy` | Sao chép địa chỉ | Copy address |
| `copied` | Đã sao chép — dán vào thanh địa chỉ. | Copied — paste into the address bar. |
| `copyFailed` | Chưa sao chép được. Chọn địa chỉ bên trên rồi sao chép thủ công. | Copy was unavailable. Select the address above and copy it manually. |

### Chrome / Cốc Cốc / Opera

Check address: `chrome://gpu`. Settings address: `chrome://settings/system`.

| Key | VI | EN |
|---|---|---|
| `checkPaste` | Mở thẻ mới, sao chép địa chỉ dưới đây rồi dán vào thanh địa chỉ. Trang web không thể mở hộ địa chỉ nội bộ này. | Open a new tab, copy the address below and paste it into the address bar. A website cannot open this internal address for you. |
| `chromiumStatus` | Trong Graphics Feature Status, xem WebGL / WebGL2: Hardware accelerated là đang dùng GPU; Software only hoặc Disabled là chưa dùng GPU. | In Graphics Feature Status, check WebGL / WebGL2: Hardware accelerated means the GPU is in use; Software only or Disabled means it is not. |
| `paste` | Sao chép địa chỉ bên dưới, dán vào thanh địa chỉ trình duyệt rồi nhấn Enter. | Copy the address below, paste it into the browser address bar and press Enter. |
| `chromeSwitch` | Cài đặt / Settings → Hệ thống / System → bật “Sử dụng tính năng tăng tốc đồ hoạ khi có / Use graphics acceleration when available”. | Settings → System → turn on “Use graphics acceleration when available / Sử dụng tính năng tăng tốc đồ hoạ khi có”. |
| `relaunch` | Nhấn “Khởi chạy lại / Relaunch”, rồi mở lại Phố Cảng. | Select “Relaunch / Khởi chạy lại”, then reopen Phố Cảng. |

### Edge

Check address: `edge://gpu`. Settings address: `edge://settings/system`.

| Key | VI | EN |
|---|---|---|
| `checkPaste` | Mở thẻ mới, sao chép địa chỉ dưới đây rồi dán vào thanh địa chỉ. Trang web không thể mở hộ địa chỉ nội bộ này. | Open a new tab, copy the address below and paste it into the address bar. A website cannot open this internal address for you. |
| `chromiumStatus` | Trong Graphics Feature Status, xem WebGL / WebGL2: Hardware accelerated là đang dùng GPU; Software only hoặc Disabled là chưa dùng GPU. | In Graphics Feature Status, check WebGL / WebGL2: Hardware accelerated means the GPU is in use; Software only or Disabled means it is not. |
| `paste` | Sao chép địa chỉ bên dưới, dán vào thanh địa chỉ trình duyệt rồi nhấn Enter. | Copy the address below, paste it into the browser address bar and press Enter. |
| `edgeSwitch` | Bật “Sử dụng tăng tốc đồ hoạ khi khả dụng / Use graphics acceleration when available”. | Turn on “Use graphics acceleration when available / Sử dụng tăng tốc đồ hoạ khi khả dụng”. |
| `edgeRestart` | Nhấn “Khởi động lại / Restart”, rồi mở lại Phố Cảng. | Select “Restart / Khởi động lại”, then reopen Phố Cảng. |

### Firefox

Check address: `about:support`. Settings address: `about:preferences`.

| Key | VI | EN |
|---|---|---|
| `checkPaste` | Mở thẻ mới, sao chép địa chỉ dưới đây rồi dán vào thanh địa chỉ. Trang web không thể mở hộ địa chỉ nội bộ này. | Open a new tab, copy the address below and paste it into the address bar. A website cannot open this internal address for you. |
| `firefoxStatus` | Trong Graphics / Đồ hoạ của about:support, xem WebGL 1 / WebGL 2 Driver Renderer và Compositing. Tên GPU và WebRender cho thấy tăng tốc; Software, SwiftShader, llvmpipe hoặc WebRender (Software) cho thấy vẽ bằng phần mềm. Nếu chưa rõ, nhờ người quản lý máy kiểm tra. | In Graphics in about:support, inspect WebGL 1 / WebGL 2 Driver Renderer and Compositing. A GPU name and WebRender indicate acceleration; Software, SwiftShader, llvmpipe or WebRender (Software) indicate software rendering. If unclear, ask the computer administrator to check. |
| `paste` | Sao chép địa chỉ bên dưới, dán vào thanh địa chỉ trình duyệt rồi nhấn Enter. | Copy the address below, paste it into the browser address bar and press Enter. |
| `firefoxSwitch` | Vào Chung / General → Hiệu suất / Performance; bỏ “Dùng thiết lập hiệu suất được đề xuất / Use recommended performance settings”, rồi bật “Dùng tăng tốc phần cứng khi khả dụng / Use hardware acceleration when available”. | Go to General / Chung → Performance / Hiệu suất; clear “Use recommended performance settings / Dùng thiết lập hiệu suất được đề xuất”, then select “Use hardware acceleration when available / Dùng tăng tốc phần cứng khi khả dụng”. |
| `restart` | Đóng rồi mở lại trình duyệt, sau đó mở Phố Cảng. | Close and reopen the browser, then open Phố Cảng. |

### Safari on macOS

Check address: `none`. Settings address: `none`.

| Key | VI | EN |
|---|---|---|
| `safariCheck` | Safari không có trang chrome://gpu. Xem kết quả ở trên; nếu chưa xác định được, tải lại khi cảnh 3D đã sẵn sàng rồi kiểm tra lại. | Safari has no chrome://gpu page. Use the result above; if it is unknown, reload once the 3D scene is ready and check again. |
| `safariAuto` | Safari trên macOS tự quản lý tăng tốc đồ hoạ, không có công tắc để bật. | Safari on macOS manages graphics acceleration automatically; there is no switch to turn on. |
| `safariCare` | Đóng các thẻ đang chạy nặng và cập nhật macOS, rồi mở lại Phố Cảng. | Close demanding tabs and update macOS, then reopen Phố Cảng. |

### Windows / driver / reload / limitation

| Key | VI | EN |
|---|---|---|
| `windowsExtra` | Máy Windows có hai GPU? | Two GPUs on Windows? |
| `suspect` | Nếu máy có card rời, bạn có thể chọn card đó. Phố Cảng không biết máy có card thứ hai hay không. | If your computer has a separate graphics card, you can select it. Phố Cảng cannot tell whether a second card exists. |
| `windowsOpen` | Mở cài đặt đồ hoạ của Windows bằng liên kết bên dưới; đồng ý mở Cài đặt khi trình duyệt hỏi. | Use the link below to open Windows graphics settings; allow the browser to open Settings when asked. |
| `windowsChoose` | Thêm hoặc chọn trình duyệt → Tuỳ chọn / Options → Hiệu suất cao / High performance → Lưu / Save. | Add or select your browser → Options / Tuỳ chọn → High performance / Hiệu suất cao → Save / Lưu. |
| `windowsLink` | Mở cài đặt đồ hoạ của Windows | Open Windows graphics settings |
| `windowsFallback` | Nếu liên kết không mở: Cài đặt / Settings → Hệ thống / System → Màn hình / Display → Đồ hoạ / Graphics (Windows 10/11). | If the link does not open: Settings / Cài đặt → System / Hệ thống → Display / Màn hình → Graphics / Đồ hoạ (Windows 10/11). |
| `charger` | Máy tính xách tay: cắm sạc khi dạo phố. | On a laptop, plug in the charger while exploring. |
| `driver` | Nếu vẫn chưa dùng GPU, cập nhật trình điều khiển đồ hoạ từ nhà sản xuất máy hoặc GPU (trên macOS: cập nhật hệ thống), rồi khởi động lại trình duyệt. | If the GPU is still unavailable, update the graphics driver from the computer or GPU manufacturer (on macOS, update the system), then restart the browser. |
| `checkReload` | Sau khi đổi cài đặt, khởi động lại trình duyệt và tải lại trang này, rồi kiểm tra lại. | After changing settings, restart the browser and reload this page, then check again. |
| `limitation` | Trang web không thể tự đổi cài đặt này. Nếu tuỳ chọn bị khoá hoặc vẫn chưa bật, hãy nhờ người quản lý máy kiểm tra; bạn vẫn có thể dạo phố ở chất lượng Nhẹ. | A website cannot change this setting. If it is locked or acceleration remains unavailable, ask the computer administrator to check; you can still explore in Lite quality. |

### Boot fallback when lazy import fails

| Key | VI | EN |
|---|---|---|
| `fallbackCheck` | Mở thẻ mới, nhập địa chỉ dưới đây. Chrome/Edge: Graphics Feature Status → WebGL / WebGL2 → Hardware accelerated là đã dùng GPU; Software only / Disabled là chưa dùng GPU. Firefox: Graphics → WebGL 2 Driver Renderer; Software / llvmpipe là vẽ bằng phần mềm. | Open a new tab and enter the address below. Chrome/Edge: Graphics Feature Status → WebGL / WebGL2 → Hardware accelerated means GPU use; Software only / Disabled means no GPU. Firefox: Graphics → WebGL 2 Driver Renderer; Software / llvmpipe means software rendering. |
| `fallbackEnable` | Cài đặt / Settings → Hệ thống / System → Sử dụng tính năng tăng tốc đồ hoạ khi có / Use graphics acceleration when available → Khởi chạy lại / Relaunch. Firefox: Settings → General → Performance → Use hardware acceleration when available. Sau đó tải lại trang. Trang web không thể tự bật; nếu bị khoá, nhờ người quản lý máy. Bạn vẫn có thể dạo phố ở chất lượng Nhẹ. | Settings → System → Use graphics acceleration when available → Relaunch. Firefox: Settings → General → Performance → Use hardware acceleration when available. Then reload this page. A website cannot enable this setting; if locked, ask the computer administrator. You can still explore in Lite quality. |
| `fallbackSafari` | Safari trên macOS tự quản lý GPU, không có công tắc bật. Cập nhật macOS, đóng thẻ nặng rồi mở lại trang. Xem Cẩm nang để biết thêm. | Safari on macOS manages the GPU automatically, with no enable switch. Update macOS, close demanding tabs and reopen this page. See the guide for more help. |
| `fallbackGuide` | Mở hướng dẫn GPU trong Cẩm nang | Open GPU instructions in the guide |
| `fallbackCopy` | Sao chép | Copy |
| `fallbackCopied` | Đã sao chép | Copied |
| `fallbackCopyFailed` | Chọn địa chỉ rồi sao chép thủ công. | Select the address and copy it manually. |
| `fallbackAgain` | Kiểm tra lại | Check again |

## Provenance và pin

Không tìm thấy test cũ ghim SHA256 toàn bộ bốn file `boot_dialog.js`, `brand.js`, `i18n.js`, `guide.js`; các test cũ kiểm fragment/hành vi vẫn chạy. Không tuyên bố đã sửa pin cũ không tồn tại. Thêm bốn pin chính xác trong `tests/gpuhelp2_oracles.mjs`, được compose vào `tests/gpuhelp2_provenance.test.mjs`.

`beforeGPUHELP2(source,file)` là undo oracle xuất công khai. Mỗi hunk phải khớp đúng một lần, hoàn tác theo thứ tự ngược, rồi kiểm SHA256 bằng base ghim; test còn chèn một thay đổi ngoài hunk để chứng minh không được chấp nhận. Oracle nhận cả source base nguyên bản để các job sau có thể compose. Không chỉnh manifest, baseline scanner hoặc pin của feature khác.

| File | SHA256 base | SHA256 GPUHELP2 |
|---|---|---|
| `js/boot_dialog.js` | `ea103eef81bf404f118effbb7afe53a7b0f54805219651c35ef36711b6b5f67b` | `f2cbdd0ee874d0fbf0e8cf9d8e29b3509ba67f14d2d7cffe623869e13a81a2b8` |
| `js/brand.js` | `a75c800a6eb9603d81a889f14424b822edf8999e04ab244510752df08a9aa6bf` | `52e95f1e62494085a0be9fa053c75b4345e8b41e8499114080bd502b868e1d2c` |
| `js/i18n.js` | `2bd98b073baa14c2acaa22e52981cd9033679e0b9b1867343c43031bccbb86b9` | `8684e6462cde3e8e08e18aaeec93c79f919532a42e19f676d64aeac8d05038ad` |
| `js/guide.js` | `25a58d2c27068f67a85be011f3f07d382c312c91ebb19dbeb7b1a6f412eff34a` | `19153e5ad402ccb24dba78fe532dd7624aa3c69b62eea16cd15e76a0cc8e2c29` |

## Test oracles updated

- `tests/gpuhelp1_card.test.mjs:69`: số `details` trong Cẩm nang từ **4** thành **5**, giữ nguyên bốn plan trình duyệt và mọi assertion khác. Quyết định được viện dẫn: task GPUHELP2 bước 2 bắt buộc thêm block dùng chung tại lời khuyên hiệu năng gợi ý Nhẹ; bước 4 yêu cầu GPUHELP1 tiếp tục qua.
- `tests/ui3_out_r1.test.mjs:28`: VM adapter từ `.replace('export function','function')` thành `.replace(/^export /gm,'')` vì module boot nay có nhiều export. Không thay assertion hành vi. Quyết định được viện dẫn: task GPUHELP2 bước 2 yêu cầu fallback tự chứa trong boot, dùng lại desktopEnvironment và vẫn dựng hộp lỗi khi lazy module hỏng.

## Kiểm thử và so sánh base

Three GPUHELP2 regression files: **18/18 PASS per mode**, plain and preload; the same 18 tests **fail on the pinned base** in each mode. Each new test self-loads register as its first statement and imports repository modules dynamically afterwards. Every new file completes within 0.13 seconds on this Mac.

| File | Branch plain | Branch preload | Base plain | Base preload |
|---|---|---|---|---|
| `tests/gpuhelp2_block.test.mjs` | 13 pass / 0 fail / 0 skip | 13 pass / 0 fail / 0 skip | 0 pass / 13 fail / 0 skip | 0 pass / 13 fail / 0 skip |
| `tests/gpuhelp2_boot.test.mjs` | 1 pass / 0 fail / 0 skip | 1 pass / 0 fail / 0 skip | 0 pass / 1 fail / 0 skip | 0 pass / 1 fail / 0 skip |
| `tests/gpuhelp2_provenance.test.mjs` | 4 pass / 0 fail / 0 skip | 4 pass / 0 fail / 0 skip | 0 pass / 4 fail / 0 skip | 0 pass / 4 fail / 0 skip |

Named regressions (each file run separately in both modes):

| File | Plain | Preload |
|---|---|---|
| `tests/gpuhelp1_card.test.mjs` | 6 pass / 0 fail / 0 skip | 6 pass / 0 fail / 0 skip |
| `tests/gpuhelp1_detection.test.mjs` | 8 pass / 0 fail / 0 skip | 8 pass / 0 fail / 0 skip |
| `tests/gpuhelp1_release.test.mjs` | 3 pass / 0 fail / 0 skip | 3 pass / 0 fail / 0 skip |
| `tests/update1_notice.test.mjs` | 10 pass / 0 fail / 0 skip | 10 pass / 0 fail / 0 skip |
| `tests/nq/nqhud2_notices.test.mjs` | 12 pass / 0 fail / 0 skip | 12 pass / 0 fail / 0 skip |
| `tests/gfx_patch_audit.test.mjs` | 27 pass / 0 fail / 0 skip | 27 pass / 0 fail / 0 skip |
| `tests/e10_hermetic_census.test.mjs` | 3 pass / 0 fail / 0 skip | 3 pass / 0 fail / 0 skip |

Direct matrix: 87 files, 174 branch runs (one file at a time, plain and preload), 223 total runs including base/replay/negative checks. Completed TAP subtotal: 1697 pass / 25 fail / 0 skip. These counts exclude incomplete TAP from capped build_pages runs; the caps are reported explicitly below.

All direct failures were replayed on the pinned base with matching dependency links. Every additional selector failure was replayed separately on both trees. Raw records: `E/matrix/results.json`, logs `E/matrix/*.log`; machine-readable audit: `E/completion-summary.json`. The targeted selector run completed build_pages and identified its old artwork pin; standalone full-file attempts are bounded at 240 seconds in both modes on both trees.

Selector mặc định của toàn diff chọn 1030/2257 test qua phụ thuộc scanner chung. Theo giới hạn riêng của task cấm selector rộng 53 phút/full suite, đã dùng danh sách 87 file được nêu hoặc tham chiếu trực tiếp (`E/direct-tests.txt`), theo tiền lệ GPUHELP1. Selector vẫn mở rộng thành 187/2258; một file bị quarantine Darwin. Không có FULL decision, nên `SELECTOR_FULL_SKIPPED` không áp dụng. Lệnh có timeout 5400 giây, concurrency 1 và timeout từng file 240000 ms; chờ slot Mac bình thường.

```sh
timeout 5400 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs \
  --base aa66c308f1ab4d5d4d67b7fe31fc00368c5aaab3 \
  --files-from E/direct-tests.txt --run --concurrency 1 --test-timeout 240000
```

```text
TEST_SELECT pass=2012 fail=40 files=186 ms=1337846 skip=18
```

`TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs`: quarantine có sẵn vì fixture đọc `/proc` và quản lý tiến trình con trên Linux; base/env, laptop CI chạy lại trên Linux. Không chạy full suite. Các regression cũ có browser vẫn được chạy headless theo lựa chọn, gồm `tests/ui3_integration.test.mjs` và `tests/nq/nqmisc2_layout.test.mjs`; không loại chúng bằng yêu cầu gate Node của test mới.

### Phân loại mọi lỗi

16/17 file đỏ của selector tái hiện lỗi tương ứng trên base ghim. File còn lại, `tests/qa/nx265_d13_evidence.test.mjs`, chỉ gặp timeout con 20 giây trong selector; chạy lại riêng đạt 64/64 trên cả nhánh và base, không sửa mã. Mọi lỗi của ma trận trực tiếp cũng có lượt đối chiếu base; không còn regression mới đỏ.

Direct matrix failures/caps; all are base/env. Plain-only loader failures pass in preload mode. No GPUHELP2 regression remains red.

| File | Mode | Branch | Pinned base | Cause |
|---|---|---|---|---|
| `tests/a11y/nx135_reduced_flash.test.mjs` | preload | 0 pass / 12 fail / 0 skip | 0 pass / 12 fail / 0 skip | Preload fixture: world.js mock does not export BUILD_RADIUS; all 12 names fail identically on base. Plain mode passes. |
| `tests/a18_labels.test.mjs` | plain | 0 pass / 1 fail / 0 skip | 0 pass / 1 fail / 0 skip | Existing plain-mode module resolution cannot resolve three. Preload mode passes. |
| `tests/entry1_release.test.mjs` | plain | 5 pass / 1 fail / 0 skip | 5 pass / 1 fail / 0 skip | Existing tools/build_pages.mjs byte pin: actual 18909a43196c4ae9..., expected 8ddb4c53adcbaacf..., identical on base. The builder is unchanged by GPUHELP2. |
| `tests/entry1_release.test.mjs` | preload | 5 pass / 1 fail / 0 skip | 5 pass / 1 fail / 0 skip | Existing tools/build_pages.mjs byte pin: actual 18909a43196c4ae9..., expected 8ddb4c53adcbaacf..., identical on base. The builder is unchanged by GPUHELP2. |
| `tests/gfx_framecap.test.mjs` | plain | 0 pass / 1 fail / 0 skip | 0 pass / 1 fail / 0 skip | Existing plain-mode module resolution cannot resolve three. Preload mode passes. |
| `tests/i18n/nx131_js_scan.test.mjs` | plain | 12 pass / 1 fail / 0 skip | 12 pass / 1 fail / 0 skip | Existing inventory baseline coverage assertion at line 238; no new GPUHELP2 finding relative to pinned base. |
| `tests/i18n/nx131_js_scan.test.mjs` | preload | 12 pass / 1 fail / 0 skip | 12 pass / 1 fail / 0 skip | Existing inventory baseline coverage assertion at line 238; no new GPUHELP2 finding relative to pinned base. |
| `tests/ld_queue_client.test.mjs` | plain | 0 pass / 1 fail / 0 skip | 0 pass / 1 fail / 0 skip | Existing plain-mode module resolution cannot resolve three. Preload mode passes. |
| `tests/net/durtext.test.mjs` | plain | 0 pass / 1 fail / 0 skip | 0 pass / 1 fail / 0 skip | Existing plain-mode module resolution cannot resolve three. Preload mode passes. |
| `tests/net/gamehooks.test.mjs` | plain | 12 pass / 2 fail / 0 skip | 12 pass / 2 fail / 0 skip | Existing plain-mode dynamic imports cannot resolve three from benches.js; same two failing tests on base. Preload mode passes. |
| `tests/pages/build_pages.test.mjs` | plain | TIMEOUT 240 s | TIMEOUT 240 s | Existing artwork provenance pin: D_portrait_man_ga.webp is 10650 bytes, ledger expects 42648. Full standalone runs also reach the 240-second cap on this Mac. |
| `tests/pages/build_pages.test.mjs` | preload | TIMEOUT 240 s | TIMEOUT 240 s | Existing artwork provenance pin: D_portrait_man_ga.webp is 10650 bytes, ledger expects 42648. Full standalone runs also reach the 240-second cap on this Mac. |
| `tests/pol1_ui.test.mjs` | plain | 0 pass / 1 fail / 0 skip | 0 pass / 1 fail / 0 skip | Existing plain-mode module resolution cannot resolve three from interior/home.js. Preload mode passes. |
| `tests/v2/g1_clock.test.mjs` | plain | 0 pass / 1 fail / 0 skip | 0 pass / 1 fail / 0 skip | Existing plain-mode module resolution cannot resolve three from daynight.js. Preload mode passes. |
| `tests/v2/nx33_photo_prepare.test.mjs` | plain | 0 pass / 1 fail / 0 skip | 0 pass / 1 fail / 0 skip | Existing plain-mode module resolution cannot resolve three from stevedore_props.js. Preload mode passes. |

Selector failure replay (17 files; 40 failures in the selector summary):

| File | Mode | Branch replay | Base replay | Classification |
|---|---|---|---|---|
| `tests/entry1_release.test.mjs` | preload | 5 pass / 1 fail / 0 skip | 5 pass / 1 fail / 0 skip | base/env: Existing tools/build_pages.mjs byte pin: actual 18909a43196c4ae9..., expected 8ddb4c53adcbaacf..., identical on base. The builder is unchanged by GPUHELP2. |
| `tests/i18n/nx131_js_scan.test.mjs` | plain | 12 pass / 1 fail / 0 skip | 12 pass / 1 fail / 0 skip | base/env: Existing inventory baseline coverage assertion at line 238; no new GPUHELP2 finding relative to pinned base. |
| `tests/net/nx77_traffic_fixture_isolation.test.mjs` | preload | 5 pass / 1 fail / 0 skip | 5 pass / 1 fail / 0 skip | base/env: Same native process-evidence assertion at line 108 on Darwin; memoryEvidence is unavailable-on-darwin in both logs. |
| `tests/nqo/nqoc_build.test.mjs` | plain | 27 pass / 1 fail / 4 skip | 27 pass / 1 fail / 4 skip | base/env: Existing CPU runtime-motion harness has no remoteSoleMatrices binding. |
| `tests/nx20_hermetic_inputs.test.mjs` | preload | 24 pass / 2 fail / 0 skip | 24 pass / 2 fail / 0 skip | base/env: Existing g5b exact floating-point fixture differs on arm64. |
| `tests/nx86_mackit_negative_fixture.test.mjs` | preload | 2 pass / 4 fail / 0 skip | 2 pass / 4 fail / 0 skip | base/env: Linux child-subreaper fixture requires prctl, unavailable on macOS. |
| `tests/pages/build_pages.test.mjs` | plain | TIMEOUT 240 s | TIMEOUT 240 s | base/env: Existing artwork provenance pin: D_portrait_man_ga.webp is 10650 bytes, ledger expects 42648. Full standalone runs also reach the 240-second cap on this Mac. |
| `tests/pages/cifix112_registered_school_oracles.test.mjs` | plain | 2 pass / 2 fail / 0 skip | 2 pass / 2 fail / 0 skip | base/env: Nested RGCLEAN3d oracle replays the same obsolete tools/build_pages.mjs byte pin (18909a43... != 8ddb4c53...) in both launch modes. |
| `tests/pages/cifix116_cultural_sign_manifest.test.mjs` | plain | 1 pass / 6 fail / 0 skip | 1 pass / 6 fail / 0 skip | base/env: Existing tools/build_pages.mjs byte pin: actual 18909a43196c4ae9..., expected 8ddb4c53adcbaacf..., identical on base. The builder is unchanged by GPUHELP2. |
| `tests/pages/cifix127_entry_manifest.test.mjs` | plain | 0 pass / 6 fail / 0 skip | 0 pass / 6 fail / 0 skip | base/env: Existing manifest include-array pin rejects LANDING2 skyline/symbol additions already on the hotfix base; manifest is unchanged by GPUHELP2. |
| `tests/pages/rgclean3b_slice.test.mjs` | plain | 10 pass / 1 fail / 0 skip | 10 pass / 1 fail / 0 skip | base/env: Existing tools/build_pages.mjs byte pin: actual 18909a43196c4ae9..., expected 8ddb4c53adcbaacf..., identical on base. The builder is unchanged by GPUHELP2. |
| `tests/qa/nx265_d13_evidence.test.mjs` | plain | 64 pass / 0 fail / 0 skip | 64 pass / 0 fail / 0 skip | transient selector failure; serial replay passes on branch: Selector hit a transient 20-second child timeout. Serial reruns pass 64/64 on both branch and base (3.61 s / 3.55 s), without code changes. |
| `tests/rel2fix1_regression.test.mjs` | preload | 1 pass / 2 fail / 0 skip | 1 pass / 2 fail / 0 skip | base/env: Existing authentication-oracle wrapper fails the manifest include-array pin on LANDING2 additions already on base; manifest and authentication code are unchanged. |
| `tests/shuttle/a_manifest.test.mjs` | plain | 0 pass / 1 fail / 0 skip | 0 pass / 1 fail / 0 skip | base/env: Existing tools/build_pages.mjs byte pin: actual 18909a43196c4ae9..., expected 8ddb4c53adcbaacf..., identical on base. The builder is unchanged by GPUHELP2. |
| `tests/v2/nx07_migration_scope.test.mjs` | preload | 1 pass / 2 fail / 0 skip | 1 pass / 2 fail / 0 skip | base/env: Linux supervisor fixtures require /proc and prctl, unavailable on Darwin. |
| `tests/v2/nx08_phone_contract.test.mjs` | preload | 0 pass / 4 fail / 0 skip | 0 pass / 4 fail / 0 skip | base/env: Owner browser fixture under /opt/box is unavailable on this Mac. |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | preload | 2 pass / 4 fail / 0 skip | 2 pass / 4 fail / 0 skip | base/env: Linux fixture lifetime requires /proc and prctl; startup assertions cannot complete on Darwin. |

For build_pages, the selector failure at `tests/pages/build_pages.test.mjs:263` is also present in the base plain log: `assets/art/cde/D_portrait_man_ga.webp`, 10650 != 42648. Its standalone branch/base plain/preload commands reached the same 240-second cap, so they are not counted as completed green files. No fixture, assertion or timeout budget was weakened to change that outcome.

### i18n và cú pháp

`tools/check_i18n_js.mjs` không có fingerprint mới do GPUHELP2: tập finding branch so với base thêm **0**. Lượt full scanner có 53 finding ngoài baseline, tất cả trong `js/brand.js` và đã có trên base; CLI `--ci` vì vậy vẫn trả 1. Base có 650 finding ngoài baseline; không quy toàn bộ chênh lệch này cho GPUHELP2. `tests/i18n/nx131_js_scan.test.mjs` đỏ cùng assertion baseline coverage trên cả hai cây và hai mode, trong khi các kiểm tra riêng về bản dịch của block đều xanh. Không sửa scanner hoặc baseline để che finding. Chi tiết: `E/i18n-base.json`, `E/i18n-final.json`, `E/i18n-comparison.json`.

ESM syntax check 18 file JS/MJS thay đổi bằng `node --input-type=module --check < file`: PASS. `js/main.js` bằng byte base, đúng 1798 dòng. Không đổi `js/nq/**`, `js/lm/**`, `protocol/server/**`, `notice-center.js` hoặc `notice-state.js`. KNOWLEDGE và CSS chỉ append khối GPUHELP2.

## Bản đóng gói và ảnh trước/sau

```sh
HPW_NO_DEPLOY=1 HPW_WRANGLER=/usr/bin/false timeout 600 \
  node tools/deploy_pages.mjs --project phocang --commit HEAD --dry-run --out E/dist
```

Bản sau dựng 4666 file, 1374.6 MB, commit `3588058e3144ecb5e2ec7f06d6b49b4fe7c4d1a4`; bản base 4665 file. Wrapper trả **2** sau khi dựng thành công vì `/usr/bin/false whoami` chủ động không xác thực. Không gọi Wrangler thật, không đọc auth, không deploy. Log `E/build-final.log`; `E/dist/version.json` giữ SHA runtime đã chụp.

`tools/qa/gpuhelp/capture.mjs` phục vụ hai dist bằng HTTP loopback cổng tự cấp, chặn và trả fixture cục bộ cho request ngoài loopback. Mọi lượt chạy qua `node tools/qa/gpulock.mjs run -- ...`. Bằng chứng là UI production trong dist với trạng thái boot/recovery được seed và production mount function; không nạp city world, không benchmark FPS/VRAM hay chứng nhận hiệu năng toàn thành phố.

- Hardware: Chromium ANGLE Metal, Apple M5 Ultra, 142 JPG, 0 page errors, 0 console errors; exit 0.
- Software: Chromium `--disable-gpu --use-angle=swiftshader --enable-unsafe-swiftshader`, 142 JPG, 0 page errors, 0 console errors; exit 0. Forced software is used ONLY to prove the software wording, as labelled on every software sheet.
- Both modes: before/after at 1280x720 day and 1920x1080 night, VI and EN; all ten visible entry points in the inventory, open check/enable steps, recheck, Tab wrap, Escape, 390x844 phone absence and deliberate lazy-module failure.
- Largest JPG: 455267 bytes (< 2 MB). No working-CSS smoke overrides in final proof.
- JSON receipts: `GPUHELP2-hardware.json`, `GPUHELP2-software.json`; complete image index and sizes: `E/proof-manifest.json`.

| Mode | 1280x720 VI | 1280x720 EN | 1920x1080 VI | 1920x1080 EN |
|---|---|---|---|---|
| hardware | [1280x720 vi](/Users/macstudio/hp-world-work/jobs-out/GPUHELP_SHARED/GPUHELP2-sheet-hardware-1280x720-vi.jpg) | [1280x720 en](/Users/macstudio/hp-world-work/jobs-out/GPUHELP_SHARED/GPUHELP2-sheet-hardware-1280x720-en.jpg) | [1920x1080 vi](/Users/macstudio/hp-world-work/jobs-out/GPUHELP_SHARED/GPUHELP2-sheet-hardware-1920x1080-vi.jpg) | [1920x1080 en](/Users/macstudio/hp-world-work/jobs-out/GPUHELP_SHARED/GPUHELP2-sheet-hardware-1920x1080-en.jpg) |
| software | [1280x720 vi](/Users/macstudio/hp-world-work/jobs-out/GPUHELP_SHARED/GPUHELP2-sheet-software-1280x720-vi.jpg) | [1280x720 en](/Users/macstudio/hp-world-work/jobs-out/GPUHELP_SHARED/GPUHELP2-sheet-software-1280x720-en.jpg) | [1920x1080 vi](/Users/macstudio/hp-world-work/jobs-out/GPUHELP_SHARED/GPUHELP2-sheet-software-1920x1080-vi.jpg) | [1920x1080 en](/Users/macstudio/hp-world-work/jobs-out/GPUHELP_SHARED/GPUHELP2-sheet-software-1920x1080-en.jpg) |

Individual files use `GPUHELP2-{hardware|software}-{before|after}-{width}x{height}-{vi|en}-{place}.jpg`. Check/enable/recheck frames remain separate full-viewport images; sheets pair the entry points. Phone and lazy-failure frames use the same job prefix.

Visual inspection covered Metal VI boot/recovery, English quality/guide, software EN night and phone absence. The UI uses its existing visual language; screenshots demonstrate browser rendering and operability, not a Windows or Safari execution claim.

## Commit, Incidental và bàn giao

- `bb840d864` - GPUHELP2: thêm hướng dẫn kiểm tra và bật GPU cạnh lựa chọn Nhẹ
- `dc69668f2` - GPUHELP2: sửa tương phản thẻ GPU và thêm công cụ chụp bản đóng gói
- `0f8215ca0` - GPUHELP2: thêm liên kết Cẩm nang và bộ ảnh so sánh đầy đủ
- `61e947ccf` - GPUHELP2: thu hồi theo dõi ngôn ngữ của thẻ đã đóng
- `7bc622823` - GPUHELP2: giữ vòng Tab trong hộp lỗi khi mở hướng dẫn
- `3588058e3` - GPUHELP2: giữ khung lỗi di động và tách hồi quy từng điểm gợi ý

Incidental: không sửa census/registry ngoài WRITE_SET. Hai cập nhật test cũ được liệt kê riêng ở trên. `E/` luôn bị ignore và không được commit.

Ba bản báo cáo `docs/GPUHELP2_REPORT.md`, `E/GPUHELP2_REPORT.md`, `/Users/macstudio/hp-world-work/jobs-out/GPUHELP2/GPUHELP2_REPORT.md` giống byte. Log/chỉ mục bằng chứng gọn được chép vào thư mục kết quả của job; ảnh ở `jobs-out/GPUHELP_SHARED` dùng tiền tố `GPUHELP2-`. Note ship chỉ được ghi sau commit bàn giao khi đối chiếu kết thúc.

Đã dọn checkout base tạm `E/base-checkout` sau khi kiểm tra sạch và bản archive cũ `E/base` do job tạo. Giữ dist trước/sau, log và ảnh phục vụ đối chiếu. Không xóa thư mục tạm hoặc tiến trình không xác định là của job.

NOT DONE: không còn chức năng hoặc bằng chứng bắt buộc chưa làm. Không thao tác Windows Settings thật trên Mac; đường dẫn, copy và plan Edge/Firefox/Safari được kiểm bằng DOM/UA, ảnh trình duyệt thật dùng Chromium trên Metal. Các lỗi base/env được giữ nguyên để CI Linux kiểm lại.

STATUS: GO
