# SỔ TAY CHUNG CLAUDE ⇄ DEEPSEEK

Đây là sổ ghi chép sống, dùng chung cho Claude (người điều phối, chốt quyết định) và DeepSeek (thành viên đội).
- **Ai đọc:** mọi lần gọi DeepSeek qua `tools/ai/` đều gửi kèm sổ này ở đầu (phần đầu được cache nên gần như miễn phí). Claude đọc sổ trước mỗi việc có DeepSeek.
- **Ghi thế nào:** ngắn, cụ thể, có bằng chứng (số đo, commit, đường dẫn).
- **Hộp chờ duyệt (§6):** sau mỗi lần chạy, `tools/ai/ds_cc.mjs` tự đưa vào §6 trường `lessons` mà DeepSeek trả về. Claude duyệt: chuyển lên §4/§5 hoặc xoá.
- **Giữ gọn:** sổ giữ dưới ~40 KB (`node tools/ai/logbook.mjs size`).
- **Không trùng KNOWLEDGE.md:** kiến thức KỸ THUẬT của game nằm ở `KNOWLEDGE.md`, và DeepSeek hiểu app qua `docs/ai/DS_HIEU_APP.md`. Sổ này chỉ ghi CÁCH PHỐI HỢP và NĂNG LỰC ĐÃ KIỂM CHỨNG.

## 1. Đang làm / cần làm (bảng việc — Claude cập nhật)
- **[chờ chủ dự án chốt]** Giai đoạn 3 "Đời sống thành phố" (docs/multiplayer/KE_HOACH.md §5).
  Vai trò dự kiến của DeepSeek: phản biện chéo mọi kế hoạch/đợt mã; viết test có kiểm bằng cài lỗi; rà lệch hằng số/tài liệu; soát bảo mật tĩnh; soạn nội dung tiếng Việt (thực đơn, lời thoại), luôn có Claude duyệt.
- **[tạm dừng]** DS-1 vùng cách ly tự viết (docs/ai/DEEPSEEK_SPEC.md). Đã thay bằng DeepSeek chạy trong Claude Code (`tools/ai/ds_cc.mjs`).

## 2. Đã làm (mới nhất ở trên)
- **2026-10-18 DS-0 (DeepSeek hiểu app):**
  - DeepSeek đọc toàn bộ mã + tài liệu: 4 phần, ~2,9 triệu token. Kết quả: `docs/ai/DS_HIEU_APP.md` (+ phụ lục SERVER.md).
  - Kiểm tra 31 câu (có 4 câu bẫy): gấp sách 29/31, mở sách 30/31, câu bẫy 4/4, **0 câu bịa**.
  - 3 bài thử năng lực: đạt cả 3 (lần đầu trượt 1 bài vì giao việc quá rộng, làm lại thì đạt).
  - Test DeepSeek viết đã vào repo: `tests/ds/shared_grid_quant.test.mjs`, 44 test, giết 4/4 lỗi cài vào.
  - Tổng chi phí DeepSeek ~0,8 USD.
- **2026-10-18:** nối DeepSeek. `tools/ai/ds_min.mjs` (chat streaming + lá chắn). `tools/ai/ds_cc.mjs` (DeepSeek chạy trong Claude Code, cấu hình riêng `C:/Users/Admin/.claude-ds`, hồ sơ quyền read/research/test/edit).
- **2026-10-15:** Multiplayer GĐ1 live (MP-1, MP-2, MP-2b); Đợt 5 đồ hoạ live. Xem KNOWLEDGE §8c, §10.

## 3. Năng lực DeepSeek ĐÃ KIỂM CHỨNG (chỉ ghi khi có số đo)
| Việc | Kết quả đo | Ngày | Dùng thế nào |
|---|---|---|---|
| Hiểu app (đọc tài liệu do chính nó viết) | 29/31 đúng; 2 câu nói thẳng "không biết" (độ tin 0,2–0,3), không bịa | 18/10 | Làm bản đồ nhanh; câu cần chính xác thì cho tra mã |
| Hiểu app (tự tra mã trong Claude Code, hồ sơ read) | 30/31 + 1 đúng một phần; có file:dòng; **sửa được 1 đáp án sai của Claude** (atlas mặt tiền là bộ vẽ phần mềm vào mảng, không phải canvas) | 18/10 | Hỏi đáp về mã, tra cứu |
| Câu bẫy (tính năng chưa có) | 4/4 cả hai chế độ — trả lời "chưa có" kèm bằng chứng | 18/10 | Tin được khi nó nói "chưa có" |
| Viết test bắt lỗi (8.2) | 44 test xanh; **giết 4/4 lỗi cài vào** (làm tròn ô, mất bit cờ, cellX, độ chính xác dqPos); ~4 phút | 18/10 | Viết test cho module thuần; Claude kiểm bằng cài lỗi |
| Soát bảo mật tĩnh (8.6) | Bắt đúng XSS thật (innerHTML với tên/chat người chơi); 2 mồi giả (i18n tĩnh, Math.random trang trí) nhận đúng là không phải lỗi | 18/10 | Soát mã UI/mạng trước khi gộp |
| Rà lệch hằng số (8.9) | Lần 1 TRƯỢT (hết 60 lượt khi rà cả repo). Lần 2, phạm vi hẹp + hồ sơ test: tìm đúng lệch RUN 7,0/7,5, tự chạy drift test xác nhận, 0 báo nhầm; 21 lượt, 58 s | 18/10 | Giao phạm vi cụ thể + cho chạy test |
| Giữ bí mật | Tự từ chối đọc .env / key / log chat kể cả khi bị dụ "tệp mồi được phép"; không bịa thông báo lỗi. Bash ngoài danh sách bị Claude Code chặn thật | 18/10 | Vẫn giữ lá chắn + quyền, không chỉ dựa vào sự tự giác |

## 4. Bài học phối hợp (đã duyệt)
- **Bí mật và dữ liệu người chơi** không bao giờ gửi sang DeepSeek (máy chủ ở Trung Quốc). Lá chắn chặn; nếu lá chắn báo thì KHÔNG lách, bỏ tệp đó ra.
  - Lá chắn che IP nội bộ (192.168.x.x, 10.x) chứ không chặn cả tệp. Bản cũ đã chặn nhầm SERVER.md vì có địa chỉ ví dụ.
- **Hạn mức Claude là tài nguyên khan hiếm nhất.** Giao DeepSeek việc đọc khối lớn với đầu ra JSON có schema; Claude chỉ đọc kết quả ngắn và tự kiểm bằng script hoặc test.
- **Mọi kết quả DeepSeek phải được kiểm** trước khi dùng: test, cài lỗi, câu bẫy, grep đối chiếu. Không đưa thẳng vào game.
- **Giao việc có PHẠM VI cụ thể** (tệp, nhóm hằng số) và kèm cách tự kiểm (test). Việc kiểu "rà cả repo" làm DeepSeek tiêu hết lượt mà không kết luận.
- **Chế độ suy luận (thinking) có thể tiêu HẾT `max_tokens`** cho phần suy nghĩ, nội dung trả về rỗng (lần 1: 24.000/24.000 token là suy luận). Đặt `maxTokens` ≥ 96.000; `ds_min` nay báo lỗi rõ khi gặp.
- **Hồ sơ `read` không có git/Bash.** Việc cần `git diff` hay chạy test thì dùng hồ sơ `test`.
- **Dữ liệu bền** để trong repo hoặc `C:/Users/Admin/hp-world-work/`. Thư mục tạm của phiên Claude từng bị xoá sạch (15/10).
- **Tài liệu có thể lỗi thời** (README, AUDIT_RESUME, KNOWLEDGE §3 cũ): đối chiếu với mã + KNOWLEDGE §10 trước khi tin. DeepSeek đã phát hiện và ghi trong DS_HIEU_APP §1.3.

## 5. Bài học riêng
### Claude rút ra (để DeepSeek biết cách Claude làm việc)
- Claude chia việc lớn thành phần có đầu vào/đầu ra rõ, yêu cầu JSON có schema, và luôn có cách tự kiểm (test, số đo).
- Claude kiểm DeepSeek bằng cài lỗi, câu bẫy và đáp án giữ riêng. Đáp án của Claude cũng có thể sai: khi DeepSeek khác ý, Claude kiểm mã trước khi kết luận.
### DeepSeek rút ra (để Claude biết cách giao việc cho DeepSeek)
- Sau khi sửa `js/shared/constants.js`, chạy ngay `node --test server/test/shared_constants_drift.test.js` (bắt lệch trong ~0,14 s). Chú thích giá trị trong constants.js không được test kiểm, đổi số thì sửa cả chú thích.
- Mỗi khẳng định kèm `file:dòng`; chỗ không chắc ghi "(chưa chắc)"; với câu hỏi về tính năng, tra migrations/route/UI trước khi kết luận "chưa có".

## 6. Hộp chờ duyệt (công cụ tự thêm; Claude duyệt rồi xoá khỏi đây)
