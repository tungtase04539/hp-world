# D12b — Áp dụng kit vào game

Nguồn trước sửa: `87fa27d0053779b373291a248a9f61939cb0acaf`, nhánh `d-ui`.
Không push/phát hành; không thay kinh tế, dữ liệu tài khoản, GLB hoặc transport mic.

## HUD và phím

`js/ui/game-hud.js` giữ nguyên node và listener chức năng cũ, chuyển vào năm cụm.
F1 trái (nhân vật/nhiệm vụ), F2 phải (menu), F3 trên (giờ/thời tiết/sự kiện), F4 minimap,
F5 dưới (chat/động tác/mic khi có), F6 ẩn/hiện HUD, F7 đi dạo gọn. M vẫn mở bản đồ lớn;
V vẫn mở động tác; W/A/S/D, mũi tên, Shift, Space, E/Enter, T, /, Escape giữ nguyên.
Rà các handler `input.js`, `map2/index.js`, `ui/wheel.js`, UI modal trước khi chọn phím.
Phím HUD đổi trong Cài đặt, giới hạn dải F1–F10 chưa dùng bởi gameplay; trùng phím sẽ hoán đổi.
Không xử lý khi nhập chữ, có modal hoặc đang mở bản đồ. Nút cụm có tên theo locale,
tooltip, `aria-expanded`, `aria-controls`, `aria-keyshortcuts`; nội dung đóng dùng `inert`.

`hp3d.hud.v1.<account-id>` lưu cục bộ trạng thái năm cụm, các cụm mở tay, phím, tự gọn,
chữ to. Solo dùng hậu tố `solo`; không đọc/ghi credential. Kho bị chặn/hỏng vẫn dùng được trong RAM.
Mặc định điện thoại dọc thu menu/trên/chat; bản đồ thật v2 giữ nhỏ và thu riêng được.
Sau 5 giây di chuyển mà không tương tác, các cụm tự thu, trừ cụm mở tay. Chạm, thao tác
camera, phím hành động, toast/sự kiện đánh thức. Nhớ mở tay qua phiên; đóng tay cho phép thu lại.
F6 có nút khôi phục riêng; joystick, nhảy, tương tác/xe vẫn thuộc adapter touch cũ.
Không đưa ba nút điều khiển trang mẫu vào game.

Ảnh đại diện SVG nam/nữ tự vẽ theo lựa chọn nhân vật, không render thêm WebGL;
vòng ngoài biểu diễn khám phá địa danh cũ. Clock/weather lấy lịch thật, la bàn lấy yaw camera,
chấm minimap khi cách ghim <60 m. Không bịa số dư của D1. Minimap giữ renderer v2,
click/Enter vẫn mở map2; marker lớn dùng icon kit tải lười, cache theo tên.

## Màn và điểm nối C2

`css/game-ui.css` đặt sau CSS hiện có, lấy token từ `uikit.css`; phủ modal native, nhiệm vụ,
nhập môn, hộ chiếu, truyện/NPC, map2, cài đặt/chẩn đoán, góp ý/đồng ý, chat, tủ đồ,
bạn bè, chia sẻ, động tác. Dấu nhóm C và chân dung nhóm D giữ registry `cde_art.js`.
Trang admin dùng cùng bảng màu tối thiểu trong CSS nội bộ; giữ allowlist xác thực admin.
Trang bắt đầu/tải giữ tranh D7/D7b. Chi tiết GPU chỉ nằm trong Chẩn đoán.
65 SVG thường không còn chấm góc; nguồn `gen_uikit.py` cũng bỏ chấm để tái sinh không hồi quy.
Chat dồn thao tác cuộn về một lần mỗi frame, giữ danh sách đồng bộ tối đa 50 dòng khi nhận dồn tin.
Ô nguyên liệu trò nấu ăn dùng button native và `aria-pressed`, chọn được bằng bàn phím.
Nội dung pixel cũ ở hội thoại/trợ giúp/chat/nấu ăn đổi sang rem; QA đo chữ hội thoại 16 → 20 px
khi bật 125%. Hai cửa Cài đặt dùng cùng trạng thái sống; xe còn trôi cũng được tính là đang di chuyển.

Điểm nối cho các màn đang làm song song:

- Vùng chạm (`touch.js/hudRects`) bỏ tổ tiên hidden/inert/aria-hidden, thân `.is-folded .hud-body` và nhóm trong `.hud-away` ngay khi thu; không đợi transition hoặc rectangle về 0. Nút cụm vẫn nhận chạm qua đường button hiện có.

- `document.dispatchEvent(new CustomEvent('hp:hud-settings',{detail:dialogElement}))` thêm phần HUD/Dễ dùng/Phím vào cài đặt.
- `hp:hud-news`, detail `{group:'right',count:3}` báo thư/quà/hội chưa đọc; mở cụm xoá chấm. Không dùng chấm trang trí trên icon.
- `hp:voice-speaking`, detail boolean, bật/tắt vòng mic. Không gọi quyền mic hoặc tạo transport trong D12b.
- `hp:hud-wake` đánh thức sau một sự kiện.
- `hp:hud-open`, detail tên cụm, mở cụm trước khi focus. Chat dùng sự kiện này để T/`/` luôn mở được ô chat dù cụm dưới đang thu.
- `hp:save-due` là sự kiện cancelable của nhắc lưu cũ. HUD nhận và hiện nút tròn với ba nhịp sáng nhẹ; bấm mới gọi luồng nhắc lưu/Google/mã khôi phục cũ.

Worktree gốc có bộ đệm bằng chứng giọng nói `demo_voice_evidence.js`, nhưng chưa có UI điện thoại
và transport thu/phát mic hoàn chỉnh để kiểm cuộc gọi thật. C2 cần nối các node `voiceHud`/`micHud`
và sự kiện speaking khi nhận nhánh D6; không coi fixture mic ở trang mẫu là mic thật.
Google/tài khoản/hội cần cấu hình máy chủ tương ứng để kiểm end-to-end; D12b không tự đăng nhập.
Ảnh admin là preview CSS của form đăng nhập với script tắt, không phải bằng chứng xác thực hoặc thao tác quản trị.

## Tái lập QA

`npm ci --prefix tools/qa` nếu worktree thiếu esbuild/Playwright.
GLB cục bộ nằm ngoài git; QA dùng hardlink từ checkout chính, không đổi ASSETS_SHA.

```
node --test tests/hud.test.mjs tests/uikit.test.mjs tests/pages/*.test.mjs tests/wave7*.test.mjs
node tools/qa/gpulock.mjs run --gpu igpu -- C:/PROGRA~1/Git/bin/bash.exe tools/qa/d12b.sh
```

Runner dùng HTTP 9684, bind độc quyền và trap tắt PID Python gốc trên Windows; browser đóng trong finally. Chụp VI/EN, 125%,
1440×900, 390×844, 320×740 và 844×390; mã commit gốc được phục vụ bằng route Playwright
để chụp trước/sau mà không checkout lên worktree. Bản mẫu cũng được chụp lại.
Kiểm phím, đổi phím, minimap, tự gọn, khoảng cảnh nhìn thấy và burst 200 tin bằng renderer chat thật
không gửi tin ra ngoài. Ghi tier/GPU, không suy diễn FPS toàn game từ thời gian dựng DOM.
Logs/ảnh ngoài git: `C:/Users/Admin/hp-world-work/phaseD/art-source/d12b/qa/`.
Tờ xem: `C:/Users/Admin/hp-world-work/phaseD/ui_apply_contact.jpg`.

Kết quả 25/10/2026: 330 ảnh, 0 lỗi JS; normal 74,34% cảnh, tự gọn mặc định trên máy chạm
95,55%, vẫn mở tay cụm trái 84,31%. Hai lượt đo tự gọn sau 5,04–5,06 s; burst 200 tin
dựng DOM 1,2–2,4 ms, giữ 50 dòng. Đo UI trên tier 1/Radeon 890M, không suy ra FPS toàn game.
Full tier 3 và lite tier 1 cùng GPU đều qua `diag` 0 lỗi JS. Pages+wave7+kit/HUD: 86 đạt,
1 skip theo điều kiện môi trường; kiểm liên quan phím/chat/tài khoản cũng đạt.

Kiểm bổ sung chat dọc (`d12b.sh --chat-only`): 8 ảnh ở 320/390 px, chữ 100/125%,
0 lỗi JS; thanh công cụ và ô nhập chia hai hàng. Ô nhập rộng 207/259,5 px, chữ 16/20 px,
nhận được chạm và nằm trên vùng bàn phím giả lập visualViewport 300 px. Đây là mô phỏng bố cục,
không phải bàn phím hệ điều hành; nút tài khoản là fixture bố cục, không đăng nhập hoặc gửi tin.
Bằng chứng: `chat-report.json`, `chat-free-*.jpg`, `chat-keyboard-*.jpg` trong thư mục QA trên.
