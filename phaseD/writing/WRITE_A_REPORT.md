# WRITE-A · báo cáo biên tập · 26/10/2026

Nhánh `d-writing`, bản gốc `1c802b7f01b06099d0d2ede7f8bc57b80914f745`. Một gói commit WRITE-A; không push, không phát hành. Làm một mình, không tạo tác tử con, không mở trình duyệt/GPU và không dùng dịch vụ sinh tiếng nói.

## Kết quả

Đã rà các nguồn chữ trong phạm vi và sửa **1.278 chuỗi VI/EN** so với bản gốc (tính từng ngôn ngữ và bản hook trùng riêng). Chuỗi thay đổi dài nhất **173 ký tự Unicode**, dưới trần nội dung 280. Giữ nguyên khóa, ID, thứ tự dữ liệu, biến, nhánh hội thoại, điều kiện/đích/số lượng nhiệm vụ, phần thưởng và giá. Công cụ so sánh xác nhận code runtime ngoài literal không đổi.

| Nhóm | Kết quả rà và sửa |
|---|---|
| Truyện chương 1–6, 18 cảnh | Giữ câu đã tự nhiên ở chương 1–3; bớt lựa chọn giống báo tiến độ, sửa vài lời giảng giải. Chương 4–6 có lời mở, hồi tưởng, nhận ra và kết riêng; lựa chọn khớp đúng đồ vật. Đối chiếu `speakerId`: cô Mận/bác Trực chuyển lời bác Nghiêm, Yến xưng mình, Thảo xưng chị. |
| 19 truyện phụ | Viết riêng mô tả, lời mở/kết cho 18 truyện đang lặp; giữ truyện ra cầu vốn đã rõ và tự nhiên. Lời bước `goto` là ghé xem, không làm người chơi tưởng đã có cơ chế sửa biển/nhặt hoa mới. |
| Ngày / tuần / sự kiện | 30 lý do riêng cho việc ngày, giữ lựa chọn hỏi bàn tin/xem mẫu và dưới 8 phút; 8 tuyến tuần ghi rõ hai điểm đối chiếu; 6 ô cửa có ngữ cảnh riêng. Giữ nguyên lịch, vòng lặp, thời gian và cách hoàn thành. |
| Nghề | 24 hợp đồng cấp 1/5/10 có lý do theo nghề. Bỏ “hợp đồng hệ thống”, “được máy chủ xác nhận” khỏi lời cho người chơi; vẫn nói rõ đủ chặng và chờ xác nhận. |
| Thành tựu / danh hiệu / quà ghé phố | 30 thành tựu gắn tên chuyện, thay lời cảm ơn lặp bằng bước nhận danh hiệu rõ ràng. Tên, thưởng và vòng quà bảy ngày giữ nguyên; không thêm giục quay lại. |
| N4, nghề, giờ và thời tiết | Biên tập 49 cặp trong catalog thoại đang dùng, bao gồm câu nghề và xã giao. Giữ điều kiện giờ/thời tiết, chống lặp, tuổi và quyền dùng lóng. Không nhét lóng vào vai chưa có tuổi. Hook nghề cũ được đồng bộ VI/EN và manifest; hai bản EN học sinh lệch ý đã sửa. |
| NPC truyện / người bán | Sửa lời mời, lời kể nghề và đối thoại của các NPC cũ; không tự xưng ngon nhất, không thúc ép thử món. Sáu vai quán/cửa hàng/TTTM/cờ/câu cá/tập thể dục được rà trong catalog chung. Linh và nhập môn mới giữ nguyên. |
| Món ăn / đồ / xe | Rà tám mô tả món của Quán, sửa bốn câu còn cứng/quảng cáo; rà mô tả cá, tên đồ và xe. Nhiều đồ/xe chỉ có nhãn, không có mô tả trong schema: giữ nhãn và giá, không tự tạo trường chưa được UI dùng. |
| Địa danh / hộ chiếu | Viết gọn 27 cặp mô tả và 27 cặp ghi chú địa danh; bỏ siêu hạng, khẳng định tuyệt đối và lời rủ phóng xe. Giữ tên địa danh ở cả VI/EN. 14 dấu dùng ID/tên địa danh sẵn có, không có catalog lời riêng để viết thêm. Không bổ sung dữ kiện lịch sử chưa có nguồn. |
| Đời thường | Rà cà phê, cờ tướng, câu cá, thể dục, đá cầu, diều và chụp ảnh. Hai câu cà phê chọn ngẫu nhiên không còn đoán giờ/thời tiết; lời nghề có chi tiết và nhịp riêng. Giữ thông tin luật chơi rõ ràng. |
| Điện thoại / Hội | Danh bạ gọi “Người đã gặp”; nhãn tải lại thư rõ việc. Sửa ba lời nhắc Hội còn xa cách hoặc mô tả sai nguyên nhân lọc chữ. Lời người chơi và thư đã lưu trên máy chủ không phải dữ liệu nguồn để tự thay. Cuộc gọi hiện có chủ yếu là trạng thái kết nối, không có kịch bản riêng từng NPC; không bịa lời gọi hoặc đổi chức năng. |
| Thư / quà vận hành | Không có thư mặc định phát hành trong repo; nội dung thật do quản trị viên soạn. Giao bốn mẫu VI/EN theo tình huống ở MAIL_TEMPLATES, chưa tạo chiến dịch, chưa gửi thư/quà. |

## Hồ sơ duyệt

- `SAMPLES.md`: đúng 30 cặp trước → sau, có NPC/ngữ cảnh và hai ngôn ngữ; lấy trước từ Git, không dựng lại câu trước bằng trí nhớ.
- `VOICES.md`: 11 NPC chính, tuổi/nghề/xưng hô/thói quen nói. Sáu tuổi có dấu * là tuổi biên tập, chưa phải dữ liệu runtime.
- `MAIL_TEMPLATES.md`: bốn mẫu thư vận hành, cùng điều kiện dùng.

Các hồ sơ được lưu trong repo tại `phaseD/writing/` và chép cùng nội dung tới đúng thư mục bàn giao `C:/Users/Admin/hp-world-work/phaseD/writing/`.

## Kiểm tra

| Kiểm | Kết quả / bằng chứng |
|---|---|
| `node --check` | 11 tệp JS và công cụ QA/bộ sinh: đạt. |
| `tools/qa/dot3q_content.mjs` | Đạt: 143 nhiệm vụ, 14 bước nhập môn được kiểm nhưng không sửa, 48 hội thoại, 11 NPC, 14 dấu. |
| `tools/check_i18n.mjs` | Đạt: khóa, cặp ngôn ngữ, Unicode và biến. |
| `tools/qa/writing_content.mjs --base 1c802b7…` | Đạt: 1.278 chuỗi thay đổi; NFC/dấu/biến/trần 280; dữ liệu ngoài chữ và code runtime bất biến. `tutorial.json`, `quest3_solo_tutorial.js`, `i18n_dot3q.js`, toàn bộ đoạn Linh giữ nguyên. |
| Sinh hook N4 ở thư mục tạm | 40 bộ hội thoại và toàn bộ hook manifest khớp bản giao; không ghi lại model/preset trong worktree khi kiểm. Bộ sinh chỉ bổ sung nguồn chữ, không đổi cơ chế dựng nhân vật. |
| Nội dung và các phần liên quan | **86 pass / 0 fail**: truyện, chu kỳ, hợp đồng nhiệm vụ, N4, chọn thoại, điện thoại, hộ chiếu, đời thường, EN, Quán/nội thất. Log `write-a-content-final.log`. |
| Pages + wave7 | **79 pass / 1 skip / 0 fail** ở cả hai lượt hoàn chỉnh sau cài QA. Lượt đầu thiếu `esbuild`; đã `npm ci --ignore-scripts` tại `tools/qa`, không thay lockfile. Log `write-a-pages-wave7-final.log` và `write-a-pages-wave7-complete.log`. |
| Toàn bộ `tests/net` | Lượt đầu **435 pass / 2 fail / 1 skip**; lượt cuối **434 pass / 3 fail / 1 skip** trên 438 bài. Các lỗi và đối chiếu bên dưới; không ghi là toàn xanh. |

Các log và bản kê từng chuỗi `write-a-changes.json` nằm ở thư mục bàn giao ngoài worktree. Lệnh mạng dùng `--import ./tests/net/register.mjs`; Pages đặt `ESBUILD_WORKER_THREADS=0` trên Windows.

### Lỗi mạng được phân biệt

1. `roadprobe.test.mjs`: ngưỡng ≤2 µs trượt ở truy vấn hoặc ổ gà, tùy tải. Lượt cuối truy vấn 2,521 µs; bản gốc xuất độc lập bằng `git archive` cũng trượt, ổ gà 2,421 µs. Log `write-a-net-baseline.log` và `write-a-net-complete.log`.
2. `traffic16_sim.test.mjs`: 40 xe không tiến đủ 1 m trong hơn 150 giây; tái hiện cùng 40 xe trên bản gốc. Không sửa giao thông trong gói viết chữ.
3. `nametags.test.mjs`: kiểm heap dao động giữa các lượt, lượt toàn mạng cuối trượt 132,2 B/khung; lượt kiểm riêng bản giao đạt **7/7**, bản gốc cũng **7/7**. Có lưu cả lượt trượt kiểm lại, không bỏ log. Các nguồn giao thông/roadprobe/nametags/remote avatar và bài kiểm này không đổi so với Git gốc.

### Độ dài và khung hiển thị

Đã kiểm tĩnh chuỗi thay đổi, trần catalog, khóa/biến và quy tắc xuống dòng/cuộn của hộp thoại, sổ truyện, điện thoại và Hội. Nội dung mới dài nhất 173 ký tự; không đổi nhãn tên nổi hoặc CSS. Đây **không phải xác nhận bằng ảnh rằng mọi thiết bị đều không tràn**: theo yêu cầu không mở trình duyệt/GPU, phần kiểm thực tế font/cỡ chữ lớn/mobile giao C2-C soát cùng bản nhập môn d-tut sau gộp.

## Bàn giao

Đã cập nhật KNOWLEDGE §10, mục Giọng văn. Giữ nguyên phần audio đã thu và phụ đề tương ứng; hook N4 được sửa là chữ cho clip chưa thu, không gán file âm thanh khác nội dung. Không thay phần nhập môn mới của d-tut. Chủ dự án có thể duyệt trực tiếp 30 mẫu và bảng giọng trước khi C2-C soát bản gộp.
