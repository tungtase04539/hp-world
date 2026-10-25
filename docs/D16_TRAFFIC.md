# D16 — Giao thông

Xe đi bên phải, đọc hướng một chiều/làn/rẽ từ metadata OSM được sinh trong `mapdata.js`. Các đoạn đường cùng tên có thể có luật khác nhau; không suy rộng một thẻ thành cả phố. Vòng xuyến dùng hướng way OSM. Đường hai dải song song không còn tự biến thành một chiều khi thẻ OSM thiếu.

`traffic_rules.js` dùng chung cho mô phỏng và đèn. Online lấy đồng hồ máy chủ từ `weatherClock()` hiện có; không thêm gói tin. Solo lấy UTC máy, vì vậy hai máy solo có đồng hồ hệ điều hành lệch vẫn có thể lệch pha. Xe/NPC vẫn chạy ở client như trước, không cam kết cùng vị trí xe giữa các người chơi.

Pha 102 giây gồm 35 xanh +3 vàng +2 giải phóng mỗi trục, tiếp theo 20 giây người đi bộ +2 giải phóng. Không phải cấu hình thời gian thực đo tại từng nút Hải Phòng. Đèn thấp cho người đi bộ; nút không có bằng chứng đèn vẫn không tự mọc cột đèn.

Các nhánh dùng cùng quy ước trục đông–tây/bắc–nam; các nút trong ô thế giới 256 m phối hợp cùng mốc chu kỳ để các nhánh gần nhau không tự khóa dòng xe. Khóa ô lấy từ tọa độ, không từ TIER hoặc quần thể xe. Roadnet dựng cùng bán kính 1.600 m ở mọi TIER. Kiểm cao độ đầu cạnh cho phép đường dẫn cầu tuân đèn ở mặt đất, không gán đèn dưới cầu cho nhịp trên cao.

`traffic_control.js` lập chỉ mục cạnh/chiều tới vạch dừng roadnet lúc khởi tạo. Logic xa cập nhật 10 Hz; sát vạch kiểm tra mỗi bước. Theo xe có khoảng cách theo vận tốc và tốc độ khép khoảng cách, có chặn tiến quá đuôi xe. Quyền qua nút cho phép đoàn cùng hướng và hai luồng thẳng đối diện, chặn quỹ đạo xung đột; hàng chờ được đổi lối ra hợp lệ khi đứng lâu. Phục hồi không cấp quyền vượt đỏ hoặc xuyên xe. Xe máy có thể dịch trong làn hiện tại khi đủ khoảng trống.

`traffic_path.js` nối chính các làn bằng đường cong có tiếp tuyến chung, giữ khoảng cách ngang giữa hai xe đang bo cua. Bám đuôi/vạch dừng dùng chiều dài theo kiểu xe, kể cả van/tải. Thân xe được kiểm bằng hình chữ nhật có hướng trong lưới 8 m; ô của xe đổi ngay khi xe di chuyển, không chờ lần dựng lưới 10 Hz. Bước gây va chạm bị giữ lại, không cấp quyền xuyên nhau. Xe dừng không xoay ngang vì thao tác dồn hàng; vận tốc IDM dưới 0,05 m/s được chốt về 0.

Khi thao tác né ngang bị xe bên cạnh chặn trên phần giữa cạnh, thử riêng bước tiến với độ lệch/hướng thân hiện tại; chỉ nhận nếu kiểm OBB và xe đỗ đều an toàn. Không dùng nhánh này ở vùng bo nút, không bỏ vạch dừng hay khoảng bám. Điều này tránh hai xe máy đứng sát nhau khóa cả chuyển động dọc chỉ vì cùng muốn né ngang.

Mỗi nút giữ riêng bản ghi quỹ đạo đã cấp; xe tới nút kế tiếp không ghi đè bản ghi cần để nhả nút trước. Cùng tuyến cong nhẹ (cos >0,95) vẫn cho đoàn cùng hướng đi cùng lượt, không tuần tự hóa từng xe; đối diện chỉ đi cùng khi gần như thẳng (cos >0,995). Chống đói lượt phải đồng thời cấp quyền ưu tiên cho nhánh được chọn, không để luật nhường bên phải khóa ngược lại nó. Phát hiện kẹt dựa trên tiến đủ 1 m tích lũy, không dựa trên một khung hình; sau 145 s không tiến thì chỉ thu hồi ngoài vành 130 m, ngoài frustum với biên bảo thủ 5 m, hoặc sau footprint che kín. Góc nhìn phục hồi lấy từ camera đang render, kể cả photo/aerial. Xe có mục tiêu đi ra khỏi bong bóng để tránh chạy vòng về nút đông mãi.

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
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/net/*.test.mjs
```

`d16_all.sh` cần chạy dưới gpulock; gói gồm đo/diag/ảnh/tour, stress trình duyệt và ảnh cận đèn, chỉ dùng 9911/9912, 9915/9916 (post-check riêng 9913/9914), và dọn server/Chrome sau kiểm. Baseline ghim commit `04077109f1f14805dff167d5a62f2b530663839a`, dùng chung asset đã hydrate từ ASSETS_SHA, không sửa nhánh. `traffic_review/index.html` là tờ xem nhanh chuỗi ảnh 3 nút có đèn, 1 vòng xuyến, 1 phố một chiều; `observations.json` lưu pha thực và phép so hai trang nhận cùng đồng hồ authority.

Bài stress 10 phút kiểm chiều, bỏ ghost, dòng xe mỗi phút, thân xe ở cả nút giao và tiến 1 m tích lũy trong 150 s. Fixture dùng camera thật để kiểm đường phục hồi ngoài khung nhìn; không giả xe mới sinh đã chờ từ thời điểm 0. Chưa suy rộng một lượt/seed thành bảo đảm mọi nút và mật độ. Đo CPU traffic (`stats.ms`, EMA) không phải GPU timer hay tổng thời gian render; máy đang chạy nhiều tác vụ nên C2 cần đo lại yên máy. Số đo và kết quả cuối ở `C:/Users/Admin/hp-world-work/phaseD/TRAFFIC_REPORT.md`.
