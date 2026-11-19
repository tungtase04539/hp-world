# Kế hoạch dựng từ 32 cảnh rời (`shots.json`) — phương án PHỤ

Sản phẩm chính là phim 30 giây 3:4 (`film_tri_an_30s.md`). Tệp này giữ kế hoạch dựng ba bản cắt từ danh sách cảnh rời, dùng khi cần trailer giới thiệu chung về game. Thời lượng dưới đây là phần lấy từ mỗi cảnh (cảnh quay 4–7 s, cắt trên chuyển động). Hai cảnh chủ lực có mặt ở cả ba bản: **s22 phông sân khấu "Tri ân thầy cô"** và **s21 bước qua cổng, sân khấu hiện ra**.

## Bản 60 giây, 16:9 (1920×1080)

| Đoạn | Giây | Cảnh (giây dùng) | Chữ trên hình (Việt / Anh) |
|---|---|---|---|
| Mở | 0–8 | s01 bình minh Nhà hát (4) · s02 dải vườn hoa (4) | "Một thành phố thật" / "A real city" |
| Thành phố | 8–22 | s06 ga (2,5) · s07 bưu điện (2,5) · s08 nhà thờ (3) · s03 Quán Hoa (2) · s09 Đền Nghè (2) · s05 cầu giờ vàng (2) | "Đi tới đâu, nhận ra tới đó" / "Every corner, a place you know" |
| Sống trong phố | 22–34 | s04 nhịp phố (2,5) · s14 xe máy (3,5) · s12 câu cá (2) · s13 cờ, đá cầu, diều (2) · s15 biển địa danh (2) | "Chạy xe, câu cá, thả diều" / "Ride, fish, fly a kite" |
| Trường xưa | 34–50 | s20 cổng trường (2,5) · **s21 qua cổng (3,5)** · **s22 phông sân khấu (3)** · s23 chào cờ (2) · s26 trống (1,5) · s27 ảnh lớp (2) · s28 sân đông (1,5) | "20/11 — về lại trường xưa" / "Back to school, for our teachers" |
| Đêm | 50–55 | s29 sân khấu đêm (1,5) · s30 Nhà hát đêm (2) · s31 phố lên đèn (1,5) | "Đêm rực rỡ" / "The city by night" |
| Kết | 55–60 | s32 cảnh kết (5) | thẻ kết |

Để dành: s10, s11, s16–s19, s24, s25.

## Bản 30 giây, dọc

Thứ tự: s01 (2,5) · s02 (2) · s14 (2,5) · s13 (2) · s20 (2) · **s21 (3,5)** · **s22 (3)** · s23 (2) · s27 (2) · s29 (1,5) · s30 (2,5) · s32 (4,5). Chữ: "Hải Phòng trong tay bạn" / "Hải Phòng in your hands" (giây 0–3), "20/11 — về lại trường xưa" (giây 9–15), thẻ kết.

Cảnh có `vertical.mode: "native"` trong `shots.json` phải quay riêng ở khung dọc (`--size 1080x1920`); cảnh `reframe` cắt từ bản 16:9 với tâm cắt `vertical.x`. Vùng an toàn khung dọc: chữ nằm trong 80 % chiều ngang ở giữa, tránh 14 % trên và 20 % dưới (giao diện của ứng dụng xem video che).

## Bản 15 giây

s01 (2) · **s21 (3)** · **s22 (2,5)** · s14 (2) · s30 (2) · s32 (3,5). Một dòng chữ: "Phố Cảng — Hải Phòng của bạn" / "Phố Cảng — your Hải Phòng".

## Thẻ kết

Logo "Phố Cảng", dòng địa chỉ "phocang.app", nhãn "Từ 16 tuổi". Nền: 2 giây cuối của s32 (trời chạng vạng ở nửa trên). Logo vào bằng mờ dần + trượt lên 24 px trong 12 khung; địa chỉ và nhãn tuổi vào sau 6 khung.

## Chữ và phông (dự án Remotion `create-video-with-ai`)

- Chữ tiếng Việt **không bao giờ** dựng bằng SVG `<text>`/`<tspan>` (mất dấu). Dùng `<div>` HTML đặt tuyệt đối, hoặc canvas.
- Nạp phông bằng `loadFont` của `@remotion/google-fonts` với `subsets: ['vietnamese', 'latin-ext']`. Phông: Be Vietnam Pro 700 cho tiêu đề, 500 cho dòng phụ (cùng phông giao diện game).
- Sau khi dựng: xuất vài khung bằng ffmpeg và soi dấu tiếng Việt.
- Mọi câu chữ ở trên là tự viết; không dùng khẩu hiệu của game khác, không tên thương hiệu. Tên địa danh giữ nguyên.

## Nhạc và tiếng động

Không dùng nhạc có bản quyền. Cần một bản nhạc gốc hoặc có giấy phép rõ: 96–104 BPM, mở bằng piano + dây ấm, vào trống nhẹ ở đoạn "sống trong phố", lắng xuống còn piano ở đoạn trường (tình cảm, không uỷ mị), dâng lên ở đoạn đêm, kết bằng một hợp âm mở kéo dài 2 giây cho thẻ kết. Điểm nhấn cần có: giây 8 (vào thành phố), giây 34 (cổng trường), giây 50 (đêm), giây 55 (thẻ kết).

Tiếng động tự thu hoặc từ kho âm thanh của game (đã duyệt): phố xa, xe máy lướt qua, tiếng trống trường, tiếng cờ bay, tiếng dây cước, tiếng nước. Công cụ quay không thu tiếng.
