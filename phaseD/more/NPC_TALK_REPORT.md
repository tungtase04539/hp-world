# NPC-TALK — hội thoại đời thường

Ngày: 25/10/2026. Nhánh `d-npc-talk`, nền `a25587e7` (tonghop). Nội dung tự viết VI/EN, không dùng dịch vụ sinh thoại, không thương hiệu hoặc nhân vật người thật.

## Nội dung và tích hợp

- `js/npc_talk_data.js`: 46 vai × 33 câu = 1.518 mục theo vai. Có **258 cặp lời riêng biệt**, gồm 5 câu nghề riêng cho mỗi vai và 28 câu xã giao/điều kiện dùng chung; không gọi đây là 1.518 câu biên soạn khác nhau. Hai biến thể tiếng lóng trẻ có thêm bản chuẩn riêng.
- Đủ 40 mã vai N4 `01`–`40`; 18 NPC truyện kế thừa đúng vai qua `STORY_ROLES`, mỗi NPC có cùng kho 33 câu. Thêm `chess_elder`, `angler`, `shop_clerk`, `mall_clerk`, `restaurant_server`, `exerciser`. Không dựng thêm người hoặc thay ngân sách mesh.
- `js/npc_talk.js`: chọn theo buổi, thời tiết và dữ kiện xác nhận; không lặp câu ngay trước của cùng người nói, cũng tránh lặp chữ VI liền giữa hai người. Lịch sử tối đa 256 người; RNG có thể tiêm cho test, khóa vai lạ dùng vai du khách.
- `js/npc_talk_runtime.js`: lấy ngữ cảnh khi nói. N4 dùng câu được chọn ở lượt GREET sẵn có, giữ nguyên cooldown 30 giây/người và 5 giây toàn cục. Giao diện thoại thêm một câu xã giao đầu chuỗi, giữ mảng thoại gốc, thứ tự clip gốc và callback mở nấu ăn.
- Câu mới là **text-only**: VI/EN đúng lời đã chọn, không ghép bản thu lời chào khác vào. Không có yêu cầu TTS, mạng, polling, timer hoặc listener `frame` mới; mỗi lượt nói lọc tối đa 35 câu. Không tuyên bố số đo FPS/GPU vì không mở trình duyệt/GPU theo yêu cầu.

## Điều kiện

| Dữ kiện | Quy tắc |
|---|---|
| Giờ Việt Nam | Đổi epoch sang UTC+7, độc lập múi giờ máy: sáng 05–11, trưa 11–14, chiều 14–18, tối 18–22, khuya 22–05; mốc cuối không bao gồm |
| Thời tiết | Lấy `weather.current`: mưa phùn/rào/dông → mưa; sau đó gió ≥0,5 hoặc trạng thái lạnh → gió; trời quang chỉ gọi là nắng vào ban ngày |
| Người mới | Chưa có tiến trình cũ, trong 10 phút đầu phiên; không đoán từ tuổi hoặc ngoại hình |
| Nhiệm vụ | Ưu tiên ID nhiệm vụ đang `active` từ snapshot quest3; hỗ trợ câu riêng `flowers`, `explore`, `cooking`, `photo`, ID khác dùng câu nhiệm vụ tổng quát. Tiến trình hoa/khám phá cũ chỉ được nhận diện sau khi thực sự bắt đầu |
| Đi xe | `pState.mounted` tại lượt nói |
| Đồ mới | Tủ đồ phát `npcTalkOutfitChanged`, hiệu lực 10 phút; server từ chối đổi đồ thì hủy dữ kiện |
| Đồng khóa | Chỉ khi metadata NPC `sameCohort === true`; không tự suy ra quan hệ từ vai học sinh/sinh viên. Nền hiện tại chưa có hệ đồng khóa NPC để tự xác nhận quan hệ |
| Vai cửa hàng/TTTM | Dữ liệu và bộ chọn sẵn có; đối tượng thoại đặt `data.talkRole` bằng khóa vai tương ứng. Không tạo hệ nội thất/cửa hàng mới trong gói này |

Ngữ phong Hải Phòng vừa phải dùng “nhá”, “nhể”, “thong thả”, câu ngắn; giữ chính tả có dấu, không pha n/l. Đã đối chiếu `ai33/GIONG_HAI_PHONG.md` và `ai33/TU_LONG_GIOI_TRE.md`. Chỉ dùng hai mục A `chill`/`vibe`, với tuổi hư cấu biên tập rõ: vai 34 là 16 tuổi, vai 35 là 21 tuổi. Không dùng cho vai lớn tuổi/hướng dẫn, người mới, cảnh đi xe, nhiệm vụ hoặc cảnh quan trọng. Móc `npcTalkSlangEnabled` nhận boolean để tắt/bật; tự chuyển về bản chuẩn từ 24/04/2027 nếu chưa duyệt lại. VI/EN chuyển cùng biến thể; không có audio tiếng lóng.

## Kiểm tra

- `node --check` các tệp JS/MJS thay đổi: đạt.
- `node --test tests/npc_talk.test.mjs tests/npc_talk_runtime.test.mjs tests/npc4_catalog.test.mjs tests/npc4_policy.test.mjs tests/npc4_adapter.test.mjs tests/npc4_audio.test.mjs`: **28/28 đạt**. Bao gồm 12 test mới: biên giờ, mưa/gió/nắng ban đêm, các ngữ cảnh, tránh lặp, RNG biên, vai lạ, giới hạn tuổi/cảnh tiếng lóng, hết hạn duyệt, rollback đồ, chuỗi thoại và callback. Lint chữ kiểm NFC, ký tự điều khiển, mojibake, ký tự thay thế, có dấu VI và độ dài ≤120 ký tự.
- Sửa fixture `tests/npc4_adapter.test.mjs` bổ sung `footSurfaceY` mà `buildNPCs` hiện có đã yêu cầu; không đổi logic grounding sản phẩm.
- `node --import ./tests/net/register.mjs --test "tests/net/*.test.mjs"`: **435 test, 432 đạt, 1 bỏ qua, 2 trượt**. `roadprobe` đo 3,358 µs vượt ngưỡng 2 µs; chạy riêng vẫn trượt khi máy bận. `traffic16_sim` thấy 40 xe không tiến đủ 1 m trong hơn 150 giây. Các tệp traffic/roadgraph/roadnet/roadprobe/terrain/mapdata không thay đổi so HEAD nền; không sửa hoặc nới assertion giao thông trong gói NPC. Đây là cổng kiểm chưa xanh, không coi là ngoại lệ SO-9.
- Pages + wave7 trên commit: lượt đầy đủ **80 test, 75 đạt, 1 bỏ qua, 4 trượt** do dependency esbuild mượn qua junction biến mất giữa lượt. Sau khi cài QA dependency riêng bằng `npm ci --prefix tools/qa`, chạy lại các nhóm bị ảnh hưởng đạt **5/5**, không lỗi. Wave7 chạy riêng **42 đạt/1 bỏ qua/0 lỗi**. Kế hoạch dựng chính từ HEAD đạt, chữ bản minify của cả 46 vai và bộ chọn được so bằng Node và giữ nguyên.
- Máy chủ `npm test` sau khi nối dependency hợp lệ: **753 test, 749 đạt, 3 bỏ qua, chỉ 1 trượt SO-9** (hợp đồng giữ cửa sổ mở của script chủ máy), đúng ngoại lệ được giao. Hai lượt đầu thiếu package `ws` do worktree không có dependency hợp lệ, không dùng các lượt đó làm kết quả kiểm.

Worktree dùng junction `server/node_modules` không commit sang môi trường đã cài của nhánh LD; QA dependency được cài riêng trong `tools/qa/node_modules` sau khi dependency mượn không còn. Pages cần `ESBUILD_WORKER_THREADS=0` trên Windows. Log kiểm nằm trong `%TEMP%/npc-talk-*.log`; không in khóa, không thêm dependency vào package.json hoặc sửa lockfile. Hai test net trượt có tổng 21 tệp trong chuỗi import tương đối; không tệp nào thay đổi so nền `a25587e7`.

Ba module mới khoảng 31,9 KB nguồn / 11,9 KB gzip gộp trước minify. Đây là kích thước module mới, không phải số đo bản phát hành toàn game.

Không trình duyệt/GPU, không tác tử con, không push/phát hành. Báo cáo và KNOWLEDGE §10 được lưu cùng gói commit; bản báo cáo bàn giao cũng được chép ra `C:/Users/Admin/hp-world-work/phaseD/more/NPC_TALK_REPORT.md`.
