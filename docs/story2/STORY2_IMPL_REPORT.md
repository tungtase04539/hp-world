# STORY2-IMPL — Ba người, bốn suất

## Phạm vi đã dựng

- Thay 18 cảnh main S30 bằng bản chốt VI/EN `TRUYEN_V2.md`; không có `OWNER_FEEDBACK.md` tại thời điểm thực hiện. Đặc tả được lập trước triển khai, phần cuối ghi lại ánh xạ runtime thực tế. Bản xuất là `TRUYEN_V2_DUNG.md`.
- Đối chiếu 500 đoạn lời thoại/lời dẫn VI/EN với bản nguồn: nguyên chữ sau khi ghép các bong bóng; markup nút chuyển thành điều khiển UI. Không dịch lại. Giữ các lựa chọn và nhánh phản hồi.
- Giữ ID `story.N.3`, rewards rỗng của 18 cảnh/tổng từng chương, cơ chế ledger quà khởi nghiệp, sự kiện `hp3d:phone-open` với `{app:'map',layer:'experience'}` và các móc thiên phú của base. Migration195 giữ cảnh/chương đã nhận thưởng; chỉ khởi động lại chương pre32 chưa có receipt cuối chương.
- Cờ loại trừ lưu trong `choices.flags`, truyền qua scene/reload cả solo và online; thiếu cờ lấy biến thể đầu. Test 512 tổ hợp lựa chọn qua cả 18 cảnh xác nhận kết thúc và chỉ hiện callback đúng điều kiện.
- Ngồi, ăn, xoay/đi/chạy, chụp ảnh lưu thật, tin nhắn, ghim/chỉ đường và vòng đá cầu dùng hệ có sẵn. ACK ở node dialogue dùng chung quest reducer; online vẫn kiểm vị trí server, không coi camera client là chứng thực kinh tế.
- NPC có tên dùng NPC4: Linh31/P2, Phúc29/P2, Thảo05/P7, Trực09/P3, Thắng18/P3. Neo theo cảnh; cổng cảng và quảng trường là điểm công cộng. Ảnh cũ hai mặt là SVG tự vẽ; cây phượng và cành hoa/đĩa đậy dựng thủ tục.

## Quyết định dựng và giới hạn

- Dùng một bước `talk/conversation` với ACK tại đoạn cần thao tác, không tạo hệ quest song song. Việc tới điểm được chỉ đường và kiểm vị trí khi bắt đầu/trò chuyện; hành trình từ cuối2.3 tới sân nằm ở đầu3.1.
- Theo phương án dự phòng trong V2_NOTES, thoại4.1/5.1 diễn ra trước khi lên xe, rồi dùng hai chuyến V2_3/V2_4 75 giây của hệ ride hiện hữu. Không đổi câu chữ để giả phụ đề giữa chuyến. Chuyến xe có nút bỏ cảnh; lượt đo solo giữ đủ75 giây.
- Ảnh SVG thay vì JPEG; nội dung ảnh ba người/bốn suất và mặt sau được tự dựng. Không sử dụng ảnh có quyền chưa rõ.
- Một số động tác biểu cảm/diễn xuất thể hiện bằng lời dẫn và actor neo tại chỗ theo phương án notes cho phép; NPC cuối truyện chưa có hoạt cảnh tự ngồi xuống. Người chơi thực sự dùng ghế D1. Không chứng nhận chất lượng hoạt hình điện ảnh.

## Kiểm tra

| Nhóm | Kết quả |
|---|---|
| `node --check` | 27 JS/MJS triển khai không lỗi; runner và module phân loại kết quả sửa sau QA kiểm lại riêng |
| Content dot3q | PASS:143 quest,48 dialogue,13 NPC |
| Quest/story có loader | 31/31; thêm V2 đầy đủ5/5, gồm512 tổ hợp; nhóm runtime/authority12/12 |
| Migration195 PGlite | 1/1: giữ receipts/ledger và idempotence |
| Pages | 37/37 |
| Wave7 | 42 qua,1 bỏ qua,0 lỗi |
| Net toàn bộ | 456 bài:453 qua,2 lỗi,1 bỏ qua |
| `npm test` máy chủ | 801 bài:797 qua,1 lỗi SO-9,3 bỏ qua |
| Diag public lite/full | Cả hai0 lỗi JS; tier1/tier3 trên AMD Radeon890M; functional-only |
| Thoại main cũ | Không còn18 dialogue S30 cũ trong catalog; grep các câu/tựa cũ trong main/runtime không thấy |

Hai lỗi net đã có trong `phaseD/story30/S30_STORY_REPORT.md`: D16 central network kẹt40 xe; roadprobe vượt2µs. Chạy riêng roadprobe vẫn lỗi ngưỡng. Không sửa phần đường/xe hoặc hạ ngưỡng. SO-9 là script chủ dự án `bao-ve-bi-mat.ps1` thiếu mẫu giữ cửa sổ; không thuộc triển khai truyện.

## Trình duyệt và thời lượng

Solo nguồn smoke:18/18 claimed, cờ cuối đầy đủ,0 lỗi JS. Solo công khai xây từ commit triển khai:18/18 claimed, PUBLIC_SOLO_SITE=true,0 lỗi JS; các assertion không WebSocket/không API `/v1/` đều đạt; QA node exit0. Diag chạy cả lite/full trên chính bản public này. Thay đổi runtime sau build chỉ sửa nhãn target và bỏ tiêu đề cuốn sổ cũ; không đổi graph/thời lượng.

Online nguồn chạy hết18/18 và lưu cờ cuối trong CSDL,0 `pageerror`. Log thô có25 thông báo HTTP409:24 đá hụt (`/v1/life`, `missed`) và1 poll vượt bán kính (`come_closer`, LIFE client9m/server8m). Đây là phản hồi luật được LIFE xử lý; không sửa hệ LIFE hay lờ lỗi JS. Bộ chạy ban đầu chỉ nhận diện đá hụt nên exit1 ở assertion cuối. Module `story2_results.mjs` phân loại lại chính bằng chứng đó, kiểm18 claim và từ chối mọi lỗi còn lại: `online-validation.json` PASS, unhandled=[]; vẫn giữ nguyên `failure`/exit1 của log thô. Runner cho lượt sau dùng cùng bộ phân loại. Không tuyên bố lượt wrapper online thô exit0.

Lượt đo VI chọn phương án đầu, đọc toàn bộ đoạn hiện và các lựa chọn ở15 ký tự/giây, dùng input/collision thật để đi bộ, chụp/lưu ảnh thật, giữ hai chuyến xe75 giây. Có kiểm tra mở lớp Trải nghiệm. Thời gian dưới đây là wall clock từng chương; ảnh chụp cuối chương không tính vào chương đó.

| Chương | Thực đo | Đọc (giây) | Đi bộ (giây) | Xe (giây) |
|---|---:|---:|---:|---:|
| 1 | 4:18 | 174.4 | 47.0 | 0 |
| 2 | 3:30 | 116.7 | 76.7 | 0 |
| 3 | 3:38 | 104.5 | 40.7 | 0 |
| 4 | 4:17 | 159.1 | 0.1 | 75.5 |
| 5 | 3:00 | 90.4 | 0.1 | 75.4 |
| 6 | 5:22 | 133.1 | 156.1 | 0 |
| Tổng | **24:04** | 778.2 | 320.7 | 150.9 |

**Chưa đạt mục tiêu26–32 phút**: tổng1443.721 giây, thiếu khoảng1:56 tới cận26 phút. Phần còn lại ngoài ba cột là thao tác thực, đá cầu, ăn, phản hồi UI và chuyển cảnh. Không sử dụng thời gian khởi động/tải thế giới để tăng tổng. Giữ câu chữ chốt và hai chuyến75 giây; chưa có cơ sở chứng nhận thời lượng26–32 phút.

Bằng chứng ở `phaseD/story2/` ngoài Git: `timed.json`, `browser-timed.log`, ảnh `solo-chapter1..6.png`, `smoke-solo.json`, `smoke-online.json`, `browser-online.log`, `online-validation.json`, các log kiểm tra trong bảng. Entry `tools/qa/story2.sh` dưới gpulock, cổng10600–10604. Các lần online đầu hoàn thành18 cảnh nhưng assertion gộp HTTP409 gameplay vào lỗi console; giữ bằng chứng attempt1/2, không coi chúng là lượt QA đạt.

## Bàn giao

Commit triển khai `f45754f3`; gói QA và báo cáo có commit riêng. Không push, không phát hành, không chạy migration trên dịch vụ thật. Các fixture/browser/server do lượt QA sở hữu được đóng trong finally/trap.

## F-STORY2 sau so?t (2026-10-26)

Kh?i ph?c NPC c?ng khai khi ??i/??ng/h?y c?nh, g?m rig, nh?n, b?ng tin v? home NPC4; kh?ng thay c?c ?i?m authority ngh?/discovery. B? timer20 gi?y ACK ?n cu?i: ph?i b?m ?n v? ho?n t?t b?a ?n hi?n h?u. H?i quy CPU v? browser ???c ghi ? cu?i `phaseD/REVIEW_STORY2.md`.

HIGH th?i l??ng v?n m?: kh?ng thay c?u ch? ch?t, kh?ng t?ng timer ?n/?? c?u/xe ho?c ?p ch? ?? b?116,279 gi?y. B?ng trong b?n th?o l? d? to?n, ch?a ph?i b?ng ch?ng ??t26?32 ph?t. Kh?ng ?o l?i to?n tuy?n v? kh?ng tuy?n b? ??t m?c n?y. B?n xu?t tho?i `TRUYEN_V2_DUNG.md` kh?ng ??i v? kh?ng s?a graph/c?u ch?.

Ki?m l?i F-STORY2: c? ph?p31 t?p0 l?i; content143/48/13 PASS; quest/story/h?i quy20/20; Pages+Wave7 79 PASS/1 SKIP; net454 PASS/1 SKIP/1 l?i D16 k?t40 xe; server798 PASS/3 SKIP/1 l?i SO-9. Browser lifecycle10/10, errors=[]; diag lite/full QA node exit0 v?0 l?i JS tr?n Radeon890M (TIER1/3). Log m?i c? ti?n t? `fixes-` t?i phaseD/story2; diag d?ng t?n `diag-lite.log`/`diag-full.log`.

Smoke sau s?a: solo ngu?n + online ??u18/18 claimed, completed=true, unhandledErrors=[], QA node exit0 (`fixes-smoke.log`, `smoke.json`). B?a ?n cu?i ho?n t?t b?ng thao t?c th?t; b? th?i gian ??c/xe trong smoke. Kh?ng ?o l?i th?i l??ng v? kh?ng ch?y l?i b?n solo c?ng khai ? l??t n?y.
