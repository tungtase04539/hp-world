# Sổ tay vận hành máy chủ game Hải Phòng 3D

> **Demo Phố Cảng 24/7 (D3, 24/10/2026):** dùng [hướng dẫn D3](D3_VAN_HANH.md) và [sổ tay sự cố một trang](SU_CO_D3.md).
> D3 thay lịch/sao lưu `.dump` cũ bằng watchdog + backup AES-GCM giữ 14 bản + thử restore mỗi bản.
> Các mục thử kín/tuổi/mã mời cũ bên dưới chỉ còn dành cho máy chủ thử kín; demo công khai theo quyết định 16+, không trần tài khoản.
> Không cài lịch Windows, mở tunnel hay bật production tự động trong gói D3.

Dành cho anh (chủ dự án) — không cần biết lập trình. Mỗi việc là vài bước bấm chuột hoặc dán một dòng lệnh.
Giai đoạn thử nghiệm kín, máy chủ chạy **ngay trên máy tính này**. Người chơi vào qua **Cloudflare Tunnel**:
một "đường hầm" bảo mật đi từ máy anh ra Internet. Không cần mở cổng modem, và người ngoài không biết địa chỉ IP nhà anh.

> Ghi chú kỹ thuật cho lập trình viên: `docs/multiplayer/SERVER.md` (mục S5).

---

## 0. Tóm tắt: các "nút bấm"

Thư mục dự án trên máy này là **`C:\Users\Admin\hp-world`**; mọi script nằm trong **`C:\Users\Admin\hp-world\server\ops\`**.
Có 3 cách chạy, chọn cách nào cũng được:

1. **Nhấp đúp** một file `.cmd` trong `server\ops\` (dễ nhất — bảng "Nhấp đúp" dưới đây). Cửa sổ đen hiện kết quả và chờ
   anh nhấn một phím mới đóng.
2. **Nhấp chuột phải vào file `.ps1` → "Run with PowerShell"**. Cách này **không** thêm được tuỳ chọn như `-TamThoi`; muốn
   link tạm thì dùng file `mo-may-chu-tam-thoi.cmd`.
3. **Mở PowerShell trong thư mục dự án** rồi dán dòng lệnh ở cột thứ hai: mở File Explorer → đi tới `C:\Users\Admin\hp-world`
   → bấm vào **thanh địa chỉ** phía trên (chỗ hiện đường dẫn) → gõ `powershell` → nhấn **Enter**. Cửa sổ PowerShell mở đúng
   thư mục đó; dán lệnh (chuột phải để dán) rồi Enter.

Chạy bằng cách 1 hoặc 2 thì khi xong, cửa sổ **dừng lại chờ anh nhấn phím** để anh đọc được kết quả (trạng thái, lỗi, mã
mời) rồi mới đóng.

| Nhấp đúp (trong `server\ops\`) | Làm gì |
|---|---|
| `mo-may-chu-tam-thoi.cmd` | Mở máy chủ + **đường link tạm** cho buổi chơi thử (mục 16.2) |
| `tao-ma-moi-buoi-choi.cmd` | Tạo 8 mã mời dùng trong 3 ngày |
| `trang-thai.cmd` | Xem tình trạng (số người, địa chỉ link tạm, **phiên bản**, an toàn) |
| `khoa-khan-cap.cmd` | NGẮT KHẨN CẤP đường vào từ Internet |
| `tat-may-chu.cmd` | Tắt máy chủ |

| Việc | Lệnh | Ghi chú |
|---|---|---|
| Mở máy chủ | `powershell -ExecutionPolicy Bypass -File server\ops\mo-may-chu.ps1` | Tự bật Docker, giữ máy thức, bật tunnel tên miền (nếu đã cài), mở trang quản trị |
| Mở máy chủ, thử nhanh qua Internet | `... mo-may-chu.ps1 -TamThoi` | Địa chỉ tạm `*.trycloudflare.com`, mỗi lần bật lại đổi địa chỉ |
| Tắt máy chủ | `... tat-may-chu.ps1` | Dừng hết trong khoảng 10 giây. Dữ liệu người chơi vẫn còn nguyên |
| Xem tình trạng | `... trang-thai.ps1` | Số người chơi, bản sao lưu gần nhất, cổng đang mở có an toàn không |
| NGẮT KHẨN CẤP | `... khoa-khan-cap.ps1` | Cắt đường vào từ Internet ngay lập tức. Dữ liệu vẫn giữ |
| Tạo mã mời | `... tao-ma-moi.ps1 -SoLuong 10` | In ra 10 mã. Mỗi mã dùng cho một người |
| Sao lưu ngay | `... sao-luu.ps1` | Máy chủ vẫn tự sao lưu mỗi đêm lúc 3 giờ 15 |
| Diễn tập khôi phục | `... khoi-phuc.ps1` | Kiểm tra bản sao lưu dùng được không, không đụng dữ liệu thật |
| Cài lịch sao lưu của Windows | `... cai-lich.ps1` | Chỉ cần chạy một lần (không bắt buộc) |

(`...` = `powershell -ExecutionPolicy Bypass -File server\ops\`)

**Lần đầu mời bạn bè vào chơi thử một buổi tối?** Làm theo **mục 16** (từng bước, từ hôm trước tới lúc tắt máy).

Trang quản trị: **http://127.0.0.1:9101/admin**. Trang này chỉ mở được trên chính máy này. Mã đăng nhập là dòng
`ADMIN_TOKEN=` trong file `server\.env`.

> **Trang chơi chuyển sang Cloudflare (mục 17).** Sau khi làm xong mục 17, mọi link
> `https://tungtase04539.github.io/hp-world/…` trong sổ tay này đổi thành **`https://haiphong3d.legendarytvst-d1d.workers.dev/…`** (giữ nguyên
> phần phía sau, ví dụ `?server=…` hoặc `netprobe.html?s=…`), và "đưa bản mới lên GitHub Pages" đổi thành lệnh
> **`node tools/deploy_pages.mjs`**.

**Mới từ Đợt 0 (21–22/10/2026):** nhóm tuổi, giới hạn 60 phút/ngày cho người dưới 18, chat an toàn (câu soạn sẵn),
hàng chờ **Xoá tài khoản** — hướng dẫn đầy đủ ở **mục 18**. Mã đã gộp nhưng **chưa đưa lên máy chủ thật**; chỉ có hiệu lực
sau khi lập trình viên cập nhật (trang game trước, máy chủ sau).

---

## 1. Chuẩn bị (chỉ làm một lần)

1. **Docker Desktop**: mở Docker Desktop → Settings → General → bật "Start Docker Desktop when you sign in".
   Máy đã cài Docker sẵn.
2. **Node.js 24**: máy đã có. Node chỉ dùng một lần để tạo khoá bí mật.
3. **Nguồn điện**: khi mở máy chủ thì **luôn cắm sạc**. Vào Cài đặt → Hệ thống → Nguồn → "Khi đóng nắp máy (đang cắm
   sạc)" → chọn **Không làm gì**. Script tự giữ máy không ngủ, nhưng không chặn được việc ngủ khi anh gập nắp máy.
4. **Windows Update**: xem mục 9.
5. Lần đầu chạy `mo-may-chu.ps1`, script tự tạo file **`server\.env`**. File này chứa khoá bí mật: mã quản trị, mật khẩu
   cơ sở dữ liệu, khoá ký vé, "muối" của mã khôi phục. **Không gửi file này cho ai, không đưa lên mạng.**
   **Phải chép một bản vào USB và cất riêng.** Mất file này thì: người chơi phải đăng nhập lại; **mọi mã khôi phục cũ hết
   dùng được** (dòng `RECOVERY_PEPPER`); và mật khẩu cơ sở dữ liệu mới sinh ra không khớp dữ liệu cũ nên máy chủ không mở
   được — khi đó chép lại file `.env` từ USB. (Không có bản USB: nhờ lập trình viên đặt lại mật khẩu bằng
   `docker compose -p hpworld -f server\docker-compose.yml exec db psql -U hp -d hp -c "ALTER USER hp PASSWORD '<DB_PASSWORD mới>'"`.)
   **Tuyệt đối KHÔNG xoá hoặc sửa dòng `DB_PASSWORD=`** sau lần chạy đầu tiên. Cơ sở dữ liệu chỉ nhận mật khẩu này khi
   tạo ổ dữ liệu lần đầu; nếu mật khẩu trong `.env` khác mật khẩu cũ trong ổ dữ liệu thì máy chủ game và việc sao lưu
   báo "password authentication failed" và không mở được dữ liệu. Nếu lỡ xoá dòng đó, chép lại **đúng dòng cũ** từ USB
   hoặc bản `.env` sao lưu — script sẽ **dừng lại và báo lỗi**, không tự sinh mật khẩu mới. (Các dòng bí mật KHÁC xoá đi
   thì script vẫn tự sinh lại như cũ.) Muốn bỏ toàn bộ dữ liệu cũ và làm cơ sở dữ liệu mới: **nhờ lập trình viên** — phải
   xoá ổ dữ liệu cũ VÀ đặt `HPWORLD_ALLOW_DB_PASSWORD_REGENERATE=1`; chỉ đặt biến này thì vẫn lỗi như trên.

---

## 2. Mở máy chủ

1. Chạy `mo-may-chu.ps1` (nhấp phải → Run with PowerShell).
2. Script lần lượt làm 6 bước và ghi **[OK]** cho từng bước. Lần đầu mất vài phút vì phải dựng máy chủ. Những lần sau mất
   khoảng 10–30 giây.
3. Xong, script in:
   - **Trang quản trị**: `http://127.0.0.1:9101/admin`. Script tự mở trang này.
   - **ĐỊA CHỈ MÁY CHỦ CHO NGƯỜI CHƠI**: chỉ hiện khi đã bật tunnel. Đó là `wss://game.ten-mien-cua-anh.vn` khi đã cài tên
     miền (mục 7), hoặc `wss://...trycloudflare.com` khi dùng `-TamThoi`.
4. Nhấn Enter để đóng cửa sổ; máy chủ vẫn chạy nền.

Khi máy chủ đang mở, script báo cho các công cụ kiểm tra đồ hoạ biết để chúng **chờ** (xem mục 10).

## 3. Tắt máy chủ

Chạy `tat-may-chu.ps1`. Script làm 3 việc:
- Ngắt tunnel trước, rồi dừng game và cơ sở dữ liệu. Game lưu vị trí người chơi trước khi dừng.
- Trả máy về chế độ ngủ bình thường, và cho phép công cụ đồ hoạ chạy lại.
- Kiểm tra không còn cổng nào của máy chủ đang mở, rồi báo thời gian tắt (mục tiêu là 10 giây trở xuống).

Dữ liệu (tài khoản, nhân vật, báo cáo) **được giữ nguyên**. Lần mở sau mọi thứ vẫn còn.

## 4. Xem tình trạng

Chạy `trang-thai.ps1`. Kết quả gồm:
- Từng phần (game, cơ sở dữ liệu, sao lưu, tunnel) đang chạy hay không.
- Số người đang chơi và máy chủ đã chạy được bao lâu.
- Bản sao lưu gần nhất và cách đây bao lâu. Nếu quá 1 ngày, script báo **[CHÚ Ý]**.
- Ổ đĩa còn trống bao nhiêu.
- **AN TOÀN**: cổng nào đang mở ở địa chỉ nào. Mọi dòng phải là `127.0.0.1 (chỉ máy này)`. Thấy dòng **[LỖI] ... NGƯỜI KHÁC
  TRONG MẠNG CÓ THỂ VÀO** thì chạy `tat-may-chu.ps1` ngay và báo lập trình viên.

Trang quản trị có thêm số liệu trực tiếp: số người, độ trễ máy chủ, bản đồ người chơi, khung chat.

## 5. Mã mời (thử nghiệm kín)

Người chơi phải có **mã mời** mới tạo được tài khoản.
- Tạo bằng script: `tao-ma-moi.ps1 -SoLuong 10`. Có thể thêm `-SoLanDung 1` (mỗi mã dùng mấy lần), `-SoNgay 14` (bao lâu thì
  hết hạn) và `-GhiChu "lop 12A"` (để nhớ đã phát cho ai). Danh sách mã hiện trên màn hình và được lưu trong
  `server\data\ma-moi\`.
- Hoặc tạo trên trang quản trị bằng nút **Tạo mã mời**.
- **Gửi riêng từng mã cho từng người.** Không đăng mã lên nhóm công khai.

## 6. Báo cáo và khoá chat

Người chơi chat trong bán kính 40 m. **Từ Đợt 0, không phải ai cũng gõ chữ tự do:** chỉ tài khoản đủ điều kiện (16 tuổi
trở lên, tài khoản ≥ 24 giờ, đã chơi ≥ 60 phút, và trong 7 ngày qua không bị khoá chat / ẩn tin / cấm lần nào — trừ lệnh anh đã
Gỡ) mới gõ chữ; mọi người khác chỉ
chọn trong **44 câu soạn sẵn** (chi tiết ở **mục 18**). Bộ lọc tự chặn: chửi tục, số điện thoại, đường link, tài khoản
mạng xã hội, **địa chỉ nhà, tên trường**, lừa nạp thẻ hoặc bán tài khoản. Bộ lọc cũng **đánh dấu** các câu hỏi dò thông tin
cá nhân (tuổi, nhà ở đâu, trường nào, xin ảnh) để anh xem.

Trên trang quản trị (`http://127.0.0.1:9101/admin`):
- **Báo cáo**: mỗi báo cáo kèm 20 dòng chat xung quanh, do máy chủ tự ghi nên người báo cáo không sửa được. Các nút:
  - **Khoá chat** 10 phút / 1 giờ / 24 giờ / vĩnh viễn.
  - **Ẩn tin**: người đó vẫn thấy tin mình gửi nhưng không ai khác thấy. Dùng cho người tái phạm.
  - **Đuổi**: ngắt kết nối ngay.
  - **Cấm**: cấm vào game, có ngày hết hạn.
  - **Bỏ qua**: báo cáo sai.
  - **Nhắc nhở**: người chơi nhận một lời nhắc, không bị khoá.
- **Tự khoá vì bị báo cáo** (siết 15/10 để vài tài khoản "hùa nhau" không khoá oan được người khác; **Đợt 0 sửa thêm
  21/10**): cần **3 người khác nhau** báo cáo cùng một người trong 10 phút, mỗi báo cáo phải có **bằng chứng** (người bị báo
  cáo đã thật sự nói gì đó gần người báo cáo trong 10 phút qua), và đến từ **3 mạng Internet khác nhau**. **Từ Đợt 0, tài
  khoản báo cáo MỚI (chưa đủ 1 ngày / 30 phút chơi) vẫn được tính nếu có bằng chứng**; nếu trong 3 người đó có **ít nhất một
  người "tin cậy"** (tài khoản cũ hơn 1 ngày, đã chơi ít nhất 30 phút) thì khoá theo thang 10 phút → 1 giờ → 24 giờ; nếu
  **không ai tin cậy** (thường là đêm đầu) thì **luôn chỉ khoá chat 10 phút**, không leo thang. **Báo cáo không bao giờ tự
  đẩy lên "ẩn tin"**, việc đó chỉ anh hoặc bộ lọc quyết. Đủ điều kiện tự khoá thì các báo cáo được đưa **lên đầu hàng chờ**
  với nhãn đỏ **"⚠ tự khoá"** và Telegram báo anh ngay. Báo cáo không có bằng chứng **vẫn vào hàng chờ** cho anh xem (có nhãn
  "không tính tự khoá"). Bấm **Bỏ qua** một báo cáo thì khoá tự động do nó gây ra cũng được gỡ.
- Gửi liên tiếp nhiều câu bị chặn cũng bị tự khoá (10 phút → 1 giờ → 24 giờ → ẩn tin 7 ngày).
- **Tự hại — hai trường hợp khác nhau** (cập nhật 19/10/2026):
  - Người chơi **nói về chính mình** ("mình muốn tự tử", "thôi m tự tử đi cho rồi" — "m" ở đây là "mình", "mình với mày
    cùng tự tử đi"): **không bao giờ bị tính lỗi**, kể cả khi có chữ tục hay đang bị khoá chat. Người đó luôn nhận lời
    nhắn đường dây hỗ trợ, câu vẫn gửi đi, và anh nhận báo cáo "tự hại". Câu nào không rõ là nói về mình hay xúi người
    khác thì máy chủ coi là nói về mình (không để mất lời hỗ trợ).
  - Người chơi **xúi người khác** tự hại ("mày tự tử đi", "sao mày không tự tử đi", "tự tử đi mày", "tao muốn mày tự
    tử"): câu **bị chặn như lời miệt thị / đe doạ** (nhãn "hate"), **bị tính lỗi** (có thể dẫn tới tự khoá chat), người
    gửi KHÔNG nhận lời hỗ trợ, và báo cáo vào hàng chờ của anh với nhãn miệt thị chứ không phải "tự hại".
  - Báo cáo "tự hại" được **gộp theo người chơi trong 30 phút**: các câu sau được thêm vào cùng một báo cáo (nhãn "N lần
    bị đánh dấu"). Telegram báo anh ở câu **đầu tiên** và một lần nữa ở câu **thứ 10**. Nếu anh đã **Bỏ qua** hoặc **xử
    lý** báo cáo đó mà đứa trẻ lại nhắc tới chuyện tự hại, máy chủ **mở báo cáo MỚI** (hiện lại trong hàng chờ) và báo
    Telegram lại ngay — không bao giờ ghi lặng lẽ vào báo cáo đã đóng. Một báo cáo giữ tối đa khoảng 70 dòng chat; sau đó
    chỉ tăng số lần. Người đang bị khoá chat mà gõ liên tục câu tự hại vẫn nhận lời hỗ trợ mỗi lần, nhưng máy chủ chỉ ghi
    tối đa một câu mỗi 5 giây vào báo cáo.
- **An toàn trẻ em — xem trước tiên**: các cờ "tự hại" và "dò hỏi thông tin cá nhân" (tuổi, nhà, trường, ảnh, ở nhà một
  mình…) luôn nằm **đầu danh sách** báo cáo với nhãn đỏ. Một người hỏi nhiều câu như vậy liên tiếp thì các câu được **gộp
  vào cùng một báo cáo** (nhãn "N lần bị đánh dấu"), và từ câu thứ 2 Telegram báo ngay cho anh. Xử phạt một người vì lý do
  khác (ví dụ chửi bậy) **không** đóng các cờ an toàn này — anh phải tự xem và đóng. Đã **Bỏ qua**/xử lý một cờ mà người
  đó lại hỏi tiếp thì máy chủ mở **báo cáo mới** trong hàng chờ (không ghi lặng lẽ vào báo cáo đã đóng).
- Người bị **cấm** có hạn (ví dụ 1 ngày) bị ngắt ngay và không vào lại được tới khi hết hạn. Cấm vĩnh viễn khoá luôn tài
  khoản. Gỡ xử phạt: tab **Người chơi** → mở người đó → nút **Gỡ**.
  Muốn **rút ngắn** một khoá đang có (ví dụ khoá tự động 24 giờ → 10 phút): bấm **Gỡ** trước rồi khoá lại; khoá mới
  ngắn hơn không thay được khoá dài đang chạy. **Cấm** và **Ẩn tin** bắt buộc nhập số ngày (0 = vĩnh viễn, trang hỏi lại).
- **Khung chat trực tiếp**: các dòng bị đánh dấu được tô màu.
- **Thông báo**: gửi một dòng cho mọi người, ví dụ "Máy chủ bảo trì sau 5 phút". Nút **Báo khởi động lại** hiện đồng
  hồ đếm ngược cho mọi người chơi.
- **Bộ lọc chat**: thử một câu xem bị chặn hay không; sửa từng danh sách từ rồi bấm Lưu. Bản sửa được giữ lại cả khi tắt
  mở máy chủ (nằm trong ổ dữ liệu riêng của Docker, không phải thư mục của anh).
- Mọi thao tác của anh đều được ghi vào nhật ký quản trị.

**Cảnh báo qua Telegram** (không bắt buộc): khi có báo cáo mới, ai đó bị tự khoá, máy chủ khởi động lại, máy chủ quá tải
hoặc sao lưu lỗi, Telegram báo về điện thoại anh. Cách cài:
1. Trên Telegram, nhắn cho tài khoản tạo bot chính thức của Telegram (tên là "BotFather") lệnh `/newbot`. Làm theo hướng
   dẫn, cuối cùng bạn sẽ nhận một chuỗi token.
2. Nhắn một tin bất kỳ cho bot vừa tạo. Sau đó mở `https://api.telegram.org/bot<TOKEN>/getUpdates` trong trình duyệt và tìm
   số `"chat":{"id": ...}`.
3. Mở `server\.env` bằng Notepad. Điền `TELEGRAM_BOT_TOKEN=<token>` và `TELEGRAM_CHAT_ID=<số id>`. Lưu, tắt rồi mở lại
   máy chủ.

## 7. Đường vào từ Internet: tunnel tạm và tên miền riêng

### 7a. Tunnel tạm (thử nhanh, không cần tên miền)
`mo-may-chu.ps1 -TamThoi` → script in địa chỉ dạng `wss://ab-cd-ef.trycloudflare.com`.
- Địa chỉ mới cần khoảng **1 phút** để có hiệu lực trên Internet; script tự đợi (tối đa 90 giây) rồi mới in. Nếu chính máy
  này vẫn báo "không tìm thấy" địa chỉ, đợi thêm 1–2 phút (modem nhà nhớ tạm kết quả cũ) — người chơi ở mạng khác vẫn vào
  được ngay.
- Địa chỉ này **đổi mỗi lần bật lại**, nên chỉ dùng để thử với vài người. Không đăng địa chỉ này công khai.
- Để đo mạng, gửi cho người thử đường link
  `https://tungtase04539.github.io/hp-world/netprobe.html?s=wss://ab-cd-ef.trycloudflare.com` (thay đúng địa chỉ).

### 7b. Tên miền riêng (dùng lâu dài) — làm một lần, khoảng 30–60 phút
1. **Mua tên miền** ở một nhà đăng ký tên miền, khoảng 300.000 đ/năm. Ví dụ `haiphong3d.vn` hoặc một tên `.com`.
2. **Đưa tên miền lên Cloudflare** (miễn phí):
   1. Tạo tài khoản ở `dash.cloudflare.com` → **Add a domain** → nhập tên miền → chọn gói **Free**.
   2. Cloudflare đưa 2 địa chỉ "nameserver". Vào trang quản lý tên miền ở nơi đã mua, thay nameserver bằng 2 địa chỉ đó.
   3. Chờ vài phút đến vài giờ, tới khi Cloudflare báo tên miền **Active**.
3. **Tạo tunnel bằng dòng lệnh** trên máy này. Mở PowerShell rồi dán lần lượt từng dòng (thay `haiphong3d.vn` bằng tên
   miền của anh):
   ```
   cd "C:\Program Files (x86)\cloudflared"
   .\cloudflared.exe tunnel login
   .\cloudflared.exe tunnel create hpworld
   .\cloudflared.exe tunnel route dns hpworld game.haiphong3d.vn
   .\cloudflared.exe tunnel token hpworld
   ```
   - Lệnh `login` mở trình duyệt. Chọn tên miền rồi bấm **Authorize**.
   - Lệnh cuối in ra **một chuỗi rất dài**. Đó là "chìa khoá tunnel". Chọn và sao chép cả chuỗi.
4. **Điền vào `server\.env`** (mở bằng Notepad):
   ```
   TUNNEL_TOKEN=<dán chuỗi dài vừa sao chép>
   PUBLIC_WS_URL=wss://game.haiphong3d.vn/play
   PUBLIC_HTTP_URL=https://game.haiphong3d.vn
   ```
   Lưu file. **Không gửi chuỗi TUNNEL_TOKEN cho ai.** Ai có chuỗi này đều có thể giả làm máy chủ của anh.
5. Chạy `tat-may-chu.ps1` rồi `mo-may-chu.ps1`. Lần này script tự bật **tunnel tên miền** (bước 5/6 báo [OK]).
6. **Kiểm tra** bằng điện thoại, tắt Wi-Fi để dùng 4G:
   - Mở `https://game.haiphong3d.vn/healthz`. Phải thấy dòng có `"ok":true`.
   - Mở `https://game.haiphong3d.vn/admin`. Phải là **lỗi 404**. Trang quản trị không bao giờ đi qua tunnel.
7. Gửi địa chỉ `wss://game.haiphong3d.vn` cho lập trình viên để đặt vào game. Trang đo mạng dùng
   `netprobe.html?s=wss://game.haiphong3d.vn`.

Lưu ý:
- Tunnel phải tạo **bằng dòng lệnh như trên**, không tạo trên trang web Cloudflare. Tunnel tạo trên web bỏ qua luật bảo vệ
  của dự án (chỉ cho 4 đường vào game).
- Thư mục `C:\Users\<tên anh>\.cloudflared\` chứa giấy phép quản lý tunnel. Giữ kín như `server\.env`.
- Không cần mở cổng trên modem. **Đừng bao giờ mở** (không "port forwarding", không "DMZ").

## 8. Sao lưu và khôi phục

- **Tự động**: khi máy chủ mở, mỗi đêm lúc **3 giờ 15** (giờ Việt Nam) máy chủ tự sao lưu vào `server\data\backups\`.
  Các bản cũ hơn 14 ngày tự bị xoá, nên ổ đĩa không bị đầy.
- **Sao lưu ngay**: `sao-luu.ps1`. Nên chạy trước khi cập nhật game hoặc trước khi làm việc gì lớn.
- **Thêm một bản ở nơi khác** (nên làm): mở `server\.env` và thêm dòng `BACKUP_COPY_DIR=E:\SaoLuuHaiPhong3D` (ổ USB hoặc
  ổ khác của anh). Từ đó mỗi lần sao lưu, script chép thêm một bản sang đó.
  **Bản sao lưu chứa nhật ký chat 14 ngày, báo cáo và tài khoản của người chơi — nhiều em còn nhỏ.** Không đặt nó trong thư mục
  đám mây có chia sẻ (OneDrive/Google Drive dùng chung), không gửi cho ai. Script cảnh báo nếu thư mục chép trông giống
  thư mục đám mây. (Mã khôi phục trong bản sao lưu đã được "muối" bằng khoá trong `.env`, nên riêng bản sao lưu không đủ để
  chiếm tài khoản — nhưng chat thì đọc được.)
- **Lịch của Windows** (lớp thứ hai, không bắt buộc): chạy `cai-lich.ps1` một lần. Windows sẽ chạy `sao-luu.ps1` lúc
  3 giờ 30 mỗi đêm. Gỡ lịch: `cai-lich.ps1 -Go`.
- Sao lưu lỗi: `trang-thai.ps1` báo **[LỖI]**, và Telegram báo về điện thoại nếu đã cài.

**Diễn tập khôi phục** (nên làm mỗi tháng một lần): chạy `khoi-phuc.ps1`. Script nạp bản sao lưu mới nhất vào một bản
**nháp** riêng, đếm dữ liệu, so với dữ liệu thật rồi xoá bản nháp. Dữ liệu thật không bị đụng tới. Kết quả phải là
"DIỄN TẬP THÀNH CÔNG".

**Khôi phục thật** (khi dữ liệu hỏng hoặc bị xoá nhầm): `khoi-phuc.ps1 -KhoiPhucThat`. Có thể thêm
`-TepSaoLuu "server\data\backups\hp-...dump"` để chọn bản cụ thể.
- Script hỏi lại. Anh phải gõ **DONG Y** thì script mới chạy tiếp.
- Script **tự sao lưu dữ liệu hiện tại trước**, để quay lại được nếu chọn nhầm bản.
- Người chơi bị ngắt khoảng nửa phút. Tiến độ chơi sau thời điểm của bản sao lưu sẽ mất. **Tài khoản tạo sau thời điểm
  của bản sao lưu cũng mất**: những người đó cần mã mời mới. Việc khôi phục thật không nằm trong nhật ký quản trị —
  anh tự ghi lại ngày giờ đã khôi phục.

**Dữ liệu giữ bao lâu** (Đợt 0, 21–22/10/2026): nhật ký chat **14 ngày** (trước 30; xoá tự động mỗi 6 giờ). Báo cáo đã xử
lý / đã bỏ qua: sau **30 ngày** bị xoá phần chat chép kèm (chỉ còn ai báo cáo ai, lý do, cách xử lý); **mọi báo cáo — kể cả
đang chờ — mất phần chat chép kèm sau 90 ngày**; báo cáo đã bỏ qua bị xoá hẳn sau **90 ngày**; báo cáo đã xử lý bị xoá hẳn
sau **365 ngày**; giờ chơi theo ngày giữ **30 ngày**. Lịch sử xử phạt và nhật ký quản trị được giữ (cần để biết ai tái phạm
và ai đã làm gì). Chi tiết + cách đổi: **mục 18**.

## 9. Windows Update: đặt "giờ hoạt động"

Windows có thể tự khởi động lại để cập nhật, làm máy chủ tắt giữa buổi chơi. Cách tránh:
Cài đặt → Windows Update → Tuỳ chọn nâng cao → **Giờ hoạt động** → chọn "Thủ công", ví dụ **8:00 – 23:59**, sao cho bao
trọn giờ chơi thử. Trước buổi chơi lớn, vào Windows Update để cài các bản cập nhật đang chờ và khởi động lại máy sớm.
**Không tắt Windows Update**: nó vá các lỗ hổng bảo mật.

Sau khi máy khởi động lại, **người chơi không vào được** cho tới khi anh chạy lại `mo-may-chu.ps1`: tunnel và cổng
`127.0.0.1` (container "portal") không bao giờ tự bật lại (đã sửa 15/10 — trước đó tunnel tự bật lại mà không có tệp đánh
dấu GPU). Docker có thể tự dựng lại game + cơ sở dữ liệu nếu chúng đang chạy lúc máy tắt đột ngột, nhưng không ai tới
được chúng. `mo-may-chu.ps1` bật lại đủ mọi thứ, ghi tệp đánh dấu và giữ máy thức.

## 10. Không chạy kiểm tra đồ hoạ trong giờ chơi

Máy này từng bị **màn hình xanh** khi chạy nhiều trình duyệt 3D cùng lúc. Màn hình xanh giữa buổi chơi nghĩa là máy chủ
sập. Vì vậy:
- Khi máy chủ mở, `mo-may-chu.ps1` ghi một tệp đánh dấu, và các công cụ kiểm tra đồ hoạ của dự án tự **chờ** tới khi anh
  tắt máy chủ.
- Trong giờ chơi, **anh cũng đừng mở game 3D** trên máy này. Muốn xem, hãy dùng máy khác hoặc điện thoại.
- Không bật biến môi trường `HPWORLD_ALLOW_GPU_WHILE_LIVE`. Biến đó tắt cơ chế chờ này.

## 11. Giữ máy không ngủ

`mo-may-chu.ps1` bật một tiến trình nền nhỏ để máy **không tự ngủ** khi anh không dùng. Màn hình vẫn tự tắt được để tiết
kiệm điện. Khi chạy `tat-may-chu.ps1`, tiến trình này dừng và máy ngủ lại bình thường.
- Muốn tự kiểm tra: mở PowerShell **với quyền quản trị** rồi gõ `powercfg /requests`. Mục **SYSTEM** phải có một dòng
  `powershell.exe`.
- Máy này ngắt mạng khi ngủ. Nếu máy vẫn ngủ thì người chơi bị ngắt. Hãy kiểm tra lại mục 1 (cắm sạc, gập nắp máy).

**Trong giờ chơi đông người (khuyên làm, anh tự chỉnh):** Cài đặt → Hệ thống → Nguồn → Chế độ nguồn: **Hiệu suất tốt
nhất**, và tắt các ứng dụng chạy nền nặng (game, phần mềm điều khiển máy từ xa, phát video). Khi thử tải trên máy này,
máy có những "khựng" ngắn khoảng 1 lần mỗi giây kể cả khi không chạy máy chủ; lúc đông (trên ~800 người) các khựng đó
làm máy chủ tưởng là quá tải và tự giảm chất lượng. Với vài chục người chơi của buổi thử kín thì không ảnh hưởng.

**Màn hình chờ OLED Care của ASUS** (hình động chạy khi anh không dùng máy) tốn khoảng 1,5 lõi CPU suốt lúc nó chạy; khi thử
tải, máy chủ chậm đi rõ rệt trong lúc đó. Đừng tắt hẳn nó (nó bảo vệ màn OLED khỏi bị lưu ảnh). Cách tốt hơn khi để máy làm
máy chủ: Cài đặt → Hệ thống → Nguồn → **Tắt màn hình sau** 5 phút — màn hình tắt hẳn thì vừa bảo vệ màn OLED vừa không tốn CPU.
Đây là cài đặt anh tự chỉnh; các script không đổi cài đặt nào của máy.

**Ô "Trễ vòng lặp" trên trang quản trị** (từ 15/10/2026) là thời gian một tin của người chơi phải chờ trước khi máy chủ xử lý.
Bình thường dưới 5 ms; với vài chục người chơi luôn dưới 15 ms. Trên 50 ms kéo dài nghĩa là máy đang bận việc khác (đóng
bớt chương trình nặng). Trước đây ô này luôn hiện khoảng 16 ms kể cả khi máy rảnh (đó là nhịp đồng hồ của Windows, không
phải máy chủ chậm).

## 12. Đo mạng người chơi (netprobe)

Gửi cho người thử đường link `https://tungtase04539.github.io/hp-world/netprobe.html?s=<địa chỉ máy chủ>`. Người thử
chọn nhà mạng (Viettel / VNPT / FPT / Mobifone / Vinaphone / Khác) và loại mạng (Wi-Fi / 4G / 5G) rồi bấm **Bắt đầu đo**.
Sau khoảng 10 giây, trang hiện độ trễ và tự gửi kết quả về máy chủ. Trang không gửi thông tin cá nhân.
Trang quản trị có bảng tổng hợp theo nhà mạng.
Cách đọc: trung vị dưới 60 ms là **tốt**, 60–120 ms là **được**, trên 120 ms hoặc mất gói trên 5% là **kém**.

---

## 13. An toàn cho máy của anh

Không gì an toàn tuyệt đối, nên máy chủ được bảo vệ bằng **nhiều lớp chồng lên nhau**. Một lớp hỏng thì các lớp khác vẫn
chặn:

1. **Không mở cổng nào ra ngoài.** Máy chủ chỉ nghe ở `127.0.0.1`, tức là chỉ chính máy này. Người khác trong cùng Wi-Fi
   cũng không vào được. Script không sửa tường lửa, không mở cổng modem. `trang-thai.ps1` cho anh kiểm tra điều này bất cứ lúc
   nào.
2. **Chỉ một đường vào từ Internet**: Cloudflare Tunnel. Tunnel chỉ cho đúng 4 loại đường dẫn của game đi qua. Mọi thứ khác,
   kể cả trang quản trị, bị chặn ngay tại Cloudflare. IP nhà anh không lộ. Tấn công làm nghẽn mạng (DDoS) bị Cloudflare chặn
   phần lớn từ xa.
3. **Trang quản trị chỉ mở trên máy này**, cần mã dài 32 byte ngẫu nhiên, và từ chối mọi yêu cầu đến từ phía tunnel.
4. **Máy chủ không với tới được mạng nhà anh** (thêm 15/10): container game chỉ nằm trong các mạng kín của Docker — nó
   không ra được Internet, không thấy modem, không thấy các máy khác trong nhà, không thấy các dịch vụ khác đang chạy trên
   máy anh. Hai cổng `127.0.0.1` và đường gửi Telegram đi qua một container rất nhỏ tên "portal" chỉ chuyển tiếp dữ liệu
   (không đọc nội dung), và đường ra duy nhất của nó là tới máy chủ Telegram.
5. **Máy chủ bị nhốt trong "hộp" Docker**: không có quyền quản trị, không ghi được vào chính nó, không thấy file cá nhân
   của anh (Tài liệu, Ảnh...). Thư mục duy nhất của máy anh mà nó được ghi là `server\data\backups` (ngoài ra là hai ổ dữ
   liệu riêng do Docker quản lý: cơ sở dữ liệu và danh sách lọc chat). Máy chủ bị giới hạn tối đa 4 lõi CPU
   và 2 GB RAM, nên dù bị tấn công cũng không làm treo được cả máy.
6. **Cơ sở dữ liệu nằm trong mạng kín**: không ra được Internet, tunnel cũng không tới được nó.
7. **Khoá bí mật** chỉ nằm trong `server\.env` trên máy này. Khoá không bao giờ được đưa lên GitHub hay vào trong "hộp" Docker.
8. **Ổ đĩa không bị đầy**: nhật ký tự xoay vòng, sao lưu tự xoá bản cũ hơn 14 ngày.
9. **Nút khẩn cấp**: `khoa-khan-cap.ps1` cắt đường vào từ Internet trong 1–2 giây.
10. **Không tự mở lại sau khi khởi động lại máy** (mục 9): đường vào từ Internet chỉ bật khi anh chạy `mo-may-chu.ps1`.

**Anh cần luôn bật:** Windows Update, Windows Defender (Bảo mật Windows) và Tường lửa Windows.

**Đừng bao giờ:**
- Tắt tường lửa, hoặc mở cổng / bật "port forwarding" / "DMZ" trên modem.
- Gửi file `server\.env`, chuỗi `TUNNEL_TOKEN`, hay thư mục `.cloudflared` cho bất kỳ ai, kể cả người tự nhận là hỗ trợ.
- Bật `HPWORLD_ALLOW_GPU_WHILE_LIVE`, hoặc chạy game 3D / kiểm tra đồ hoạ trên máy này khi máy chủ đang mở.
- Chạy script lạ người khác gửi.

**Rủi ro còn lại (nói thật):**
- Một lỗ hổng chưa ai biết trong Docker, WSL2 hoặc cloudflared. Cách giảm rủi ro: luôn cập nhật Docker Desktop và Windows.
- Một cuộc tấn công đủ lớn có thể làm **nghẽn mạng Internet nhà anh** (chậm, rớt mạng). Lúc đó chạy `khoa-khan-cap.ps1`. Máy
  và dữ liệu không bị hại.
- Mất điện hoặc máy hỏng giữa buổi chơi: mất tối đa tiến độ của khoảng 30 giây cuối. Bản sao lưu đêm vẫn còn.
- Một người có nhiều địa chỉ mạng (IPv6) có thể giữ hàng nghìn kết nối "chưa đăng nhập" để làm người khác tạm không vào
  được (mỗi kết nối tự bị cắt sau 10 giây). Đã giới hạn theo dải mạng; nếu thấy trên trang quản trị nhiều người không vào
  được, chạy `khoa-khan-cap.ps1` rồi mở lại sau ít phút.
- Trang quản trị nhận yêu cầu từ container "portal" (đường duy nhất từ `127.0.0.1` của máy anh); vẫn cần mã quản trị.

---

## 14. Khi nào chuyển lên máy chủ thuê (VPS), và chuyển thế nào

**Nên chuyển khi có một trong các dấu hiệu:**
- Cần máy chủ chạy **24/7**, không phụ thuộc máy tính của anh.
- Thường xuyên có **trên khoảng 200–300 người** chơi cùng lúc, hoặc mạng nhà bị nghẽn khi đông người. Băng thông lên cần
  khoảng 8 Mbps cho 200 người và 30–40 Mbps cho 1.000 người.
- Anh cần dùng máy cho việc khác, như chơi game nặng hay chạy đồ hoạ, trong giờ chơi.
- Máy hay mất điện, mất mạng, hoặc Windows hay tự khởi động lại.

**Chi phí**: VPS 2–4 lõi, 4–8 GB RAM, đặt ở Singapore, khoảng 250.000–600.000 đ/tháng. Mức này nằm trong ngân sách
1 triệu đ/tháng. Trước khi chuyển, đo độ trễ tới VPS bằng `netprobe.html` để so với máy nhà.

**Cách chuyển** (khoảng 1 giờ, người chơi bị gián đoạn khoảng 15 phút). Nên nhờ lập trình viên làm cùng lần đầu:
1. Thuê VPS chạy Ubuntu 24.04. Cài Docker theo hướng dẫn chính thức. Chỉ mở cổng SSH; **không mở cổng 9100/9101**.
2. Trên VPS, tải mã dự án về (`git clone`). Chép **file `server/.env`** từ máy này sang bằng `scp`. Không gửi qua chat
   hoặc email.
3. Trên VPS, dựng máy chủ trước nhưng chưa bật tunnel:
   `docker compose -p hpworld -f server/docker-compose.yml up -d --build game db`
4. Trên máy này: chạy `sao-luu.ps1` để có bản mới nhất, rồi **chạy `tat-may-chu.ps1`**. Bước này bắt buộc: nếu hai máy
   cùng chạy một tunnel, người chơi sẽ bị chia sang hai cơ sở dữ liệu khác nhau.
5. Chép bản `server\data\backups\hp-....dump` mới nhất sang VPS rồi khôi phục:
   ```
   docker compose -p hpworld -f server/docker-compose.yml stop game
   docker compose -p hpworld -f server/docker-compose.yml exec -T db psql -U hp -d postgres -c "DROP DATABASE hp WITH (FORCE)" -c "CREATE DATABASE hp OWNER hp"
   docker compose -p hpworld -f server/docker-compose.yml exec -T db pg_restore -U hp -d hp --no-owner < hp-....dump
   docker compose -p hpworld -f server/docker-compose.yml --profile tunnel --profile backup up -d
   ```
6. Tunnel dùng **cùng TUNNEL_TOKEN**, nên tên miền giữ nguyên và người chơi không phải đổi gì. Kiểm tra lại như mục 7b
   bước 6.
7. Giữ máy nhà làm bản dự phòng: có `server\.env` và các bản sao lưu. Muốn quay về máy nhà thì làm ngược lại.

Cùng một cấu hình Docker chạy được cả trên máy nhà lẫn VPS. Không cần viết lại gì.

---

## 15. Xử lý sự cố thường gặp

| Hiện tượng | Cách xử lý |
|---|---|
| `mo-may-chu.ps1` báo "Docker chưa sẵn sàng" | Mở Docker Desktop, đợi biểu tượng cá voi ở khay đồng hồ đứng yên (1–2 phút), rồi chạy lại |
| **Docker Desktop mở lên rồi tự tắt / hiện bảng lỗi** ("backend crashed … The file cannot be accessed by the system") — lỗi đã gặp hơn 10 lần trên máy này | **Nhấp đúp `server\ops\sua-docker.cmd`**: tự tắt hẳn Docker, gỡ các tệp kết nối cũ bị kẹt (đổi tên thư mục, không xoá gì), mở lại Docker và chờ tới khi chạy (khoảng 10–60 giây). Báo [OK] là mở máy chủ được. Vẫn lỗi: khởi động lại máy rồi chạy lại tệp này |
| Báo "Cần Node.js 24" | Cài Node.js 24 từ nodejs.org. Chỉ cần cho lần đầu |
| "Máy chủ game không trả lời ... sau 150 giây" | Chạy `tat-may-chu.ps1` rồi `mo-may-chu.ps1`. Vẫn lỗi thì mở PowerShell trong thư mục dự án, gõ `docker compose -p hpworld -f server\docker-compose.yml logs game --tail 50` và gửi kết quả cho lập trình viên. Đừng gửi file `.env` |
| Lỗi "port is already allocated" | Có chương trình khác đang dùng cổng 9100/9101, thường là máy chủ cũ chưa tắt. Chạy `tat-may-chu.ps1` rồi mở lại |
| Người chơi không vào được, nhưng `trang-thai.ps1` báo game [OK] | Xem dòng Tunnel. Nếu "không chạy": kiểm tra `TUNNEL_TOKEN` trong `server\.env`, rồi tắt và mở lại. Dùng tunnel tạm thì nhớ địa chỉ đã đổi |
| Trang `https://game.../healthz` báo lỗi 1033 / 530 | Tunnel chưa kết nối. Chạy lại `mo-may-chu.ps1`. Kiểm tra mạng nhà |
| Bạn kêu "đang chạy thì bị kéo giật về chỗ cũ" | Mỗi lần máy chủ kéo người chơi về, nhật ký có một dòng `"msg":"correct"` (tên người, lý do, quãng đường, giới hạn). Gõ `docker compose -p hpworld -f server\docker-compose.yml logs game \| Select-String '"correct"'` và gửi kết quả cho lập trình viên. Người chơi bình thường (đi, chạy, nhảy, lên xuống xe, xe máy ga hết cỡ, qua cầu) không bị kéo về |
| Người chơi giật, lag | Xem trang quản trị: độ trễ máy chủ (tick) và số người. Đóng bớt chương trình nặng trên máy. Kiểm tra tốc độ mạng nhà (cần tốc độ lên đủ, xem mục 14) |
| Máy ngủ, người chơi bị ngắt | Cắm sạc. Chỉnh "Khi đóng nắp máy (đang cắm sạc): Không làm gì". Chạy `trang-thai.ps1` xem "Đang giữ máy không ngủ" |
| `trang-thai.ps1` báo sao lưu lỗi | Chạy `sao-luu.ps1` để xem lỗi. Kiểm tra ổ đĩa còn trống. Báo lập trình viên nếu vẫn lỗi |
| Quên mã quản trị | Mở `server\.env` bằng Notepad, dòng `ADMIN_TOKEN=` |
| Báo lỗi có chữ "Không thấy DB_PASSWORD trong ..." | File `.env` thiếu dòng mật khẩu cơ sở dữ liệu. Chép lại **đúng dòng `DB_PASSWORD=`** từ USB hoặc bản `.env` sao lưu vào file rồi chạy lại. **Không xoá/đổi dòng này**, không tạo mật khẩu mới (xem mục 1) |
| Nghi máy bị tấn công / mạng nhà nghẽn | Chạy ngay `khoa-khan-cap.ps1`, rồi báo lập trình viên |
| Bạn bè gặp lại lỗi "đã sửa" (bị kéo giật về khi lên/xuống xe, bảng tên đè nhau…) | Chạy `trang-thai.cmd`, xem mục **"Phiên bản"**: dòng [CHÚ Ý] "BẢN CŨ" → (lúc vắng người) `tat-may-chu.cmd` rồi `mo-may-chu-tam-thoi.cmd`; "chưa có version.json" / "KHÁC mã trên máy" → nhờ lập trình viên đưa bản mới lên GitHub Pages (mục 16.1 bước 6) |
| Công cụ đồ hoạ của lập trình viên "chờ máy chủ tắt" mãi | Máy chủ đang mở là đúng. Tắt máy chủ bằng `tat-may-chu.ps1` khi không còn ai chơi |

---

## 16. Tổ chức buổi chơi thử (một tối chơi cùng bạn bè)

Mục này dành cho **buổi đầu tiên**: anh mời vài người bạn vào chơi cùng một tối, chưa có tên miền riêng. Mọi lệnh dưới
đây đã được chạy thử thật (15/10/2026) qua một đường hầm Cloudflare tạm, với ~30 người chơi giả lập vào qua Internet, một
trình duyệt máy tính và hai màn hình điện thoại (dọc + ngang).

Cách chạy lệnh như mục 0: **nhấp đúp file `.cmd`** trong `C:\Users\Admin\hp-world\server\ops\` (dễ nhất), hoặc mở
PowerShell trong thư mục dự án (`C:\Users\Admin\hp-world` → thanh địa chỉ → gõ `powershell` → Enter) rồi dán nguyên dòng lệnh.

### 16.1 Hôm trước hoặc buổi chiều (khoảng 15 phút)

1. **Windows Update** (mục 9): Cài đặt → Windows Update → cài hết bản cập nhật đang chờ và **khởi động lại máy ngay
   từ buổi chiều**. Rồi vào Tuỳ chọn nâng cao → **Giờ hoạt động** → "Thủ công", ví dụ **8:00 – 23:59**. Như vậy Windows
   không tự khởi động lại giữa buổi chơi.
2. **Nguồn điện** (mục 1 và 11): cắm sạc suốt buổi. Cài đặt → Hệ thống → Nguồn → "Khi đóng nắp máy (đang cắm sạc)" →
   **Không làm gì**. Chế độ nguồn: **Hiệu suất tốt nhất**.
3. **Màn hình**: Cài đặt → Hệ thống → Nguồn → **Tắt màn hình sau 5 phút**. Màn hình tắt hẳn thì đỡ tốn máy hơn hình động
   bảo vệ màn hình (OLED Care) — mục 11.
4. **Không chạy việc đồ hoạ nặng**: tối đó đừng chơi game, đừng xem video nặng, đừng mở game Hải Phòng 3D **trên chính
   máy này** (máy từng bị màn hình xanh khi chạy nhiều trình duyệt 3D — mục 10). Anh muốn vào chơi cùng thì dùng **điện
   thoại** hoặc máy khác. Báo lập trình viên tối đó đừng chạy công cụ kiểm tra đồ hoạ (khi máy chủ mở, công cụ của dự án
   tự chờ).
5. **Docker Desktop** đang chạy (biểu tượng cá voi ở khay đồng hồ đứng yên).
6. **Đúng bản mới** — bạn bè chơi bằng trang `https://tungtase04539.github.io/hp-world/` (GitHub Pages), còn máy chủ dựng từ
   mã trên máy này; **hai bên phải cùng bản mới nhất**, nếu không bạn bè gặp lại các lỗi đã sửa (bị kéo giật về khi lên/xuống
   xe, bảng tên đè nhau…). Việc này lập trình viên làm:
   > Nhờ lập trình viên **đưa bản mới lên GitHub Pages** và **cập nhật mã trên máy này**.

   Rồi anh **dựng lại máy chủ** (chỉ làm lúc chưa có ai chơi): nhấp đúp `tat-may-chu.cmd`, sau đó `mo-may-chu-tam-thoi.cmd`
   (lần dựng lại này mất vài phút). Kiểm tra bằng `trang-thai.cmd`, mục **"Phiên bản"** phải có 2 dòng **[OK]**:
   `Máy chủ chạy đúng bản mã trên máy (xxxxxxx)` và `Trang chơi của bạn bè (GitHub Pages) có đủ bản này (xxxxxxx)`.
   Thấy dòng **[CHÚ Ý]** "BẢN CŨ" / "chưa có version.json" / "KHÁC mã trên máy" thì làm đúng việc dòng đó ghi. Trên màn tiêu
   đề của game (trang GitHub Pages), dòng chữ nhỏ dưới cùng ghi `… · bản xxxxxxx` — đó là bản bạn bè đang chơi.
   **Trên trang Cloudflare (`*.workers.dev`, mục 17) dòng `· bản xxxxxxx` chưa hiện** (màn tiêu đề hiện chỉ đọc bản ở trang
   GitHub): xem bản bạn bè đang chơi bằng cách mở `https://haiphong3d.legendarytvst-d1d.workers.dev/version.json` (dòng `"sha"`, 7 ký tự đầu) hoặc
   mục **"Phiên bản"** của `trang-thai.cmd`.

### 16.2 Khoảng 30 phút trước giờ hẹn: mở máy chủ với đường link tạm

1. **Nhấp đúp `server\ops\mo-may-chu-tam-thoi.cmd`** (hoặc trong PowerShell ở thư mục dự án:
   ```
   powershell -ExecutionPolicy Bypass -File server\ops\mo-may-chu.ps1 -TamThoi
   ```
   — nhấp phải "Run with PowerShell" vào `mo-may-chu.ps1` thì **không** có link tạm).
   Script làm 6 bước, mỗi bước ghi **[OK]**. Bước 3 so **phiên bản** (16.1 bước 6): có dòng [CHÚ Ý] về phiên bản thì xử lý
   trước khi gửi link. Với đường link tạm, bước 5 đợi thêm tối đa 90 giây cho địa chỉ có hiệu lực trên Internet (đo được
   khi đã dựng sẵn: cả lệnh mất 22–33 giây; máy chủ đang chạy thì được giữ nguyên, không dựng lại — muốn bản mới xem 16.1
   bước 6). Cuối cùng script in một dòng màu xanh:
   ```
   ĐỊA CHỈ MÁY CHỦ CHO NGƯỜI CHƠI:  wss://ab-cd-ef.trycloudflare.com
   ```
   (`ab-cd-ef` là ví dụ — địa chỉ thật là vài chữ tiếng Anh nối bằng dấu gạch, **mỗi lần mở một địa chỉ ngẫu nhiên khác**).
   **Chép lại địa chỉ này**; nó dùng cho cả buổi. Lỡ đóng cửa sổ: chạy `trang-thai.ps1` (16.4), dòng `[OK] Tunnel tạm:` in
   lại đúng địa chỉ. Trang quản trị cũng tự mở.
   - Lỡ chạy `mo-may-chu.ps1` (có hay không có `-TamThoi`) thêm lần nữa giữa buổi: không sao — script thấy máy chủ đang
     chạy thì **giữ nguyên** (ghi "giữ nguyên, không dựng lại nên không ai bị ngắt"), thấy tunnel tạm đang chạy thì ghi
     "**GIỮ NGUYÊN địa chỉ cũ**" / "Tunnel tạm vẫn đang chạy — địa chỉ KHÔNG đổi" và **in lại đúng địa chỉ đang dùng**.
2. **Tạo mã mời** — mỗi người bạn một mã, cộng thêm 2–3 mã **dự phòng**. Nhấp đúp `server\ops\tao-ma-moi-buoi-choi.cmd`
   (8 mã, dùng trong 3 ngày), hoặc:
   ```
   powershell -ExecutionPolicy Bypass -File server\ops\tao-ma-moi.ps1 -SoLuong 8 -SoNgay 3 -GhiChu "choi thu toi thu bay"
   ```
   Script in các mã dạng `ABCDE-FGHJK` (ví dụ — mã thật ngẫu nhiên) và lưu danh sách vào `server\data\ma-moi\`. Mỗi mã chỉ dùng được cho **một người**
   (`-SoLanDung 1`, mặc định). Hoặc trên trang quản trị: tab **Mã mời** → điền số mã, số lần dùng, số ngày, ghi chú →
   **Tạo mã** → **Sao chép tất cả** (mã chỉ hiện một lần).
3. **Tự thử trước bằng điện thoại** (tắt Wi-Fi, dùng 4G — không thử trên máy chủ): mở đường link ở bước 4 với một mã dự
   phòng, làm như một người bạn (16.3). Thấy mình trong thành phố, chat được là ổn.
4. **Đường link gửi cho bạn bè** — ghép địa chỉ ở bước 1 vào sau `?server=`:
   ```
   https://tungtase04539.github.io/hp-world/?server=wss://ab-cd-ef.trycloudflare.com
   ```
   Gửi **riêng** cho từng người (Zalo/Messenger), kèm **mã mời của riêng người đó**. Tin nhắn mẫu:
   > Tối nay 20:00 vào chơi Hải Phòng 3D cùng anh nhé! Mở link này (điện thoại hay máy tính đều được):
   > https://tungtase04539.github.io/hp-world/?server=wss://ab-cd-ef.trycloudflare.com
   > Mã mời của em: ABCDE-FGHJK (chỉ em dùng, đừng gửi ai).
   > Game sẽ hỏi "⚠️ Máy chủ lạ" và hiện chữ to "ab-cd-ef.trycloudflare.com" — đúng tên đó thì bấm "Tôi tin máy chủ này — vào".
   > Lúc tạo nhân vật game hiện "mã khôi phục" — nhớ CHỤP MÀN HÌNH lại.

   Không đăng link hay mã lên nhóm đông người / mạng xã hội. Link chỉ dùng được tới khi anh tắt máy chủ.

### 16.3 Bạn bè sẽ thấy gì (để anh hướng dẫn qua điện thoại)

1. Trang game tải (vài giây tới nửa phút tuỳ mạng). Hiện ngay hộp **"⚠️ Máy chủ lạ"**, tên máy chủ chữ to màu vàng
   (`ab-cd-ef.trycloudflare.com`), lời nhắc "chỉ vào nếu chính chủ game gửi link". Hộp này **cố ý** hiện với mọi đường link
   tạm: nó chặn kẻ xấu gửi link giả để lừa lấy tài khoản. Bạn bè kiểm tên máy chủ khớp với link anh gửi → bấm **"Tôi tin
   máy chủ này — vào"**. Trước khi bấm, game chưa gửi gì tới máy chủ.
   - Lỡ bấm "Không — chơi bình thường": game chạy một mình. Chỉ cần **mở lại đúng đường link** là hộp hỏi lại.
   - Điện thoại cầm **dọc**: hộp "Máy chủ lạ" hiện trước; bấm tin xong game mới hiện lời gợi ý "Xoay ngang điện thoại để có
     trải nghiệm đẹp nhất nhé!" — xoay ngang (khuyên dùng) hoặc bấm **"Vẫn chơi màn hình dọc"**. Màn dọc vẫn chơi gọn gàng:
     bảng nhiệm vụ nằm dưới hàng nút, mở chat thì bản đồ nhỏ tạm ẩn.
2. Màn tiêu đề có ô **Biệt danh** (3–16 ký tự, gõ tiếng Việt có dấu được) và ô **Mã mời** → bấm **"Vào thành phố"**.
   Mã mời sai / đã dùng hết → game báo bằng tiếng Việt; anh gửi một mã dự phòng.
3. Hiện **mã khôi phục** 12 ký tự (dạng `ABCD-EFGH-JKLM`) — **chỉ hiện một lần**. Dặn bạn bè chụp màn hình. Mã này dùng khi:
   đổi máy / đổi trình duyệt / xoá dữ liệu trình duyệt, **và khi đường link của anh đổi** (16.5).
4. Vào thành phố. Góc trên phải có biểu tượng kết nối: chấm xanh **"Trực tuyến · 👥 số người · độ trễ"** (điện thoại màn
   dọc chỉ hiện chấm + 👥 số người).
   - **Chat**: máy tính bấm phím **T** (Enter gửi, Esc đóng); điện thoại chạm nút **💬** → gõ → nút gửi. Chỉ người trong
     khoảng **40 m** thấy tin. Số điện thoại, link, chửi tục bị chặn tự động.
   - **Bảng 👥 Người chơi quanh đây**: chạm biểu tượng kết nối (hoặc nút 👥 trong khung chat) → danh sách người gần → chạm
     một tên → **Báo cáo** hoặc **Chặn**. Chạm tên trong khung chat cũng được.
5. Mạng chập chờn (đi qua chỗ sóng yếu, chuyển Wi-Fi ↔ 4G): game tự nối lại trong vài giây, vẫn là nhân vật cũ
   (đo qua đường hầm: nối lại sau 2,8 giây, cùng nhân vật, vẫn thấy đủ người).

Độ trễ đo qua đường hầm tạm (máy chủ ở nhà anh → Cloudflare → về lại): trung vị **60–62 ms**, 95 % dưới **66–71 ms** (đo bằng 1 trình duyệt máy tính, 2 điện thoại giả lập và 30 người chơi giả, hơn 4.000 mẫu).
Bạn bè ở Việt Nam qua Viettel/VNPT/FPT thường thêm vài chục ms; dưới 120 ms là chơi mượt. Muốn đo mạng từng người:
gửi link `netprobe.html` (mục 12).

### 16.4 Trong buổi chơi

- **Trang quản trị** `http://127.0.0.1:9101/admin` (chỉ mở trên máy này; mã đăng nhập là dòng `ADMIN_TOKEN=` trong
  `server\.env`):
  - **Tổng quan**: bản đồ ai đang ở đâu + **chat trực tiếp** (dòng bị chặn/đánh dấu tô màu).
  - **Báo cáo** (có số đỏ khi có báo cáo mới): mỗi báo cáo kèm các dòng chat xung quanh. Bấm **Khoá chat 10 phút** /
    **1 giờ** / **24 giờ**, **Đuổi khỏi game**, **Cấm vào game**, hoặc **Bỏ qua**. Người bị khoá chat vẫn chơi được nhưng
    nói không ai thấy, và game báo cho họ biết khoá bao lâu. Chi tiết: mục 6.
    **Từ Đợt 0, báo cáo có bằng chứng từ tài khoản MỚI vẫn được tính:** đủ 3 người báo cáo khác tài khoản và khác mạng
    trong 10 phút → máy chủ tự khoá chat 10 phút (đêm đầu cũng vậy) và đưa báo cáo lên đầu hàng chờ với nhãn **"⚠ tự khoá"**.
    Báo cáo KHÔNG có bằng chứng mới hiện "không tính tự khoá" và chỉ nằm chờ anh xem. Hãy để mắt tới tab này suốt buổi.
  - **Thông báo**: gửi một dòng cho mọi người (ví dụ "10 phút nữa anh tắt máy chủ nhé").
  - **Mã mời**: tạo thêm mã nếu có người tới muộn.
- **Xem tình trạng** bất cứ lúc nào:
  ```
  powershell -ExecutionPolicy Bypass -File server\ops\trang-thai.ps1
  ```
  Phải thấy `[OK] Tunnel tạm: running` và `[OK] Tunnel tạm: wss://…` (đúng địa chỉ đã gửi bạn bè); mục AN TOÀN mọi
  dòng phải là `chỉ 127.0.0.1 (chỉ máy này)`. (Mục "Sao lưu" báo [CHÚ Ý] "Chưa có bản sao lưu nào" ở lần đầu là bình
  thường — 16.6 sẽ sao lưu.)
- **Có chuyện bất thường** (mạng nhà nghẽn, ai đó quấy phá nặng, thấy điều gì lạ): bấm **NGẮT KHẨN CẤP** — nhấp đúp
  `server\ops\khoa-khan-cap.cmd`, hoặc:
  ```
  powershell -ExecutionPolicy Bypass -File server\ops\khoa-khan-cap.ps1
  ```
  Đường vào từ Internet bị cắt sau khoảng 2 giây. Trên máy bạn bè, biểu tượng kết nối chuyển sang **"Khám phá"** (trong
  khoảng 9 giây; dòng chữ ghi "Khám phá · Đang nối lại…"), người khác biến mất, nhưng **vẫn đi lại một mình bình
  thường** — không ai bị văng khỏi game. Dữ liệu (nhân vật, chat, báo cáo) vẫn nguyên. Máy chủ game vẫn chạy trên máy anh.

### 16.5 Mở lại sau khi ngắt (hoặc sau khi máy khởi động lại): ĐƯỜNG LINK SẼ ĐỔI

Đường link tạm **không bao giờ quay lại**. Mở lại là có địa chỉ mới, nên game của bạn bè **không tự nối lại** — trang đang
mở chuyển "Khám phá · Đang nối lại…", và sau 30 giây đổi thành "Khám phá · **Có thể đã đổi link**" kèm lời nhắn "hỏi chủ
máy chủ link mới, mở link đó rồi nhập mã khôi phục". Làm thế này:

1. Nhấp đúp lại `mo-may-chu-tam-thoi.cmd` (16.2; mất khoảng 25–35 giây). Máy chủ game đang chạy được giữ nguyên, chỉ
   đường hầm mới được bật. Script in địa chỉ **mới** `wss://...trycloudflare.com` và dòng vàng "**ĐỊA CHỈ ĐÃ ĐỔI so với lần
   trước** (… đã hết hiệu lực)". **So địa chỉ mới với địa chỉ đã gửi lúc trước: phải KHÁC.** Nếu script ghi "GIỮ NGUYÊN
   địa chỉ cũ" thì đường hầm cũ vẫn sống — không cần gửi link mới. (Nếu máy đã khởi động lại thì lệnh này cũng bật lại cả máy
   chủ. Script luôn dựng đường hầm MỚI và chỉ đọc địa chỉ của lần bật này — không in lại địa chỉ cũ đã chết.)
2. Gửi **đường link mới** cho mọi người (cùng mẫu ở 16.2 bước 4, thay địa chỉ). Nhắn kèm:
   > Link cũ hỏng rồi, mở link mới này. Game sẽ lại hỏi "Máy chủ lạ" (tên mới) → bấm tin. Rồi bấm
   > **"Có mã khôi phục?"**, nhập mã khôi phục em đã chụp → **"Lấy lại tài khoản"** → **"Vào thành phố"**: vẫn là nhân vật cũ.

   Đã thử: từ lúc mở link mới tới lúc đứng lại trong thành phố bằng đúng nhân vật cũ mất khoảng 15 giây.
3. Vì sao phải nhập lại mã khôi phục: trình duyệt nhớ tài khoản **theo từng địa chỉ máy chủ** (để link lạ không lấy được
   tài khoản). Địa chỉ đổi thì trình duyệt coi như máy chủ mới. Tài khoản vẫn nằm nguyên trên máy anh.
4. Ai **mất mã khôi phục**: gửi họ một **mã mời dự phòng** → họ tạo nhân vật mới (nhân vật cũ vẫn nằm trong dữ liệu).

Vì lý do này, trong buổi thử **chỉ ngắt khi thật cần**, và đừng tắt/mở lại máy chủ giữa chừng.

### 16.6 Sau buổi chơi

1. Gửi thông báo trên trang quản trị (ví dụ "Cảm ơn mọi người, anh tắt máy chủ nhé!"), đợi 1–2 phút.
2. Xem tab **Báo cáo** còn gì đang chờ, xử lý hoặc bấm Bỏ qua (nhất là các báo cáo nhãn đỏ "AN TOÀN TRẺ EM").
3. **Sao lưu** khi máy chủ còn đang mở:
   ```
   powershell -ExecutionPolicy Bypass -File server\ops\sao-luu.ps1
   ```
   Kết quả `[OK] Đã sao lưu: hp-NGÀY-GIỜ.dump`, nằm trong `server\data\backups\` (mục 8).
4. **Tắt máy chủ**:
   ```
   powershell -ExecutionPolicy Bypass -File server\ops\tat-may-chu.ps1
   ```
   Tunnel, game, cơ sở dữ liệu dừng trong khoảng 8 giây; máy về chế độ ngủ bình thường; công cụ đồ hoạ được phép
   chạy lại. Đường link tạm chết luôn — lần chơi sau sẽ là link mới, nhưng bạn bè **vẫn giữ nhân vật** (nhập mã khôi phục
   như 16.5).
5. Hỏi bạn bè cảm nhận (giật? khó hiểu chỗ nào?) và chuyển cho lập trình viên.

### 16.7 Khi anh đã mua tên miền (để bạn bè khỏi bị hỏi "Máy chủ lạ" và link không đổi nữa)

1. Làm mục **7b** (tên miền trên Cloudflare + tunnel tên miền + điền `server\.env`). Từ đó chỉ cần chạy
   `mo-may-chu.ps1` (**không** có `-TamThoi`); địa chỉ máy chủ cố định, ví dụ `wss://game.haiphong3d.vn`.
2. Nhờ lập trình viên đặt địa chỉ đó làm **máy chủ mặc định** của game:
   - `js/net/config.js`: `export const DEFAULT_SERVER = 'wss://game.haiphong3d.vn';`
   - `js/main.js`: `const NET_DEFAULT_ON = true;` (hai dòng phải đi cùng nhau — `tools/qa/mp2_c1_unit.mjs` báo đỏ nếu lệch).
   - Đưa bản này lên GitHub Pages.
3. Sau đó bạn bè chỉ cần mở **`https://tungtase04539.github.io/hp-world/`** (không cần `?server=`): **không còn hộp "Máy
   chủ lạ"** (máy chủ mặc định là máy chủ tin cậy), link không bao giờ đổi, tắt/mở máy chủ hay khởi động lại máy thì game
   bạn bè **tự nối lại**, không phải nhập lại mã khôi phục.
4. **Những người đã từng chơi bằng link tạm**: trình duyệt của họ còn nhớ địa chỉ `...trycloudflare.com` cũ, nhưng game
   **bỏ địa chỉ tạm đã nhớ** khi đã có máy chủ mặc định (js/net/config.js) — mở link thường là vào máy chủ mới. Lần đầu trên
   địa chỉ mới họ nhập mã khôi phục một lần (như 16.5).

---

## 17. Chuyển sang Cloudflare (Workers, trang tĩnh) + repo riêng tư

> **TRẠNG THÁI 21/10/2026 — ĐÃ CHUYỂN XONG.** Game chạy ở `https://haiphong3d.legendarytvst-d1d.workers.dev/` (chủ dự án chơi thử:
> mượt sau khi bật tăng tốc phần cứng của trình duyệt). Repo `tungtase04539/hp-world` đã **riêng tư**; workflow `deploy-pages.yml`
> đã tắt; `https://tungtase04539.github.io/hp-world/` trả 404; site GitHub trong `tools/pages_manifest.json` = `active: false`.
> `server\.env` đã có dòng `ALLOWED_ORIGINS=https://haiphong3d.legendarytvst-d1d.workers.dev,http://localhost:*,http://127.0.0.1:*`
> (có hiệu lực lần mở máy chủ tới). Còn lại: jsDelivr vẫn phát 18/96 GLB cũ đã lưu đệm (`node tools/check_cdn_gone.mjs`) → chủ dự
> án gửi yêu cầu gỡ cho jsDelivr (bước 6b); tên cửa hàng thật trong `js/world.js` đổi sang từ chung sau khi đợt hình ảnh 6 gộp.
> Phát hành bản mới: `node tools/deploy_pages.mjs` (từ thư mục repo, nhánh dot3).

**Vì sao.** Kho mã trên GitHub có ảnh Google Street View chỉ dùng để đối chiếu nội bộ (thư mục `audit/`), nên kho phải chuyển
sang **riêng tư**. Khi kho riêng tư thì trang chơi `https://tungtase04539.github.io/hp-world/` (GitHub Pages miễn phí) **và**
chỗ tải mô hình 3D mới (raw.githubusercontent, jsDelivr) **ngừng chạy**. Thay bằng **Cloudflare** (miễn phí; Worker chỉ
phục vụ tệp tĩnh — Cloudflare đã gộp "Pages" vào "Workers"): game và mô hình 3D nằm chung một chỗ,
**`https://haiphong3d.legendarytvst-d1d.workers.dev/`**. Bản đưa lên chỉ gồm đúng các tệp game cần khi chạy — không
có ảnh `audit/`, mã máy chủ, tài liệu, khoá bí mật, không có các mô hình đã gỡ vì bản quyền. Bảng biển hiệu tự sinh
(`js/shopsigns.js`) chỉ còn từ chung theo loại, và **từ 21/10 tối biển vẽ tay trong `js/world.js` cũng chỉ còn từ chung**
(nhánh `signs` — chờ gộp + đưa lên; bản đang chạy trên mạng vẫn là bản cũ cho tới lần đưa lên sau). Công cụ dựng tự từ chối nếu
thấy khoá, ảnh nhúng, địa chỉ ảnh Google, hoặc chữ biển hiệu không phải từ chung.

> **Chưa sạch hẳn — anh cần quyết** (phản biện 21/10/2026):
> - ~~**Tên cửa hàng / tên người THẬT trên biển vẫn còn** trong `js/world.js`~~ **ĐÃ GỠ 21/10 tối** (nhánh `signs`: mọi biển
>   world.js đổi sang từ chung; cổng dựng còn 26 băm = danh sách CHẶN thương hiệu `js/brands.js`, không vẽ lên biển). Cần GỘP +
>   ĐƯA LÊN lại thì bản trên mạng mới sạch. (Ghi chép cũ: khoảng 200+ tên đọc từ ảnh pano, vd. biển xe ô tô,
>   kính mắt, nhà thuốc, quán trà sữa, salon tóc, có cả số nhà) — trái quy tắc 21/10 "biển chỉ từ chung". Có ở **cả** bản
>   `haiphong3d.legendarytvst-d1d.workers.dev` lẫn trang `github.io` cũ. Tệp `world.js` đang được việc khác sửa nên chưa gỡ được ngay; gỡ xong
>   lập trình viên chạy `node tools/build_pages.mjs --sign-baseline`. Trong lúc chờ: công cụ dựng in **CẢNH BÁO** số tên còn lại
>   mỗi lần dựng và **từ chối** mọi tên mới. Anh quyết: chờ gỡ xong rồi mới đưa lên, hay đưa lên trước.
> - **Còn sót (21/10, vòng sửa 1):** chữ trên biển đã sạch, nhưng **tên mã nội bộ** của vài nhà trong `js/world.js` vẫn mang
>   tên cửa hàng/người thật (vd. mã khối kiểu `w1_…513`, `v3_…`, `ln_…`; không vẽ lên biển, nhưng vẫn đọc được trong mã phát
>   hành). Chưa đổi vì `js/cellsink.js` xếp loại nhà theo các mã này — sẽ đổi trong một việc riêng (so kết quả cellsink
>   trước/sau). Cổng dựng nay quét cả chữ thường/ASCII đưa vào hàm vẽ biển (`…Sign/…Board/…Band(`).
> - Bản đưa lên **vẫn có dữ liệu dẫn xuất từ ảnh pano** (không có ảnh; chỉ số liệu: mặt tiền, số tầng, màu tường, cây, vỉa
>   hè, vật thể đường phố, vị trí biển) — **chủ dự án chọn giữ (21/10)** vì đó là sự kiện, không phải ảnh. Công cụ dựng **gỡ
>   mọi chú thích** khỏi mã phát hành (giữ chú thích giấy phép của thư viện three.js) và **từ chối** nếu tệp phát hành còn chữ
>   "Street View", "Google", "audit/" hay đường dẫn máy cá nhân — ngoại lệ duy nhất là dòng ghi công giấy phép bộ dữ liệu nhà
>   "Google Open Buildings" (CC BY 4.0, bắt buộc ghi). Danh sách ngoại lệ: `tools/pages_manifest.json` mục
>   `provenanceAcknowledged`; không thêm khi chưa được anh duyệt.
> - Trong lúc **thử kín**, trang báo máy tìm kiếm **không lập chỉ mục** (`robots.txt` chặn hết + header `X-Robots-Tag: noindex,
>   nofollow`). Khi mở công khai, báo lập trình viên bỏ.
> - Mô hình **Nhà hát lớn** (`nhahat.glb`) có chân dung MÀU lấy từ pikvip.com, **không rõ giấy phép** (rủi ro trung bình) —
>   **chủ dự án chọn giữ (21/10)**, chấp nhận rủi ro. (Phương án dự phòng nếu sau này phải đổi: bản trên nhánh assets commit
>   `7eeb5fc` dùng ảnh 1946 trên Wikimedia Commons.)
> - Màn chờ ghi: mô hình địa danh "dựng từ ảnh, phần lớn từ Wikimedia Commons (giấy phép theo từng ảnh) — danh sách tác giả và
>   giấy phép từng ảnh đang được bổ sung". Ghi đúng tên tác giả + giấy phép từng ảnh (điều kiện của CC BY-SA) cần tra lại trang
>   Commons của từng ảnh gốc (chưa lưu trong tài liệu).
> - jsDelivr **giữ bản sao** các mô hình game đã tải trước đây (kể cả mô hình đã gỡ vì bản quyền), kể cả sau khi kho riêng tư —
>   xem bước 6b.

Làm **đúng thứ tự** dưới đây, một lần, khoảng 30 phút. Mở PowerShell trong `C:UsersAdminhp-world` như mục 0 (cách 3).

> **Đã làm (21/10/2026):** `wrangler login` trên máy này **đã xong**, và **lần đưa lên đầu tiên đã xong** — trang chạy ở
> **`https://haiphong3d.legendarytvst-d1d.workers.dev/`**. Không cần tạo "dự án Pages" nào: wrangler 4.15x tự chuyển lệnh `pages` sang **Worker có tệp tĩnh**
> tên `haiphong3d`; `node tools/deploy_pages.mjs` giờ dùng thẳng `wrangler deploy`.
>
> **Về địa chỉ:** phần `legendarytvst-d1d` là **subdomain workers.dev của tài khoản Cloudflare** (mang tên tài khoản của anh,
> ai mở link cũng thấy). Muốn đổi: dash.cloudflare.com → **Workers & Pages** → bên phải mục **Subdomain** (subdomain
> `*.workers.dev` của tài khoản) → **Change**. Hoặc sau này gắn **tên miền riêng**: Workers & Pages → Worker `haiphong3d` →
> **Settings → Domains & Routes → Add → Custom domain**. Đổi theo cách nào thì cũng: (a) báo lập trình viên sửa `"url"` của site
> Cloudflare trong `tools/pages_manifest.json`, (b) sửa `ALLOWED_ORIGINS` trong `server.env` (bước 4) sang địa chỉ mới, rồi
> (c) gửi bạn bè link mới. Lệnh `deploy_pages` in rõ khi địa chỉ thật khác manifest (thoát mã 3).

1. **Đăng nhập Cloudflare** — **đã xong** trên máy này. Chỉ làm lại khi `deploy_pages` báo **"CHƯA ĐĂNG NHẬP Cloudflare"**:
   dán `npx --yes wrangler@4 login` → trình duyệt mở trang Cloudflare → đăng nhập **tài khoản Cloudflare của anh** → bấm
   **Allow**. (Lệnh này chỉ anh chạy, trên máy anh; không gửi ai kết quả của nó.)
2. **Đưa game lên** (lần đầu đã xong; chạy lại mỗi khi có bản mới). Dán:
   `node tools/deploy_pages.mjs`
   Mất vài phút (tải khoảng 115 MB lên; tệp không đổi thì không tải lại). Cuối cùng phải thấy:
   **`XONG: https://haiphong3d.legendarytvst-d1d.workers.dev/ đang chạy bản xxxxxxx.`**
   - Thấy **"CHƯA ĐĂNG NHẬP Cloudflare"** → làm bước 1.
   - Thấy **"CHÚ Ý … chưa báo bản"** → đợi 2 phút rồi chạy lại lệnh.
   - Thấy **"ĐÃ LÊN: https://… NHƯNG tools/pages_manifest.json còn ghi …"** (anh vừa đổi subdomain / thêm tên miền riêng) →
     **ghi lại đúng địa chỉ in sau chữ "ĐÃ LÊN"**, báo lập trình viên sửa `tools/pages_manifest.json`; ở **mọi** bước sau dùng
     địa chỉ đó.
   - Thấy **"KHÔNG đọc được địa chỉ"** → xem địa chỉ trong dash.cloudflare.com → Workers & Pages → Worker `haiphong3d`, báo
     lập trình viên.
3. **Kiểm tra trang mới.** Mở `https://haiphong3d.legendarytvst-d1d.workers.dev/` trên máy tính **và** trên điện thoại: màn chờ hiện, bấm **Bắt
   đầu**, đi lại gần **Nhà hát lớn** thấy mô hình 3D đầy đủ. Bấm nút **LITE** trên màn chờ, thử lại một lần.
4. **Cho máy chủ game nhận trang mới.** Dùng **đúng địa chỉ dòng "XONG:" ở bước 2 in ra** (thường là
   `https://haiphong3d.legendarytvst-d1d.workers.dev`; bỏ dấu `/` ở cuối). Mở `server\.env` bằng Notepad, tìm dòng bắt đầu bằng `ALLOWED_ORIGINS=`:
   - **Có dòng đó** → thêm địa chỉ trên và một dấu phẩy **ngay sau dấu `=`**.
   - **Không có dòng đó** (thường gặp: `server\.env` tự sinh lần đầu chỉ có các khoá bí mật, máy chủ đang dùng danh sách mặc
     định trong mã) → xuống **cuối tệp**, thêm **nguyên một dòng mới** như ví dụ dưới (giữ nguyên phần sau địa chỉ của anh).
   Ví dụ (khi địa chỉ là `https://haiphong3d.legendarytvst-d1d.workers.dev`):
   `ALLOWED_ORIGINS=https://haiphong3d.legendarytvst-d1d.workers.dev,https://tungtase04539.github.io,http://localhost:*,http://127.0.0.1:*`
   Chỉ có **một** dòng `ALLOWED_ORIGINS=` trong tệp.
   Lưu tệp, nhấp đúp `tat-may-chu.cmd`, rồi mở lại máy chủ như mọi khi (`mo-may-chu-tam-thoi.cmd` hoặc `mo-may-chu.ps1`).
   Kiểm tra: mở `https://haiphong3d.legendarytvst-d1d.workers.dev/?server=<địa chỉ máy chủ>` → vào được chơi chung.
5. **Đổi link gửi bạn bè.** Từ nay gửi `https://haiphong3d.legendarytvst-d1d.workers.dev/?server=<địa chỉ máy chủ>` (thay cho link `github.io`);
   trang đo mạng: `https://haiphong3d.legendarytvst-d1d.workers.dev/netprobe.html?s=<địa chỉ máy chủ>`. Với trình duyệt, đây là **trang mới**:
   lần đầu bạn bè được hỏi lại hộp **"Máy chủ lạ"** và phải nhập **mã khôi phục** một lần (như mục 16.5) — dặn họ giữ mã;
   lựa chọn chất lượng/ngôn ngữ về mặc định.
6. **CHỈ SAU KHI bước 2–5 đã xong**, chuyển kho sang riêng tư. Dán:
   `gh repo edit tungtase04539/hp-world --visibility private --accept-visibility-change-consequences`
6b. **Kiểm bản sao trên jsDelivr** (ngay sau bước 6, rồi một lần nữa sau 1 tuần). Dán:
   `node tools/check_cdn_gone.mjs`
   - **"OK: jsDelivr không còn phát GLB nào"** → xong.
   - **"CÒN PHÁT: …"** + danh sách địa chỉ → jsDelivr vẫn phát mô hình cũ (gồm mô hình đã gỡ vì bản quyền) dù kho đã riêng tư.
     Gửi yêu cầu gỡ cho jsDelivr theo kênh liên hệ/gỡ nội dung ghi trên trang chính thức www.jsdelivr.com, dán nguyên danh
     sách, nói rõ kho đã chuyển riêng tư; sau khi họ trả lời thì chạy lại lệnh.
   - **"còn CÔNG KHAI — chưa kiểm"** → bước 6 chưa xong. (Lệnh cố ý không hỏi jsDelivr khi kho còn công khai: hỏi lúc đó
     làm jsDelivr lưu thêm bản sao.)
7. **Tắt GitHub Pages.** Dán:
   `gh workflow disable deploy-pages.yml -R tungtase04539/hp-world`
   rồi nhờ lập trình viên đổi `"active": true` thành `"active": false` ở mục **GitHub Pages (mirror cũ)** trong
   `tools/pages_manifest.json` (để `trang-thai` thôi so phiên bản với trang cũ đã tắt).

**Từ đó về sau:** mỗi lần có bản game mới, lập trình viên (hoặc anh) chạy `node tools/deploy_pages.mjs` — không còn "đẩy lên
GitHub Pages". `trang-thai.cmd` và `mo-may-chu` tự so phiên bản với trang Cloudflare: trong lúc còn chạy cả hai trang (giữa
bước 2 và bước 7), mục **"Phiên bản"** có **3** dòng [OK] (máy chủ + 2 trang chơi); sau bước 7 còn **2** dòng.
Muốn so với một trang khác: thêm `-PagesUrl https://…` sau lệnh `trang-thai.ps1` / `mo-may-chu.ps1`.

**Làm sai thứ tự thì hỏng gì:**

| Làm sai | Hậu quả |
|---|---|
| Chuyển kho riêng tư (bước 6) **trước** khi trang Cloudflare chạy (bước 2–3) | Link `github.io` chết ngay, mô hình 3D không tải được → bạn bè **không vào được** cho tới khi làm xong bước 1–3 |
| Quên bước 4 (`ALLOWED_ORIGINS`) | Trang Cloudflare chơi một mình được nhưng **không vào được máy chủ** (máy chủ từ chối trang lạ) |
| Đổi subdomain workers.dev / thêm tên miền riêng mà không sửa `ALLOWED_ORIGINS` + manifest | Trang mới **không vào được máy chủ**; `trang-thai` so phiên bản với địa chỉ cũ — chỉ dùng đúng địa chỉ bước 2 in ra |
| Để lâu giữa bước 2 và bước 6 | Kho + trang `github.io` vẫn công khai (lịch sử kho còn ảnh `audit/`) — làm bước 6 **trong cùng ngày** |
| Bỏ qua bước 6b | Mô hình cũ (kể cả mô hình đã gỡ vì bản quyền) có thể vẫn tải được từ jsDelivr |
| Gửi link mới (bước 5) trước bước 4 | Bạn bè mở link mới bị báo lỗi kết nối máy chủ |
| Tắt workflow (bước 7) trước bước 6 | Không hỏng, nhưng trang `github.io` đứng ở bản cũ |
| Quên đổi `"active": false` (bước 7) | `trang-thai` cảnh báo mãi "GitHub Pages … bản cũ" |
| Chạy `deploy_pages` khi chưa đăng nhập | Không hỏng gì: lệnh dừng và in lại hướng dẫn bước 1 |

> Ghi chú kỹ thuật: `tools/build_pages.mjs` (dựng từ commit git, danh sách cho phép `tools/pages_manifest.json`, tự từ chối nếu
> có tệp cấm / tệp > 25 MB / > 20.000 tệp), `tools/deploy_pages.mjs`; KNOWLEDGE §9.

---

## 18. An toàn trẻ em (Đợt 0)

Phần này là những gì Đợt 0 (21–22/10/2026) thay đổi. Mã đã gộp nhưng **chưa đưa lên máy chủ thật**: chỉ có hiệu lực sau khi
lập trình viên cập nhật (trang game trước, máy chủ sau). Khi ấy anh không phải làm gì thêm — máy chủ tự áp dụng.

### 18.1 Nhóm tuổi

- Khi tạo tài khoản, trò chơi hỏi **nhóm tuổi** với 5 nút: **Dưới 12 tuổi**, **12–13 tuổi**, **14–15 tuổi**, **16–17 tuổi**,
  **Từ 18 tuổi trở lên**. Máy chủ chỉ lưu **NHÓM**, không lưu ngày sinh hay năm sinh.
- **Dưới 12 không chơi được**: máy chủ từ chối tạo tài khoản (và không tiêu mã mời).
- Đã khai rồi thì người chơi chỉ được **GIỮ hoặc HẠ** nhóm; muốn **NÂNG** phải anh đặt trên trang quản trị.
- **Tài khoản cũ chưa khai** (mọi tài khoản tạo trước Đợt 0): lần vào tới trò chơi hỏi một lần. Nếu vẫn chưa khai thì bị coi
  như **dưới 16** (chỉ dùng câu soạn sẵn) và **dưới 18** (60 phút/ngày).
- **Anh đặt lại / nâng nhóm tuổi:** tab **Người chơi** → tìm tên → mở người đó → xem dòng **"Nhóm tuổi: …"** → ở ô
  **"Đặt nhóm tuổi:"** chọn nhóm → bấm nút **"Đặt nhóm tuổi"** → hộp hỏi lại (nói rõ anh được đặt bất kỳ nhóm nào, kể cả
  **NÂNG**, và thao tác được ghi vào nhật ký) → đồng ý. Mọi lần đổi đều nằm trong tab **Nhật ký**.
- Chọn **"dưới 12"** thì người đó **bị đưa ra khỏi thành phố ngay** và không vào lại được.
- Danh sách người chơi hiện **"Nhóm tuổi: …"** (chưa từng khai thì ghi **"chưa khai"**) và **"Hôm nay N phút"**.

### 18.2 Giờ chơi

- Người **dưới 18** (kể cả tài khoản chưa khai) được chơi **60 phút mỗi ngày**, tính theo **giờ Việt Nam**, do **máy chủ**
  tự đếm (không tin giờ trên máy người chơi). Người từ 18 không bị giới hạn.
- Cứ **30 phút** mọi người nhận một lời nhắc (kể cả người lớn). Người dưới 18 được báo **"còn 5 phút"** trước khi hết giờ.
- Hết giờ: hiện thông báo, **3 giây sau được đưa ra** khỏi thành phố. Vị trí được lưu; vào lại được **từ 0 giờ** hôm sau.
- Con số **"Hôm nay N phút"** trên tab **Người chơi** là số máy chủ đếm được trong ngày.
- Tắt hẳn giới hạn này (chỉ khi thật cần): khoá `PLAYTIME_ENFORCE=false` trong `server\.env` rồi tắt + mở lại máy chủ.

### 18.3 Chat

- **Ai được gõ chữ tự do:** nhóm **16–17** hoặc **Từ 18 tuổi trở lên**, VÀ tài khoản đã tạo **≥ 24 giờ**, VÀ đã chơi
  **≥ 60 phút**, VÀ trong **7 ngày** gần nhất không bị khoá chat / ẩn tin / cấm lần nào (kể cả khoá 10 phút đã hết hạn; lệnh
  anh đã **Gỡ** thì không tính), VÀ công tắc chung
  đang bật (mục 18.4).
- **Mọi người khác chỉ dùng 44 câu soạn sẵn** (gồm 6 câu cử chỉ): bấm nút **💬** trong ô chat → bảng **"Câu nói nhanh"**.
  Câu soạn sẵn vẫn đi qua bộ lọc và giới hạn tốc độ như chữ thường.
- Tài khoản **chưa khai tuổi** cũng chỉ dùng câu soạn sẵn cho tới khi khai.
- **Bộ lọc chặn thêm: địa chỉ nhà, tên trường, tên mạng xã hội** (ngoài chửi tục, số điện thoại, đường link như trước). Tin
  bị chặn vì thông tin cá nhân thì người gửi nhận lời nhắn riêng, không ai khác thấy tin.

### 18.4 TẮT GÕ CHỮ KHẨN CẤP

Có hai cách; **khi khẩn cấp nên làm cả hai**.

1. **Tắt ngay (có hiệu lực tức thì, nhưng mất khi khởi động lại):** trang quản trị → tab **Thông báo** → thẻ
   **"Gõ chữ tự do: BẬT"** → bấm **"Tắt gõ chữ tự do"** → xác nhận. Mọi người đang chơi chuyển ngay sang chỉ dùng câu soạn
   sẵn. Thẻ sẽ hiện **"Gõ chữ tự do: TẮT"** kèm **"(đang ghi đè)"** và dòng **"Giá trị trong tệp cấu hình: …"**. Bật lại bằng
   nút **"Bật gõ chữ tự do"**. **Lưu ý: công tắc này MẤT khi khởi động lại máy chủ** (trang có ghi rõ).
2. **Tắt lâu dài:** mở `server\.env` bằng Notepad, thêm (hoặc sửa) dòng `CHAT_FREE_TEXT=false`, lưu lại. Rồi chạy
   `tat-may-chu.cmd` và `mo-may-chu.cmd` để máy chủ đọc lại cấu hình. Kiểm tra lại ở tab **Thông báo**: dòng "Giá trị trong
   tệp cấu hình" phải là **TẮT**.

### 18.5 Nhãn "⚠ tự khoá" nghĩa là gì

- Khi đủ **3 người báo cáo** cùng một người trong 10 phút, mỗi báo cáo có **bằng chứng**, máy chủ **tự khoá chat**
  (bậc đầu = **10 phút**; người tái phạm có thể 1 giờ hoặc 24 giờ) và đưa các báo cáo đó **lên đầu hàng chờ**. Dòng báo cáo
  mang nhãn đỏ **"⚠ tự khoá"** (rê chuột thấy lời giải thích: *"Hệ thống đã tự khoá chat 10 phút khi đủ 3 người báo cáo —
  hãy xem trước"* — câu này ghi bậc đầu; thời hạn thật xem ở mục **Xử phạt** của người đó).
- **Anh làm gì:** mở tab **Báo cáo**, xem các dòng này **trước tiên**. Nếu thấy khoá nhầm: tab **Người chơi** → mở người
  đó → bấm **Gỡ** ở mục **Xử phạt**.
- Nhãn **"không tính tự khoá"** nghĩa là báo cáo **không có bằng chứng** (người bị báo cáo không nói gì gần người báo cáo
  trong 10 phút qua) — chỉ nằm chờ anh xem, không gây khoá.

### 18.6 Hàng chờ "Xoá tài khoản"

- **Người chơi gửi yêu cầu** bằng nút **"Yêu cầu xoá tài khoản"** ngay trong game: ở **màn hình đầu** (dưới nút **"Chơi
  một mình"**) hoặc trong bảng **👥 Người chơi quanh đây** khi đang chơi. Trò chơi hỏi lại một lần rồi mới gửi. Cha mẹ có
  thể bấm nút này trên máy của con. **Không cần email, số điện thoại hay giấy tờ.** Trong lúc chờ, người chơi vẫn chơi bình
  thường.
- **Anh nhận tin báo** trên Telegram: *"Có yêu cầu xoá tài khoản mới…"* (không kèm biệt danh). Mở trang quản trị → tab
  **"Xoá tài khoản"** (con số trên tab = số yêu cầu đang chờ).
- Bảng **"Yêu cầu xoá tài khoản đang chờ"** có các cột **"Yêu cầu lúc"**, **"Người chơi"**, **"Đã chờ"** (quá **48 giờ** thì
  tô đỏ — nên xử lý trong vài ngày), **"Đang chơi"**, và nút **"Xoá dữ liệu tài khoản"**.
- Bấm **"Xoá dữ liệu tài khoản"** → đọc hộp xác nhận (nêu rõ xoá gì, giữ gì, **không hoàn tác được**) → đồng ý.
- **Bị xoá:** biệt danh, nhân vật, vị trí, nhóm tuổi, giờ chơi, mã khôi phục, các phiên đăng nhập, mã thiết bị, danh sách
  chặn, nhật ký chat, và tên của người này trên các báo cáo người này **đã gửi**. Người đang chơi **bị đưa ra ngay** và thấy
  thông báo; sau đó tài khoản **không vào lại được**, kể cả bằng mã khôi phục.
- **CÒN LẠI sau khi xoá (và vì sao):**
  - Báo cáo **người khác gửi về** người này — đó là hồ sơ an toàn của **người khác**, có thể chứa vài dòng chat lúc báo cáo;
    giữ đúng hạn ở mục 18.7 rồi tự xoá.
  - Báo cáo người này **đã gửi về người khác** — vẫn giữ nhưng **không còn tên người gửi**.
  - **Lịch sử xử phạt** (không có nội dung chat) và **nhật ký quản trị** (ai đã làm gì).
  - **Một dòng ghi nhận yêu cầu đã xử lý** — chỉ có mã bia mộ và mốc thời gian, không có thông tin cá nhân.
- **Không hoàn tác được.** Nếu bấm nhầm, dữ liệu đã xoá không lấy lại được.
- **Giới hạn đã biết:** tài khoản đang bị **cấm vĩnh viễn** không lấy được phiên đăng nhập mới nên **không tự bấm gửi yêu cầu
  được**; hiện chưa có đường khác (quyết định 21/10: không có liên hệ công khai) — sẽ xem lại khi có đăng nhập Google/OTP.

### 18.7 Hạn giữ dữ liệu

- **Nhật ký chat: 14 ngày** (trước là 30), tự xoá mỗi 6 giờ.
- Báo cáo đã xử lý / đã bỏ qua: **30 ngày** thì mất phần chat chép kèm.
- **Mọi báo cáo — kể cả đang chờ — mất phần chat chép kèm sau 90 ngày**; báo cáo **đã bỏ qua** xoá hẳn sau **90 ngày**;
  báo cáo **đã xử lý** xoá hẳn sau **365 ngày**.
- **Giờ chơi theo ngày: 30 ngày.** Lịch sử xử phạt và nhật ký quản trị được giữ (không có nội dung chat).
- **Báo cáo chưa xử lý quá 365 ngày** bị xoá hẳn; **địa chỉ IP của người báo cáo** bị xoá sau **30 ngày** (mọi báo cáo).
- **Nếu `server\.env` đang có dòng `CHAT_LOG_DAYS=30`** (từ bản cũ): máy chủ tự kẹp về 14 và ghi một dòng cảnh báo trong log;
  vẫn nên sửa thành **14** hoặc **xoá cả dòng đó** cho khỏi nhầm. Không có dòng đó thì mặc định đã là 14.
- **Xoá tài khoản (vòng sửa 1):** các dòng chat của người bị xoá trong báo cáo người đó đã gửi hoặc có mặt hiện thành
  "người chơi đã xoá" / "[đã xoá]"; báo cáo tự động của bộ lọc về người đó mất phần chat và biệt danh. Báo cáo NGƯỜI KHÁC gửi
  về người đó giữ nguyên. Trang quản trị không cho đặt nhóm tuổi cho tài khoản đã xoá (máy chủ trả 409).
- **Người chơi tự HẠ nhóm tuổi** bằng nút "Đổi nhóm tuổi" trong bảng 👥 (chỉ các nhóm nhỏ hơn). NÂNG vẫn chỉ anh làm được.

### 18.8 Mua bán giữa người chơi

- Mặc định **TẮT** (`TRADE_P2P=false`): thao tác đưa đồ cho người chơi khác bị máy chủ từ chối. Chỉ bật lại **khi luật sư
  cho phép** (Điều 57 Nghị định 147). Muốn đổi: sửa `server\.env` rồi tắt + mở lại máy chủ.

### 18.9 Các khoá cấu hình anh có thể đổi (trong `server\.env`)

Sửa bằng Notepad, **lưu**, rồi chạy `tat-may-chu.cmd` và `mo-may-chu.cmd`. Sai định dạng (chữ thay vì số, số quá nhỏ) thì
máy chủ **báo lỗi và không mở** — sửa lại đúng như bảng.

| Khoá | Mặc định | Nghĩa | Khi nào đổi |
|---|---|---|---|
| `PLAYTIME_ENFORCE` | `true` | bật/tắt giới hạn giờ chơi | chỉ tắt khi thật cần (`false`) |
| `PLAYTIME_MINOR_DAILY_S` | `3600` (60 phút) | số giây mỗi ngày cho dưới 18 | bản thật tối thiểu **600**; đừng đặt thấp hơn |
| `PLAYTIME_REMINDER_S` | `1800` (30 phút) | nhắc mỗi bao nhiêu giây | bản thật tối thiểu **300** |
| `PLAYTIME_WARN_BEFORE_S` | `300` (5 phút) | báo trước khi hết giờ | 0 = không báo trước |
| `PLAYTIME_KICK_GRACE_MS` | `3000` | chờ bao lâu sau "hết giờ" rồi đưa ra | 0–30000 |
| `CHAT_FREE_TEXT` | `true` | công tắc khẩn: `false` = mọi người chỉ câu soạn sẵn | khi khẩn cấp (mục 18.4) |
| `CHAT_FREE_MIN_PLAY_S` | `3600` | giờ chơi tối thiểu để gõ chữ tự do | hiếm khi đổi |
| `CHAT_FREE_MIN_ACCOUNT_AGE_H` | `24` | tuổi tài khoản tối thiểu (GIỜ) | hiếm khi đổi |
| `CHAT_FREE_CLEAN_DAYS` | `7` | số ngày không bị khoá chat/ẩn tin/cấm | hiếm khi đổi |
| `TRADE_P2P` | `false` | mua bán giữa người chơi | chỉ bật khi luật sư cho phép |
| `CHAT_LOG_DAYS` | `14` | số ngày giữ nhật ký chat | tối đa 14 (lớn hơn bị máy chủ kẹp về 14); đổi thành 14 nếu còn dòng cũ `30` |

Các khoá này (trừ `CHAT_LOG_DAYS`) nằm trong nhóm `safety` của `server/src/config.js`; mọi giá trị ngoài biên đều làm máy
chủ báo lỗi lúc mở.

## 19. Xã hội Đợt 1 (bạn bè, tin riêng, ghế đá, link hẹn)

Phần này là những gì Đợt 1 "Thấy nhau" (21–22/10/2026) thêm vào. Mã đã gộp vào nhánh `dot1` nhưng **chưa đưa lên máy chủ
thật**: chỉ có hiệu lực sau khi lập trình viên cập nhật (trang game trước, máy chủ sau). Khi ấy anh không phải làm gì thêm —
máy chủ tự áp dụng; phần dưới đây là để anh hiểu và chỉnh khi cần. Chi tiết kỹ thuật ở `docs/multiplayer/SERVER.md` §11 và
đặc tả `docs/multiplayer/DOT1_SPEC.md` §0.1.

### 19.1 Ba mức tin cậy — nghĩa là gì, mở gì

Máy chủ **tự tính lại mức** từ dữ liệu thật (tuổi tài khoản, số phút chơi thật, chế tài, báo cáo) — mức không phải một
"quyền" cấp một lần rồi giữ mãi. Tên hiện trong game (thẻ **Mức tin cậy** trong bảng 👥):

| Mức | Tên | Điều kiện (mặc định) | Mở thêm |
|---|---|---|---|
| 0 | **Mới đến** | tài khoản mới, hoặc chưa đủ điều kiện | câu nói nhanh, 24 cử chỉ, tủ đồ nhập vai, **nhận** lời mời trà đá, tạo/nhập mã kết bạn |
| 1 | **Người quen** | tuổi tài khoản ≥ **24 giờ** VÀ chơi thật ≥ **60 phút** VÀ **7 ngày** không bị chế tài VÀ đã khai nhóm tuổi | **gửi** lời mời trà đá; nhắn bạn bè bằng câu nói nhanh; người **16+** gõ chữ được ở ghế đá |
| 2 | **Người phố** | mức 1 VÀ nhóm **16–17** hoặc **18+** VÀ tuổi tài khoản ≥ **72 giờ** VÀ chơi thật ≥ **120 phút** VÀ **14 ngày** sạch VÀ **0 báo cáo bị xác nhận** trong 30 ngày | gõ chữ tự do **quanh đây (40 m)** và trong **tin riêng** (chỉ khi hai người cùng phía 18) |

- "Chơi thật" = tổng giây chơi trừ giây **đứng không** (treo máy không tính). Máy chủ tự đếm; đóng game thì dừng.
- "Sạch 7/14 ngày" = không có khoá chat / ẩn tin / cấm còn hiệu lực, và không có án nào **kết thúc** trong khoảng đó. Lệnh
  anh đã **Gỡ** thì không tính.
- **Rơi mức tự động:** bị chế tài mới, bị báo cáo xác nhận (mất mức 2 trong 30 ngày), hoặc **vắng ≥ 60 ngày** (lúc vào lại
  tuổi tài khoản tính từ 0). Không cần thu hồi bằng tay.
- **Tài khoản chưa khai nhóm tuổi** bị coi như dưới 16: chỉ mức 0, chỉ câu soạn sẵn.
- **Dưới 16 tuổi KHÔNG BAO GIỜ ĐỌC được chữ tự do của bất kỳ ai** (quanh đây, ghế đá, tin riêng) — chỉ nhận câu soạn sẵn và
  cử chỉ. Đây là luật cứng, không có công tắc nào mở được.

### 19.2 Kết bạn — hai con đường

1. **Mời trà đá 🍵 (gặp nhau trong game).** Người mức ≥ 1 đứng trong **6 m**, chạm tên người kia → **"Mời trà đá"**; người
   kia bấm **"Nhận lời"** trong **60 giây** → hai người thành bạn, cả hai cùng "cụng ly". Ma trận tuổi:
   - **18+ ↔ 18+**: được.
   - **Dưới 18 ↔ dưới 18 cách nhau ≤ 1 nhóm** (12–13 ↔ 14–15, 14–15 ↔ 16–17): được. Riêng **16–17 mời 14–15 cần mức 2**.
   - **Người lớn ↔ trẻ**, hoặc trẻ cách **2 nhóm**: **chỉ kết bạn được bằng mã trao tay**.
   - Chưa khai nhóm / dưới 12: không kết bạn được.
2. **Mã kết bạn trao tay.** 8 ký tự (dạng `XXXX-XXXX`), **dùng một lần**, hết hạn **10 phút**, mỗi tài khoản tạo tối đa
   **5 mã/ngày**; nhập sai **5 lần/giờ** thì khoá nhập **1 giờ**. Mã chỉ đưa **ngoài game** (trao tay, nhóm chat ngoài đời) — bộ lọc chat
   và bộ lọc biệt danh chặn mọi dạng mã, nên dán mã vào chat là vô dụng.

**Điều người chơi có thể không hiểu (và anh cũng nên biết):** nếu lời mời bị ma trận tuổi chặn, hoặc người nhận tắt nhận
lời mời, hoặc người nhận dùng bản game cũ, thì **người mời vẫn thấy "đã gửi"** rồi sau 60 giây nhận **"hết hạn"** — cố ý
giống như bị lờ đi, để không ai dò được tuổi của trẻ. Máy chủ **đếm** các lần bị ma trận chặn (xem 19.5).

**Giới hạn:** 1 lời mời/20 giây, 20 lời mời/ngày, tối đa **200 bạn**. Từ chối → cặp đó không mời lại được **24 giờ**. Một
người **18+** chỉ được có tối đa **5 bạn dưới 18 kết bạn bằng mã**; trẻ dưới 18 nhập mã của người 18+ sẽ thấy **thẻ cảnh
báo "Đây là tài khoản người lớn"** và phải tự bấm xác nhận.

**Tin riêng (DM):** chỉ giữa **hai người là bạn**, **cả hai mức ≥ 1**, **cả hai đang online** (không có hộp thư chờ). Nội
dung là câu soạn sẵn; **chữ tự do chỉ khi cả hai cùng phía 18** (cùng 18+, hoặc cùng 16–17) và người gửi mức 2. Giữa 18+
và người dưới 18 **luôn** chỉ câu soạn sẵn, kể cả khi kết bạn bằng mã.

### 19.3 Ghế đá trò chuyện

- **16 ghế ở 8 khu** (mỗi khu 1 ghế đá 3 chỗ + 1 bàn trà đá 4 chỗ): Nhà hát lớn, Bưu điện, Hồ Tam Bạc, Chợ Sắt, Ga Hải Phòng,
  phố Lạch Tray, Chùa Hàng, Nhà thờ lớn. Đứng trong **2,5 m** một chỗ trống thì game hiện nút **"Ngồi"** (máy chủ chấp
  nhận tới **3 m**).
- Kênh **"Ghế đá"**: chỉ người **đang ngồi cùng ghế** nhận. Người **16+ mức ≥ 1** được gõ chữ tự do ở đây; người khác dùng
  câu soạn sẵn. Đi xa quá 3 m hoặc lên xe/nhảy → tự đứng dậy.
- Máy chủ giữ trong **bộ nhớ 10 phút** "ai ngồi ghế nào, từ lúc nào" để làm bằng chứng khi có báo cáo. Không ghi vào CSDL.

### 19.4 Trần mức tin cậy — giữ một người ở dưới mức

Dùng khi anh đang xem xét một tài khoản nhưng chưa muốn khoá hẳn. Trần **chỉ giữ người chơi Ở DƯỚI mức đó**, không bao giờ
nâng mức; áp **ngay** cho người đang chơi.

1. Trang quản trị → tab **Người chơi** → tìm tên → mở người đó.
2. Hộp **"Mức tin cậy"** → ô **"Trần mức tin cậy:"** chọn **không trần** / **trần mức 0 — Mới đến** / **1 — Người quen** /
   **2 — Người phố**.
3. Bấm **"Lưu trần mức"** → đọc hộp xác nhận → đồng ý (ghi vào tab **Nhật ký**).
- **Trần 0:** chỉ câu soạn sẵn + cử chỉ; không gửi lời mời trà đá, không nhắn riêng, không gõ ở ghế đá.
- **Trần 1:** không gõ chữ quanh đây, không gõ tin riêng; vẫn có thể gõ ở ghế đá nếu đủ điều kiện mức 1.
- **Bỏ trần:** chọn **"không trần"** rồi lưu — người chơi tự leo lại theo dữ liệu thật (không được cấp lại mức ngay).

### 19.5 Van tải kiểm duyệt — khi hàng chờ báo cáo quá nhiều

Tab **Tổng quan** → thẻ **"Xã hội Đợt 1"** → dòng **"Báo cáo đang chờ (cặp người báo cáo ↔ người bị báo cáo có bằng
chứng): X / 150"**.

- Số này đếm **cặp người–người KHÁC NHAU** có bằng chứng trong các báo cáo người chơi đang mở — không phải số báo cáo,
  nên một nhóm không thể tự đẩy van lên bằng cách báo cáo liên tục (mỗi người báo cáo cũng bị giới hạn **10 báo cáo/giờ**).
- **Khi vượt 150:** (a) người **CHƯA TỪNG đạt mức 2** phải chờ **gấp đôi** ngưỡng (144 giờ + 240 phút) mới lên mức 2;
  (b) người **chưa từng đạt mức 2 và chưa từng có chữ tự do** phải chờ **gấp đôi** ngưỡng mức 1 để mở chữ ở ghế đá. Người
  **đã đạt** giữ nguyên quyền — không ai bị tước.
- **Cách hạ van:** xử lý bớt báo cáo ở tab **Báo cáo** (xử lý hoặc bỏ qua). Số đếm tự giảm; trang quản trị đọc tươi, còn
  máy chủ tính lại mức theo chu kỳ `TRUST_REFRESH_S` (mặc định 60 giây). Nếu máy chủ **không đọc được** số báo cáo, nó coi
  như **van đang bật** (an toàn) và trang hiện "van tải đang bật".

### 19.6 Thu hồi link hẹn

Tab **Người chơi** → mở người đó → mục **"Link hẹn đang mở"** → bảng có **Mã link** (12 ký tự), **Loại** (chính xác 2 giờ /
khu công cộng 7 ngày), **Khu**, **Hết hạn**, nút **"Thu hồi"** → xác nhận. Link mất hiệu lực **ngay** với mọi người; thao
tác vào **Nhật ký**. Người chơi cũng tự thu hồi được trong game (**"Link hẹn của tôi"**).

- Link **chính xác** chỉ người **16+ đang ở trong thành phố** tạo được, hạn **2 giờ**, và **không bao giờ** chứa toạ độ
  trong URL. Chỉ người tạo, **bạn của người tạo**, hoặc cặp **16+ hợp ma trận tuổi** mới dùng được; người khác mở link sẽ
  vào thành phố như bình thường (câu `meetIgnored`), **không** bị đặt gần chỗ đó.
- Link **khu công cộng**: mọi người tạo được (kể cả dưới 16), phải **tự chọn 1 trong 8 khu**, hạn **7 ngày**, **không có
  toạ độ** — dưới 16 **không bao giờ** có link kèm toạ độ.
- Tối đa **10 link/ngày**/tài khoản. Link của tài khoản bị ban/xoá tự hết hiệu lực.

### 19.7 Năm công tắc từng tính năng (đổi được lúc đang chạy)

Tab **Tổng quan** → thẻ **"Xã hội Đợt 1"**. Mỗi công tắc có nhãn **BẬT/TẮT**; **tắt phải xác nhận**; mọi thao tác vào
**Nhật ký**. Tắt một tính năng **không xoá dữ liệu** (bạn bè, mã, link vẫn còn) — chỉ từ chối hành động mới.

| Công tắc (env) | Tắt thì |
|---|---|
| **Mời trà đá** (`SOCIAL_TEA`) | không gửi/nhận lời mời mới (`DENIED`) |
| **Mã kết bạn trao tay** (`SOCIAL_CODES`) | tạo/nhập mã trả 403 `friend_denied`; danh sách bạn vẫn xem được |
| **Tin riêng** (`SOCIAL_DM`) | mở/tin riêng bị từ chối (`DENIED` / `CHAT_REJECTED [CHANNEL]`) |
| **Ghế đá trò chuyện** (`SOCIAL_BENCH_CHAT`) | gửi tin ở ghế bị từ chối; **vẫn ngồi/đứng dậy được** (ghế là cảnh vật) |
| **Link hẹn "gặp tôi ở đây"** (`MEET_LINKS`) | mọi route link trả 404; mở link cũ cũng không dùng được; `#khu=` tĩnh vẫn chạy |

**Thứ tự ưu tiên:** công tắc khẩn **`CHAT_FREE_TEXT`** (mục 18.4) **thắng tất cả** — tắt là **mọi** chữ tự do tắt (quanh
đây, ghế đá, tin riêng), dù 5 công tắc trên đang bật và dù người chơi mức 2. Mức tin cậy vẫn tính và vẫn hiển thị.

**Lưu ý quan trọng:** 5 công tắc này đổi **trong RAM** — **mất khi khởi động lại máy chủ**, quay về giá trị trong
`server\.env`. Muốn tắt lâu dài: sửa `SOCIAL_TEA=false` (hoặc khoá tương ứng) trong `server\.env` rồi tắt + mở lại máy chủ.

### 19.8 Cờ "người lớn có ≥ 3 bạn dưới 16" và trần 5 bạn nhỏ

- **Cảnh báo Telegram `minor_friends`:** khi một tài khoản **18+** vừa kết bạn bằng mã và số bạn **dưới 16 tuổi** của họ
  đạt **3 trở lên** (đếm cả bạn qua trà đá nếu có), máy chủ gửi tin: *"… đang có N người bạn dưới 16 tuổi (kết bạn bằng
  mã). Xem trang quản trị."* — chỉ có biệt danh + số bạn, không nội dung tin.
- **Cờ trên trang:** thẻ **"Xã hội Đợt 1"** có bảng **"Người lớn có ≥ 3 bạn dưới 16"**; trang từng người chơi cũng hiện cờ
  **"⚠ người lớn có ≥ 3 bạn dưới 16"** + số bạn + số bạn dưới 16.
- **Trần cứng:** một tài khoản **18+** chỉ có tối đa **5 bạn dưới 18 kết bạn bằng mã** (`SOCIAL_CODE_MINOR_FRIENDS_MAX`,
  đặt 0 = cấm hẳn đường mã người lớn–trẻ). Quá trần → 403 `friend_denied`.
- **Anh làm gì khi thấy cờ:** mở người đó → xem **số bạn dưới 16**, các báo cáo gần đây và lịch sử xử phạt; nếu thấy bất
  thường, đặt **trần mức 0/1** (19.4) hoặc khoá chat; có thể tắt **Mã kết bạn trao tay** nếu cả một nhóm đang lạm dụng.
  Đừng kết luận chỉ từ con số — anh/chị/em, bố mẹ, thầy cô kết bạn qua mã là bình thường.

### 19.9 Cảnh báo Telegram `tea_matrix` và báo cáo tin riêng / ghế đá

- **`tea_matrix`:** khi **cùng một người mời** bị ma trận tuổi chặn **5 lời mời trở lên trong ngày**, máy chủ gửi cảnh báo
  (biệt danh + số lần, tối đa 1 tin/người/ngày). Đây là dấu hiệu một người lớn đang thử kết bạn với nhiều trẻ — xem trang
  người đó (mục **"Lời mời trà đá bị ma trận tuổi chặn hôm nay"**), cân nhắc trần mức hoặc tắt mời trà đá.
- **Báo cáo tin riêng / ghế đá:** người chơi báo cáo **trực tiếp trên dòng tin** (nút **Báo cáo** ở dòng tin riêng hoặc
  trong kênh ghế đá). Máy chủ **chỉ nhận** khi người báo là người **trong cuộc** (người nhận DM / người ngồi cùng ghế lúc
  tin được gửi) — người ngoài không báo thay được.
- **Anh thấy gì:** tab **Báo cáo** hiện báo cáo + **ngữ cảnh chụp lại** (cặp tin riêng giữa hai người, hoặc các dòng cùng
  ghế quanh lúc báo). Dòng trong ngữ cảnh có nhãn **"· tin riêng gửi người báo cáo / người bị báo cáo"** hoặc **"· ghế đá số
  N"** để không nhầm với chat công khai. Luồng chat trực tiếp, ô **tìm chat** và trang người chơi của trang quản trị **KHÔNG**
  hiện tin riêng/ghế đá (vòng sửa 1, 22/10) — chỉ báo cáo/ngữ cảnh mới có, để không ai đọc trộm chuyện riêng. Báo cáo kèm cử chỉ (không có `chatRef`) có thêm danh sách cử chỉ + khoảng cách
  của người bị báo cáo quanh người báo cáo trong 10 phút — **chỉ để xem**, không tự khoá.

### 19.10 Các khoá cấu hình mới (trong `server\.env`)

Sửa bằng Notepad, **lưu**, rồi `tat-may-chu.cmd` + `mo-may-chu.cmd`. Sai định dạng / ngoài biên → máy chủ **báo lỗi và
không mở**. Bảng đầy đủ (kèm biên) ở `SERVER.md` §11.5.

| Khoá | Mặc định | Nghĩa | Khi nào đổi |
|---|---|---|---|
| `TRUST_L1_MIN_ACCOUNT_AGE_H` | `24` | tuổi tài khoản (giờ) cho mức 1 | hiếm khi đổi |
| `TRUST_L1_MIN_PLAY_S` | `3600` | giây chơi thật cho mức 1 (60 phút) | hiếm khi đổi |
| `TRUST_L1_CLEAN_DAYS` | `7` | ngày sạch cho mức 1 | hiếm khi đổi |
| `TRUST_L2_MIN_ACCOUNT_AGE_H` | `72` | tuổi tài khoản (giờ) cho mức 2 | hiếm khi đổi |
| `TRUST_L2_MIN_PLAY_S` | `7200` | giây chơi thật cho mức 2 (120 phút) | hiếm khi đổi |
| `TRUST_L2_CLEAN_DAYS` | `14` | ngày sạch cho mức 2 | hiếm khi đổi |
| `TRUST_L2_REPORT_DAYS` | `30` | báo cáo bị xác nhận chặn mức 2 bao nhiêu ngày | hiếm khi đổi |
| `TRUST_INACTIVE_DAYS` | `60` | vắng bao nhiêu ngày thì tính lại tuổi từ 0 | hiếm khi đổi |
| `TRUST_BACKLOG_OPEN_MAX` | `150` | ngưỡng van tải | tăng nếu anh xử lý báo cáo rất nhanh |
| `TRUST_BACKLOG_FACTOR` | `2` | hệ số nhân ngưỡng khi van bật | hiếm khi đổi |
| `TRUST_REFRESH_S` | `60` | bao lâu máy chủ tính lại mức/đếm hàng chờ | đổi 10–600 |
| `TRUST_IDLE_S` | `120` | bao lâu không làm gì thì tính "đứng không" | 30–900 |
| `REPORT_PLAYER_PER_H` | `10` | trần báo cáo/giờ mỗi người | 1–100 |
| `SOCIAL_TEA_RADIUS_M` | `6` | bán kính mời trà đá (m) | 2–20 |
| `SOCIAL_TEA_GAP_S` | `20` | giãn cách 2 lời mời (giây) | bản thật ≥ 5 |
| `SOCIAL_TEA_PER_DAY` | `20` | lời mời/ngày | 1–200 |
| `SOCIAL_TEA_TTL_S` | `60` | lời mời hết hạn sau (giây) | 10–600 |
| `SOCIAL_TEA_DECLINE_COOLDOWN_H` | `24` | từ chối → không mời lại (giờ) | 0–720 |
| `SOCIAL_FRIENDS_MAX` | `200` | trần bạn mỗi người | 1–1000 |
| `SOCIAL_CODE_TTL_S` | `600` | hạn mã kết bạn (giây) | 60–3600 (10 phút) |
| `SOCIAL_CODE_PER_DAY` | `5` | mã tạo/ngày | 1–50 |
| `SOCIAL_CODE_FAILS_PER_H` | `5` | nhập sai/giờ → khoá nhập | 1–50 |
| `SOCIAL_CODE_MINOR_FRIENDS_MAX` | `5` | bạn dưới 18 qua mã của một người 18+ | `0` = cấm hẳn |
| `SOCIAL_BENCH_RADIUS_M` | `3` | bán kính ngồi ghế (m) | 1–10 |
| `MEET_EXACT_TTL_S` | `7200` | hạn link chính xác (giây, 2 giờ) | 600–86400 |
| `MEET_AREA_TTL_S` | `604800` | hạn link khu (giây, 7 ngày) | 3600–2592000 |
| `MEET_CREATE_PER_DAY` | `10` | link/ngày mỗi người | 1–100 |
| `SOCIAL_TEA` / `SOCIAL_CODES` / `SOCIAL_DM` / `SOCIAL_BENCH_CHAT` / `MEET_LINKS` | `true` | 5 công tắc tính năng (đổi lúc chạy ở trang; tắt lâu dài thì đặt ở đây) | khi một tính năng bị lạm dụng |

**Bí danh cũ:** nếu `server\.env` còn `CHAT_FREE_MIN_ACCOUNT_AGE_H`, `CHAT_FREE_MIN_PLAY_S`, `CHAT_FREE_CLEAN_DAYS` (khoá
Đợt 0) mà thiếu `TRUST_*` tương ứng, máy chủ vẫn đọc chúng cho mức 1/2 và ghi một dòng cảnh báo trong log. Nên chuyển hẳn
sang `TRUST_*`; ở bản thật, bí danh **chỉ siết được mức 2, không nới**. Các khoá Đợt 1 **chưa có trong `server\.env.example`**
(luật cấm gói việc sửa tệp `.env*`) — anh tự thêm dòng khi muốn đặt lâu dài.

## 20. Đợt 2 — Google, kênh, diễn tập (cho chủ dự án)

Đợt 2 "1.000 người" (23/10/2026) đã có **mã** trong nhánh nhưng **CHƯA đưa lên máy chủ thật**. Khi triển khai: **trang game
trước, máy chủ sau** (client mới nói chuyện được với máy chủ cũ; máy chủ mới hiểu client cũ). Anh **không phải làm gì thêm**
cho phần lớn tính năng — máy chủ tự áp dụng. Phần dưới là những việc **anh phải tự quyết hoặc tự bấm**, và cách hiểu các
tính năng mới. Chi tiết kỹ thuật ở `docs/multiplayer/SERVER.md` §12, đặc tả ở `docs/multiplayer/DOT2_SPEC.md`.

### 20.1 Bật đăng nhập Google — từng bước

Mặc định Google **TẮT**: `GOOGLE_CLIENT_ID` để trống thì mọi đường liên kết/đăng nhập trả 404 `google_disabled` và game
không hiện nút. Muốn bật:

1. Mở **Google Cloud Console** → tạo (hoặc chọn) một dự án → **APIs & Services → OAuth consent screen**: chọn loại dành cho
   người dùng ngoài tổ chức, điền tên trò chơi và email liên hệ; phạm vi chỉ cần `email`/`profile`/`openid` (mặc định).
2. **APIs & Services → Credentials → Create credentials → OAuth client ID**, loại **Web application**.
3. Ở **Authorized JavaScript origins**, thêm đúng origin của game, **không có dấu `/` cuối**:
   `https://haiphong3d.legendarytvst-d1d.workers.dev`
   (muốn thử trên máy thì thêm cả `http://localhost:8080` hoặc cổng anh dùng). **Không cần** redirect URI và **không cần**
   client secret cho cách đăng nhập này.
4. Chép **Client ID** (dạng `…apps.googleusercontent.com`) vào `server\.env`:
   `GOOGLE_CLIENT_ID=…apps.googleusercontent.com` rồi **tắt + mở lại máy chủ**. Đây là mã CÔNG KHAI, không phải bí mật.
5. `GOOGLE_JWKS_URL` giữ nguyên mặc định `https://www.googleapis.com/oauth2/v3/certs` (chỉ chấp nhận `https://`).
6. Thử: mở game bằng Chrome/Safari (KHÔNG thử trong Zalo/Facebook — dịch vụ đăng nhập chặn trình duyệt trong ứng dụng, game
   hiện câu giải thích thay nút) → màn tiêu đề có **"Đăng nhập bằng Google"**, bảng **Tài khoản** (nút 👤) có **"Liên kết Google"**.
   Liên kết xong, gỡ thử, rồi đăng nhập lại bằng nút ở màn tiêu đề.

**Nếu cần tắt lại:** xoá trống `GOOGLE_CLIENT_ID` rồi mở lại máy chủ — route Google trả 404, nút biến mất. Dữ liệu liên kết
KHÔNG bị xoá (bật lại là dùng tiếp).

### 20.2 Liên kết Google hoạt động thế nào (và không làm gì)

- Máy chủ **chỉ giữ một mã băm có khoá** của mã nhận diện — **không** giữ email, tên, ảnh hay mã gốc. Mã băm dùng khoá bí mật
  trong `server\.env`; lộ CSDL cũng không lộ danh tính.
- **Liên kết, không gộp:** một tài khoản Google chỉ gắn được MỘT nhân vật. Google đã gắn nhân vật khác → 409 `google_conflict`
  (game báo "Tài khoản Google này đã gắn với một nhân vật khác"); nhân vật đã gắn Google khác → 409 `google_already_linked`
  (phải gỡ trước).
- Đăng nhập Google trên máy mới **KHÔNG tạo tài khoản** (tạo tài khoản vẫn qua cửa khách: mã mời + khai tuổi + chặn dưới 12).
  Chưa gắn nhân vật nào → 404 `google_not_linked`.
- Liên kết **KHÔNG** nâng mức tin cậy, **KHÔNG** chứng minh tuổi, **KHÔNG** đổi nhóm tuổi. Trẻ dưới 16 vẫn chỉ đọc câu soạn sẵn.
- Gỡ liên kết lúc nào cũng được (bảng Tài khoản). **Mã khôi phục vẫn là đường chính** để lấy lại nhân vật; người chơi tạo được
  mã mới ngay trong game (mã cũ hết hiệu lực tức thì, tối đa 3 lần/24 giờ). Nhắc lưu nhân vật hiện sau **20 phút chơi online**
  (hoãn "Để sau" 3 ngày, tối đa 3 lần/tài khoản).
- Giới hạn: liên kết 10 lần/giờ/tài khoản; đăng nhập Google 20 lần/giờ/IP và 10 lần/giờ/thiết bị. Gặp 429 là do thử quá nhanh,
  đợi vài phút.
- Bảng Tài khoản nhớ trạng thái "đã liên kết" **trên máy đó**; máy khác chưa đăng nhập Google thì vẫn hiện nút Liên kết —
  bấm vào, máy chủ trả `google_already_linked` và game hiểu là đã liên kết.

### 20.3 Kênh (Kênh 2, Kênh 3) — hoạt động ra sao

Kênh là **thế giới con trong cùng máy chủ**: mỗi kênh có lưới người riêng (bạn chỉ thấy, chỉ chat quanh đây với người cùng
kênh), nhưng **chung** đồng hồ, thời tiết, bạn bè, tin riêng, chế tài, báo cáo, giờ chơi và tổng sức chứa. Mặc định:

| Việc | Mặc định |
|---|---|
| Mở Kênh 2 | Khi Kênh 1 đủ **800 người** HOẶC một ô 128 m quanh điểm vào có **150 người** của kênh đó |
| Số kênh tối đa | **3** (`CHANNELS_MAX=3`; đặt 1 = tắt hẳn kênh) |
| Kênh "đang vãn" | Kênh > 1 có **< 30 người** suốt **10 phút** và kênh nhỏ hơn còn chỗ → gợi ý về Kênh 1 |
| Ép chuyển kênh | **KHÔNG BAO GIỜ** — người chơi tự bấm **"Về Kênh 1"** hoặc **"Theo bạn"** |
| "Theo bạn" | Chỉ với bạn bè hai chiều đang online + bật hiện diện; chuyển sang kênh của bạn nhưng **GIỮ NGUYÊN vị trí**; cách nhau ≥ 10 giây |
| Link hẹn chính xác | Người mở vào **đúng kênh của người tạo** (nếu người tạo đang online); link khu/`#khu=` xếp kênh bình thường |

Người chơi thấy gì: nhãn **"Kênh 2"** cạnh biểu tượng kết nối (Kênh 1 không hiện nhãn); vào bằng diện quá đông thì có câu báo;
kênh vãn có thẻ **"Kênh N đang vãn người"** + nút **"Về Kênh 1"**; danh sách bạn có nhãn **"Kênh N"** + nút **"Theo bạn"**.

Trang quản trị → tab **Tổng quan** → thẻ **"Kênh"**: bảng kênh đang mở (số người, trạng thái, giờ mở) + nút **Cho vãn** /
**Mở lại** (ghi Nhật ký). "Cho vãn" chỉ ngừng nhận người mới và gợi ý về Kênh 1 — **không đuổi ai**. Kênh 1 không bao giờ vãn.

### 20.4 Diễn tập khôi phục hằng tháng (tự động)

Chạy MỘT lần khi anh muốn bật:

```
powershell -ExecutionPolicy Bypass -File server\ops\cai-lich.ps1
```

Script cài 2 tác vụ Windows (thêm tác vụ thứ 3 nếu có `-TuMoKhiDangNhap`) cho tài khoản đang đăng nhập, **không cần quyền
quản trị**:

1. **Sao lưu mỗi đêm 03:30** (`sao-luu.ps1`) — như trước; thêm `-ThuMucChep "E:\SaoLuuHaiPhong3D"` nếu muốn chép sang ổ khác.
2. **Diễn tập khôi phục 04:00 ngày 1 hằng tháng** (`khoi-phuc.ps1`, chế độ diễn tập): dựng một container CSDL **nháp** riêng,
   chỉ **đọc** bản sao lưu mới nhất rồi khôi phục vào đó, đối chiếu số dòng — **không đụng dữ liệu thật**. Kết quả gửi Telegram
   ("diễn tập OK: N bảng, khớp số dòng X/N bảng" hoặc "diễn tập LỖI: …") nếu đã có `TELEGRAM_BOT_TOKEN` + `TELEGRAM_CHAT_ID`.
   Số dòng lệch một chút là bình thường (người chơi vẫn chơi sau lúc sao lưu) — chỉ lỗi khôi phục/schema mới là LỖI.
3. **Tùy chọn** tự mở máy chủ khi đăng nhập Windows: thêm `-TuMoKhiDangNhap` (tác vụ `HaiPhong3D - Mo may chu khi dang nhap`).

- Gỡ cả ba lịch: thêm `-Go`. Chỉ xem sẽ tạo gì: thêm `-ThuKhong`. Đổi giờ sao lưu: `-Gio "02:45"`.
- Máy phải **đang bật** (không ngủ) vào giờ đó. Windows 10/11 dùng Task Scheduler; lịch tháng được cài qua COM
  `Schedule.Service` vì PowerShell 5.1 không có kiểu "hằng tháng" — hành vi vẫn đúng, chỉ khác cách cài.
- **Anh phải tự làm một lần:** chạy thử `khoi-phuc.ps1` trên Docker với **bản sao lưu thật** và xem kết quả Telegram — mới kiểm
  được đường khôi phục thật (đợt này mới kiểm script + lịch, chưa chạy trên Docker của anh).

### 20.5 KHÔNG BAO GIỜ đổi `RECOVERY_PEPPER`

Dòng `RECOVERY_PEPPER=…` trong `server\.env` là khoá bí mật dùng để băm **mã khôi phục** VÀ **liên kết Google**. Đổi, xoá hoặc
tạo lại `.env` từ đầu sẽ làm:

- **mọi mã khôi phục cũ hết hiệu lực** (không ai lấy lại được nhân vật bằng mã nữa);
- **mọi liên kết Google mất tác dụng** (đăng nhập Google trả "chưa có nhân vật nào gắn"); người chơi phải đăng nhập trên máy
  còn phiên, gỡ rồi liên kết lại mới cứu được.

Khi chuyển máy chủ / đổi ổ: **chép nguyên `server\.env`** (nhất là `RECOVERY_PEPPER` và `DB_PASSWORD`), đừng để máy chủ tự
sinh lại. Không ai — kể cả lập trình viên — được "dọn" dòng này.

### 20.6 Đo thời gian vào game (ẩn danh) và trang quản trị

Khi chơi online, mỗi lần mở trang máy người chơi gửi **một** mẫu ẩn danh: mức chất lượng đồ hoạ (0–3), **lớp** GPU
(igpu/dgpu/mobile/unknown — không phải tên GPU), có phải lần đầu trên máy đó, thời gian vào game xếp vào **thùng** (không phải
số chính xác) và loại link đã mở. Máy chủ chỉ **cộng** vào bảng gộp theo ngày Việt Nam: **không** tài khoản, **không** IP,
**không** trình duyệt, **không** thời điểm. Dữ liệu giữ **180 ngày**. Chơi một mình (không có máy chủ) không gửi gì.

- Xem: trang quản trị → tab **Tổng quan** → bảng **"Vào game"** (chọn 7/14/30/90 ngày) — p50/p95 ước theo thùng, tách theo
  tier / lớp GPU / lần đầu.
- Tắt hẳn: `TELEMETRY_BOOT=false` trong `server\.env` rồi mở lại máy chủ (route trả 404, client không gửi được).
- Trang **Chính sách dữ liệu** (`privacy.html`) đã ghi đúng phần này — nhớ cập nhật trang khi đổi.

### 20.7 Các khoá cấu hình mới (trong `server\.env`)

Sửa bằng Notepad, **lưu**, rồi `tat-may-chu.cmd` + `mo-may-chu.cmd`. Sai định dạng / ngoài biên → máy chủ **báo lỗi và
không mở**. Bảng đầy đủ (kèm biên) ở `SERVER.md` §12.13.

| Khoá | Mặc định | Nghĩa | Khi nào đổi |
|---|---|---|---|
| `GOOGLE_CLIENT_ID` | *(trống = TẮT)* | Client ID OAuth (công khai) | khi muốn bật Google |
| `GOOGLE_JWKS_URL` | `https://www.googleapis.com/oauth2/v3/certs` | nơi lấy khoá kiểm chữ ký (chỉ https) | hiếm khi đổi |
| `NET_WORKERS` | `0` | số luồng gửi/nhận | **để 0** tới khi đo Docker đạt (quyết định 4) |
| `SNAP_DELTA` | `true` | nén phần thay đổi của snapshot | chỉ tắt để so sánh |
| `CHANNELS_MAX` | `3` | số kênh tối đa (1 = tắt kênh) | khi cần tắt/mở thêm kênh |
| `CHANNEL_SOFT_CAP` | `800` | ngưỡng mở kênh mới theo tổng người/kênh | khi máy khoẻ/yếu hơn |
| `CHANNEL_HOT_CELL` | `150` | ngưỡng ô 128 m đông | hiếm khi đổi |
| `CHANNEL_CLOSE_BELOW` | `30` | dưới N người thì bắt đầu tính "vãn" | hiếm khi đổi |
| `CHANNEL_CLOSE_HOLD_S` | `600` | giữ dưới N người bao lâu (giây) thì vãn | hiếm khi đổi |
| `RELOCATE_RADIUS_M` | `60` | bán kính dời người kẹt trong nhà (0 = tắt) | 0–200 |
| `BADGES_IMPORT` | `true` | cho nhập huy hiệu từ tiến trình cũ | khi bị lạm dụng |
| `TELEMETRY_BOOT` | `true` | đo thời gian vào game ẩn danh | khi muốn tắt |

**Huy hiệu:** công tắc `BADGES_IMPORT` hiện chỉ đổi được qua **API** `GET/POST /admin/api/badges` (cần token quản trị); **chưa
có nút trên trang quản trị** (việc của đợt sau). Tắt công tắc chỉ chặn nhập MỚI — huy hiệu đã nhập vẫn xem được.

### 20.8 Chữ "Google" trong bản phát hành — cần anh xác nhận

Luật 21/10/2026 cấm chữ "Google" (và "audit/", "Street View") trong **mọi tệp phát hành**. Đợt 2 buộc phải có chữ này ở tên
nút và mã lỗi, nên cách duy nhất là **duyệt đích danh từng cụm** trong `tools/pages_manifest.json` →
`provenanceAcknowledged`. Khi gộp, Opus thêm đúng 3 cụm cho `privacy.html`: **"tài khoản Google"** (5 lần),
**"nút Google"** (3), **"thư viện đăng nhập của Google"** (1) (và các cụm đã có cho
`js/i18n_dot2.js`, `js/shared/protocol.js`, `js/ui/account.js`). Bản dựng vẫn **từ chối** mọi dạng "Google" khác.
**Anh xác nhận giúp các cụm này** — nếu không, bản phát hành sẽ không dựng được.

### 20.9 Việc còn chờ trước khi mở cho 1.000 người

- Đo lại **1.200 bot trên Docker** với `NET_WORKERS=0` và `=2` (máy này mới đo cục bộ: tick p99 24,7 ms, event-loop p99
  22,8 ms — chưa đủ cổng); **2.000 bot**; A/B hiệu năng cảm giác xe của người khác trên 2 GPU; `hpReady` 5 lượt xen kẽ.
- `burst_reconnect` 1.000 mới đạt **944/944 trở lại, 878 cùng netId** (p99 2,2 s) — chưa đạt 1.000/1.000 vì Windows chỉ cho
  hàng đợi kết nối ngắn (66 lần `ECONNREFUSED`); trên Docker/Linux phải đo lại.
- Chạy **diễn tập khôi phục thật** trên Docker với bản sao lưu thật (20.4).
- Beta kín **200 người thật** cùng lúc — chưa làm.

### 20.10 Nhật ký cảnh báo vận hành

Mở **Tổng quan → Cảnh báo vận hành** ở đầu trang quản trị. Mỗi ngày xem số **Đỏ chưa xem**, rồi **Vàng chưa xem**. Lọc mức, trạng thái hoặc ngày (giờ Việt Nam); bấm **Xem trang cũ hơn** để đọc tiếp. Mỗi dòng có nội dung ngắn, gợi ý việc cần làm, số lần lặp, trạng thái, người và lúc đã xem/xử lý. Bấm **Đã xem** để nhận việc, **Đã xử lý** khi đã kiểm tra xong; ghi chú cách xử lý. **Mở lại** đưa việc về chưa xem. Không ghi tên, hội thoại hay thông tin liên hệ người chơi trong ghi chú; xem bằng chứng tại tab Báo cáo. Email, số điện thoại, URL và UUID đầy đủ trong ghi chú được che tự động, nhưng người viết vẫn phải tránh ghi dữ liệu cá nhân.

Nhật ký lưu trong CSDL (`admin_alerts`, migration 204), không mất khi game khởi động lại và không bị giới hạn 50 dòng RAM. Các sự kiện cùng loại trong một giờ UTC được gộp bằng bộ đếm; khoảng mất health/tunnel có khóa riêng cho từng lần gián đoạn. Lỗi tái diễn sau khi đã xử lý mở lại dòng đó thành chưa xem. Số chưa xem tính toàn bộ nhật ký, độc lập với bộ lọc/trang hiện tại. Thao tác trạng thái và audit được ghi trong cùng giao dịch. Máy chủ đang chạy luôn dùng kênh nhật ký, kể cả khi cấu hình Telegram cũ còn tồn tại; supervisor cũng không gửi Telegram/email.

Bộ thu mỗi phút kiểm tra CSDL/hàng chờ xoá Auth–Storage (100 việc hoặc việc chờ quá 5 phút/thử lại 5 lần), dung lượng DB/Storage trên 80% hạn mức, ổ đĩa dưới 20% hoặc 5 GiB trống, sức chứa trên 80% hoặc hàng chờ ít nhất 20 người, tick/event-loop p99 trên 50 ms, ít nhất 10 lỗi DB/HTTP 5xx mới, ít nhất 10 báo cáo đang mở và yêu cầu xoá tài khoản đang chờ. Các báo cáo khẩn/an toàn phát từ bus được ghi ngay. Hạn mức mặc định DB và Storage là 10 GiB; đặt `ALERT_DB_MAX_BYTES`/`ALERT_STORAGE_MAX_BYTES` đúng gói đang dùng. Máy chủ giữ nội dung mẫu theo loại, không lưu nguyên văn sự kiện/người chơi vào cảnh báo.

**Watchdog ngoài game:** khi game chết, chỉ tiến trình host riêng còn ghi được. Chọn một trong hai chế độ của `server/ops/cai-tu-phuc-hoi.ps1`: mặc định supervisor tự phục hồi hiện có (`reliable.mjs`), hoặc thêm `-ChiNhatKy` để chỉ quan sát (`alert-watchdog.mjs`), không khởi động lại Docker. Cả hai dùng cùng tên Task Scheduler; không chạy đồng thời hai chế độ trên cùng tệp nhật ký/state. Tác vụ chạy khi chủ máy đăng nhập, tự chạy lại sau lỗi. Máy phải đang bật và tài khoản đã đăng nhập; Task Scheduler không thể quan sát lúc máy mất điện.

Trước khi cài, sao chép `server/ops/reliable.example.json` ra vị trí riêng. Đặt `baseUrl` là địa chỉ loopback của cổng game; `enabledFile` và `backup.destination` là đường dẫn tuyệt đối tới cờ chạy và thư mục sao lưu thực. Với chế độ chỉ nhật ký, đặt `tunnelUrl` là origin HTTPS công khai của tunnel, không kèm đường dẫn, query hoặc thông tin đăng nhập. Watchdog chỉ GET `/healthz` mỗi phút, không gửi thông báo ra ngoài. Thiếu cấu hình tunnel hoặc thiếu/lỗi/quá hạn 26 giờ của backup sẽ hiện cảnh báo. Chế độ supervisor đầy đủ kiểm tra connector qua `tunnelService` khi cấu hình dịch vụ đó. Không đưa khoá vào tệp mẫu hay Git.

Đặt `alertLog` tới `<checkout>/server/data/ops-alerts/events.jsonl` (nên dùng đường dẫn tuyệt đối). Compose đã gắn thư mục host này vào game ở `/ops-alerts` chỉ đọc và đặt `OPS_ALERT_LOG=/ops-alerts/events.jsonl`. Khi chạy ngoài Compose, đặt `OPS_ALERT_LOG` trỏ đúng tệp host đó; mặc định ngoài Compose là `<dataDir>/ops-alerts.jsonl`. Kiểm tra quyền để tiến trình game đọc được, watchdog ghi được. Task làm việc ở gốc checkout. Có thể kiểm tra cấu hình tác vụ bằng `powershell -File server/ops/cai-tu-phuc-hoi.ps1 -Config C:/PhoCangPrivate/watch.json -ChiNhatKy -Xem`; bỏ `-Xem` khi cài chế độ đã chọn. Muốn dừng theo kế hoạch, xoá `enabledFile` trước; muốn chạy lại, tạo cờ và khởi động tác vụ. Chế độ chỉ nhật ký cũng chạy trực tiếp bằng `node server/ops/alert-watchdog.mjs watch C:/PhoCangPrivate/watch.json`.

Watchdog ghi lần mất và phục hồi của health/tunnel vào tệp, giữ mốc bắt đầu qua cả lần khởi động lại watchdog. Khi game lên, trang đọc lại và hiện “Đã ngừng từ … tới …”. Import theo mã sự kiện duy nhất nên tải lại/khởi động lại không tăng số lặp hoặc mở lại việc đã xử lý. Sai số thời điểm khoảng một chu kỳ kiểm tra. Các tệp JSONL chỉ chứa mã loại, ID sự kiện và thời gian; ghi đồng bộ xuống đĩa, xoay ba tệp khoảng 1 MiB/tệp. Khi DB lỗi, game cũng ghi vào `<dataDir>/alert-spool.jsonl` rồi nhập lại khi DB phục hồi. Đó là bộ đệm có giới hạn: lỗi kéo dài tới mức ghi đè cả ba tệp có thể mất phần chưa nhập; cần khôi phục và kiểm tra nhật ký sớm. CSDL giữ lịch sử đã nhập. Tệp bị ghi dở không chặn sự kiện hợp lệ tiếp theo.

Kiểm hồi quy cục bộ: `node --test server/test/alert_admin.test.js`; kiểm giao diện thực: `bash tools/qa/alert_admin.sh` (tự dùng gpulock, Chrome, server thử cổng 12282–12283, dọn trong finally). Gói mã này chưa cài tác vụ, chưa migrate production, không phát hành; khi áp dụng theo quy trình vận hành hiện có cần kiểm tra một khoảng mất/phục hồi thật và backup thật trên máy chủ.

## 21. Nhật ký chống gian lận (chủ dự án, chưa bật mặc định)

- **Chống gian lận (mặc định tắt):** vị trí TRONG GAME, hành động và vi phạm giữ **30 ngày**; đặc trưng/điểm giữ **180 ngày**. Xoá tài khoản xoá cả dữ liệu và tệp vệt qua hàng đợi xoá Storage. Chỉ quản trị xem; không ghi IP/chat/voice vào bộ thu này. Hướng dẫn bật và giới hạn nằm trong mục này.

Công tắc `ANTICHEAT_LOG_ENABLED` mặc định `false`; chỉ đặt `true` sau khi Chính sách quyền riêng tư và Điều khoản VI/EN đã được duyệt. Máy chủ ghi bất đồng bộ vị trí trong game khoảng 2 giây/mẫu và các hành động/vi phạm đã xác minh. Vệt vị trí được gom theo tài khoản/giờ, delta + gzip rồi đưa vào bucket Supabase Storage riêng tư `ANTICHEAT_STORAGE_BUCKET`; Postgres chỉ giữ sự kiện gọn và đặc trưng. Hàng đợi payload nén có thử lại bền khi Storage lỗi.

Gói Pro dùng ngưỡng cảnh báo mặc định DB 6 GB và Storage 80 GB (`ANTICHEAT_DB_WARN_BYTES`, `ANTICHEAT_STORAGE_WARN_BYTES`). Dữ liệu thô và vệt xoá sau 30 ngày; đặc trưng/điểm xoá sau 180 ngày. Xoá tài khoản xoá sự kiện, đặc trưng và vệt, đồng thời hàng đợi xoá blob retry. Tệp hành vi không có IP, không ghi chat/voice; phân tích dùng định danh rút gọn. Trang quản trị `/admin` → **Nghi gian lận** chỉ là gợi ý, xếp điểm + lý do, cho xem vệt 2D/dòng thời gian/đặc trưng và gọi hệ xử phạt hiện có; không tự cấm. Mỗi quyết định được ghi `admin_audit`.

Kiểm tra vận hành: xem `anticheat_*` trong `/metrics`, nhật ký cảnh báo `anticheat_db_quota`/`anticheat_storage_quota`, và kiểm tra hàng đợi `anticheat_trace_queue` sau khi mạng phục hồi. Không đặt `DB_MIGRATE=true` trên runtime schema `game`; chạy migration 210 qua runner D14 rồi khởi động với `DB_MIGRATE=false`.

Máy chủ nén bằng tác vụ zlib bất đồng bộ, cập nhật một tệp/tài khoản/giờ/mỗi lần khởi động. Checkpoint khoảng 30 giây giữ hàng đợi nén trong Supabase Postgres, xoá payload sau ACK Storage; khởi động lại dùng tên thế hệ khác để không ghi đè vệt cũ. Khi chỉ Storage mất mạng, payload đã vào DB và lịch thử lại vẫn tồn tại qua lần khởi động. Khi cả DB mất mạng, phần mới chỉ ở RAM có giới hạn; mất điện có thể mất phần chưa checkpoint. Không có tệp hành vi trên đĩa máy nhà. Không dùng dữ liệu có khoảng trống làm bằng chứng kết luận.

`ANTICHEAT_QUEUE_MAX_BYTES` mặc định **256 MiB** giới hạn payload nén đang đợi trong DB; bộ đệm RAM giới hạn 10.000 sự kiện/250.000 mẫu và phát `anticheat_backlog` khi đầy. Cảnh báo Pro mặc định **6 GiB toàn DB / 80 GiB Storage toàn dự án** (hàm chỉ trả số byte từ `storage.objects`; thử cục bộ không có schema Storage thì cộng metadata vệt và hàng đợi xoá). Đây là ngưỡng cảnh báo, không tăng dung lượng gói và không tự xoá dữ liệu chưa hết hạn. Kiểm tra dashboard Supabase, gồm index/TOAST/ảnh/bucket khác và backup; không ngoại suy kích thước trang DB của một lượt thử ngắn thành chi phí tháng.

Vào **Nghi gian lận**, chọn tài khoản, chọn khoảng tối đa 24 giờ để đọc lịch sử từ Storage bằng URL ký phía máy chủ hoặc từ payload đang chờ. Vệt có nền đường phố, ngắt khi mất mẫu/đổi khu/correction epoch. Dòng thời gian chỉ trả 200 sự kiện/lượt; thu hẹp khoảng khi cần. Xem đặc trưng và chuẩn các phiên **chưa gắn cờ**, không coi chuẩn này là danh sách đã xác nhận người thật. Lượt đọc vệt và quyết định khoá/cấm đều có `admin_audit`. Các heuristic có thể nhầm người chơi giỏi, tác vụ nhịp đều và mạng chậm; người trực phải kiểm tra bằng chứng. Chưa có nhãn người thật được hiệu chuẩn và chưa gắn cue máy chủ cho đặc trưng thời gian phản ứng (`null` khi chưa có bằng chứng).

Trước khi bật: công bố thông báo VI/EN đã cập nhật, xử lý việc đồng ý lại theo chính sách hiện có, kiểm riêng tư bucket, thử PUT/retry/signed GET/DELETE trên môi trường staging được phép, rồi chạy soak tải mạng thật và đo hạn mức Pro. Gói thử này không tự bật cấu hình, không migrate production. Báo cáo nghiệm thu nằm ở `phaseD/qa/ANTICHEAT_LOG_REPORT.md` bên ngoài checkout; khi báo cáo còn NO-GO thì giữ công tắc tắt. Người dưới 18 dùng cùng chính sách giữ/xoá; không bỏ qua hạn giờ chơi/authority hiện có.


Tái kiểm: `node --test server/test/anticheat_log.test.js`; `bash tools/qa/anticheat_admin.sh` (gpulock, Chrome, cổng 12460–12461); `node tools/qa/anticheat_compose.mjs` (production image/PG17, cổng 12462, 100 bot trong tiến trình qua gateway thật, Storage transport giả lập và không gọi dịch vụ ngoài). Hai lượt 60 giây bật/tắt ghi JSON/log vào `phaseD/qa/anticheat-compose/`, tự dọn Compose/volume. Dung lượng MB/ngày là ngoại suy từ byte thực đo, không phải quan sát đủ 24 giờ; tải mẫu có một action/10 giây/người và gồm chi phí khởi tạo phiên. Dùng bản báo cáo để đối chiếu số cuối và phần việc còn thiếu trước khi quyết định gộp/bật.

Tắt thu thập vẫn giữ lịch dọn dữ liệu hết hạn mỗi giờ, retry xoá Storage mỗi phút và quyền quản trị xem lịch sử. Khi tắt, worker không ghi hành vi mới hoặc tải lên payload cũ. BRIN trên thời điểm sự kiện/đặc trưng hỗ trợ quét hạn giữ; việc xoá blob còn phụ thuộc kết nối Storage và phải theo dõi outbox tới khi ACK.

Sau soát F-ANTICHEAT: poll tự động của Interior/HOME đã xác minh không tính là thao tác người chơi; nhãn chat/mic/message do client gửi không được tắt ghi vi phạm. Đóng dấu TOUR ghi đúng endpoint và ID dấu đã kiểm. Xoá trực tiếp account/Auth hoặc trạng thái không active được đồng bộ vào collector bằng kiểm tra DB theo lô ngoài tick (bình thường mỗi giây); mọi buffer và phiên HTTP của collector được quên khi phát hiện. Mẫu từ phiên cũ có thể tạm vào RAM trước lần kiểm tra nền thành công kế tiếp, sau đó bị xoá và từ chối tiếp. Đường đọc chi tiết/vệt kiểm lại tài khoản cả trước và sau các thao tác bất đồng bộ, không trả dữ liệu đã xoá; lỗi DB không bỏ qua kiểm tra này. Chạy thêm `server/test/anticheat_review.test.js`. Có thể đặt `ANTICHEAT_ADMIN_OUT` / `ANTICHEAT_COMPOSE_OUT` để giữ riêng bằng chứng mỗi lượt. Các điều kiện NO-GO trước khi bật vẫn áp dụng.

F2 trên noibo: bật bằng `ANTICHEAT_LOG_ENABLED=true` rồi khởi động lại chỉ sau khi các gate dưới đây đạt; tắt bằng `false` (hoặc bỏ biến), rồi khởi động lại. Không có công tắc tự bật. Trước khi bật cần thông báo/đồng ý phù hợp với dữ liệu di chuyển chi tiết; collector không thu nội dung chat, voice, IP, body hay token. Quản trị mở `/admin` → **Nghi gian lận**, xem điểm/lý do, khoảng ngày, vệt và timeline trước quyết định thủ công; không dùng điểm để tự cấm.

Ba loại `anticheat_db_quota`, `anticheat_storage_quota`, `anticheat_backlog` tạm gộp về `ops` vì catalog do OPS1 sở hữu; nội dung chính xác được giữ ở `ANTICHEAT_ALERT_KINDS` trong `server/src/game/anticheat.js` để bổ sung sau OPS1. Không sửa catalog trong F2. Cảnh báo `ops` vẫn phải được người trực xem cùng metric/hàng đợi.

Hiệu chuẩn F2: poll HOME 1.000 ms, Interior 1.500 ms và lease diều `POST /v1/life2 action=kite` 3.500 ms đã thành công không tính vào actions; phản hồi từ chối vẫn ghi vi phạm. Defence bổ sung không cộng riêng 40 điểm cadence nếu gap trung bình nằm trong ±2% của 1.000/1.500 ms. Bot chủ động 1.370/2.000 ms vẫn bị gắn cờ; đây chưa phải hiệu chuẩn bằng người chơi có nhãn.

Giữ collector **TẮT** cho đến khi kiểm Supabase staging/private policy thật, nhãn người chơi và reaction cues, tải mạng/soak 24 giờ, và ngân sách DB dài hạn (ngoại suy 30 ngày phải đối chiếu cảnh báo 6 GiB). `docs/F2_REPORT.md` phân biệt GO của port mặc định TẮT với quyền bật collector. QA Compose, wrapper gpulock và dịch vụ thật chỉ chạy trên host phù hợp; số CPU hộp là tương đối.
