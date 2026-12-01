# G13STORY1 — Năm điều kiện truyện theo tiến độ người chơi
BASE `d3c5d36784496212f403b83d2b726b9516199765`, mã đã kiểm `7de66a4a77b4f54fec47bbdfcc91252ddf555929`, `V2_DEFAULT=false`.
Ch0 cho cả sáu xuất thân thuê đúng một phòng, miễn ba ngày chơi đầu, thu 15.000 đồng ngày thứ tư. Ch1 chỉ nhận ca hoàn tất khác nhóm ca đầu. Bản lưu cũ giữ hội thoại khi đối chiếu lại.
Ch2 có lời mời VI/EN cho xe sẵn có và Đội xe. Online mua một lần ở cấp vận tải 10. Solo đã có giấy phép mua được, người xin lần đầu bị I1 đòi bậc Chủ. Người chỉ sở hữu ba gác vẫn kẹt vì ca xe tải dùng xe G5 cấp.
Ch5 giữ NPC ưu tiên khi đổi người. Shop4 kiểm quyền quán, chỗ, lịch và 259/260 điểm, chỉ ghi một hợp đồng. Hồ sơ solo có ID riêng còn bị Shop4 đọc điểm từ `npc80:solo`.
Ch6.s05 thiếu xác nhận G15 cho `dem_nhac`. Solo và online giữ vùng đóng ở cả hai giá trị cờ. Save lịch sử qua lễ hội nhận thưởng một lần. Q9 giữ quyết định mở biển cho chủ dự án.
Kiểm bắt buộc 222/222 ở 16/16 lượt. Selector chạy trong lúc sửa, 767/2.069 tệp, 8.574 đạt, 39 lỗi, 30 bỏ qua. Sáu tệp lỗi đã đạt khi kiểm lại. Xem `jobs-out/G13STORY1/selector-result.json`, `chapter-matrix.md`, `chapter-receipts.json` (94 biên nhận) và `final-runs.json` cùng thư mục.
## Test oracles updated
`tests/v2/g18_convert.test.mjs:36` trước `step.kind==='own'`, sau `step.kind==='own' && !['rented_room','shop_helper'].includes(step.fact.what)`, theo `G13b_REPORT.md:145,152` và GDD §3.2 dòng 100, §9.3 dòng 352, §14 dòng 556.
STATUS: NO-GO: Ch2 vướng giấy phép đầu ở solo và ca xe G5 cấp, Ch5 lệch hồ sơ solo, Ch6 thiếu xác nhận lễ hội và quyền vùng thực.
