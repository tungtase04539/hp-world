# D4 — Nội dung hai tuần và kiểm chứng

Nhánh `d-content`, không push/phát hành. Nội dung tự sáng tác, reviewed; các địa danh giữ tên. Bối cảnh phường là nhãn truyện, không thay cho dữ liệu ranh giới hành chính hiện hành.

## Nội dung và cách chơi

- Chương 1–6: 18 cảnh. Chương 4 Hàng Kênh/cúc áo và chỉ vàng; chương 5 Tam Bạc/cốc mẻ dùng cắm bút; chương 6 Cầu Đất/dây buộc thiệp. Kỷ vật ở bàn tin; các bản sao đi qua bảng công cộng để người ghé qua cùng đọc.
- 19 truyện phụ, trong đó 12 truyện D4 có 12 nhãn phường riêng và một chuyến ngắm cầu độc lập; 30 việc ngày khác tên, nội dung mẫu và câu trả lời; 8 nhiệm vụ tuần. Mỗi việc ngày có nhánh đi xem hoặc hỏi/đọc lời nhắn, không chỉ đổi địa danh của vài mẫu.
- Sự kiện **Cửa sổ mùa thu**: 25/10 00:00 đến trước 08/11 00:00 giờ Việt Nam; 6 ô cửa theo mạch truyện đều làm được từ ngày đầu, mốc 1/3/6 cấp viền lá/khung cửa sổ/danh hiệu Người giữ đèn. Không cần đăng nhập đủ 14 ngày.
- Điểm danh vòng 7 ngày theo lịch Việt Nam: chào ở bàn tin ga, quà 1.000–2.250 đồng ở 6 ngày đầu, ngày 7 khung lề cuốn sổ; không mất quà khi bỏ ngày. 30 thành tựu gắn với câu chuyện đã hoàn thành, mỗi thành tựu có danh hiệu riêng.
- Mỹ phẩm dùng ở chế độ chụp ảnh trong menu nhiệm vụ: chọn khung/danh hiệu đã nhận, xoay/góc cao/khoảng cách 2–12 m, bộ lọc nhẹ, PNG ký **Phố Cảng**. Chế độ này ẩn HUD và không cung cấp bằng chứng photo cho authority; nhiệm vụ quan sát vẫn có đọc bảng dự phòng.

Truyện/việc đều mở trên cùng màn tương tác; sổ nhiệm vụ dẫn vào đúng mục để tiếp tục. Ngoài ca có lời ghi sẵn tại bàn tin. Wait có trần 120 giây thật hoặc đọc lời nhắn để đi ngay. Không đổi giờ chung của online.

## Bằng chứng hiện có

Artifact ngoài git: `C:/Users/Admin/hp-world-work/phaseD/D4_shots/`.

- Lint: 143 nhiệm vụ, 48 hội thoại, 14 bước nhập môn, 11 NPC, 14 dấu.
- 26 bài nội dung/contract/UI kit/UI/mạng, gồm cả 60 lượt adapter solo cho hai cách làm của đủ 30 việc ngày; 37 bài runtime/world/engine/cache, gồm đủ 18 cảnh solo và authority, lưu/khôi phục, chống lặp và claim. Bài D4 authority kiểm ranh giới sự kiện, entitlement một lần, giả thưởng bị từ chối, cả hai cách làm việc ngày qua ledger và trần wait tại 119.999 ms / 120.000 ms. Regression bổ sung xác nhận bản lưu R4 cũ vẫn đọc lời nhắn ngoài ca mà không sửa definition đã ghim.
- `photo-fixture.json`: trình duyệt thật với renderer nhỏ, SwiftShader CPU; không thay thế chơi toàn thế giới. 0 lỗi JS, bán kính 12 m, HUD ẩn/khôi phục, mobile 375 px không tràn và nút ≥44 px, VI/EN. `photo-fixture-signed.png` là PNG thật đã tải, có chữ ký và danh hiệu; đã xem ảnh.
- Build Pages phải dựng từ commit, không phải sửa chưa commit trong worktree. Lượt kiểm cuối dùng nguyên bản dựng của commit, không overlay JS/CSS/HTML. Site giữ status reviewed; server staging là authority cục bộ; không triển khai.

## Đo trình duyệt

Runner `tools/qa/content4_browser.mjs`: đi/chạy bằng input và collider thật; chọn thoại/thưởng bằng UI; đọc chữ mới ở 180 từ/phút + 2 giây/quyết định. Không teleport, ghi completion, tua giờ online hoặc chèn chờ cho đủ số phút. Được dùng nút đọc lời nhắn của wait. Tổng cảnh gồm đường tới bàn tin trước nhận; thời gian sau nhận được ghi riêng. Preflight kiểm màu token, icon 24 px và nút ≥44 px trong game trước khi đo.

Các lần khởi động lỗi được giữ riêng: attempt1 thiếu JSON trong site cũ; attempt2 solo tính cả option ẩn trong select nên bị loại, online bị hộp góp ý chặn trước nhận. Các site overlay trước commit còn HTML cũ không nạp kit nên cũng bị loại khỏi nghiệm thu. Runner sau sửa bỏ option ẩn và đóng hộp góp ý qua nút UI.

Lượt khảo sát 1.1 v2: solo 184,039 giây, online 185,317 giây. Trên commit `a521ea2e`, 1.1 v3 có kit đúng, đo liền mạch solo 647,265 giây (sau nhận 609,933), online 642,126 giây (sau nhận 606,298), đều vượt 10 phút. Bản 1.1 v4 đối chiếu mẫu bác Nghiêm gửi nhờ tại Quán Hoa thay vì đi vòng Bưu điện. Các cảnh đầu ngắn khác có việc mang/đối chiếu bản sao.

3.2 v4 đợi tại bàn tin tối đa 120 giây hoặc đọc lời nhắn ngay, xem ảnh mẫu ở Nhà hát lớn rồi về ghép sổ. Chuyến tới cầu Hoàng Văn Thụ vẫn chơi được trong truyện phụ riêng, không khóa việc ghép sổ. Chương 4 nối từ cô Mận qua Đình Hàng Kênh tới bác Trực, rồi giữ tập sổ ở bàn bác Trực để tránh lặp hành trình xuyên thành phố. Trang mới bắt đầu từ 8, nối sau trang 7 chương 3.

Đã thử hai thế giới đồng thời trên hai GPU, nhưng máy 32 GB chỉ còn **227.880 KiB RAM trống** lúc 21:25:58 UTC. Đóng riêng Chrome online của D4 đưa RAM trống lên 7.237.932 KiB. Online 1.2 bị ngắt, solo 1.2 chịu áp lực bộ nhớ: cả hai không dùng để nhận thời lượng. Từ đây đo nối tiếp; `beforeLaunch` kiểm RAM sau khi lấy khóa GPU, trước khi mở Chrome. Thiếu 10 GiB trống thì nhả khóa và đợi, không chiếm GPU trong lúc chờ RAM. Đây là ngưỡng bảo vệ lượt QA trên máy đang chạy nhiều việc, không phải công bố cấu hình tối thiểu của game.

Các bản lưu solo trước mỗi cảnh lấy từ game thật, có thể dùng `D4_REPLAY_FROM` để đo lại một cảnh từ checkpoint trước nhận. Không ghép các đoạn gián đoạn thành một số đo; cảnh active được tiếp tục chỉ tính kiểm chức năng. Online có thể giữ DB fixture ngoài git qua `F_FIXTURE_DIR`; tuyệt đối không đưa credentials fixture vào commit/báo cáo.

**Trạng thái bàn giao: chưa đạt nghiệm thu chơi thật/thời lượng.** Chưa có đủ 18 cảnh × solo/online đo liền mạch trên bản cuối; chưa có đủ 5 truyện phụ, 10 việc ngày và sự kiện chơi thật trên bản cuối. Các bài adapter và fixture ảnh không thay thế yêu cầu này. RAM trống tiếp tục chỉ khoảng 1,4 GiB khi không có thế giới D4; dừng khởi chạy thế giới mới để tránh lặp lại áp lực bộ nhớ đã quan sát. Không để server D4 chạy nền khi bàn giao. Bảng kết quả sau này phải lấy từ journey JSON, không từ trường pacing trong nội dung.

Bản lưu R4 v1/v2 được nhận diện bằng ID truyện chính và dialogue gốc: có lời ghi sẵn ngoài ca và trần 180 giây cho bước chỉ chờ `hourRange`, lấy mốc `stepStartedAt` hoặc `updatedAt` đã lưu. Không sửa definition ghim, không bỏ điều kiện tuổi/tính năng; nội dung D4 mới vẫn dùng trần 120 giây. `compat-client.log` đạt 26/26; `compat-runtime.log` đạt 37/37; `compat-authority.log` kiểm thêm regression bản lưu cũ đạt 1/1. Các log nằm trong thư mục artifact ngoài git.
