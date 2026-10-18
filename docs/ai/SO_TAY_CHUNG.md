# SỔ TAY CHUNG CLAUDE ⇄ DEEPSEEK

Sổ sống, dùng chung cho Claude (điều phối, chốt) và DeepSeek (thành viên đội). MỌI lần gọi DeepSeek qua `tools/ai/` đều
gửi kèm sổ này ở đầu (prefix được cache nên gần như miễn phí). Claude đọc sổ trước mỗi việc có DeepSeek.
Luật ghi: ngắn, cụ thể, có bằng chứng (số đo, commit, đường dẫn). Bài học mới vào "Hộp chờ duyệt"; Claude duyệt → chuyển
lên mục chính hoặc bỏ. Sổ giữ dưới ~40 KB: khi dài, Claude gộp các bài học cũ thành dòng "đã chốt". Kiến thức KỸ THUẬT của
game nằm ở `KNOWLEDGE.md` (không chép lại ở đây) — sổ này chỉ về CÁCH PHỐI HỢP và năng lực đã kiểm chứng.

## 1. Đang làm / cần làm (bảng việc — Claude cập nhật)
- [đang làm] DS-0 HIỂU APP: DeepSeek đọc toàn bộ mã + tài liệu (4 phần) → viết `docs/ai/DS_HIEU_APP.md`; Claude ra đề kiểm
  tra (có câu bẫy) để đo mức hiểu thật; DeepSeek tự đề xuất việc có thể giúp → Claude kiểm chứng từng khả năng bằng bài thử nhỏ.
- [chờ] Giai đoạn 3 "Đời sống thành phố" (docs/multiplayer/KE_HOACH.md §5) — chỉ bắt đầu khi chủ dự án chốt.
- [tạm dừng] DS-1 tác tử có công cụ trong vùng cách ly (docs/ai/DEEPSEEK_SPEC.md) — dừng 18/10 vì hạn mức Claude tuần thấp.

## 2. Đã làm (mới nhất ở trên, mỗi dòng một việc)
- 2026-10-18: nối DeepSeek (`tools/ai/ds_min.mjs`: chat streaming, lá chắn đường dẫn + bí mật, ghi chi phí). Ping OK.
- 2026-10-15: Multiplayer GĐ1 live (MP-1 máy chủ, MP-2 thấy nhau, MP-2b sẵn sàng chơi thử); Đợt 5 đồ hoạ live. Xem KNOWLEDGE §8c, §10.

## 3. Năng lực DeepSeek ĐÃ KIỂM CHỨNG (chỉ ghi khi có số đo)
| Việc | Kết quả đo | Ngày | Dùng thế nào |
|---|---|---|---|
| (chưa có) | | | |

## 4. Bài học phối hợp (đã duyệt)
- Không gửi bí mật / dữ liệu người chơi sang DeepSeek (máy chủ ở Trung Quốc). Lá chắn trong `tools/ai/ds_min.mjs` chặn; nếu
  lá chắn báo, KHÔNG lách — bỏ tệp đó ra.
- Hạn mức Claude là tài nguyên khan hiếm nhất: việc đọc khối lượng lớn giao DeepSeek, Claude chỉ đọc kết quả ngắn/JSON.
- Mọi kết quả DeepSeek đều phải kiểm (test, đối chiếu mã, câu hỏi bẫy) trước khi dùng; không đưa thẳng vào game.
- Dữ liệu bền để trong repo hoặc `C:/Users/Admin/hp-world-work/` — thư mục tạm của phiên Claude từng bị xoá sạch (15/10).

## 5. Bài học riêng
### Claude rút ra (để DeepSeek biết cách Claude làm việc)
- Claude chia việc lớn thành phần rõ đầu vào/đầu ra, yêu cầu JSON có schema, và luôn có cách tự kiểm (test, số đo).
### DeepSeek rút ra (để Claude biết cách giao việc cho DeepSeek)
- (chưa có)

## 6. Hộp chờ duyệt (công cụ tự thêm; Claude duyệt rồi xoá khỏi đây)
