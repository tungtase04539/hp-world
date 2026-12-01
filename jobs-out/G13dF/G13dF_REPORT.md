# G13dF — sửa chữ Sổ Hải Phòng, vòng cuối

Đã sửa 176/194 body bằng tiếng Việt và tiếng Anh: bỏ câu lặp/câu kết mẫu, dùng vật cụ thể, thao tác nhỏ và giọng kể gần gũi. Ví dụ: góc bìa kẹp sách ở cc03, nút quai túi ở cc34, mắt lưới dúm ở cc28, riêu còn nguyên tảng ở mon01, mặt số và vết xước của r03. Công trình giữ câu sự kiện, phần sau là cách nhìn hoặc tình huống đi phố, không thêm năm tháng, kiến trúc hay lịch sử chưa có nguồn. Cá giữ các nét nhận dạng gốc, không thêm tập tính mới.

Commit nội dung/test/ghi chú: `149835b` — `Sửa G13dF: bỏ câu lặp, làm ấm giọng Sổ Hải Phòng`. Báo cáo được chốt bằng commit tiếp theo trong cùng lượt.

## Phạm vi và đầu vào

- Chỉ đổi bảy JSON trong `content/v2/so/`, `tests/v2/content_so.test.mjs`, thêm mục `## G13dF` ở cuối `KNOWLEDGE.md` và báo cáo này. Không đổi game, converter, assets, phụ thuộc hoặc cấu hình; không push/deploy.
- Hộp cung cấp snapshot `1f11ddd80d4db51464e074099f738d7cd87e1242` trên `main`, không có object `2804a67d` hay nhánh `rv/G13d`. Đối chiếu bảo toàn dùng đúng snapshot đầu vào trong hộp; không tuyên bố đã xác minh lịch sử host.
- Đã đọc `CLAUDE.md`, mục G13d của `KNOWLEDGE.md` và `docs/TU_LONG_GIOI_TRE.md`, nhất là quy tắc vai/tuổi và phần “Kết hợp giọng Hải Phòng”. `C:/Users/Admin/hp-world-work/ai33/GIONG_HAI_PHONG.md` không được cung cấp; tìm bản sao trong các thư mục làm việc/đính kèm không thấy. Áp dụng phần tóm tắt có dẫn nguồn trong tài liệu repo: câu gọn, thân thiện, giúp việc cụ thể, trợ từ thưa; không ép tiếng lóng hoặc pha n/l. Không coi đây là lượt người địa phương nghe duyệt.

## Số liệu cuối

Ký tự VI đếm đúng công thức gốc: tổng Unicode code point của mọi giá trị khóa `vi` trong `entries`, gồm cả title, facts và tellLine, không đếm lặp voice export.

| Trang | Số mục | Body đổi VI/EN | VI trước | VI sau |
|---|---:|---:|---:|---:|
| chuyen_cu | 60 | 60 | 30.483 | 30.404 |
| cong_trinh | 40 | 40 | 15.385 | 15.741 |
| am_thuc | 30 | 30 | 19.615 | 20.243 |
| ca | 16 | 10 | 2.361 | 2.914 |
| dieu | 18 | 6 | 2.966 | 3.314 |
| do_hiem | 30 | 30 | 6.424 | 7.242 |
| Tổng | 194 | 176 | 77.234 | **79.858** |

Câu được tách theo `. ! ? …`, chuẩn NFC, chữ thường, khoảng trắng và dấu ngoặc kép ở rìa. Đếm lặp theo từng ngôn ngữ, gộp đủ sáu trang.

| Chỉ tiêu | Trước | Sau |
|---|---:|---:|
| Câu body VI | 653 | 732 |
| Nhóm câu VI lặp | 26 | **0** |
| Lượt câu VI thuộc nhóm lặp | 179 (27,4%) | **0** |
| Số lần tối đa một câu VI xuất hiện | 48 | **1** |
| Nhóm câu EN lặp | 27 | **1** |
| Số lần tối đa một câu EN xuất hiện | 48 | **2** |
| Disclaimer cũ trong body chuyện, mỗi ngôn ngữ | 48 | **0** |

Câu EN còn lặp đúng hai lần là sự kiện “Bính Bridge crosses the Cấm River”, ở cc25 và ct22; giữ đúng sự kiện gốc, trong ngưỡng yêu cầu. Cả 176 body thay đổi đều giữ giới hạn chiều dài schema; mọi mục có câu lặp đầu vào đã được sửa.

## Hư cấu và bảo toàn

Base đã có `fiction: true`, vì vậy giữ nguyên tên cờ, không thêm `fictional`. 48 mục `ke` có cờ; 12 mục `su` không có cờ. Một mô tả tại `_schema.json` giải thích đây là chuyện do dự án tưởng tượng để UI/G0 dùng cho chú thích chung. Schema dùng điều kiện `if/then/else`: `ke` phải có fiction=true, teller, tellLine, facts rỗng; `su` phải có facts và không được mang fiction. Chú thích UI chưa được dựng trong lượt text-only này.

Audit so snapshot xác nhận **mọi trường entry ngoài body nguyên vẹn ở cả 194 mục**: ID, tên, khu, số lượng/thứ tự, unlock, người kể/người bán/người dạy, guideFact, 76 facts và certainty, legacy mappings, các thông số cá/diều. Tập cá hiếm giữ `ca06`, `ca08`, `ca11`, `ca15`. Câu facts VI vẫn hiện nguyên văn trong body; phần sự kiện EN đầu mục được giữ từ bản gốc.

48 tellLine nguyên vẹn, tổng **159,7 giây**, cùng speaker/voiceRole/emotion/ctx/nl_intentional. Voice export không cần sinh lại vì không đổi tellLine; đối chiếu đúng một bản ghi cho mỗi câu và giữ nguyên byte. SHA-256 `_voice_G13d.json`: `56fecb666500e959a604490b604a8f002025b665ca14f1b6674649f38ee296e5`.

## Kiểm chứng

- Node `v24.21.0`; chạy đúng `node --test tests/v2/*.test.mjs`: **10/10 đạt, 0 trượt, 0 skip**. Baseline cùng lệnh: 7/7.
- Thêm ba test: câu body không quá 2 lần ở cả VI/EN; không có câu kết mẫu cũ (quét toàn body để không che bằng cách nối câu); khai báo hư cấu/schema nhất quán, kèm các trường hợp dữ liệu sai. Cả ba đều trượt đúng trên bản sao JSON/schema gốc, đạt trên bản sửa.
- Bổ sung assertion 60–80k ký tự VI, 48 tellLine và sàn **1597 phần mười giây**, cùng tập bốn cá hiếm. Không hạ giới hạn schema hoặc ngưỡng có sẵn.
- Các kiểm tra cũ tiếp tục đạt: UTF-8/NFC/LF, JSON hai khoảng trắng, schema, IDs/counts, facts, references, voice export, bản Anh và bộ lọc tên hãng cho nội dung Sổ. Không có chữ số/tiền/XP, emoji, placeholder mới trong body. `git diff --check` sạch.
- Rà cuối bớt mô-típ bản đồ/ghi Sổ ở công trình; giữ nhịp tự nhiên qua đồ vật và cảnh riêng, không chỉ thay từ để né test câu lặp. Các field phụ ngoài body giữ nguyên theo phạm vi bảo toàn.

Sổ Đỏ ca01–ca16 và lỗi brand-grep toàn repo kế thừa ngoài phạm vi; không sửa hoặc chạy lại toàn bộ brand-grep. Không cần chạy game/đo hiệu năng cho vòng chữ này.

## Bằng chứng

Lưu dần ở `/work/evidence/G13dF/`: JSON/test gốc `base-*`; `base-v2-tests.log`; `base-new-checks.log` và `base-regression.py`; `final-v2-tests.log`; `final-audit.json`/`final-audit.log` cùng `audit.py`; bảng câu `base-sentence-audit-{vi,en}.json` và `final-sentence-audit-{vi,en}.json`; bản thảo VI/EN theo ID và script áp dụng. `final-audit.json` ghi đủ ID đã sửa, số câu/ký tự, kiểm bảo toàn và hash voice. Bằng chứng thuộc gói evidence của hộp, không đưa mã phụ trợ vào repo.

STATUS: GO
