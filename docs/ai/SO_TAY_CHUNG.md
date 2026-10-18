# SỔ TAY CHUNG CLAUDE ⇄ DEEPSEEK

Đây là sổ ghi chép sống, dùng chung cho Claude (người điều phối, chốt quyết định) và DeepSeek (thành viên đội).
- **Ai đọc:** mọi lần gọi DeepSeek qua `tools/ai/` đều gửi kèm sổ này ở đầu (phần đầu được cache nên gần như miễn phí). Claude đọc sổ trước mỗi việc có DeepSeek.
- **Ghi thế nào:** ngắn, cụ thể, có bằng chứng (số đo, commit, đường dẫn).
- **Hộp chờ duyệt (§6):** sau mỗi lần chạy, `tools/ai/ds_cc.mjs` tự đưa vào §6 trường `lessons` mà DeepSeek trả về. Claude duyệt: chuyển lên §4/§5 hoặc xoá.
- **Giữ gọn:** sổ giữ dưới ~40 KB (`node tools/ai/logbook.mjs size`).
- **Không trùng KNOWLEDGE.md:** kiến thức KỸ THUẬT của game nằm ở `KNOWLEDGE.md`, và DeepSeek hiểu app qua `docs/ai/DS_HIEU_APP.md`. Sổ này chỉ ghi CÁCH PHỐI HỢP và NĂNG LỰC ĐÃ KIỂM CHỨNG.

## 1. Đang làm / cần làm (bảng việc — Claude cập nhật)
- **[sẵn sàng dùng]** Phương pháp phối hợp `docs/ai/PHOI_HOP.md` (bảng quyết định loại việc → giao thức) + công cụ
  `tools/ai/ds_fanout.mjs` / `ds_panel.mjs` / `ds_bestof.mjs` (test offline `node --test --test-concurrency=1 "tests/ai/*.test.mjs"` (39 test, ~34 s)).
  Mặc định TẠM cho GĐ3: phản biện = `ds_panel` bổ sung cho Opus (tạm thời, n = 3 × 1 lần); sửa lỗi = F1; lỗi khó/mức 4 = `--diverse` + kiểm thử chấp nhận Opus viết MÙ — F4 là GIẢ THUYẾT chưa đo (PHOI_HOP §1.4).
- **[cần đo thêm]** F4 trên 3–5 lỗi khó thật của game với spec + kiểm thử chấp nhận viết MÙ, chấm bằng kiểm thử ẩn (net4 F3 bị nhiễm đáp án, n = 1); đối chứng phản biện cùng chi phí (hợp 3×R1 so với R2; ds_panel có/không brief, ≥ 2 lần/đợt); ds_panel thật trên đợt mã GĐ3 đầu tiên.
- **[chờ chủ dự án chốt]** Giai đoạn 3 "Đời sống thành phố" (docs/multiplayer/KE_HOACH.md §5).
  Vai trò dự kiến của DeepSeek: phản biện chéo mọi kế hoạch/đợt mã; viết test có kiểm bằng cài lỗi; rà lệch hằng số/tài liệu; soát bảo mật tĩnh; soạn nội dung tiếng Việt (thực đơn, lời thoại), luôn có Claude duyệt.
- **[tạm dừng]** DS-1 vùng cách ly tự viết (docs/ai/DEEPSEEK_SPEC.md). Đã thay bằng DeepSeek chạy trong Claude Code (`tools/ai/ds_cc.mjs`).

## 2. Đã làm (mới nhất ở trên)
- **2026-10-19 PHỐI HỢP (Opus điều phối, DeepSeek-V4.1-Flash thực thi):**
  - Bộ đo `hp-world-work/collab/bench`: 27 lần chạy thật (9 phản biện R1/R2/R3 trên MP-1/MP-2/MP-2b, 18 sửa lỗi F1/F2/F3 trên 6 lỗi có kiểm thử ẩn), ~$3,6.
  - Opus chấm phản biện. Kết quả: `docs/ai/PHOI_HOP.md` (phương pháp + số đo).
  - Dogfood: Opus viết spec + kiểm thử chấp nhận; DeepSeek cài `ds_fanout` / `ds_panel` / `ds_bestof` (+ vòng 2 `--diverse`); Opus duyệt và sửa nhỏ. Xem PHOI_HOP §8.
  - `ds_lib.mjs` chung; `ds_cc --no-lessons`.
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
| **Sửa lỗi thật một mình (F1)** | **5/6** đạt kiểm thử ẩn; $0,01–0,06/lỗi; DeepSeek 1–10 phút (trung vị 4,5); 20–40 lượt. Trượt ca khó net4 | 18/10 | Mặc định cho lỗi đã rõ (`ds_bestof --k 1 --finding`) |
| Sửa lỗi + spec của Opus (F3) | 5/6; sửa được net4 nhưng **spec net4 viết SAU khi có kiểm thử ẩn → nhiễm đáp án (n = 1)**; trượt so2 vì spec đặt tên mã lý do mới | 18/10 | Chưa đủ bằng chứng spec giúp lỗi khó; spec phải viết mù + hợp đồng thành TEST |
| Best-of-3 cùng đề (F2) | 5/6, gấp 3,2× tiền, **không cứu ca nào**; net4 cả 3 sai | 18/10 | KHÔNG dùng; đa dạng bằng đề (`--diverse`) |
| Test tự viết của fixer | Xanh ở **30/30** ứng viên, kể cả 5 ứng viên SAI (3/18 lần chạy); bộ phân biệt là kiểm thử ẩn từ commit sửa thật | 18/10 | Không dùng làm tiêu chí chọn; cần kiểm thử chấp nhận độc lập |
| Phản biện hội đồng 3 lăng kính (R2) | Recall 12/41 = 29 % (R1 9/41) + **19 lỗi thật ngoài danh sách**; precision 86 %; $0,37–0,42, 26–28 phút/đợt. **n = 3 đợt × 1 lần**, mp1 R1 hơn R2 (7 so với 4) | 18/10 | TẠM THỜI: `ds_panel` BỔ SUNG cho Opus; lỗi hình ảnh/vận hành vẫn là của Opus (1/4 lỗi hình ảnh; 2/6 lỗi ngoài mã, gồm 1 khớp một phần) |
| Phản biện 1 người (R1) / + brief (R3) | R1 22 %, precision 95 %; R3 chỉ 10 % (brief "vùng rủi ro" làm hẹp; 1 lần/đợt) | 18/10 | Brief chỉ là danh sách soi THÊM (cấu hình này chưa đo) |
| Cài công cụ từ spec + kiểm thử chấp nhận (dogfood) | 3/3 công cụ xanh NGAY lần đầu (16/14/13 test); 101–137 s; 16 lượt; ~$0,02 mỗi cái; 0 lệnh bị từ chối | 19/10 | Mẫu spec + test cho công cụ/script (KHÔNG phải bằng chứng F4 cho sửa lỗi game) |
| Tốc độ API (Flash) | 282 token/s; suy luận làm chậm ~7,7× cho cùng đầu ra; 16 lời gọi song song = thời gian 1 lời gọi; cache hit rẻ 27× | 18/10 | Song song mạnh tay; tắt suy luận cho trích xuất/nội dung; phần chung đặt đầu đề |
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
- **Không tin test do chính DeepSeek viết khi chọn bản sửa** (30/30 ứng viên xanh kể cả 5 ứng viên sai). Tiêu chí chọn = kiểm thử chấp nhận độc lập (bộ đo dùng kiểm thử ẩn từ commit sửa thật; Opus viết mù thì chưa đo), chép vào lúc chấm (`ds_bestof --accept --accept-file`).
- **Đa dạng bằng ĐỀ, không bằng bốc lại:** F2 (×3 cùng đề) +0. F1 ∪ F3 = 6/6 nhưng ca net4 có spec nhiễm đáp án. Lỗi khó: `ds_bestof --diverse --finding f --spec s` với spec viết MÙ (giả thuyết, đang chờ đo).
- **Bản sao làm việc không được chứa bí mật** (phản biện 19/10): test DeepSeek tự viết chạy bằng `node --test` đọc được mọi tệp trong cây. `prepWorkdir` mặc định worktree (chỉ tệp đã commit) và từ chối khi gặp `.env*`/`server/data`/khoá. Đề (finding/spec/brief) cũng qua `guardText` trước khi gửi.
- **Spec ghi HỢP ĐỒNG bằng test**, và dặn "giữ tên/mã lý do hiện có". Spec bằng lời từng đặt `phone_split` → bản sửa trượt hợp đồng `phone`.
- **Brief phản biện không được thu hẹp phạm vi** (R3 10 % so với R1 22 %, 1 lần/đợt — tạm thời). `ds_panel` chèn brief dưới tiêu đề "KHÔNG thu hẹp phạm vi" (cấu hình này chưa đo).
- **Chạy song song thì tắt ghi sổ tự động** (`--no-lessons`, mặc định trong ds_fanout/panel/bestof). Opus gom `lessons` từ JSON, duyệt, ghi một lần.
- **`node --test` lồng trong `node --test`:** biến `NODE_TEST_CONTEXT` làm tiến trình con thoát 0 dù test hỏng. `ds_lib.runCmd` đã bỏ biến này; script tự viết cũng phải bỏ.
- **Agent gọi DeepSeek trong Workflow là Sonnet** (việc cơ học: chạy lệnh, trả một dòng JSON). Opus chỉ ở đầu (spec/test/brief) và cuối (chấm/chốt).
- **Tài liệu có thể lỗi thời** (README, AUDIT_RESUME, KNOWLEDGE §3 cũ): đối chiếu với mã + KNOWLEDGE §10 trước khi tin. DeepSeek đã phát hiện và ghi trong DS_HIEU_APP §1.3.

## 5. Bài học riêng
### Claude rút ra (để DeepSeek biết cách Claude làm việc)
- Claude chia việc lớn thành phần có đầu vào/đầu ra rõ, yêu cầu JSON có schema, và luôn có cách tự kiểm (test, số đo).
- Claude kiểm DeepSeek bằng cài lỗi, câu bẫy và đáp án giữ riêng. Đáp án của Claude cũng có thể sai: khi DeepSeek khác ý, Claude kiểm mã trước khi kết luận.
### DeepSeek rút ra (để Claude biết cách giao việc cho DeepSeek)
- Sau khi sửa `js/shared/constants.js`, chạy ngay `node --test server/test/shared_constants_drift.test.js` (bắt lệch trong ~0,14 s). Chú thích giá trị trong constants.js không được test kiểm, đổi số thì sửa cả chú thích.
- Mỗi khẳng định kèm `file:dòng`; chỗ không chắc ghi "(chưa chắc)"; với câu hỏi về tính năng, tra migrations/route/UI trước khi kết luận "chưa có".
- (dogfood 19/10) Cài từ spec: đọc SPEC + mã dùng lại + test chấp nhận TRƯỚC khi viết, rồi ghi `specGaps` (chỗ spec mơ hồ phải tự quyết). Cả 3 lần đều có 4–7 specGaps hợp lý, đáng để Opus đọc.
- CLI Node: đặt `process.exitCode` thay vì `process.exit()` sau khi in dòng JSON, để stdout kịp ghi hết.
- Gộp phát hiện: so trùng với trường HIỆN TẠI của nhóm (đã bị ghi đè bởi phát hiện nặng hơn), không so với phát hiện tạo nhóm.

## 6. Hộp chờ duyệt (công cụ tự thêm; Claude duyệt rồi xoá khỏi đây)
