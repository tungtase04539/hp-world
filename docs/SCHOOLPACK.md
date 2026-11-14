# Soạn gói trường schoolpack/1

Gói trường chứa dữ liệu và đường dẫn tham chiếu. Bản này chưa có runtime: SPRT1 sau phát hành NQ2011. Đăng ký vào chỉ mục chưa làm trường xuất hiện trong game. Pack NQ tham chiếu nguyên các bảng `content/nq/` và khuôn viên `js/nq/site.js`; không di chuyển hay sửa dữ liệu đó.

## Từ nhập liệu đến đăng ký

1. Thu thập đủ phiếu [NHAP_LIEU.md](../content/schoolpacks/_template/NHAP_LIEU.md), ảnh tự chụp, nguồn chữ và văn bản quyền logo có phạm vi. Không gửi dữ liệu cá nhân hoặc khuôn mặt trẻ vị thành niên. Ghi tác giả `by` và giấy phép `licence` cho từng phần tử `sources.photos`.
2. Tạo bản nháp từ gốc repo:

   ```sh
   node tools/schoolpack/scaffold.mjs --id thpt_mau --short mu --level THPT --name "Trường mẫu"
   ```

   Có thể thêm `--lm key` nếu đã có công trình thủ tục, hoặc `--root dir` cho thư mục làm việc riêng. `lmKey` mặc định là `null`. THPT có ba năm, THCS bốn năm; TH đang dành chỗ, chưa được đăng ký. Thư mục đã tồn tại bị từ chối; `--force` tạo lại toàn bộ thư mục từ khuôn và làm mất nội dung đã điền, nên chỉ dùng khi chủ động muốn tạo lại.
3. Điền các chỗ `TODO` trong JSON và phiếu nhập liệu, thay năm thành lập và mốc đầu lịch sử đồng bộ, đo `site.json`, bổ sung nguồn. Hình học phòng trong khuôn có bảng màu trung tính; phải thay mọi nhãn trước đăng ký. Bốn nhân vật là cô chủ nhiệm, thầy bộ môn, cô thư viện, bác bảo vệ, luôn `fictional: true`, không tên thật. `intake.json` là bảng theo dõi, không phải chứng nhận quyền.
4. Chạy kiểm tra bản nháp:

   ```sh
   node tools/schoolpack/validate.mjs thpt_mau
   node tools/schoolpack/validate.mjs --all --json
   ```

   Mã thoát 0 nghĩa là không có lỗi chặn; vẫn đọc các dòng có hậu tố `warn`. Mã 1 là lỗi dữ liệu, mã 2 là cách gọi sai. Bản nháp có thể còn `TODO`; khi đăng ký, mọi `TODO` trong chuỗi JSON, khóa JSON và Markdown đều bị chặn. Thư mục bắt đầu bằng `_` chỉ kiểm cú pháp JSON và NFC, luôn ở ngoài chỉ mục.
5. Đăng ký bản đã điền, không tạo lại tệp:

   ```sh
   node tools/schoolpack/scaffold.mjs --id thpt_mau --register
   ```

   Công cụ kiểm tra cả xung đột với các bản nháp khác trước khi ghi chỉ mục, sắp theo `id`, dùng JSON thụt hai dấu cách và một dòng kết thúc. Có thể tạo rồi xin đăng ký trong cùng lệnh với `--register`; khuôn còn `TODO` sẽ bị từ chối đăng ký và được giữ lại để điền.
6. Giao pipeline đồng phục **SPOUT** và việc **`SPS<short>`** cho trường mới. `SPS<short>` gồm gói dữ liệu, chữ, khuôn viên; đồng phục và ảnh kiểm tra đi theo công việc riêng. Các bước có phí do người điều phối khởi chạy. SPSCHEMA không tạo, tải, ghim hoặc phát hành tài sản.

## Cấu trúc và định danh

`pack.json` dùng schema `schoolpack/1`; `index.json` dùng `schoolpack.index/1`. Mọi nhãn có cả `{vi,en}`, mọi chữ ở NFC. `id` khớp `[a-z0-9_]{3,40}` và không bắt đầu bằng `_`; `short` khớp `[a-z]{2,6}`. Giữ chúng ổn định sau đăng ký. Màu dùng `#rrggbb`. Tài sản đồng phục có dạng `<short>_<key>_<sex>`, với `sex` là `male` hoặc `female`; đường dẫn dự kiến do `defaultsFor()` trả về nằm dưới `assets/n2/`.

Các trường mới dùng storage `hp3d.sp.<id>.<table>.v1`, sự kiện `hp3d:sp` cùng `detail.school = id`, cờ `?school=<id>` và `?schoolsync=1` mặc định tắt. Các tham số chung được phân biệt bằng trường; cờ legacy chiếm riêng tham số của mình. Cell dùng `<short>_`, giáo viên dùng `<short>_t`, QA dự kiến là `__hp.schools[id]`, API dự kiến `/v1/sp/<id>/board`. Đây là quy ước dữ liệu cho runtime tương lai.

Khối `legacy` chỉ dành cho NQ: tám khóa storage, sự kiện, cờ và tham số QA, cell, giáo viên, API, huy hiệu cùng bản chụp khuôn viên. Các hằng số kỹ thuật này được đối chiếu trực tiếp với mã NQ; không đưa tên cờ qua bộ lọc nội dung chat vì chúng có thể giống mã trao đổi. API `look` và `id` nằm trong `serverPlanned`, chưa được coi là API đã có. Không đổi alias hoặc chuyển khóa storage để hợp với quy ước trường mới.

Các chuỗi nội dung được chia theo khoảng trắng, tối đa 140 điểm mã mỗi đoạn, rồi qua `checkBoardText` với tên trường. Chỉ các lý do `school`, `flag`, `caps`, `address`, `flood` được chấp nhận cho chữ biên soạn. Mọi lý do khác chặn nội dung do pack sở hữu. Với bảng cũ dưới `content/nq/`, kết quả lọc chỉ là cảnh báo để không đổi phạm vi NQ trong đợt này. Cảnh báo không phải xác nhận nội dung đủ điều kiện phát hành.

Khuôn viên dùng mét, X hướng đông, Z hướng nam. Polygon đơn, ít nhất ba đỉnh, diện tích shoelace có dấu **S < 0** như NQ; vòng đóng ngầm hoặc lặp lại đỉnh đầu đều được. Cổng, cột cờ và bốn góc sân phải nằm trong biên với dung sai 0,5 m. Không đảo thứ tự đỉnh theo quy ước bản đồ khác. Bốn mẫu phòng là `hanh_lang`, `lop_hoc`, `truyen_thong`, `hoi_truong`. Bộ kiểm tra sao chép dữ liệu phòng, đổi tiền tố sang `nq_`, rồi gọi hợp đồng phòng hiện tại; không sửa tệp nguồn.

## Logo và nguồn

Không có quyền bằng văn bản thì giữ `logo: null` và bỏ vị trí logo trên đồng phục. Khuôn có thêm `permission: null` làm dấu chưa có hồ sơ; hồ sơ thật đặt tại `logo.permission`. Từng vị trí phải thuộc `permission.scope` hoặc `permission.extensions[].scope`; `elsewhere` luôn là `ask_owner`. Các vị trí hiện có: `shirt_sleeve_right`, `jacket_sleeve_right`, `shirt_chest_left`, `cap_front`. Quyền tay áo học sinh không tự bao gồm tay áo khoác.

Tệp gốc logo và hồ sơ quyền nằm ngoài repo. Nếu `logo.file` là `refs/<thư_mục>/<tệp>`, chạy `--refs <gốc_refs>` hoặc đặt `HPW_REFS` để kiểm SHA-256 tại `<gốc_refs>/<thư_mục>/<tệp>`. Thiếu gốc refs chỉ cảnh báo `logo_unverified`; có tệp sai hash là lỗi `logo_sha_mismatch`. `built.albedo512: null` cùng `built.planned` mô tả tài sản chưa dựng, không chứng minh đã có tài sản hoặc quyền phát hành. Không chép ảnh gốc hay văn bản cấp quyền vào repo.

## Riêng tư mặc định

Học sinh và cựu học sinh phải nhập họ tên cùng niên khóa; khách không có hai trường này. Tên dùng chữ tiếng Việt, khoảng trắng và dấu gạch nối, 2–50 điểm mã, ít nhất hai từ, chuẩn NFC và qua bộ lọc tên. Quy tắc dấu nháy đơn trong tên còn cần quyết định; khuôn hiện không cho phép. Niên khóa cách nhau đúng `gradeSpan`, không bắt đầu trước `founded`; các mốc hiện tại dùng năm Việt Nam và năm học chuyển từ tháng sáu. Nhãn trạng thái là “tự khai”, không xác minh, không yêu cầu giấy tờ.

| Trường dữ liệu | Mặc định | Ràng buộc |
| --- | --- | --- |
| `display.self` | `full` | Chính người chơi xem họ tên đầy đủ |
| `display.student` | `given` | Chỉ `given` hoặc `none` |
| `display.under18Account` | `given` | Chỉ `given` hoặc `none` |
| `display.alumni` | `full` | Hiện theo lựa chọn chia sẻ |
| `display.alumniOptOut` | `none` | Chỉ `given` hoặc `none`; NQ dùng `none` |
| `privacy.alumniShareDefault` | `true` | Phải là boolean |
| `privacy.alumniOptOutToggle` | `true` | Luôn có nút tắt chia sẻ |
| `privacy.storage` | `local` | Lưu tại thiết bị |
| `privacy.serverDefault` | `false` | Máy chủ mặc định tắt |
| `privacy.logs` | `false` | Không ghi họ tên vào nhật ký |
| `privacy.analytics` | `false` | Không gửi họ tên vào thống kê |

Đây là chính sách của pack. NQNAME đảm nhận hành vi nhập tên/niên khóa; SPRT1 nối pack sau phát hành NQ2011. Không suy từ bảng này rằng game đã đổi hành vi. Khi có runtime trực tuyến, tài khoản máy chủ biết dưới 18 tuổi vẫn phải hạ xuống tên gọi; QA, phản hồi và báo lỗi không được chứa họ tên.

## Các mức gói

| Mức | Nội dung cần có |
| --- | --- |
| L1 | Danh tính, bảng tên, đồng phục, logo nếu có quyền, đi vào tại công trình bản đồ hiện có; không thêm hình học. Cần SPRT1 và SPRT2 cùng tài sản đồng phục. |
| L2 | Thêm sân, trang trí, cột cờ, bảng, tường lưu bút, điểm ảnh và khuôn viên đo được. Công cụ xuất khuôn viên sẽ thuộc việc sau. |
| L3 | Thêm bốn phòng, giáo viên hư cấu, huy hiệu thăm trường; công trình trung thực cần mô-đun dựng thủ tục theo luật dự án. |

## QA cho từng trường mới

1. `node tools/schoolpack/validate.mjs <id>` trả 0.
2. Kiểm thử pack và NQ đều xanh: `node --test "tests/schoolpack/*.test.mjs"`; chạy tiếp `node --import ./tests/net/register.mjs --test "tests/nq/*.test.mjs"`. Hợp đồng chung phải duyệt từng pack đăng ký. Dùng glob tệp vì Node 24 không nhận thư mục trần.
3. Tắt pack thì không có request mô-đun hoặc bảng dữ liệu của nó.
4. Hai pack cùng tồn tại phải tách storage, sự kiện và HUD, qua fixture SPRT2.
5. Người khác chỉ thấy tên gọi học sinh; tắt chia sẻ cựu học sinh phải ẩn tên; trạng thái QA, nhật ký, phản hồi không có tên.
6. Chụp phóng to mọi canvas có bảng tên, bảng lưu niệm và bảng lời chúc để kiểm dấu tiếng Việt; font hỗ trợ tiếng Việt, không có chữ SVG.
7. Ảnh GPU TIER 1/2/3 tại cổng, sân và các phòng, có khóa GPU, ghi `__hp.tier`/`__hp.gpu`; giữ ngân sách hiệu năng.
8. Nếu thêm đồng phục, chạy `check_assets.mjs` cho full và lite tại SHA ghim; logo đọc được ở kích thước ít nhất 64 px trên albedo, dáng vải đạt.
9. Chạy `diag.mjs`, `waterbfs.mjs`, `tour.mjs`.
10. Đủ nguồn ảnh, không tên thương mại, tôn trọng đúng phạm vi logo.
11. Chủ dự án kiểm trên điện thoại iOS, mặc định dùng LITE.

Các mục QA runtime và GPU thuộc các việc tích hợp, không phải bằng chứng đã chạy trong hộp SPSCHEMA chỉ kiểm Node.
