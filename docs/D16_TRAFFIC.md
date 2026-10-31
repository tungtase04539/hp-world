# D16 — Giao thông

Xe đi bên phải, đọc hướng một chiều/làn/rẽ từ metadata OSM được sinh trong `mapdata.js`. Các đoạn đường cùng tên có thể có luật khác nhau; không suy rộng một thẻ thành cả phố. Vòng xuyến dùng hướng way OSM. Đường hai dải song song không còn tự biến thành một chiều khi thẻ OSM thiếu.

`traffic_rules.js` dùng chung cho mô phỏng và đèn. Online lấy đồng hồ máy chủ từ `weatherClock()` hiện có; không thêm gói tin. Solo lấy UTC máy, vì vậy hai máy solo có đồng hồ hệ điều hành lệch vẫn có thể lệch pha. Xe/NPC vẫn chạy ở client như trước, không cam kết cùng vị trí xe giữa các người chơi.

Kế hoạch D17 được dựng một lần theo các nhánh vào, góc đường và số làn, với chu kỳ tự nhiên 60/72/84 giây (ba pha dùng 72 giây). Mỗi lần đổi hướng luôn có 3 giây vàng và 2 giây đỏ toàn phần; đỏ mỗi hướng không quá 55 giây. Đây là mục tiêu mô phỏng đô thị, không phải thời gian thực đo tại từng nút. Hai đầu xe trên cùng cột dùng chung một trạng thái; đếm ngược hai chữ số có cả vàng. Người đi bộ có hộp hai ô riêng quay ngang qua vạch; nút một pha dành đủ 12 giây đi bộ.

Các nhánh đối diện được ghép theo góc hình học, không theo trục la bàn. Hành lang đường cùng tên chỉ nối các nút có cùng chu kỳ tự nhiên, chọn offset tối ưu chiều yếu hơn với sàn 25%; không có nghiệm thì giữ hash offset. Kế hoạch không phụ thuộc TIER hay quần thể xe. Roadnet dựng cùng bán kính 1.600 m ở mọi TIER. Kiểm cao độ đầu cạnh cho phép đường dẫn cầu tuân đèn ở mặt đất, không gán đèn dưới cầu cho nhịp trên cao. Các hộp cùng tầng chồng lấn dùng chung kế hoạch và quyền; connector ngắn không tạo thêm vạch dừng. Đèn render cập nhật tối đa mỗi 250 ms và đúng boundary đổi pha.

`traffic_control.js` lập chỉ mục cạnh/chiều tới vạch dừng roadnet lúc khởi tạo. Logic xa cập nhật 10 Hz; sát vạch kiểm tra mỗi bước. Theo xe có khoảng cách theo vận tốc và tốc độ khép khoảng cách, có chặn tiến quá đuôi xe. Quyền qua nút cho phép đoàn cùng hướng và hai luồng thẳng đối diện, chặn quỹ đạo xung đột; hàng chờ được đổi lối ra hợp lệ khi đứng lâu. Phục hồi không cấp quyền vượt đỏ hoặc xuyên xe. Xe máy có thể dịch trong làn hiện tại khi đủ khoảng trống.

`traffic_path.js` nối chính các làn bằng đường cong có tiếp tuyến chung, giữ khoảng cách ngang giữa hai xe đang bo cua. Bám đuôi/vạch dừng dùng chiều dài theo kiểu xe, kể cả van/tải. Thân xe được kiểm bằng hình chữ nhật có hướng trong lưới 8 m; ô của xe đổi ngay khi xe di chuyển, không chờ lần dựng lưới 10 Hz. Bước gây va chạm bị giữ lại, không cấp quyền xuyên nhau. Xe dừng không xoay ngang vì thao tác dồn hàng; vận tốc IDM dưới 0,05 m/s được chốt về 0.

Khi thao tác né ngang bị xe bên cạnh chặn, thử riêng bước tiến với độ lệch/hướng thân hiện tại, kể cả trong vùng bo cùng cạnh; chỉ nhận nếu kiểm OBB và xe đỗ đều an toàn. Độ lệch ngang được giữ qua lần đổi cạnh, xe rẽ khác đường nhường trước vùng cua. Không bỏ vạch dừng hay khoảng bám.

Mỗi nút giữ riêng bản ghi quỹ đạo đã cấp tới khi xe thoát vật lý. Swept paths từng làn và mọi cặp chuyển động được dựng lúc khởi tạo, margin 2 m; connector dùng envelope bảo thủ của các continuation, chưa chốt một route xuyên hộp. Cùng nhánh chỉ chia sẻ nếu thứ tự ngang không đảo và slot thoát không hội tụ; vẫn chịu bám đuôi/OBB. Quyền vào chỉ cấp khi làn thoát đủ quãng giải phóng, cả thân xe và 1,5 m, sau khi trừ pending theo làn, kể cả chủ quyền đang ở connector. Cạnh ngắn cần có một continuation đủ sức chứa; chưa giữ reservation cho chính continuation sẽ được chọn. Nút không đèn bầu tập đầu làn không xung đột ở 10 Hz, bỏ xe đang bị giữ hoặc vừa rollback trong hai giây; merge đổi lượt giữa hai nhánh sẵn sàng. Nút có đèn không dùng ngoại lệ chống đói này.

Phát hiện kẹt dựa trên tiến đủ 1 m tích lũy. Wait-for DFS ở 1 Hz xét đầu hàng đứng >15 giây, thử replan hợp lệ trước vạch, sau đó nhả một chủ quyền còn trước vạch theo stationary/audioId; chưa có grantAt để xác định chủ quyền trẻ nhất chính xác. Replan không đổi quỹ đạo giữa cua và phải được nhận quyền lại. Recovery cũ sau 145 giây vẫn chỉ thu hồi ngoài frustum với biên bảo thủ 5 m hoặc sau footprint che kín, và chờ ít nhất 60 giây sau hành động breaker. Camera phục hồi là camera đang render, kể cả photo/aerial. Chủ dự án đã duyệt `VEH_DENSITY=0.5` cho xe máy/ô tô; không giảm thêm và không dùng xuyên xe để thoát kẹt. Chỉ phần kinematic bù raw dt tối đa hai bước 50 ms ở TIER3; tier khác giữ clamp 50 ms. Hash/prepare/refill và ghi instance không bị lặp theo bước con.

R3A **chưa đạt nghiệm thu ùn dài**. Kết quả cuối ở báo cáo ngoài repo `phaseD/traffic/TRAFFIC-R3A_REPORT.md`; số liệu và ảnh ở `traffic-r3a-out/`. Các ngưỡng dài hạn giữ nguyên. Chạy `node --import ./tests/net/register.mjs --test tests/net/traffic_jam_metrics.test.mjs` cho ba cụm ×15 phút. Bộ test đếm cả xe đã bị recovery, giữ ngưỡng đứng lâu 60 s; số xe còn đứng ở cuối lượt không đủ để kết luận hết kẹt. R3A vẫn thu thập Chrome/FPS theo kế hoạch R3 để chẩn đoán; kết quả ảnh không thay thế cổng CPU. Báo cáo R2B cũ ở `phaseD/traffic/TRAFFIC-LOGIC-R2B_REPORT.md`.

Người traffic legacy sang đúng vị trí zebra, đợi pha đi bộ còn đủ thời gian hoặc khoảng trống an toàn ở nút không đèn. N4 giữ cổng QA và vòng hoạt động vỉa hè hiện có, không tự tăng người đi bộ. Không có loại xe buýt chạy trong fleet hiện tại; D16 không dựng lịch/trạm giả cho các xe van hoặc xe buýt trang trí.

## Sinh dữ liệu

Tại `tools/`, với các snapshot OSM của dự án:

```sh
node process_osm.mjs --traffic-only
```

Chế độ này xác minh số lượng/cấp/thứ tự đường rồi chỉ làm giàu metadata cho hình học đã duyệt. Không sửa tay `mapdata.js`. Full generator vẫn hỗ trợ xuất metadata và tính lại đường; không dùng nó cho thay đổi chỉ về luật nếu chưa kiểm tra thay đổi mặt cắt từ dữ liệu Overture cục bộ. `node tools/traffic_audit.mjs` sinh bảng các đoạn một chiều và nghi vấn kèm OSM way ID.

## Kiểm và giới hạn nghiệm thu

```sh
node --test tests/traffic16.test.mjs
node --import ./tests/net/register.mjs --test tests/net/traffic16_sim.test.mjs
node --import ./tests/net/register.mjs --test tests/net/traffic16_review.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/net/*.test.mjs
```

`d16_all.sh` cần chạy dưới gpulock; gói gồm đo/diag/ảnh/tour, stress trình duyệt và ảnh cận đèn, chỉ dùng 9911/9912, 9915/9916 (post-check riêng 9913/9914), và dọn server/Chrome sau kiểm. Baseline ghim commit `04077109f1f14805dff167d5a62f2b530663839a`, dùng chung asset đã hydrate từ ASSETS_SHA, không sửa nhánh. `traffic_review/index.html` là tờ xem nhanh chuỗi ảnh 3 nút có đèn, 1 vòng xuyến, 1 phố một chiều; `observations.json` lưu pha thực và phép so hai trang nhận cùng đồng hồ authority.

Bài stress 10 phút hiện kiểm chiều, bỏ ghost, dòng xe mỗi phút, thân xe ở cả nút giao và tiến 1 m tích lũy trong 60 s, kể cả xe đã rời mô phỏng. Fixture dùng camera thật để kiểm đường phục hồi ngoài khung nhìn; không giả xe mới sinh đã chờ từ thời điểm 0. Chưa suy rộng một lượt/seed thành bảo đảm mọi nút và mật độ. Đo CPU traffic (`stats.ms`, EMA) không phải GPU timer hay tổng thời gian render; R3A bổ sung vòng CPU riêng và A/B Chrome. Báo cáo cuối R3A ở `C:/Users/Admin/hp-world-work/phaseD/traffic/TRAFFIC-R3A_REPORT.md`; báo cáo D16 lịch sử ở `C:/Users/Admin/hp-world-work/phaseD/TRAFFIC_REPORT.md`.

Sửa sau soát F-D16: người đi thẳng qua miệng phố ở nút T/ngã tư kiểm pha hoặc khoảng trống, đăng ký vùng qua đường tới khi ra khỏi lòng phố. Xe ở làn không có lối ra thử làn hợp lệ khác, chuyển ngang chậm có kiểm thân và dừng trước đoạn bo nếu làn đích chưa trống. Nếu không còn hướng ra hợp pháp thì chờ; không xóa xe vì lập tuyến thất bại. Thu hồi xe kẹt chỉ khi ngoài frustum camera thực hoặc bị footprint che, không dùng riêng khoảng cách 130 m. Bộ hồi quy kiểm cả hai vị trí vỉa, chuyển làn bị chặn, hết hướng ra và camera nhìn xe xa.

Kết quả F-D16 (25/10/2026, không GPU): luật 18/18; hồi quy mới 8/8; Pages + wave7 79 đạt/1 bỏ qua/0 lỗi; waterbfs 5/5. Net chạy tuần tự 424/426: roadprobe vượt ngân sách truy vấn (2,809 µs; chạy riêng lại 2,490 µs so với trần 2 µs), và stress 10 phút còn 40 xe không tiến 1 m trong hơn 150 s. Stress vẫn có dòng xe mọi phút (1.875–8.882 lượt tiến), 48.146 lượt tiến tổng, 72.209 mẫu dừng đỏ; kiểm cuối sai chiều/sai phía/ngoài đường/chồng thân/va xe đỗ đều 0. Không giảm assertion để làm xanh bộ kiểm. Việc giữ xe nhìn thấy sau khi bỏ thu hồi theo khoảng cách khiến ùn dài không còn được che bằng xóa xe; **chưa đạt yêu cầu hết kẹt**, cần xử lý đường thoát/quyền qua nút, không khôi phục xóa xe trong hình để vượt test. Chưa có phép đo khung hình mới, diag/tour/video mới hoặc nghiệm thu CPU. Log ngoài Git: `phaseD/traffic_review/fix-{rules,net-serial,pages,roadprobe}.log`; kết quả soát ở `phaseD/REVIEW_D16-traffic.md` mục Đã sửa.
