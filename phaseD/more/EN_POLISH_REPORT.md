# EN polish — 25/10/2026

## Thuật ngữ dùng thống nhất

| Tiếng Việt / tên hiển thị | Chú thích EN ở lần giới thiệu | Quy tắc |
|---|---|---|
| Phố Cảng | tên game, giữ nguyên | Không viết `Pho Cang` hoặc tự đổi thành `Port Town`. |
| Hải Phòng | a port city in northern Vietnam | Giữ dấu trong cả EN. |
| Nhà hát lớn Hải Phòng / Nhà hát lớn | Opera House | Tên trên nhãn địa danh giữ nguyên tiếng Việt. |
| Quán hoa | flower kiosks | Không thay tên bằng `Flower Kiosks`. |
| Chợ Sắt | Iron Market | Không viết `Sat Market`. |
| Hồ Tam Bạc | lake | Không viết `Tam Bac Lake`. |
| sông Cấm | Cấm River | Giữ `sông Cấm` khi đứng riêng. |
| cầu Hoàng Văn Thụ | bridge | Giữ tên công trình và dấu. |
| Đền Nghè | temple | Giữ tên công trình và dấu. |
| bánh đa cua | crab noodle soup | Giữ tên món ăn tiếng Việt. |
| solo / online | solo play / online play | Tiến độ solo nằm trên thiết bị; không tự chuyển sang tài khoản. |
| Cẩm nang / sổ tay nhiệm vụ | Guide / notebook | Nút điện thoại, trang hướng dẫn và nhiệm vụ dùng từ nhất quán. |

Các tên địa danh còn lại trong `LANDMARKS` giữ chính xác chuỗi tiếng Việt có dấu ở cả hai ngôn ngữ. Phần diễn giải EN nằm trong bài giới thiệu, hội thoại hoặc mô tả địa danh, tránh kéo dài nhãn nổi 3D.

## Sửa đổi

- Màn đầu, cẩm nang, lời NPC, nhiệm vụ và thông báo chính: sửa cách viết bỏ dấu của tên địa danh; viết lại câu mở đầu, chỉ dẫn địa danh và món ăn để đọc tự nhiên hơn. Giữ nguyên `{N}`, `{F}` và các biến chèn.
- Điện thoại: bổ sung EN cho Danh bạ, cuộc gọi, hướng dẫn đường, danh sách nhiệm vụ, hộ chiếu và trạng thái tính năng; sửa điều kiện nhận diện xe ôm để không phụ thuộc tên EN.
- Địa danh: đồng bộ 27 nhãn EN theo tên tiếng Việt có dấu. Chú thích EN ở phần giới thiệu thay vì nhãn 3D, vì nhãn có giới hạn chiều rộng.
- Bản pháp lý solo (`js/solo_content.js`): rà soát cặp VI/EN về tuổi 16+, dữ liệu tại máy, cache, liên hệ; không đổi nội dung pháp lý. Từ điển `js/demo_content_online.js` được chuẩn hóa tên game.
- Kiểm khóa: `tools/check_i18n.mjs` báo 0 khóa thiếu, 0 cặp giá trị rỗng, 0 sai placeholder và 0 Unicode hỏng trong phạm vi công cụ. Các cặp đặt trực tiếp trong app vẫn cần kiểm thủ công khi thêm tính năng mới.

## Kiểm thử

- `node --check` 20 tệp JS/MJS thay đổi: đạt.
- `node tools/check_i18n.mjs`: đạt.
- `node --test tests/en_polish.test.mjs tests/net/tutorial3_practice_hint.test.mjs`: 5/5 đạt.
- `node --test --test-concurrency=1 tests/wave7_*.test.mjs`: 42 đạt, 1 bỏ qua do thiếu `audit/facade_fp.json` trong sparse checkout.
- `node --test --test-concurrency=1 tests/net/*.test.mjs`: 340 đạt, 27 trượt. Nhiều test không import được gói `three` trong worktree; các lỗi còn lại gồm ngưỡng thời gian roadprobe 3,249 µs > 2 µs khi máy chạy nhiều việc, `window is not defined` và bài âm thanh/xe. Bài T11 liên quan sửa thuật ngữ đã được cập nhật và đạt khi chạy riêng.
- `tests/pages` đã thử hai lần nhưng không in kết quả sau vài phút trên máy đang tải nặng; đã dừng tiến trình test riêng. Không dùng trình duyệt/GPU theo yêu cầu. `npm test` máy chủ không chạy vì gói này không phải SO-9.

## Giới hạn

Không có phép đo hình ảnh thực tế, nên chưa xác nhận mọi nhãn EN trên điện thoại ở kích thước hẹp. Bộ kiểm tự động mới khoá các tên phổ biến và từ điển chính; các cặp `tr(vi,en)` nằm rải rác vẫn cần tiếp tục soát khi tích hợp các gói mới.
