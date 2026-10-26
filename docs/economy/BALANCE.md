# Mô phỏng D1 — 21 ngày

Sinh lại: `node tools/economy_sim.mjs`. Tiền là đơn vị trong game. Ngày tính theo thời gian thực Việt Nam.

| Nhịp | Phút nghề/ngày | Bộ đầu (giờ nghề) | Thường | Khá | VIP | Đại gia | Tiền còn ngày 21 | Nguồn / tiêu 21 ngày |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Ít | 30 | 2.50 | 3 | 13 | >21 | >21 | 1.064.500 | 2.364.500 / 1.300.000 |
| Vừa | 120 | 2.67 | 1 | 4 | 7 | 20 | 592.500 | 10.572.500 / 9.980.000 |
| Chăm | 240 | 2.83 | 1 | 3 | 5 | 12 | 9.683.728 | 21.931.728 / 12.248.000 |

Xe tính theo một lộ trình mua/nâng liên tiếp; bộ đầu là khả năng mua theo nhánh tiết kiệm riêng, chưa tiêu xe/quay. Không cộng hai lộ trình vào cùng số dư. Khởi điểm 150000, giá bộ đầu 600000.

Giả định hợp đồng shipper 10 phút, chi phí 1.000, XP và mức lương đọc trực tiếp Đợt 3; có giảm lương sau 150/240 phút. Không tự thưởng tiền nhiệm vụ ngày/tuần: dữ liệu hiện chỉ có XP (1500 / 6000 tiền trung bình). Tiền nhiệm vụ sẽ tự được tính khi nội dung cập nhật. Không giả định mở thêm nghề.

Lượt quay trả phí là lựa chọn sau mua/nâng xe: ít 0, vừa 1, chăm 3 mỗi ngày nếu đủ tiền; hoàn trùng thường 6.000. Lượt miễn phí sau hai ngày giả định trùng thường. Đồ mới không sinh tiền, nên đây hơi thiên về nguồn cao cho tài khoản mới. Hiếm trùng trả 18.000 làm nguồn cao hơn; kiểm toán base RNG và bảo hiểm nằm trong economy.test.js.

Nguồn = khởi điểm + lương ròng + nhiệm vụ tiền + hoàn miễn phí. Tiêu = mua/nâng + phí quay trừ hoàn; chi phí nghề đã trừ trước lương ròng, không tính hai lần. Có thể đối soát `source - sink = wallet` từng hàng.

Không có giao dịch người chơi, không đổi tiền thật, giá cố định và chỉ đồ trang trí: không có thị trường để giá tăng theo cung tiền. Số dư vẫn tăng nếu không tiêu, đặc biệt sau tầng cuối; KHÔNG tuyên bố nguồn/tiêu bằng nhau hay dùng mô phỏng làm bằng chứng kinh tế thật không lạm phát. Theo dõi economy_daily theo tuần, tổng nguồn/tiêu và phân vị số dư; thay giá bằng catalog version mới, không sửa quyền sở hữu/sổ cái cũ. Biểu đồ SVG dưới đây chỉ phản ánh các giả định đã nêu.

![Số dư qua 21 ngày](balance.svg)
