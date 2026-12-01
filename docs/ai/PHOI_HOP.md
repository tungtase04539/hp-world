# PHỐI HỢP CLAUDE ⇄ DEEPSEEK — PHƯƠNG PHÁP LÀM VIỆC (rút từ số đo)

Chủ dự án chốt (18–19/10/2026): **Claude Opus ĐIỀU PHỐI, DeepSeek THỰC THI**. Ưu tiên chất lượng và tốc độ, sau đó mới đến chi phí.
Chỉ dùng **DeepSeek-V4.1-Flash** (`deepseek-flash`, `ds_cc --model flash`). KHÔNG dùng `deepseek-v4-pro`.

Tài liệu này là CÁCH LÀM. Năng lực đã kiểm chứng và bài học ngắn nằm ở `docs/ai/SO_TAY_CHUNG.md`. Kiến thức game nằm ở `KNOWLEDGE.md`.
Số liệu gốc: `C:/Users/Admin/hp-world-work/collab/` (bench, `results.md`, `dogfood/`) và `C:/Users/Admin/hp-world-work/deepseek/probe.json`.

---

## 0. Mười quy tắc (đọc cái này nếu không có thời gian đọc phần còn lại)
1. **Sửa lỗi: giao DeepSeek một mình (F1) là mặc định.** 5/6 lỗi thật được sửa đúng, mỗi lỗi $0,01–0,06, DeepSeek chạy 1–10 phút.
   - Thực địa 19/10 (§1.5, 11 lỗi rõ): 8 đúng nguyên trạng, 1 đúng một phần (.env.example bị lá chắn chặn), **2 SAI dù test tự viết xanh** — Opus vẫn phải tự kiểm độc lập (harness/test riêng) mọi bản F1.
2. **Lỗi khó hoặc đã sửa trượt một lần: chạy hai ĐỀ khác nhau song song (F1 ∥ F1 + spec, `ds_bestof --diverse`) và chấm bằng kiểm thử chấp nhận viết TRƯỚC khi biết bản sửa — F4 đã đo THỰC ĐỊA 19/10 trên 14 lỗi khó (§1.5): bản có spec đạt chấp nhận 14/14, bản không spec 10/14; chấm bằng kiểm thử chấp nhận Opus viết mù + Opus đọc diff (KHÔNG có kiểm thử ẩn)**.
   - Bằng chứng duy nhất cho spec là net4, n = 1, và **bị nhiễm đáp án**: spec viết lúc 00:17 ngày 19/10, SAU khi đã có bộ đo và kiểm thử ẩn. Danh sách hồi quy của spec trùng các kịch bản của kiểm thử ẩn, cách sửa (cửa sổ dài) trùng bản sửa thật. Spec cũng gây ra một ca trượt mà F1 không trượt (so2).
3. **Không tin test do chính fixer viết.** 30/30 ứng viên (6 F1 + 18 F2 + 6 F3) có test tự viết xanh, kể cả 5 ứng viên SAI (thuộc 3/18 lần chạy: F1 net4, F2 net4, F3 so2).
   - Trong bộ đo, thứ phân biệt đúng/sai là **kiểm thử ẩn lấy từ commit sửa thật**, không phải test do Opus viết. Opus có viết được kiểm thử chấp nhận phân biệt như vậy trước khi biết bản sửa hay không thì CHƯA đo.
4. **Không chạy best-of-k cùng một đề (F2).** Tốn gấp 3,2 lần và không cứu được ca nào: khi mô hình hiểu sai nguyên nhân gốc thì cả 3 bản đều sai giống nhau. Muốn đa dạng thì đổi ĐỀ (có spec / không spec), đừng chỉ bốc lại.
5. **(TẠM THỜI) Phản biện mã: hội đồng 3 lăng kính chạy song song (`ds_panel`)** để BỔ SUNG cho phản biện của Opus, không thay thế. Hội đồng bắt được 12/41 = 29 % lỗi Opus tìm ra (R1: 9/41), cộng 19 lỗi thật ngoài danh sách; precision 86 % (R1: 95 %).
   - Chỉ n = 3 đợt, mỗi giao thức MỘT lần chạy mỗi đợt; chênh 3 lỗi. Ở mp1, R1 hơn R2 (7 so với 4 khớp). Chưa tách được "3 lăng kính" khỏi "gấp 3 lượng tính toán". Kế hoạch đo đối chứng ở §1.4.
6. **(TẠM THỜI) Brief của Opus không được thu hẹp phạm vi phản biện.** R3 (1 người + brief kiểu "vùng rủi ro, bất biến") có recall 10 % so với 22 % của R1 — mỗi đợt một lần chạy.
   - `ds_panel` dùng brief viết lại thành danh sách soi THÊM; cấu hình "hội đồng + brief soi THÊM" này CHƯA được đo (R2 trong bộ đo không có brief).
7. **Song song gần như miễn phí**: 16 lời gọi API cùng lúc tốn thời gian như 1 lời gọi (3,1 s so với 3,0 s). Bộ đo đã chạy 12 tiến trình Claude Code + DeepSeek cùng lúc mà không lỗi.
8. **Giới hạn phạm vi và số lượt.** Việc "rà cả repo" sẽ tiêu hết lượt. Mỗi việc phải nêu tệp hoặc vùng cụ thể, kèm cách tự kiểm. Đặt max-turns 120 cho việc sửa, 150 cho phản biện. Một lần chạy không có JSON cuối được 0 điểm.
9. **Opus chỉ đọc kết quả ngắn và kiểm bằng máy**: một dòng JSON, test, diff. Không đọc lại toàn bộ những gì DeepSeek đã đọc.
10. **Không bao giờ gửi bí mật hay dữ liệu người chơi.** Ba lớp: `ds_min.guardText` chạy trên MỌI đề gửi đi (`ds_min.chat`, `ds_lib.runDsCc`, `ds_cc` — finding/spec/brief nguyên văn cũng qua lá chắn); deny Read của `ds_cc`; bản sao làm việc không chứa bí mật (`prepWorkdir` mặc định worktree và TỪ CHỐI khi gặp `.env*`, `server/data`, khoá). Nếu lá chắn báo, KHÔNG được lách hay gỡ-rồi-gửi: sửa đề.

## 0b. Giờ thấp điểm — xếp lịch việc DeepSeek (21/10/2026)
- Cao điểm 01:00–04:00 + 06:00–10:00 UTC, thứ Hai–Sáu (= 08–11 + 13–17 giờ VN), giá ×2. Thấp điểm: mọi giờ khác + cuối tuần.
- **Từ 21/10/2026 (chủ dự án): MỌI việc DeepSeek, kể cả nhỏ, chỉ chạy giờ thấp điểm; Claude và chủ dự án chờ được.** Đã cài vào mã:
  `ds_min.chat` chờ thấp điểm trước mỗi lần gọi mạng (lỗi lá chắn vẫn ném ngay); `ds_cc` chỉ bắt đầu khi còn ≥ 20 phút tới cao điểm kế
  tiếp; ngoại lệ duy nhất `HPW_DS_ALLOW_PEAK=1` do CHỦ DỰ ÁN đặt. Test: `tests/ai/ds_offpeak.test.mjs`.
- Việc lớn (đọc/chấm hàng nghìn ảnh, quét nghiên cứu, fan-out > ~$1): chạy qua `node tools/ai/ds_offpeak.mjs run -- <lệnh resumable>` — tự chờ,
  tự dừng trước giờ cao điểm 30 s và chạy tiếp ở khung rẻ sau (`status` xem giờ).
- **Suy luận (thinking) là phần tiền lớn nhất khi đọc ảnh** (21/10: đọc ảnh có suy luận ~8.600 token ra/ảnh; 19,52 USD trong 48 phút,
  100 % giá cao điểm, do 4 tác tử đợt 6 chạy song song trước khi có luật thấp điểm). **ĐÃ ĐO 21/10 (chủ dự án cho thử): tắt suy luận
  khi ĐỌC ảnh rẻ hơn 64 % (0,0017 so với 0,0047 USD/ảnh) nhưng KÉM RÕ** — Opus chấm mù 30 góc × 8 nhóm trường: bật thắng 71, tắt thắng
  17, ngang 152; bịa/sai lớn 7 so với 12 góc (tắt kém nhất ở số tầng, cây, đất trống). → Đọc ảnh GIỮ BẬT suy luận; tiết kiệm bằng giờ thấp
  điểm, không bằng tắt suy luận. Muốn thử lại (đề khác, mô hình mới) thì làm đúng cách này: A/B ~30 góc, chấm MÙ (khoá X/Y để riêng).
  KHÔNG đổi cấu hình GIÁM KHẢO (`ds_pano_compare` v3) giữa chừng một chiến dịch đo — điểm trước/sau phải cùng cấu hình.
- Tiết kiệm phía Claude khi chờ: không giữ tác tử Claude sống chỉ để đợi thấp điểm. Khởi chạy DeepSeek TÁCH RỜI khỏi tác tử
  (detached, có tệp trạng thái `_status.json`, như bộ hẹn giờ đọc ảnh đợt 6) để tiến trình vẫn sống khi tác tử kết thúc — nhớ bài học
  bên dưới: tiến trình nền KHÔNG tách rời sẽ chết theo tác tử. Opus quay lại kiểm khi tệp trạng thái báo xong.
- Thứ tự hợp lý: trong giờ cao điểm làm phần KHÔNG cần DeepSeek (Claude thiết kế/review, code, chụp GPU, test); chuẩn bị đề + công cụ
  để khi vào thấp điểm chỉ việc bấm chạy. Ví dụ đợt 6: dựng/kiểm pipeline trên mẫu 20 ảnh lúc cao điểm, đọc đủ 4.385 ảnh lúc 04:00 UTC.
- Bài học 21/10: tác tử Sonnet chạy ds_fanout nền rồi TRẢ KẾT QUẢ SỚM → tiến trình nền bị giết, cả 8 việc nghiên cứu mất trắng.
  Tác tử điều phối PHẢI đợi việc nền xong (vòng chờ có giới hạn) trước khi trả kết quả.

---

## 1. Số đo nền (DeepSeek-V4.1-Flash, giờ thấp điểm, 18/10/2026)

### 1.1 Đặc tính API (`tools/ai/ds_probe.mjs` → `probe.json`)
| Đo | Kết quả | Hệ quả |
|---|---|---|
| Tốc độ ra, không suy luận | 282 token/s; 1.870 token trong 6,6 s; $0,0011 | Dùng cho trích xuất, phân loại, nội dung ngắn |
| Tốc độ ra, có suy luận | 282 token/s, nhưng 12.174/14.293 token là suy luận nên mất 50,7 s; $0,0086 | Suy luận làm chậm khoảng 7,7 lần cho cùng một đầu ra. Chỉ bật khi việc cần suy nghĩ |
| 16 lời gọi song song | 3,1 s, so với 2,95 s cho 1 lời gọi | Chia việc ra song song không tốn thêm thời gian |
| Cache (lặp lại tiền tố 82 nghìn token) | Lần 2: $0,00046, rẻ hơn 27 lần so với lần 1 ($0,0124) | Đặt phần chung (sổ tay, tài liệu) ở ĐẦU đề. Claude Code tự hưởng cache: 95–98 % token vào là cache hit |
| Pro (`deepseek-v4-pro`) | **CẤM** (chủ dự án chỉ cho Flash). Số đo cũ 18/10: 112 token/s, $0,036 | `ds_cc` thoát lỗi và `ds_min.chat` ném lỗi với mọi mô hình khác flash (trừ khi chủ dự án tự đặt `HPW_OWNER_ALLOW_PRO=1`) |

### 1.2 Bộ đo phối hợp (27 lần chạy thật trên 3 đợt mã MP-1/MP-2/MP-2b; `collab/results.md`)
**Sửa lỗi** (6 lỗi thật, có kiểm thử ẩn lấy từ commit sửa thật):

| Giao thức | Đạt kiểm thử ẩn | Tổng USD | DeepSeek wall (trung vị) | Ghi chú |
|---|---|---|---|---|
| F1: DeepSeek một mình + finding | **5/6** | $0,18 | 4,5 phút (1,1–10,4) | Trượt ca KHÓ (net4: lỗi gốc là 1 m dư được cấp lại mỗi giây) |
| F2: best-of-3 cùng đề, chọn bằng test tự viết, suite, diff | 5/6 | $0,57 (×3,2) | 7,8 phút | Không cứu ca nào. Ở net4 cả 3 bản đều sai |
| F3: DeepSeek + spec của Opus | **5/6** | $0,18 | 5,6 phút | Sửa được net4 (**nhiễm đáp án, n = 1**, xem dưới). Trượt so2-phone vì SPEC đặt tên mã lý do mới (`phone_split`), trong khi hợp đồng cần `phone` |
| F1 ∪ F3 | 6/6 (có net4 nhiễm) | $0,36 | | Hai đề KHÁC nhau bù cho nhau — chỉ có ý nghĩa nếu spec net4 viết được mà không biết đáp án |

- 30/30 ứng viên (6 F1 + 18 F2 + 6 F3) có test tự viết xanh và suite không lỗi mới, kể cả 5 ứng viên sai (3/18 lần chạy). Bộ phân biệt đúng/sai là kiểm thử ẩn lấy từ commit sửa thật. Số lượt: 20–58. Mỗi lần có 0–5 lệnh bị từ chối.
- **net4 bị nhiễm đáp án:** `bench/fix/mp1-net4-residual/spec.md` viết lúc 00:17 ngày 19/10, sau khi bộ đo và `hidden/net4_residual.test.mjs` (23:39 ngày 18/10, lấy từ commit sửa a4bd5e3, commit đưa vào `MOVE.LONG_MS`) đã có. Danh sách hồi quy của spec trùng kịch bản kiểm thử ẩn (7·1,2+0,9 m/s trong 60 s → SPEED + CORRECT, trung bình ~8,6; đồng hồ 1,1× → có CORRECT; đi/chạy/xe máy trung thực 15/30 Hz trong 5 phút → 0 vi phạm), và cách sửa (cửa sổ dài) trùng bản sửa thật. Vì vậy "F3 sửa được net4" KHÔNG đo được Opus viết spec tốt đến đâu khi chưa biết bản sửa.

**Phản biện** (Opus làm trọng tài, đối chiếu 41 lỗi đã biết; `judgments` trong bộ đo):

| Giao thức | Recall (cả 3 đợt) | Recall, chỉ lỗi mã (35) | Lỗi thật NGOÀI danh sách | Nhiễu | Precision | USD (3 đợt) | Wall |
|---|---|---|---|---|---|---|---|
| R1: 1 người phản biện | 9/41 = 22 % | 26 % | 12 | 1/21 | 95 % | $1,04 | 20–27 phút |
| **R2: hội đồng 3 lăng kính** | **12/41 = 29 %** | **29 %** | **19** | 5/37 | 86 % | $1,19 | 26–28 phút |
| R3: 1 người + brief của Opus | 4/41 = 10 % | 11 % | 4 | 1/8 | 88 % | $0,44 | 17–23 phút |
| Hợp cả ba | 17/41 = 41 % | | | | | | |

- **Cỡ mẫu nhỏ:** n = 3 đợt, mỗi giao thức MỘT lần chạy mỗi đợt. Số khớp theo từng đợt (số cuối là mp1): R1 0/2/7, R2 3/5/4, R3 0/1/3 — ở mp1 R1 hơn R2, và R2 mp1 còn mất một lăng kính. Recall bị thổi nhẹ: SEC-1 và NET-12 là MỘT lỗi được đếm hai lần ở mọi giao thức; OPS-NONPROGRAMMER-STEP1 của R2 chỉ khớp một phần. Mọi kết luận phản biện ở tài liệu này là TẠM THỜI.
- Lỗi về hình ảnh (bố cục điện thoại) và vận hành/tài liệu gần như không bắt được: **1/4 lỗi hình ảnh; 2/6 lỗi ngoài mã (gồm 1 khớp một phần)** — chỉ R2 bắt MOB-2 và khớp một phần OPS-NONPROGRAMMER-STEP1. Những lỗi này vẫn là việc của Opus và của ảnh chụp thật.
- Mức nặng ≥ 3 trong MP-1: R1 bắt 3/11, R2 bắt 2/11. DeepSeek chưa đủ để làm cổng an toàn duy nhất.
- Mỗi người phản biện mất 16–28 phút dù việc đơn giản, vì phải đọc nhiều. Hội đồng chạy song song nên wall vẫn như một người.
- mp1 R2: một lăng kính (correctness) hết lượt mà không ra JSON nên mất trắng. Vì vậy `ds_panel` có bước cứu JSON.

### 1.3 Những năng lực đã kiểm chứng trước đó (DS-0, 18/10; chi tiết ở SO_TAY §3)
Hiểu app (tra mã): 30/31 câu đúng, có file:dòng. Câu bẫy: 4/4. Viết test bắt lỗi: giết 4/4 lỗi cài vào. Soát XSS: đúng, và không bị mồi giả lừa. Rà lệch hằng số: đạt khi phạm vi hẹp, TRƯỢT khi rà cả repo.

### 1.4 CHƯA đo — giả thuyết và kế hoạch đo (phản biện 19/10)
| Giả thuyết đang dùng tạm | Vì sao chưa chắc | Cách đo |
|---|---|---|
| F4 (spec + kiểm thử chấp nhận của Opus) tốt hơn F1 ở lỗi khó — **ĐÃ ĐO THỰC ĐỊA §1.5 (n = 14, không có kiểm thử ẩn)**; phần còn chưa đo: so với kiểm thử ẩn | net4 là ca duy nhất và spec nhiễm đáp án (chạy lại 19/10: F1 trượt lần 2, spec nhiễm đạt — vẫn nhiễm, §8); dogfood 3/3 là cài CÔNG CỤ từ spec, không phải sửa lỗi game | Chọn 3–5 lỗi khó đã có commit sửa; Opus viết spec + kiểm thử chấp nhận MÙ (chỉ đọc finding và mã TRƯỚC sửa, không xem commit sửa / kiểm thử ẩn); chạy F1 và F3/F4 qua `ds_bestof`; chấm bằng kiểm thử ẩn từ commit sửa |
| Hội đồng 3 lăng kính (R2) hơn 1 người (R1) | Chênh 3/41, một lần chạy mỗi đợt, R1 thắng ở mp1; R2 tốn ~3× tính toán | Cùng chi phí: hợp của 3 lần R1 chung chung so với R2; `ds_panel` có và không có brief soi THÊM; mỗi cấu hình ≥ 2 lần mỗi đợt |
| Brief kiểu "soi THÊM" không làm hẹp recall | Chỉ đo brief kiểu "vùng rủi ro, bất biến" (R3) | Như trên (cặp có/không brief) |

### 1.5 Đo thực địa — đợt sửa 25 lỗi game (19/10/2026, 7 nhóm, `hp-world-work/sweep/`)
Chấm bằng kiểm thử chấp nhận Opus viết MÙ (đỏ trên dot3 trước khi giao) + suite đầy đủ + Opus đọc diff; KHÔNG có kiểm thử ẩn từ commit sửa thật, nên đây là số đo thực địa, không phải bộ đo.

| Giao thức | Số lỗi | Kết quả | Chi phí / thời gian DeepSeek |
|---|---|---|---|
| F1 (`ds_bestof --k 1`) — lỗi rõ, tài liệu, CSS | 11 | 8 đúng nguyên trạng; 1 đúng một phần (OPS-ENV: `.env.example` bị lá chắn chặn đọc); **2 SAI với test tự viết xanh** (NEVER-LIVE dừng thử lại sau 3 lần; PROTO để `conn='closed'` nên không vào Khám phá) — harness net.js của Opus bắt trong vài giây | $0,01–0,10/lỗi; 2,5–22 phút |
| F4 (`ds_bestof --diverse --k 2`) — lỗi khó / an toàn / chống gian lận | 14 (28 ứng viên) | ≥ 1 ứng viên đạt: 14/14. Có spec: 14/14. Không spec: 10/14 (trượt LEET-EDGE, UNEVEN-SPLIT, AUTH, BUSY-MOUNT). Chọn bản có spec 10/14 lần. 2/10 bản không-spec ĐẠT chấp nhận vẫn có lỗi chỉ thấy khi đọc diff (FLOOD: đua INSERT; REJECT: đổi thứ tự cổng + await trong đường trả lời) | $0,04–0,16/lỗi; 5–18 phút (3 lượt diverse song song ~15 phút mỗi lượt) |
| Kiểm thử chấp nhận của Opus | 25 | Tất cả đỏ trên dot3 đúng lý do; **4 lần chính kiểm thử SAI** (đặt quá chặt/sai: `chó1`, token chính xác ở MULTITAB, câu gạch ngang ở SERVER.md, ngoại lệ xuống dòng ở VAN_HANH) — khi MỌI ứng viên trượt cùng một ca, kiểm lại ca đó trên mã gốc trước | ~15 phút cho 4 test |

Tổng DeepSeek ~$1,64 cho 25 lỗi. Tích hợp 7 nhánh: 0 xung đột mã (chỉ KNOWLEDGE §10 tự gộp); server 227/0 (+1 bỏ qua), tests/net+ds 110/0, tests/ai 39/0, mp2_c1_unit 284/0, diag full+lite / mobile / mp2_nonet full+lite 0 lỗi, mp2_int_e2e 96 bot 27/27 (KNOWLEDGE §10 mục TÍCH HỢP).

---

## 2. Bảng quyết định: loại việc → giao thức

| Loại việc | Ai lập kế hoạch | Ai làm | Song song | Suy luận | Hồ sơ / công cụ | Lượt | Kiểm thế nào (rẻ nhất trước) | Số đo |
|---|---|---|---|---|---|---|---|---|
| **Sửa lỗi đã rõ** (finding có file:dòng, mức ≤ 3, trong 1–2 module) | Finding của người phản biện, nguyên văn | DeepSeek (F1) | 1 việc/lỗi; nhiều lỗi thì fan-out mỗi lỗi một bản sao | Bật (ds_cc mặc định effort max) | `ds_bestof --k 1 --finding f.md`, hồ sơ edit | 120 | Dòng JSON → suite → Opus đọc diff (thường < 50 dòng) | 5/6, $0,01–0,06, 1–10 phút |
| **Sửa lỗi khó** (nguyên nhân gốc chưa rõ, nhiều module, netcode hoặc thời gian, đã trượt một lần) | Opus: SPEC nguyên nhân gốc + cách sửa + HỢP ĐỒNG + kiểm thử chấp nhận, viết TRƯỚC khi biết bản sửa | DeepSeek: F1 ∥ F1 + spec (`--diverse`) — F4, đo thực địa §1.5 | 2 đề khác nhau | Bật | `ds_bestof --diverse --finding f.md --spec s.md --accept … --accept-file …` | 120 | Kiểm thử chấp nhận của Opus (tự động bị cấm đọc với fixer) → suite → diff | Thực địa 19/10 (§1.5): ≥ 1 ứng viên đạt 14/14 lỗi; có spec 14/14, không spec 10/14; 2/10 bản không-spec đạt chấp nhận vẫn có lỗi (đua, thứ tự cổng) chỉ thấy khi đọc diff; $0,04–0,16/lỗi, 5–18 phút |
| **Mức 4 / an toàn trẻ em / chống gian lận** | Opus: kiểm thử chấp nhận BẮT BUỘC (viết mù) | DeepSeek: F1 và F1 + spec song song (2 đề khác nhau) | 2 | Bật | `ds_bestof --diverse --k 2` cùng `--accept` | 120 | Chấp nhận → suite → Opus phản biện diff → (nếu có) Chrome hoặc abuse dưới khoá GPU | Thực địa 19/10 (§1.5): bản không spec trượt 4/14 (lọc chat ×2, auth, chống gian lận) — kiểm thử chấp nhận chống gian lận phải có ca NGƯỜI TRUNG THỰC và ca KẺ GIAN; Opus vẫn đọc cả hai diff |
| **Phản biện một đợt mã** | Opus: tiêu đề, phạm vi, danh sách soi THÊM | DeepSeek: hội đồng 3 lăng kính (TẠM THỜI) | 3 (thêm lăng kính riêng nếu cần: perf, tests) | Bật | `ds_panel` (hồ sơ test) | 150 | Opus chấm: mỗi phát hiện mở đúng file:dòng (≤ 30 s mỗi cái), loại nhiễu, rồi giao sửa | n = 3 đợt × 1 lần: 29 % recall (R1 22 %) + 19 lỗi thật thêm, precision 86 %, $0,4/đợt, 27 phút. Chưa có đối chứng cùng chi phí (§1.4) |
| **Viết test** (module thuần, hằng số, giao thức) | Opus: phạm vi + giá trị kỳ vọng VIẾT TAY | DeepSeek | Mỗi module một việc | Bật | `ds_fanout`, hồ sơ edit | 60–120 | **Cài lỗi**: Opus sửa 3–5 chỗ trong mã, test phải đỏ hết | 44 test, giết 4/4, ~4 phút |
| **Bản đồ mã / hỏi đáp / tra cứu** | Opus: câu hỏi cụ thể, yêu cầu file:dòng | DeepSeek | Mỗi câu hoặc vùng một việc | Bật | `ds_fanout`, hồ sơ read | 30–60 | Lấy mẫu 2–3 file:dòng để mở xem; tin câu trả lời "chưa có" | 30/31, 4/4 bẫy |
| **Rà lệch hằng số / tài liệu** | Opus: nhóm hằng số + tệp | DeepSeek | Mỗi nhóm một việc | Bật | hồ sơ test (để chạy drift test) | 60 | Drift test, grep đối chiếu | Đạt trong 58 s khi phạm vi hẹp; TRƯỢT khi rà cả repo |
| **Nội dung tiếng Việt** (thực đơn, lời thoại, biển hiệu, i18n) | Opus: schema JSON + quy tắc (KHÔNG tên thương hiệu thật) | DeepSeek | 16+ lời gọi song song | **Tắt** | `ds_min.chat({json:true, thinking:false})` | n/a | Script kiểm schema, độ dài, cấm tên thương hiệu → Opus duyệt mẫu | 282 token/s, ~$0,001 mỗi lần |
| **Trích xuất / phân loại hàng loạt** | Opus: schema | DeepSeek | Nhiều | **Tắt** | `ds_min` | n/a | Kiểm schema, lấy mẫu 5 % | như trên |
| **Công cụ nhỏ có spec rõ** (tools/, script) | **Opus: SPEC + test chấp nhận viết TRƯỚC** | DeepSeek | Theo sóng phụ thuộc | Bật | repo nháp trong `hp-world-work/`, hồ sơ edit | 120 | Test chấp nhận → Opus đọc mã | Dogfood §8 |
| Kiến trúc, chốt quyết định, kế hoạch, phản biện đối kháng cuối cùng, chấm điểm | **Opus** | Opus | n/a | n/a | n/a | n/a | n/a | Không giao DeepSeek |
| Ảnh chụp, đo GPU, Chrome | Sonnet hoặc Opus (khoá GPU `tools/qa/gpulock.mjs`) | **Không giao DeepSeek** | n/a | n/a | n/a | n/a | n/a | Quy tắc chủ dự án |

**Khi nào Opus PHẢI viết spec hoặc brief trước:**
- Spec sửa lỗi: khi nguyên nhân gốc nằm ở tương tác nhiều phần (cửa sổ thời gian, đồng hồ, trạng thái), khi một lần sửa trước đã trượt, khi lỗi ở mức 4, hoặc khi kết quả có TÊN quan sát được (mã lý do, dạng JSON trả về, tên hàm export).
  - Spec phải ghi HỢP ĐỒNG bằng test chấp nhận, đừng chỉ viết bằng lời. Bài học so2: spec bằng lời đặt tên `phone_split` mới, trong khi test của hợp đồng thật cần `phone`.
  - Spec và kiểm thử chấp nhận phải viết MÙ: chỉ từ finding + mã trước sửa, không xem commit sửa hay kiểm thử ẩn (bài học net4: spec viết sau khi có đáp án nên kết quả không dùng làm bằng chứng được).
- Brief phản biện: luôn được phép, nhưng CHỈ để soi THÊM. Không bao giờ để thay phạm vi.
- KHÔNG cần spec: lỗi đã có file:dòng và cách sửa trong finding, như các lỗi mức 2–3 ở một hàm.

---

## 3. Công cụ (tools/ai/)
| Tệp | Việc | Dòng lệnh chính |
|---|---|---|
| `ds_cc.mjs` | MỘT lần DeepSeek chạy trong Claude Code. Cấu hình riêng, hồ sơ quyền read/research/test/edit, `--deny` cho từng lần chạy, `--no-lessons` | `node tools/ai/ds_cc.mjs --profile edit --cwd <bản sao> --task-file t.md --model flash` |
| `ds_min.mjs` | Gọi thẳng API (không công cụ): `chat({messages, json, thinking, maxTokens ≥ 96000})`, có lá chắn | `import { chat } from './ds_min.mjs'` |
| `ds_lib.mjs` | Thư viện chung: `runDsCc` (luôn flash), `pool`, `prepWorkdir` (copy hoặc worktree), `extractJson`, `diffStat`, `tapSummary`, `costUsd`… | (thư viện) |
| **`ds_fanout.mjs`** | N việc song song có trần. Việc edit chạy trong bản sao riêng. Trả MỘT JSON (usage, usd, diff, lessons) | `node tools/ai/ds_fanout.mjs --jobs jobs.json --concurrency 6 --json-key summary` |
| **`ds_panel.mjs`** | Hội đồng phản biện nhiều lăng kính → gộp + khử trùng → D1…Dn. Cứu JSON khi một người hết lượt | `node tools/ai/ds_panel.mjs --cwd <bản chụp> --title "MP-3" --scope server/src,js/shared --brief b.md` |
| **`ds_bestof.mjs`** | k fixer → chấm bằng kiểm thử chấp nhận, suite, test tự viết, diff → chọn ứng viên + `selected.patch`. Bản sao mặc định `--mode worktree` (chỉ tệp đã commit). Tệp `--accept-file` và thư mục của nó TỰ ĐỘNG bị cấm Read với fixer (`acceptDeny`) và chỉ chép vào lúc chấm | `node tools/ai/ds_bestof.mjs --src <repo> --finding f.md [--spec s.md] --k 1 --copy-paths server/node_modules --accept "node --test _acc/x.test.mjs" --accept-file C:/…/x.test.mjs=_acc/x.test.mjs --suite "node --test --test-concurrency=1 server/test/"` |
| `logbook.mjs` | Hộp chờ duyệt của sổ tay (`inbox`, `add`, `size`) | `node tools/ai/logbook.mjs add --from claude --task X "bài học"` |

Test offline (không mạng, dùng ds_cc giả `tests/ai/fixtures/fake_ds_cc.mjs`): `node --test --test-concurrency=1 "tests/ai/*.test.mjs"` (39 test, ~34 s; `ds_safety.test.mjs` kiểm cách ly và lá chắn).

**Nơi làm việc:** bản sao và nhật ký mặc định nằm ở `C:/Users/Admin/hp-world-work/collab/{fanout,panel,bestof}/<thời điểm>/`.
- KHÔNG đặt trong %TEMP%, vì thư mục tạm của phiên từng bị xoá sạch.
- Công cụ không bao giờ xoá thư mục. Khi cần, dọn tay những thư mục mình đã tạo.
- **Bản sao mặc định là `mode: 'worktree'`** (`git worktree add --detach`, chỉ tệp đã commit) + `copyPaths: ['server/node_modules']` khi cần chạy suite máy chủ. Bản chép là bản thật, không phải junction, nên DeepSeek không đụng được node_modules của checkout chính.
  - `mode: 'copy'` chỉ chép tệp git theo dõi (`git ls-files --cached --others --exclude-standard`) + `.git` + `copyPaths`; KHÔNG chép tệp bị gitignore. src là git worktree (`.git` là tệp) thì copy bị từ chối.
  - Mọi mode: `prepWorkdir` liệt kê trước và TỪ CHỐI (không tạo gì) nếu bản sao sẽ chứa `.env*` (trừ `.env.example`), `server/data/` (trừ `server/data/filter/` đã commit), `*.pem`/`*.key`/`*.p12`/`*.pfx`, khoá ssh. `node_modules/` được miễn (chứng chỉ test của gói).

---

## 4. Mẫu đề cho DeepSeek
Nguyên tắc chung cho mọi đề:
- Đặt phần chung, dài và ổn định ở ĐẦU đề để hưởng cache.
- Nêu phạm vi bằng TỆP.
- Có quy tắc giới hạn làm việc: không thêm `cd`; lệnh bị từ chối thì không thử biến thể; viết JSON trước khi hết lượt.
- Kết thúc bằng MỘT object JSON có schema, kèm trường `lessons`.

**4.1 Phản biện:** dùng `reviewTask()` trong `ds_panel.mjs`. Đề gồm vai trò đối kháng, `CHANGE.diff` ở gốc repo, SCOPE, LENS, quy tắc bằng chứng file:dòng, brief "KHÔNG thu hẹp phạm vi", và schema `{mustFix:[{id,severity,issue,evidence,fix}],niceToHave,lessons}`.
- Chuẩn bị bản chụp: `git archive <head>` → thư mục trong hp-world-work, commit "snapshot", ghi `CHANGE.diff` = `git diff base head [-- phạm vi]`.
- Bản chụp không có lịch sử, nên DeepSeek không lục được bản sửa tương lai.

**4.2 Sửa lỗi:** dùng `fixTask()` trong `ds_bestof.mjs`. Đề gồm finding NGUYÊN VĂN, spec (nếu có), các bước nguyên nhân gốc → sửa tập trung → test hồi quy đỏ-trước-xanh-sau → chạy test → commit, và JSON `{summary,rootCause,filesChanged,testFiles,testsRun,lessons}`.
- Thêm vào đề: "giữ nguyên tên, mã lý do và dạng trả về hiện có trừ khi spec nói khác".

**4.3 Cài đặt từ spec (công cụ nhỏ):** xem đề trong `C:/Users/Admin/hp-world-work/collab/dogfood/run.mjs`.
- Đọc SPEC.md, các tệp dùng lại, rồi test chấp nhận → viết → chạy test tới khi xanh (KHÔNG sửa test có sẵn) → commit.
- JSON trả về có thêm trường `specGaps` (chỗ spec mơ hồ mà DeepSeek phải tự quyết). Trường này rất đáng đọc.

**4.4 Viết test:**
```
Viết test node:test cho <tệp>. Giá trị kỳ vọng phải VIẾT TAY từ <spec/tài liệu §…>, KHÔNG tính lại bằng chính module đang test.
Phủ: biên, kẹp, làm tròn, round-trip, giá trị lạ. Đặt ở tests/<khu>/<tên>.test.mjs; chạy được bằng "node --test" trần (không import three).
JSON cuối: {"summary","testFile","count","pass","fail","lessons":[]}
```
Kiểm: Opus cài 3–5 lỗi nhỏ vào mã (mỗi lỗi trong một bản sao). Test phải ĐỎ ở cả 3–5 bản. Bản nào xanh nghĩa là test có lỗ hổng, trả lại cho DeepSeek kèm tên lỗi đã cài.

**4.5 Bản đồ / hỏi đáp:**
```
Trả lời các câu sau về mã (hồ sơ read). Mỗi khẳng định kèm file:dòng; không chắc thì ghi "(chưa chắc)"; tính năng không có → "chưa có" + nơi đã tra.
JSON: {"answers":[{"q":1,"a":"…","evidence":["file:dòng"],"confidence":0–1}],"lessons":[]}
```

**4.6 Nội dung (ds_min, tắt suy luận):**
```js
chat({ json: true, thinking: false, maxTokens: 96000, messages: [
  { role: 'system', content: '<quy tắc: tiếng Việt có dấu; KHÔNG tên thương hiệu/nhãn hiệu thật (từ chung OK); độ dài ≤ N; JSON schema …>' },
  { role: 'user', content: '<bối cảnh ngắn + yêu cầu + 2 ví dụ mẫu>' }] })
```
Kiểm bằng script: parse JSON, kiểm độ dài, so với danh sách thương hiệu cấm, chống trùng. Sau đó Opus đọc 10–20 mẫu.

---

## 5. Mẫu điều phối trong Workflow script
```
Opus (kế hoạch, spec, test chấp nhận) ──► Sonnet agent (cơ học): chạy ds_fanout / ds_panel / ds_bestof, trả MỘT dòng JSON
                                      ──► Sonnet agent: chạy suite / đo / ảnh (khoá GPU) trên patch được chọn
Opus (đọc JSON + diff ngắn, chấm phát hiện, chốt) ──► áp patch vào worktree, commit
```
- **Agent gọi DeepSeek là agent Sonnet** (`model: 'sonnet'`). Việc của nó chỉ là chạy lệnh và trả dòng JSON, nên không cần Opus.
  - Opus chỉ vào cuộc ở hai đầu: viết spec, test, brief ở đầu, và chấm, chốt ở cuối.
- **Một tiến trình công cụ cho cả lô**, đừng để nhiều agent cùng gọi ds_cc. `ds_fanout` đã có trần song song và giữ thứ tự kết quả.
  - Trần gợi ý: 6 việc edit (mỗi việc có bản sao + suite riêng), 12 việc read/test (bộ đo đã chạy 12 cùng lúc ổn định).
- **Sóng theo phụ thuộc**: việc B cần sản phẩm của việc A thì chạy A trước, kiểm, chép vào, rồi mới chạy B.
  - Dogfood: `ds_fanout` (sóng 1) → `ds_panel` ∥ `ds_bestof` (sóng 2).
  - Việc độc lập thì chạy cùng một sóng.
- **Chấm TUẦN TỰ, chạy DeepSeek SONG SONG.** Suite máy chủ có thể tranh cổng hoặc DB nên `ds_bestof` chấm từng ứng viên một. Phần DeepSeek mới là phần chậm.
- **Ngân sách vòng**: tối đa 2 vòng kiểm → sửa cho mỗi workflow (quy tắc chủ dự án). Lỗi nhẹ còn lại gom thành một báo cáo.
- **Không để nhiều tiến trình ghi sổ tay cùng lúc.** `ds_fanout`, `ds_panel` và `ds_bestof` truyền `--no-lessons` và gom `lessons` vào JSON. Opus duyệt rồi ghi MỘT lần bằng `logbook.mjs add`.
- Giờ cao điểm DeepSeek (01–04 h và 06–10 h UTC, thứ Hai đến thứ Sáu) giá gấp đôi. Lô lớn như phản biện hội đồng nên chạy ngoài giờ đó nếu không gấp.

**Ví dụ: phản biện rồi sửa một đợt mã (một vòng)**
1. Opus tạo bản chụp, viết brief (10–20 dòng: thay đổi gì, bất biến, chỗ rủi ro).
2. Sonnet chạy `ds_panel` (~27 phút). Song song với việc đó, Opus tự phản biện những vùng khó (hình ảnh, vận hành, an toàn trẻ em).
3. Opus chấm D1…Dn theo §6, gộp với phát hiện của mình, chọn danh sách phải sửa.
4. Với mỗi lỗi: lỗi mức ≤ 3 và đã rõ → `ds_bestof --k 1 --finding`; lỗi khó hoặc mức 4 → Opus viết spec và test chấp nhận (MÙ), rồi chạy `ds_bestof --diverse` (F1 ∥ F1 + spec; giả thuyết F4, chưa đo). Tất cả chạy song song qua `ds_fanout`, hoặc nhiều lần `ds_bestof` trong một sóng.
5. Sonnet chạy suite đầy đủ và các cổng của dự án (diag, waterbfs, tour) trên nhánh tích hợp. Opus đọc diff và chốt.

---

## 6. Claude kiểm kết quả DeepSeek thế nào cho rẻ
Thứ tự từ rẻ đến đắt; dừng ngay khi đủ bằng chứng.
1. **Một dòng JSON trạng thái** (`ok`, `parsedCount`, `selected`, `usd`). Có `ok:false` hoặc không có JSON thì đọc `textTail` hoặc `stderrTail`, chưa cần đọc mã.
2. **Máy kiểm**: kiểm thử chấp nhận của Opus, suite, `node --check`, drift test. Việc này giao agent Sonnet chạy.
3. **Diff**: đọc `--stat` trước. Sau đó chỉ đọc các hunk ngoài test. Bản sửa F1 thường có 7–48 dòng ngoài test.
   - Diff > 100 dòng cho một lỗi nhỏ là dấu hiệu sửa lan man (so2-phone F1 có 102 dòng).
4. **Cài lỗi** cho test do DeepSeek viết (§4.4).
5. **Phát hiện phản biện**: mở đúng file:dòng của từng D-id và theo đường mã 1–2 bước.
   - Gắn nhãn match / thật-ngoài-danh-sách / nhiễu.
   - Nhiễu điển hình: "theo thiết kế" (cấp phép theo thời gian thực), suy đoán "chưa kiểm được", và lặt vặt về cú pháp tài liệu.
6. Chỉ khi các bước trên không đủ, Opus mới tự đọc mã sâu.

---

## 7. Lỗi thường gặp và cách chống
| Lỗi | Dấu hiệu | Cách chống |
|---|---|---|
| Suy luận ăn hết `max_tokens` | Nội dung rỗng; 24.000/24.000 token đều là suy luận | `maxTokens ≥ 96000`; `ds_min` báo lỗi rõ khi gặp; việc trích xuất hoặc nội dung thì `thinking:false` |
| Phạm vi rộng nên hết lượt | Không có JSON cuối (mp2b R1 lần đầu: max-turns 80 → mất $0,098; mp1 R2 correctness: 78 lượt, không JSON) | Phạm vi theo tệp; max-turns 150/120; quy tắc "viết JSON trước khi hết lượt"; `ds_panel` cứu JSON từ văn bản (ds_min, tắt suy luận) |
| Lặp lại lệnh bị cấm | 1–10 lần từ chối mỗi lần chạy (`cd …`, `node --import`, grep qua Bash) | Đề ghi rõ: "đã ở gốc repo, không cd; bị từ chối thì đọc mã" |
| Test tự viết luôn xanh | 30/30 ứng viên xanh, kể cả 5 ứng viên sai (3/18 lần chạy) | Kiểm thử chấp nhận độc lập (`ds_bestof --accept`, chép vào chỉ lúc chấm). Bộ đo dùng kiểm thử ẩn từ commit sửa thật; kiểm thử Opus viết mù chưa được đo |
| Fixer đọc được kiểm thử chấp nhận | Tệp `--accept-file` nằm ở chỗ Read của fixer với tới (vd. trong hp-world-work) | `ds_bestof` tự thêm deny Read cho từng tệp nguồn + thư mục của nó (`acceptDeny`, cả dạng `//c/…` và `//C:/…`; Claude Code áp luật Read cho cả Grep/Glob). Vẫn để tệp chấp nhận NGOÀI repo nguồn, vì test fixer tự viết chạy bằng `node --test` không bị deny |
| Best-of-k cùng đề sai giống nhau | net4: 0/3 | Đa dạng bằng ĐỀ (spec / không spec), không bằng bốc lại |
| Spec viết bằng lời lệch hợp đồng | so2 F3: `phone_split` ≠ `phone` | Hợp đồng ghi bằng test chấp nhận; spec nói "giữ tên/mã lý do hiện có" |
| Brief làm hẹp phản biện | R3: recall 10 % so với 22 % | Brief = danh sách soi THÊM (`ds_panel`) |
| Ghi sổ tay song song | Nhiều tiến trình đọc-sửa-ghi cùng tệp, dòng đè nhau | `--no-lessons`, gom lessons trong JSON, Opus ghi một lần |
| `node --test` lồng trong `node --test` | Tiến trình con thoát 0 dù test hỏng, do biến `NODE_TEST_CONTEXT` (phát hiện khi dogfood) | `ds_lib.runCmd` luôn bỏ biến này |
| Lá chắn báo bí mật | `lá chắn: phát hiện …` | KHÔNG lách. Bỏ tệp hoặc đoạn đó ra khỏi đề |
| Lỗ còn lại của cách ly | `node --test` trên tệp do DeepSeek viết có thể đọc mọi tệp trên đĩa (deny của Claude Code chỉ áp cho công cụ của nó) | Bản sao không chứa bí mật: `prepWorkdir` mặc định worktree, copy chỉ chép tệp git theo dõi, và từ chối khi gặp `.env*`/`server/data`/khoá (`tests/ai/ds_safety.test.mjs`). Tệp NGOÀI bản sao (vd. `C:/Users/Admin/hp-world/server/.env`) vẫn đọc được bằng đường dẫn tuyệt đối từ test tự viết — chỉ giảm được bằng cách chạy test tự viết dưới người dùng/hộp cát riêng (chưa làm) |
| Đề trích bí mật | Finding/spec/brief nguyên văn có URL tunnel hoặc mã mời | `runDsCc` và `ds_cc` chạy `guardText` trên đề trước khi spawn; báo → việc hỏng, không gửi |
| Đếm lượt sai khi DeepSeek dùng subagent Task | mp1 R1: báo 3 lượt nhưng tốn $0,66 | Đọc `usd` và `usage`, đừng chỉ đọc `turns` |
| Wall của một lần sửa gồm cả thời gian chấm | Suite máy chủ mất 2–2,5 phút mỗi ứng viên | Chấm tuần tự; chỉ chạy suite liên quan khi chọn ứng viên, suite đầy đủ chạy một lần trên bản chọn |
| Chép repo lớn | Mỗi cây ~145 MB, chép mất vài giây; hp-world đầy đủ có audit/ 1,85 GB | `mode: 'worktree'` + `copyPaths`, hoặc `exclude: ['audit']` |

---

## 8. Dogfood: chính các công cụ này được làm theo phương pháp trên (19/10/2026)
Cách làm:
- Opus viết `ds_lib.mjs` (chuyển từ bộ đo) và ds_cc giả.
- Opus viết SPEC và **kiểm thử chấp nhận TRƯỚC** cho từng công cụ (`collab/dogfood/specs/`, `tests/ai/ds_*.test.mjs`).
- DeepSeek-V4.1-Flash cài đặt bằng `ds_cc --profile edit` trong repo nháp `collab/dogfood/<tên>_r<vòng>/`.
- Opus đọc mã, chạy test, rồi chép bản được chấp nhận vào worktree.

| Công cụ | Sóng | DeepSeek wall | Lượt | USD | Test chấp nhận | Opus phải sửa |
|---|---|---|---|---|---|---|
| ds_fanout | 1 | 101 s | 16 | $0,019 | 16/16 ngay lần đầu | 0 lỗi. Ghi chú `specGaps` hợp lý (4 điểm). Opus sửa 1 tiểu tiết trong ds_lib: `headSha` in "fatal" ra stderr |
| ds_panel | 2 (song song với bestof) | 112 s | 16 | $0,021 | 7/7 (+ 7 test fanout vẫn xanh) ngay lần đầu | 2 tiểu tiết: dòng `YOUR LENS` bị thụt 2 khoảng trắng (lỗi do chính SPEC của Opus); cứu JSON dùng đuôi 2.000 ký tự → Opus đổi sang đọc toàn văn từ tệp `--out` (SPEC chưa nói rõ) |
| ds_bestof | 2 (song song với panel) | 137 s | 16 | $0,022 | 6/6 ngay lần đầu | 0 lỗi. Có 7 `specGaps` hợp lý; tự thêm kiểm tra `dest` của tệp chấp nhận phải nằm trong thư mục ứng viên |
| ds_bestof vòng 2 (`tasks` / `--diverse`) | 3 | 91 s | 21 | $0,016 | 7/7 ngay lần đầu (test mới đỏ trước khi giao) | 0 lỗi. DeepSeek tự ghi bài học vào §6 sổ tay trong repo NHÁP (không chép sang) |
| **Tổng** | 3 sóng | ~6 phút DeepSeek | 69 | **$0,078** | 4/4 lần giao đều xanh ngay lần đầu | 3 tiểu tiết, đều do SPEC chưa nói rõ |

Opus tự viết những phần sau: `ds_lib.mjs` (~220 dòng, chủ yếu chép từ bộ đo đã chạy thật), 3 SPEC (~200 dòng), 4 tệp test chấp nhận (~400 dòng), ds_cc giả.
- Phần việc của Opus lớn hơn phần mã DeepSeek viết (~830 dòng). Đổi lại, mã của DeepSeek không cần sửa logic, và mỗi vòng chỉ mất ~2 phút.
- Khi viết test cho thư viện, Opus phát hiện bẫy `NODE_TEST_CONTEXT`. Nếu không biết bẫy này, phần chấm của `ds_bestof` sẽ báo xanh sai khi chạy bên trong test.
- Bài học: SPEC + test chấp nhận của Opus chính là "hợp đồng". Lỗi còn sót lại nằm ở chỗ SPEC im lặng hoặc sai (thụt lề, toàn văn so với đuôi), không nằm ở khả năng viết mã của DeepSeek.
  - Vì vậy cần đọc kỹ `specGaps` mà DeepSeek trả về.
  - Phù hợp nhất cho mẫu spec + test: công cụ, script, module có ranh giới rõ. Đây KHÔNG phải số đo F4 cho sửa lỗi game.

**Chạy thật end-to-end (`collab/dogfood/smoke_bestof.mjs`):** `ds_bestof --diverse --k 2` trên ca mp2-ux1-tf của bộ đo.
- Kiểm thử ẩn của bộ đo được dùng làm kiểm thử chấp nhận (chỉ chép vào lúc chấm); suite là `tools/qa/mp2_c1_unit.mjs`; cách ly theo DENY của bộ đo.
- Kết quả: **cả 2 ứng viên đạt** chấp nhận, suite và test tự viết. Ứng viên được chọn là c1 (không spec, 10 dòng ngoài test), xếp trên c2 (có spec, 19 dòng).
- Wall 89 s (DeepSeek 88 s, chấm 2 s); $0,026; 31 và 35 lượt; 2–3 lệnh bị từ chối.
- Thư mục `_hidden` đã được gỡ khỏi cả hai bản sao; `selected.patch` đã ghi ra. Toàn bộ đường ống chạy đúng với DeepSeek thật.

**Chạy thật end-to-end trên ca KHÓ net4 (19/10, `collab/dogfood/e2e_net4.mjs`, log `e2e_net4.log`):** `ds_bestof --diverse --k 2`, DeepSeek-V4.1-Flash, kiểm thử ẩn của bộ đo làm kiểm thử chấp nhận, cách ly theo DENY của bộ đo.
- c1 (không spec): test tự viết xanh, **trượt** kiểm thử ẩn (client đồng hồ thật ở vmax·1,2 + 0,9 m/s vẫn không bị giữ lại), 48 dòng ngoài test, 50 lượt, $0,055.
- c2 (spec net4 — **nhiễm đáp án**): đạt kiểm thử ẩn, 55 dòng, 48 lượt, $0,068. Được chọn đúng nhờ kiểm thử chấp nhận; nếu chỉ dựa test tự viết thì cả hai đều xanh.
- Wall 491 s (DeepSeek 490 s, chấm 2 s); tổng $0,123; 1 lệnh bị từ chối mỗi ứng viên.
- Ý nghĩa: đường ống `--diverse` + kiểm thử chấp nhận chạy đúng trên ca khó và lặp lại mẫu cũ (F1 trượt net4 lần thứ 2). KHÔNG phải bằng chứng cho F4 vì spec vẫn là bản viết sau khi có đáp án (§1.4).
