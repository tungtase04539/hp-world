# SỔ TAY CHUNG CLAUDE ⇄ DEEPSEEK

Đây là sổ ghi chép sống, dùng chung cho Claude (người điều phối, chốt quyết định) và DeepSeek (thành viên đội).
- **Ai đọc:** mọi lần gọi DeepSeek qua `tools/ai/` đều gửi kèm sổ này ở đầu (phần đầu được cache nên gần như miễn phí). Claude đọc sổ trước mỗi việc có DeepSeek.
- **Ghi thế nào:** ngắn, cụ thể, có bằng chứng (số đo, commit, đường dẫn).
- **Hộp chờ duyệt (§6):** sau mỗi lần chạy, `tools/ai/ds_cc.mjs` tự đưa vào §6 trường `lessons` mà DeepSeek trả về. Claude duyệt: chuyển lên §4/§5 hoặc xoá.
- **Giữ gọn:** sổ giữ dưới ~40 KB (`node tools/ai/logbook.mjs size`).
- **Không trùng KNOWLEDGE.md:** kiến thức KỸ THUẬT của game nằm ở `KNOWLEDGE.md`, và DeepSeek hiểu app qua `docs/ai/DS_HIEU_APP.md`. Sổ này chỉ ghi CÁCH PHỐI HỢP và NĂNG LỰC ĐÃ KIỂM CHỨNG.

## 1. Đang làm / cần làm (bảng việc — Claude cập nhật)
- **[22/10 — việc còn treo sau các đợt hình ảnh 6/7 + cây]** (đã phát hành 5ee27ed; (1)–(4) GỘP ở nhánh `w7rint`, xem KNOWLEDGE §10):
  (1) ~~góc tour `nhnn`~~ XONG (w7ra: tour đi bộ 2D trên footprint + claim `ben_binh` thôi cắt khối thuộc địa; tour nay thấy toà NHNN);
  (2) ~~pano_275 h135~~ XONG (w7rd: cellsink điểm bất động, dãy trường 3 tầng sống lại); (3) ~~cây sát camera / bụi chậu~~ XONG phần
  chính (w7rt: cổng ảnh thay PANO_CLEAR, 1.644 nhóm bụi/chậu) — FIXER w7rint vòng 1: view giữa khung không có cây gần ⇒ cấm (bằng
  chứng âm), ~~chậu dày hơn ảnh~~ (mỗi bụi thật một lần, hàng rào là thuộc tính nhóm); còn: hạt cây trên vạch hố cây khi cây thật xa
  hơn (thử bề rộng góc theo nhãn tán → giám khảo thua 3:21, bỏ; w2-minor 23/10 thử chân thân trong ảnh → thua 12:24, bỏ — VẪN TREO), chậu ban công (citygen); ~~biển catalog mất ở 471_h135 'HẢI SẢN'/388_h180 'TẠP HÓA' do luật vân tay D4~~
  XONG w2-minor (biển theo tia ảnh); ~~Đền Nghè dải diêm đen~~ XONG; ~~góc tour sát thân cây~~ XONG (còn bụi ở `bridge`); (4) đợt 7 phần còn lại: B3/B5/B6 + WP7-C atlas + WP7-D GỘP; CÒN: B4 tắt (thua 2 bản, chờ vân tay có ghi chú
  ảnh), B7 trệt mở có chiều sâu (dùng `OPEN_BOX`/`OPEN_GROUND`), 4 ô atlas C3 chưa SETS nào chọn, mip gamma-đúng; (5) Đợt 1 D1-24 (tư thế cử chỉ trong
  shader người) nay mở được vì đợt 7 đã gộp; (6) phần MÁY CHỦ của Đợt 0 chạy ở lần bật máy chủ tới — sao lưu Postgres trước, Docker
  Desktop cần khởi động lại (treo 22/10). (7) Đợt 1 đã gộp vào nhánh `dot1int` (23/10, KNOWLEDGE §10) — chờ phiên chính gộp vào
  dot3; `mp2_nonet` đỏ do `js/dot1.js` import tĩnh `js/ui/*` + `js/net/social.js` (cần chủ dự án chọn hướng); phần MÁY CHỦ Đợt 1
  (migration 050–054, khoá env SERVER §11.5) chạy cùng lần bật máy chủ tới.
- **[ĐÃ ĐO 21/10 → GIỮ BẬT SUY LUẬN khi đọc ảnh]** Chủ dự án: "thử đi, không ổn thì hoàn tác". 30 góc đọc lại `--no-thinking`
  (0,0017 USD/ảnh, 13 s) so với bản bật suy luận (0,0047 USD/ảnh); Opus chấm MÙ 8 nhóm trường × 30 góc với ảnh thật: BẬT thắng 71,
  TẮT thắng 17, ngang 152; bịa/sai lớn: bật 7 góc, tắt 12. Tắt kém rõ ở số tầng (13:2), cây (14:1), đất trống (10:1), tầng trệt (10:3)
  → KHÔNG dùng tắt suy luận cho đọc ảnh; lượt đọc 4.385 góc giữ nguyên (chưa từng đổi, không cần hoàn tác). Dữ liệu: `hp-world-work/wave6/think_ab/`.
- **[sẵn sàng dùng]** Phương pháp phối hợp `docs/ai/PHOI_HOP.md` (bảng quyết định loại việc → giao thức) + công cụ
  `tools/ai/ds_fanout.mjs` / `ds_panel.mjs` / `ds_bestof.mjs` (test offline `node --test --test-concurrency=1 "tests/ai/*.test.mjs"` (39 test, ~34 s)).
  Mặc định cho GĐ3: phản biện = `ds_panel` bổ sung cho Opus (tạm thời, n = 3 × 1 lần); sửa lỗi = F1 + Opus kiểm ĐỘC LẬP; lỗi khó/mức 4 = `--diverse` + kiểm thử chấp nhận Opus viết MÙ + Opus đọc CẢ HAI diff — F4 đã đo thực địa n = 14 (PHOI_HOP §1.5).
- **[cần đo thêm]** F4 so với kiểm thử ẩn từ commit sửa thật (thực địa 19/10 chỉ có kiểm thử Opus viết mù); thêm ca đua/thứ tự vào kiểm thử chấp nhận rồi đo lại xem có tách được ứng viên sai không; đối chứng phản biện cùng chi phí (hợp 3×R1 so với R2; ds_panel có/không brief, ≥ 2 lần/đợt); ds_panel thật trên đợt mã GĐ3 đầu tiên.
- **[ĐÃ DUYỆT 21/10]** Lối chơi: chủ dự án duyệt toàn bộ phương án đề xuất (`docs/research/NGHIEN_CUU_LOI_CHOI_2026-10.md` §0: chat mở dần theo tin cậy, 12+, 60 phút/ngày cho dưới 18, tắt mua bán giữa người chơi, kênh dự phòng khi quá tải). Thứ tự làm theo §4.1 (Đợt 0 tuân thủ + an toàn trước). Giai đoạn 3 "Đời sống thành phố" theo KE_HOACH §5 + SS-1, NV-1.
  Vai trò dự kiến của DeepSeek: phản biện chéo mọi kế hoạch/đợt mã; viết test có kiểm bằng cài lỗi; rà lệch hằng số/tài liệu; soát bảo mật tĩnh; soạn nội dung tiếng Việt (thực đơn, lời thoại), luôn có Claude duyệt.
- **[tạm dừng]** DS-1 vùng cách ly tự viết (docs/ai/DEEPSEEK_SPEC.md). Đã thay bằng DeepSeek chạy trong Claude Code (`tools/ai/ds_cc.mjs`).

## 2. Đã làm (mới nhất ở trên)
- **2026-10-22 ĐỢT 1 "THẤY NHAU" — 24/25 GÓI + VÒNG SỬA 1 (nhánh `dot1`, chưa triển khai; `hp-world-work/dot1/`):** thang tin cậy 3 mức,
  bạn bè (trà đá + mã trao tay), tin riêng chỉ giữa bạn, ghế đá, 24 cử chỉ + tủ đồ nhập vai, link hẹn theo tuổi, điều khiển chạm thế hệ 2,
  gõ tiếng Việt, cài như app, VL-A (D1-24 để sau trên `dot1b`). 7 sóng `ds_bestof` (F4 k = 2 cho gói an toàn, F1 cho phần còn lại) rồi
  **vòng sửa 1**: 20 phát hiện phản biện đã xác nhận — 2 mức 4 qua F4 k = 2 song song (xoá tài khoản giữ bằng chứng báo cáo mở: chọn
  c2, loại c1 vì chỉ giữ khi dòng chat_log còn sống; chữ chat ≤ 420 byte: chọn c2), 18 chỗ Opus tự sửa (≤ ~30 dòng mỗi chỗ) TRONG LÚC
  DeepSeek chạy, + 1 lỗi ngoài danh sách do `tests/pages` bắt (`spawns.js` bị loại khỏi bản dựng). Suite máy chủ 474 test, 472 qua,
  1 bỏ qua (SO-9), 1 trượt chập chờn có sẵn ở mốc (`gw_busy_mount` "farming BUSY", chạy riêng 3/3 qua); chấp nhận mù 102/102 (11 tệp +
  `r1_fix`); `tests/net` 329/329; `tests/pages` 24/24. **DeepSeek cả Đợt 1: $3,86 (7 sóng: A 0,61 · B 0,72 · C 0,72 · D 0,80 ·
  E 0,50 · F 0,38 · G 0,14) + $0,17 vòng sửa 1 (r1b 0,057 + r1e 0,108) = ~$4,03** (deepseek-flash, chỉ giờ thấp điểm). Bài học phối hợp:
  1. **`acc.mjs --pattern` áp mẫu tên cho MỌI tệp trong cùng lệnh:** chấm r1b dùng `--pattern ^B r1_fix a10_client_pure` nên test ime
     của a10 (kỳ vọng cũ 140 emoji) bị bỏ qua và "acceptOk" là giả. Tệp có mẫu → một `--accept` riêng; tệp cũ chạy đủ ở lệnh khác.
  2. **Phát hiện đổi hợp đồng ⇒ grep MỌI kỳ vọng cũ trước khi giao** (test repo, test Đợt 0, kiểm thử chấp nhận mù) và ghi vào đề "các
     test này PHẢI đổi, ghi rõ lý do". Không ghi thì: một ứng viên báo specGaps đúng (social_client 140 emoji) nhưng trượt suite; ứng
     viên kia lách test Đợt 0 bằng điều kiện sai ("chỉ giữ khi dòng chat còn") — đạt suite mà hỏng đúng ca phát hiện nhắm tới.
  3. **F4 cho việc ≤ 30 dòng vẫn đáng khi là mức 4:** 2 lần chạy chỉ $0,17 và Opus làm 18 chỗ khác song song; giá trị nằm ở việc ĐỌC hai
     bản (một bản sai tinh vi), không ở số dòng.
  4. **Bộ đếm/cache "chưa nạp" phải đóng, và kiểm chặn bằng PHIÊN chứ không bằng id** — 4/20 phát hiện cùng gốc này (prefs, DM, link
     hẹn, trà đá); thêm vào checklist đọc diff gói xã hội đợt sau (chi tiết KNOWLEDGE §8d "Vòng sửa 1").
- **2026-10-22 ĐỢT 0 — VÒNG SỬA 2 (2 phát hiện còn sót sau vòng 1; nhánh `dot0`, chưa triển khai):** (a) chữ Latin giả mức 4 — vòng 1 vá
  bằng bảng liệt kê nên "ⱬalo", "ᶎalo", "zaᶅo" vẫn lọt chat: nay luật CHUNG theo thuộc tính Unicode (mọi chữ `Script=Latin` ngoài
  ASCII không phải chữ Việt ⇒ `mixed_script`, và đứng thay được BẤT KỲ chữ nào khi so với tên nền tảng ⇒ `handle`), test duyệt hết
  1.176 chữ Latin U+0080–U+1FFFF (F4 `ds_bestof` k=2, chọn c2 = đề có ghi chú; cả hai đạt chấm, c2 có chặn "?"/"??" khớp "fb" và giữ
  ngoại lệ "line" đúng ghi chú); (b) phủ quyết "nhà 2 vợ chồng" của vòng 1 che tên phố viết thường ("ở 15 hàng kênh") — Opus tự sửa
  (~35 dòng). Suite máy chủ + chấp nhận mù a1–a8, a10, a15 xanh. **DeepSeek cả Đợt 0: $2,02 (15 gói) + $0,56 (vòng 1) + $0,17 (vòng 2)
  = ~$2,75** (deepseek-flash, chỉ giờ thấp điểm). Bài học phối hợp:
  1. **Lỗi "thiếu một mục trong danh sách" phải sửa bằng THUỘC TÍNH, kèm test DUYỆT HẾT miền:** đề vòng 1 chỉ nêu ví dụ ⇒ DeepSeek thêm
     đúng các ví dụ vào bảng, phản biện tìm ngay chữ kế bên. Đề vòng 2 ghi "tính chất bắt buộc" + "test liệt kê mọi code point" ⇒ cả hai
     ứng viên làm luật chung, chạy < 3 s.
  2. **Sửa một dương tính giả an toàn trẻ em phải kèm câu "vẫn phải chặn" cùng TIỀN TỐ:** phủ quyết "vợ/hàng/bà…" vòng 1 không có test
     nào với tên phố bắt đầu bằng chính các từ đó ("hàng kênh", "võ nguyên giáp") — nay mỗi từ phủ quyết có cặp câu qua/chặn.
  3. **Xếp hạng tự động của `ds_bestof` (cùng đạt) không thay được việc đọc diff:** công cụ chọn c1 (rẻ hơn), Opus chọn c2 vì c1 thiếu
     hai chặn biên ghi trong đề (khớp "??" với tên 2 chữ, "line" cần ngữ cảnh) mà kiểm thử ẩn không đo.
  4. **Việc ≤ ~30 dòng mà Opus đã đọc mã thì Opus tự làm song song lúc DeepSeek chạy** (khác vùng mã, `git apply --3way`): tiết kiệm một
     lần chấm suite ~6 phút/ứng viên; xung đột chỉ ở đuôi tệp fixture, gộp tay giữ cả hai phía.
- **2026-10-22 ĐỢT 0 — TUÂN THỦ + AN TOÀN TRẺ EM (nhánh `dot0`, chưa triển khai; `hp-world-work/dot0/`):** 15 gói việc (D0-1…D0-15:
  nhóm tuổi tự khai + chặn dưới 12, 60 phút/ngày cho dưới 18, cổng chat tạm thời + 44 câu soạn sẵn, lọc địa chỉ/trường, leo thang báo
  cáo đêm đầu + hạn xoá, tắt mua bán, vỏ app + biểu tượng, trang chính sách, trang quản trị, yêu cầu xoá tài khoản trong game) rồi
  **vòng sửa 1** cho 25 phát hiện phản biện (4 lần `ds_bestof` SONG SONG chia theo TỆP: bộ lọc F4 k=2, xoá tài khoản/báo cáo F1,
  đua lúc vào game + giờ chơi qua 0 giờ F1, client F1; Opus tự viết `privacy.html` + tài liệu). Kiểm thử chấp nhận mù 52/52, suite
  máy chủ 334 test 0 trượt mới, test client 168. **DeepSeek: ~$2,02 cho 15 gói + $0,56 vòng sửa 1 = ~$2,58** (deepseek-flash, chỉ giờ
  thấp điểm). Bài học phối hợp:
  1. **Chứng minh lệnh chấm trên bản sao chưa sửa, đủ cả PHẦN DỰNG** — không chỉ kiểm `DOT0_WT` trỏ đúng bản sao. `harness/acc.mjs`
     không tạo junction `server/node_modules` mà `_lib.mjs` cần ⇒ a4/a5 "trượt" giả lúc chấm (2 lần chạy); chạy lại trong worktree mới thấy
     xanh. Lệnh chấm test máy chủ dùng chung một script có junction (`acc15.mjs`).
  2. **Chia việc theo TỆP, không theo phát hiện:** 25 phát hiện gom thành 4 phạm vi không chung tệp (mỗi đề ghi rõ "KHÔNG sửa …, người khác
     đang sửa") ⇒ chạy song song ~45 phút, gộp `git apply --3way` 0 xung đột. Tài liệu + trang chính sách để Opus viết sau cùng (câu chữ
     phụ thuộc quyết định của mọi nhánh).
  3. **Khối DECISIONS trong đề** (quyết định Opus ghi đè spec, kèm câu "phải chặn / phải qua" nguyên văn) cho F1 k=1 đạt ngay ở cả 3 gói
     (0 lần chạy sửa lại); ghi chú v2 đúng gốc ("so stop-word theo DẤU", phủ quyết danh từ trước "số") làm bản k=2 có ghi chú tốt hơn rõ.
  4. **Vẫn phải tự dò câu thật sau khi test xanh:** cả hai ứng viên bộ lọc đều chặn nhầm "rẽ phải ở ngã 3 Lạch Tray", "ở map 2 …",
     "hẻm ba con mèo" (luật mới mở rộng cửa sổ ngữ cảnh) vì corpus không có câu chỉ đường/trong game — Opus thêm phủ quyết + test.
- **2026-10-19 R1 VÒNG SỬA PHẢN BIỆN (9 phát hiện sau tích hợp G1–G7; `hp-world-work/sweep/r1fix/`):** F1 ×3 (net, session, css) +
  F4 `--diverse --k 2` ×2 (lọc chat mức 4 + báo cáo tự hại); tài liệu VAN_HANH do Opus viết. DeepSeek ~$0,47, 3–5 phút mỗi lần chạy.
  F4: cả hai lần chọn bản CÓ spec (lọc chat: bản không spec trượt chấp nhận; báo cáo tự hại: cả hai đạt, chọn spec vì đúng hợp đồng
  trả lời `{ref:0, flagged:true}` + thử lại có trần). F1: 3/3 đúng theo kiểm độc lập, nhưng Opus sửa thêm 2 chỗ (net: hết trần
  dựng worker vẫn xin vé mãi; css: `line-height` 34 px làm giãn mọi hàng của dòng xuống hàng → thay bằng đệm dòng). KNOWLEDGE §10.
- **2026-10-19 ĐỢT SỬA 25 LỖI (7 nhóm, Opus điều phối, DeepSeek-V4.1-Flash sửa; tích hợp `--no-ff` 0 xung đột mã):**
  - G1 bộ lọc chat (3: LEET-EDGE, UNEVEN-SPLIT, SELFHARM-INCITEMENT) · G2 máy chủ chat (4) · G3 auth + lưu tiến trình (2) · G4 gateway/move (2) · G5 client mạng (8) · G6 giao diện cảm ứng (3) · G7 vận hành/tài liệu (3). Chi tiết KNOWLEDGE §10, số đo PHOI_HOP §1.5.
  - F1 11 lỗi, F4 (`--diverse --k 2`) 14 lỗi; DeepSeek ~$1,64 tổng. Đầu ra + kiểm thử chấp nhận: `C:/Users/Admin/hp-world-work/sweep/<nhóm>/`.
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
| **Giám khảo ảnh REAL↔GAME (vision)** | 160 view so với Opus: theo pano r 0,77 / Spearman 0,71, MAE 0,36 điểm (ánh xạ ≈ %/10); lỗi liệt kê ~95 % đúng; SD lặp 3,5 %/view; $0,0016/view (suy luận bật) | 19/10 | `ds_pano_compare.mjs`: xếp hạng + danh sách lỗi; chênh nhỏ trên 1 pano và ngưỡng tuyệt đối thì Opus kiểm |
| Giám khảo — chạy đủ 4.408 view + Opus kiểm 40 view | TB 54,4 %, 0 view ≥ 80 %; Opus r 0,69 ở nhóm ngẫu nhiên (0,96 toàn dải là do mẫu hai đầu), ánh xạ cao hơn Opus +0,8–0,9 điểm ở dải 45–65 %; $11,3 | 19/10 | Tin THỨ HẠNG ở mức vừa; mức tuyệt đối trừ ~0,8–0,9 điểm Opus |
| Gom cụm 30,7 k lỗi (1M ngữ cảnh → phân loại từng dòng → hợp nhất) | 101 cụm → 28 nhóm; nhóm hợp lý nhưng **nguyên nhân gốc sai ở ~1/3 nhóm lớn** (nói "chưa có lớp X" khi đã có bằng chứng pano); reduce bỏ sót 7 cụm; ~$1,2 | 19/10 | `ds_pano_cluster.mjs`; Opus grep mã từng nguyên nhân trước khi đưa vào kế hoạch |
| Tốc độ API (Flash) | 282 token/s; suy luận làm chậm ~7,7× cho cùng đầu ra; 16 lời gọi song song = thời gian 1 lời gọi; cache hit rẻ 27× | 18/10 | Song song mạnh tay; tắt suy luận cho trích xuất/nội dung; phần chung đặt đầu đề |
| **Sửa lỗi rõ một mình (F1) — thực địa** | 11 lỗi: 8 đúng nguyên trạng, 1 một phần, **2 sai với test tự viết xanh** (bắt bằng harness độc lập của Opus); $0,01–0,10; 2,5–22 phút | 19/10 | Mặc định cho lỗi rõ/tài liệu/CSS, nhưng LUÔN có kiểm độc lập của Opus |
| **Lỗi khó F4 `--diverse --k 2` — thực địa** | 14 lỗi: ≥ 1 ứng viên đạt 14/14; có spec 14/14, không spec 10/14; 2/10 bản không-spec đạt chấp nhận vẫn lỗi (đua, thứ tự cổng); $0,04–0,16; 5–18 phút | 19/10 | Lỗi khó/an toàn/chống gian lận; Opus đọc cả hai diff, không theo thứ hạng diff nhỏ nhất |
| Kiểm thử chấp nhận Opus viết mù | 25/25 đỏ trên dot3 đúng lý do; nhưng 4 lần chính kiểm thử sai (quá chặt / ca không phải mẫu) | 19/10 | Ca mọi ứng viên cùng trượt → kiểm lại trên mã gốc; khẳng định BẤT BIẾN, không giá trị chính xác |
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
- **(đợt 25 lỗi 19/10) Kiểm thử chấp nhận viết mù cũng có thể SAI.** 4 lần: `chó1` chép từ đề (`chó` một mình không phải mẫu; `chó.` qua trên dot3), token mới CHÍNH XÁC ở MULTITAB (nhận token rồi thử lại thì nó xoay tiếp — hợp lệ), câu cũ còn dưới ~~gạch~~, ngoại lệ xuống dòng. Khi mọi ứng viên trượt cùng một ca: chạy ca đó + ca đối chứng trên mã gốc (10 s), đọc dòng khẳng định trượt; khẳng định bất biến ("token còn sống, không cũ hơn"), không giá trị chính xác; test tài liệu so theo mục/đoạn, bỏ qua chữ gạch ngang. Chấm lại các thư mục ứng viên có sẵn là rẻ.
- **`--diverse` đáng tiền ở lỗi khó.** Bản không spec trượt 4/14 (lọc chat chọn luật mép ngây thơ mở `5ex`/`$ex`/`đi7`; auth đặt giới hạn TRƯỚC phát hiện dùng lại → 429 che `refresh_reused`; chống gian lận thả mẫu bận vô hạn → kẻ giả không bao giờ bị chấm) và test tự viết của nó đều xanh. Spec chỉ giúp khi nó NÊU hồi quy mà luật đơn giản sẽ mở (tìm bằng cách dò dot3 trước khi viết) và ghi bất biến thứ tự/an ninh thành HỢP ĐỒNG ("429 không bao giờ che refresh_reused").
- **Viết từng bất biến thành một `test()` riêng**; chống gian lận phải có ca NGƯỜI TRUNG THỰC và ca KẺ GIAN; thêm ít nhất một ca đua/thứ tự (hai cờ đồng thời; bị mute + quá dài). 8/8 ứng viên G2 đều đạt chấp nhận — đua INSERT, thứ tự cổng, cache cũ chỉ thấy khi Opus đọc diff.
- **`ds_bestof` xếp diff nhỏ nhất đạt lên đầu — không chọn theo thứ hạng.** Hai lần bản đứng đầu là bản yếu hơn (FLOOD c1 đua INSERT; REJECT c1 đổi thứ tự cổng và await flagReport trong đường trả lời). Ngược lại, bản không spec có thể ĐƠN GIẢN hơn spec mà vẫn đúng (PERSIST: nhận hàng retry lúc GHI thay vì lúc dựng lô, 45 so với 95 dòng). Chọn = chấp nhận + Opus đọc cả hai diff + cỡ diff, không phải "theo spec hay không".
- **F1 lỗi "rõ" vẫn cần Opus kiểm độc lập.** 2/4 F1 ở client mạng có test tự viết xanh nhưng sai (NEVER-LIVE hẹn lại joinTimer mỗi 15 s với độ trễ ≥ 15 s → không bao giờ chạy; PROTO để `conn='closed'` → không vào Khám phá). Harness node cho net.js (DOM lười, Worker/fetch giả, placePlayer trích từ main.js, Validator thật sau vòng codec) bắt cả hai trong vài giây: `hp-world-work/sweep/g5net/acc/net_harness.mjs`.
- **Bộ lọc an toàn trẻ em: giữ danh sách dò teencode ngắn** (`thật c ak`, `k ms đâu`…) và chạy trên MỌI thay đổi tokenizer. Test tự viết và danh sách lành mạnh trong đề không bắt được dương tính giả kiểu ghép nhầm chữ tắt.
- **Fixer hay sửa tệp NGOÀI phạm vi nhóm** (session.js ở G4). So `diff --stat` với danh sách tệp, bỏ hunk thừa bằng `apply --exclude`.
- **Song song có giá thời gian:** 3 lượt `--diverse` song song (6 phiên DeepSeek + chấm) ~15 phút mỗi lượt (800–860 s/ứng viên); 1 lượt riêng ~5 phút. Giữ ≤ 4 phiên edit cùng lúc. Lỗi sev-1 rõ vẫn tốn 12 phút / 34 lượt → khởi chạy nền TRƯỚC rồi viết kiểm thử chấp nhận của lỗi khó trong lúc chờ. Lỗi cùng tệp nhưng khác vùng chạy song song + `apply --3way`: 0 xung đột, tiết kiệm ~40 phút.
- **CSS/bố cục:** kiểm thử chấp nhận = script QA Chrome của Opus; ghi `--baseline` trên mã CHƯA sửa trước khi giao, dặn DeepSeek bỏ test node. Bẫy độ ưu tiên: `body.touch #x` thắng `#x` trong media query cũ → đặt luật mới trong media query chỉ phủ KHE, và ghi rõ trong finding.
- **Hồ sơ `test` của ds_cc chỉ cho lệnh bắt đầu bằng `node --test`.** Với tests/net đưa sẵn dạng `node --test --import ./tests/net/register.mjs …`. Suite máy chủ chạy cùng lúc với nhóm khác có thể trượt giả → chạy lại riêng tệp trượt trước khi kết luận.
- **Lá chắn chặn Read `.env*` nên chặn cả `server/.env.example`** → finding đụng tệp này luôn chỉ sửa được một phần; Opus tự sửa hoặc để ngoài phạm vi DeepSeek. Với "lối thoát hiểm" vận hành, kiểm NGỮ NGHĨA vận hành chứ không chỉ mã (Postgres giữ mật khẩu cũ trong volume — biến môi trường một mình không đủ).
- **Mẹo kiểm thử máy chủ:** job định kỳ → `startServer({features})` + bọc `register` của đúng feature bằng `Object.create(app, {timers})`; giới hạn theo thời gian → dời `Date.now` thay vì ngủ; đồng hồ máy chủ giả = gán `s.app.nowMs = () => T` sau khi kết nối + 45 ms thật/tin (dưới xô STATE 25/s); mô hình client trung thực phải áp MỌI CORRECT (không thì test giả làm kẻ gian, thiệt hại bị thổi phồng).
- **Tài liệu có thể lỗi thời** (README, AUDIT_RESUME, KNOWLEDGE §3 cũ): đối chiếu với mã + KNOWLEDGE §10 trước khi tin. DeepSeek đã phát hiện và ghi trong DS_HIEU_APP §1.3.

- **(R1 19/10) F1 "đúng" vẫn có thể chưa đủ:** bản sửa đạt finding nhưng bỏ sót hệ quả kề bên (trần dựng worker đạt nhưng vòng xin vé
  vẫn chạy mãi; CSS đúng hình học nhưng xấu ở dòng xuống hàng). Opus đọc diff hỏi "còn đường nào chạy tiếp sau nhánh vừa sửa?" và
  xem ẢNH QA, không chỉ số ĐẠT.
- **(R1) Bộ lọc an toàn: khi finding đề xuất luật rộng ("không bao giờ đổi nhãn nếu có ngôi 1 ở bất kỳ đâu"), dò HEAD với câu xúi
  giục rõ có ngôi 1 ở chỗ khác** (`tao nói thật mày tự tử đi`) trước khi viết spec — luật rộng sẽ thả chúng. Spec chọn phạm vi hẹp
  (ngôi 1 GIỮA đại từ và hành vi, hoặc lời hẹn với/cùng) và ghi cả hai phía thành kiểm thử chấp nhận.
- **(21/10, phản biện Đợt 6) Hội đồng `ds_panel` trên diff > 100 KB:** lượt 1 ($0,59) cả 3 người hết max-turns, KHÔNG JSON; lượt 2 ghi
  NGÂN SÁCH lời gọi tường minh (35 lời gọi) + danh sách tệp từng lăng kính + `--max-turns 50` ⇒ $0,22, 7 phát hiện (Opus xét: 3 nhận,
  2 đúng nhưng nhẹ, 2 bác). Phát hiện panel vẫn phải kiểm mã: D3 đọc nhầm bit 2048 của r[8] (hiên quán, hợp lệ) thành bit đông người.
- **(21/10) `ds_cc --budget` tính theo GIÁ CLAUDE** (Claude Code không biết giá deepseek-flash) ⇒ `--budget 1` dừng sau 18 lượt
  (`error_max_budget_usd`) dù thực chi DeepSeek vài xu. Việc sửa: `--budget 5` trở lên; giới hạn thật bằng `--max-turns`.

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
