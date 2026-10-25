# F-TALENT — lượt sửa sau soát

Nhánh `d-talent`, nền `54c7a762`, 26/10/2026. **Chưa đóng hết HIGH; chưa đủ điều kiện nghiệm thu toàn hệ.** Không push, phát hành, áp migration production hay dùng tác tử con.

## Kết quả theo REVIEW_TALENT

1. **Đã sửa đầy đủ mốc C5b.** Chương 2 mở craft; chương 4 mở drive/river. Gợi ý điện thoại dùng cùng ánh xạ và tên chương V2. Hồi quy dùng tài khoản đã chọn arts sau chương 1, kiểm craft học được sau chương 2 và drive/river vẫn bị từ chối.
2. **Còn HIGH: vai/nhóm trả 503.** Không thay các kiểm chứng nguồn bằng `passed:true`. Các adapter kế hoạch, chuẩn bị/đóng phiên, tuyến/ghế, kho đặt giữ/hoàn, thanh toán D1 và công trạng D10 vẫn chưa được triển khai trong bootstrap. Factory và test fixture không thay thế những dịch vụ này. Cần triển khai nguồn gameplay thật trước khi bỏ chặn; bản sửa này chưa làm phần đó.
3. **Sửa một phần HIGH về XP nguồn thường.** Nước cờ hợp lệ, đá cầu, nhịp thể dục và checkpoint vòng hồ đã qua observer có đường XP thật trong transaction LIFE. Chuỗi cờ cần ≥3 phút, các chuỗi còn lại ≥2 phút; chỉ ghép nhịp cách nhau ≤2,5 giây, lượt đá cầu ≤12 giây, khoảng suy nghĩ/đi bộ <5 phút. Poll, join, miss, epoch đổi, AFK và retry không tạo phút. Còn QUAN có timing, các tuyến khám phá chung, creative/check-in/performance và thời lượng quest: nguồn hiện có chưa ghi khoảng hoạt động server đủ căn cứ. QUAN cook hiện là ACK tức thời; kết quả minigame client không đủ làm bằng chứng XP. Chưa triển khai các nguồn này.
4. **Sửa một phần HIGH về C3.** Phòng LIFE cờ/đá cầu/tập nhịp tính khoảng hoạt động thực chồng nhau; 2/3/4 tài khoản nhận +20/+35/+50%, cùng Hội từ trước chuỗi thêm +25%. Bằng chứng đến muộn cập nhật cả bạn chơi trước đó, ghi `group_bonus_xp`, trừ khoảng trùng và làm tròn theo sổ ngày hiện có. NPC không thêm người; hai tab không nhân thưởng; Hội đổi giữa chuỗi không hưởng hồi tố. Vòng hồ dùng scope riêng từng người vì checkpoint không chứng minh đồng hành trong 50 m. Còn bằng chứng party/Hội cho nghề/câu cá và các nguồn khác; thưởng đủ vai vẫn phụ thuộc HIGH số 2. HUD chưa được cung cấp trạng thái thưởng đang hoạt động cho các nguồn này. Chưa đóng HIGH C3.
5. **Sửa một phần HIGH về tiện ích.** Khởi tạo `createEffectsA` thật; QUAN lấy snapshot server và trả quyền xem trước cho craft.t1. App Quán hiện ba thao tác và đủ/thiếu nguyên liệu trước khi nấu; đổi cây mất quyền ngay. Còn trade.t5/quán thứ hai và các hiệu ứng A chưa nối khác. Schema `player_quan` và nội thất vẫn định danh quán bằng account; chỉ thêm hàng/UI sẽ ghi đè hoặc trỏ nhầm quán. Cần đổi định danh xuyên DB/API/nội thất, giữ ngân sách NPC/trần ngày chung và đóng quán hai trong transaction respec; chưa triển khai ở đây.

Không có BLOCKER/NOTE riêng trong báo cáo đầu vào. Đã sửa thêm ghi chú CORE cũ về chờ đổi cây/trần XP cho đúng bản ghép.

## Bằng chứng và bảo toàn

Migration194 tạo `game.talent_life_facts`, chỉ server được truy cập qua runner RLS/revocation chuẩn; FK xoá theo account và JS erase đều dọn. Fact gốc/bonus được đối chiếu nguyên bản trước observe. Không có route nhận fact từ client. Fact, XP, outbox, tiến độ LIFE và receipt cùng transaction; lỗi nguồn rollback cả phần XP. Không thêm truy vấn DB vào tick/observer, không thưởng tiền từ XP.

Hồi quy `server/test/talent_review.test.js`: 6/6 đạt, gồm nguồn LIFE thật, learn ACK tới QUAN thật, đổi cây, rollback/retry, điều kiện chuỗi, AFK, giả fact, NPC, hai tab, Hội đến muộn, qua ngày VN, xoá account và phòng bốn người thường.

Các log/artifact nằm ngoài worktree tại `C:/Users/Admin/hp-world-work/phaseD/talent/`:

- `f-talent-regression.log`: 6/6.
- `f-talent-packages.log`: 135/135 test tám gói.
- `f-talent-pages.log`: 80 bài, 79 đạt, 1 bỏ qua.
- `f-talent-net-registered.log`: 439 bài, 437 đạt, 1 bỏ qua, 1 trượt `traffic16_sim` (40 xe kẹt >150 giây), lỗi nền đã ghi KNOWLEDGE. Lượt đầu thiếu loader `three`; đã chạy lại toàn bộ bằng `--import ./tests/net/register.mjs --test --test-concurrency=1`.
- `f-talent-server.log`: `npm test` 793 bài, 789 đạt, 3 bỏ qua, chỉ SO-9 trượt (`bao-ve-bi-mat.ps1` thiếu giữ cửa sổ), đúng ngoại lệ đề gốc. Sáu bài F-TALENT cũng đạt trong bộ tổng này.
- `f-talent-balance/`: chạy lại 24 kịch bản, 108 sensitivity và 8 hồ sơ progression; đối chứng ví không đổi bởi XP. Đây là kiểm mô hình, không chứng nhận dịch vụ còn thiếu.
- `f-talent-browser-evidence/`: diag lite/full 0 lỗi JS, solo lite/full 0 lỗi JS, online lite/full 0 lỗi JS/0 API bị từ chối. Asset horizon cục bộ còn 404 (lite24/full128), nên không tuyên bố toàn bộ HTTP sạch. Online kiểm chọn nhánh → học craft.t1 → thấy preview trong app Quán → đổi cây ACK ngay/phí một lần → preview biến mất. Đã xem ảnh `craft-preview-full.png`. Dùng gpulock + `tools/qa/tal_integrate.sh`, iGPU Radeon 890M, tier1 lite/tier3 full, cổng10480–10482. Lượt đầu harness mắc selector trùng tên quán khi có hai tài khoản; đã sửa dùng heading và chạy lại cả hai quality. Lượt cuối shell Bash exit0 (`f-talent-browser-final.log`). Không đo/chứng nhận hiệu năng. Không chứng nhận nhập môn/story đầy đủ, phiên vai/nhóm hoặc thi đấu thật còn bị chặn. Các cổng QA đã đóng, khoá GPU của lượt này đã nhả.

`node --check` đủ 12 tệp JS/MJS thay đổi/thêm mới và `git diff --check` đạt.

**Còn 4 HIGH mở: số 2 nguyên trạng, số 3–5 mới sửa một phần.** Không lấy kết quả suite có fixture hoặc assertion 503 làm bằng chứng các tính năng đó đã chạy thật.
