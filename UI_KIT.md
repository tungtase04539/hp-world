# Phố Cảng — UI kit D12a

Nền dùng chung cho D1/D4/D6/D9/D10/D11. Đây là thư viện độc lập và HUD minh hoạ; D12b mới áp dụng lên các màn trong bản gộp. Không thay `index.html`, dữ liệu người chơi, kinh tế, Google hay mic thật.

## Chạy và nhập thư viện

Ở gốc worktree: `python -m http.server 9652 --bind 127.0.0.1`. Mở `/tools/qa/uikit.html` để xem toàn bộ kit, `/tools/qa/hud.html` để thử HUD. Hai trang là công cụ nội bộ, không vào bản Pages. Đóng server sau khi xem.

```html
<link rel="stylesheet" href="css/uikit.css">
<section class="pc-kit">
  <button class="pc-btn primary">Nhận thưởng</button>
  <article class="pc-panel pc-glass">Nội dung</article>
</section>
```

```js
import {icon, toast, openDialog, setLargeText, setupTabs, setupRadial}
  from './js/ui/port-kit.js';
button.prepend(icon('shop')); // tên UI3 ở assets/ui3/icons.json
button.setAttribute('aria-label', 'Túi đồ'); // bắt buộc cho nút chỉ có icon
toast(document.querySelector('.pc-kit'), 'Đã nhận phần thưởng');
openDialog(document.querySelector('dialog'), button);
setLargeText(settings.largeText); // adapter D11 cấp cờ, không ghi đè kho lưu D11
```

Root của toast phải có `.pc-kit` hoặc ở trong root này. Hàm `setupTabs` và `setupRadial` trả hàm tháo listener; gọi khi huỷ màn. Chuỗi từ người dùng được gán bằng `textContent`; không đưa dữ liệu người chơi vào `innerHTML`. Thư viện không gọi mạng, không đòi framework. Nội dung VI/EN do lớp i18n màn gọi cung cấp; chuỗi tiếng Việt trong trang mẫu là fixture.

## Token

`assets/uikit/tokens.json` là hợp đồng theo nhóm; `css/uikit-tokens.css` là biến `--pc-{nhóm}-{tên}`. Hai tệp là token tương thích D12a được giữ lại; cập nhật trực tiếp khi cần. Hai generator D12a đã nghỉ dùng, chạy chúng sẽ thoát trước mọi thao tác ghi. Ví dụ `var(--pc-color-deep)`, `var(--pc-space-4)`, `var(--pc-radius-medium)`.

| Vai trò | Giá trị | Quy tắc |
|---|---|---|
| Nền teal | `#092a2e` / panel `#16484c` | Nền dưới chữ phải đủ đặc |
| Chữ kem / phụ | `#fff3db` / `#b9d1cd` | Dùng trên nền teal |
| Đỏ phượng | `#b83138` | Nền nút nguy hiểm, chữ kem |
| Vàng nắng | `#ffd178` | Nút chính, chữ teal đậm |
| Thành công / cảnh báo / lỗi | `#8cddb3` / `#ffd178` / `#ffb6b4` | Chữ trên teal; luôn kèm tên/biểu tượng |
| Viền / tiêu điểm | `#739e9c` / `#ffe5a3` | Viền tương phản ≥3:1 trên panel, focus 3 px |

Các cặp chữ/nền trên qua kiểm AA ≥4,5:1 cho chữ thường bằng `tests/uikit.test.mjs`. Không lấy đỏ phượng làm chữ nhỏ trên teal. Kính có nền dự phòng đặc; khi hỗ trợ blur vẫn dùng nền teal alpha 95%, không đặt chữ trực tiếp trên phong cảnh. Trạng thái không chỉ phân biệt bằng màu.

Be Vietnam Pro tự host, SIL OFL 1.1 ở `assets/fonts/OFL.txt`. Dùng đủ latin, latin-ext và Vietnamese, 400/600/700; không tải font ngoài. Thang chữ 14/16/18/24/36 px, nội dung/ô nhập tối thiểu 16 px; nhãn phụ điện thoại 14 px. Nhãn HUD cực gọn có thể 12 px cho thời tiết/giá trị phụ, không dùng cho hành động hoặc nội dung phải đọc. Chế độ `html[data-pc-text="large"]` tăng 125%; thành phần theo em/rem, nội dung dài phải cuộn/reflow. Root chỉ là adapter cho D11, không tự lưu thiết lập.

Khoảng cách 4/8/12/16/24/32/48 px; bo 8/16/24/pill; bóng panel nhẹ. Chuyển động 120/220/400 ms, easing `.2,.8,.2,1`; giảm chuyển động tắt animation/transition. Lời nhắc lưu chỉ phát ba nhịp bóng dịu, không chớp màu liên tục. Nút luôn ≥44×44 px, action chạm 52 px. CSS hỗ trợ forced-colors.

## Thành phần và hợp đồng truy cập

| Thành phần | Cách dùng |
|---|---|
| Nút | `.pc-btn`, `.primary`, `.danger`, `.icon`; `disabled` thật, focus-visible, hover/active |
| Panel / danh sách / thẻ đồ | `.pc-panel`, `.pc-list`, `.pc-card`; ảnh đồ phải có alt hoặc alt rỗng khi đã có tên |
| Tab | `.pc-tabs[role=tablist]`, button role tab có id/aria-controls; panel role tabpanel có aria-labelledby; gọi setupTabs; ←/→/Home/End |
| Tiến độ | `progress.pc-progress` có value/max và nhãn |
| Toast | `toast(root,message,{error,duration})`; status/alert; có nút đóng, dừng timeout khi hover/focus; lỗi không tự mất |
| Hộp thoại | `dialog.pc-dialog`, aria-labelledby; openDialog dùng modal native, giữ focus và trả focus khi đóng; form method=dialog; Escape |
| Ô nhập | `label.pc-field` chứa `.pc-input`; lỗi aria-invalid và aria-describedby |
| Công tắc / trượt | label bao input checkbox trong `.pc-switch`; range `.pc-slider` có min/max/value và label |
| Huy hiệu | `.pc-badge`, aria-label mô tả số; không dùng số làm tên nút |
| Bảng tròn | `.pc-radial[role=group]`, button data-value, setupRadial; mũi tên/Home/End và Tab; kích thước 300 px/56 px mỗi nút |
| Tooltip | `.pc-tooltip-wrap` với `.pc-tooltip[role=tooltip]`; hiện hover/focus; liên kết aria-describedby khi chứa giải thích bổ sung; nút luôn có tên độc lập |

## Icon

Icon thao tác dùng chung sprite `assets/ui3/icons.svg`; danh mục và nguồn gốc ở `assets/ui3/icons.json`, tên và alias ở `js/ui3/icon-catalog.js`. Helper `js/ui3/icon.js` tạo SVG/use; `js/ui/port-kit.js` chỉ bọc helper này để giữ lớp pc-icon và nhãn truy cập. Lưới 24×24, nét 1,75, đầu/nối tròn, màu currentColor theo theme ngày/đêm. Không còn SVG đơn lẻ. Dùng 16–48 px trong vùng chạm tối thiểu 44 px; giữ nhãn HTML cho hành động khó đoán. `applause` ánh xạ `clap` (hai bàn tay), `seat` ánh xạ `chair` (ghế); `group-route` là cờ với chấm và đường đi. Các nét mới do dự án tự vẽ, không chép bộ icon ngoài.

Khi thêm symbol, cập nhật đồng thời sprite, manifest (SHA-256 của phần tử con) và catalog; chạy `tests/ui3_icons.test.mjs` và `tests/a14_phone_icons.test.mjs`. Bản D12a chỉ còn trong lịch sử Git. Không chạy generator để khôi phục thư mục icon cũ.

Tờ phong cách GPT Image ở `docs/uikit/style-reference.webp`. Đầu ra SVG được dựng lại bằng hình học, không trace chữ/raster. Prompt và model thật nằm trong `docs/uikit/provenance.json`.

Minh hoạ: 23 ảnh alpha, gồm 8 nghề giữ nguyên ID nhóm C, 6 điểm bản đồ (chợ/ga/bến/quán/trụ sở hội/sự kiện), 4 đồ trang trí (áo/cờ/khung/mũ), 2 thành tựu/danh hiệu và 3 tiền/công trạng/vé. Các nghề nhóm C cùng bảng màu và chất liệu nên tái dùng, không gọi API lại. `assets/uikit/art.json` ánh xạ ID → tên → PNG/WebP 256/128/64. Chỉ tải ảnh màn đang xem, ưu tiên WebP đúng cỡ; không preload cả bộ. Không suy nghề/vị trí/quyền sở hữu từ hình; D4/D1/D10 nối ID thật. Raw PNG và tờ kiểm ngoài nhánh mã tại `../art-source/d12a`; các bản dẫn xuất nhỏ vào allowlist Pages. Không thay ASSETS_SHA/GLB.

## Quy tắc HUD

Máy tính: danh tính/ví trên trái, thời tiết và minimap trên phải, sự kiện ở giữa trên, một nhiệm vụ theo dõi bên trái, nút nhanh bên phải, chat/mic/động tác phía dưới. Tiền và công trạng khác hình lẫn nhãn; cập nhật giá trị từ server ở bước áp dụng. Minimap mẫu quay lớp bản đồ, người chơi luôn hướng lên; hướng nhìn range chỉ là fixture, không phải bản đồ địa lý.

Điện thoại: vùng safe-area bằng env(), minimap nhỏ, nút nhanh chia hai cột; joystick trái và nhảy/tương tác/xe phải. Giữ tâm màn hình thoáng. Có layout ngang màn thấp; panel thật phải mở modal thay chồng đầy HUD. Chữ to không được thu nhỏ trở lại để vừa màn. Để biểu mẫu cuộn nếu nội dung dài; không khoá zoom người dùng.

Đi dạo gọn ẩn nhiệm vụ/chat và phần lớn nút nhanh; bản đồ/túi cùng các nút thiết yếu vẫn tiếp cận được. Khi chụp ảnh ẩn HUD, lời nhắc, toast và nhãn mẫu; còn nút quay lại rõ ràng/Escape. Muốn xuất ảnh sạch thì chụp lớp cảnh, không chụp nút quay lại. Chế độ mẫu không thu âm và không gửi chat. Không coi click lưu mẫu là đã liên kết Google.

## Tái tạo và kiểm tra

1. Hai entry point `tools/gen_uikit.py` và `tools/gen_uikit_demo.py` đã nghỉ dùng và chỉ báo lỗi, không ghi tệp. Sửa sprite/catalog theo hợp đồng UI3 ở trên; galeries QA được giữ thủ công.
2. `python tools/package_uikit.py` đọc nguồn ảnh bên ngoài, tạo dẫn xuất và hồ sơ nguồn gốc; không gọi API.
3. `node --test tests/uikit.test.mjs`; pages + wave7 bằng runner hiện có. Không phát hành để kiểm tra.
4. `node tools/qa/gpulock.mjs run --gpu igpu -- C:/PROGRA~1/Git/bin/bash.exe tools/qa/d12a.sh`. Script giữ server 9652, trap tắt server, browser đóng trong finally, chạy capture và diag full/lite.

Tờ tổng: `C:/Users/Admin/hp-world-work/phaseD/uikit_contact.jpg`. Ảnh HUD lấy từ HTML, nền là tranh D7b có sẵn, không phải render gameplay hay bằng chứng đã tích hợp. Báo cáo QA và log ngoài git: `../art-source/d12a/qa/`. Kết quả cụ thể và chi phí ở `docs/uikit/REVIEW.md`.
