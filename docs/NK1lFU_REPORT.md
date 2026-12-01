NK1lFU — kiểm tra browser smoke và bốn mutant (08/11/2026).

Base snapshot: `a34d9043dd7eadba7d81f01a96232db30d8ba9cb`. Ba tiền điều kiện được kiểm theo nội dung: hai factory renderer/assets có export và `tests/npc5/nk1l.test.mjs` tồn tại. Không kiểm tra ancestry. Chỉ thêm harness, kết quả và báo cáo; không đổi production, test/fixture gốc hoặc KNOWLEDGE.md vì không tìm thấy lỗi production cần sửa.

Chạy lại bằng `node tests/npc5/nk1l_smoke.mjs`. Harness dùng Chromium thật, native ES modules và WebGL2, tái sử dụng các helper fixture từ test NK1l gốc trong tiến trình riêng; không chép asset sản xuất hay cài dependency. HTTP server kiểm SHA-256 của từng module NPC5 gửi tới browser và đối chiếu lại nguồn sau khi chạy.

Chromium `156.0.8078.73`; renderer: `ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)`. Fixture kiểm T0/T1 Lambert, T2 Standard, T3 Physical; game thật chạy `quality=lite`, tier 1. Đây là kiểm tra chức năng trên CPU, không phải số đo hiệu năng/GPU hoặc nghiệm thu artwork/catalogue.

Smoke kiểm canonical D4 `npc.n01_linh`, đủ 16 màu linear khác rỗng, GLB/KTX2/PNG được tải qua HTTP và xác minh hash, pixel của cả PartTint/GarmentTint ở bốn tier. Render target nền trong suốt giúp phát hiện geometry không vẽ. L1 → L0 → Hero → proxy tuân theo tier; root/skeleton được giữ, rig có 24 joint/12 socket, default hold đạt tiếp xúc <3 cm qua hai lần áp dụng, release/cancellation không gắn lại actor cũ và dispose trả resident/geometry về 0.

Nhánh cone cuối ở T2/T3 đã compile và đọc pixel: night=0 cho `[0,0,0,255]`; night=1 cho `[122,5,3,255]` ở cả ánh sáng mạnh và khi tắt đèn, xác nhận chỉ emission. Ảnh đã mở để kiểm trực quan: `out/nk1l-l1.png`, `out/nk1l-hero.png`, `out/nk1l-activities.png`. Dữ liệu máy đọc: `out/nk1l-smoke.json`.

Harness vào game, mở Activities thật, bấm cả ba tab và xác nhận chính xác `Đời sống phố`, `Câu cá & diều`, `Bàn cờ`. Export Board được lấy từ import trong test gốc `tests/j13b_adapter.test.mjs`, rồi so với module browser: `apiVersion`, `available`, `createGame`; version module/instance/grid/pieceSet đều 1, bàn khởi tạo 32 quân. Hash của Activities, Board, test/fixture v1 và các đường hold được giữ nguyên.

Không có pageerror hay console error. Fixture không có console warning. Game có các cảnh báo nền như lần game-shot: 64 lần geometry đã non-indexed, một cảnh báo SW bị chặn theo cấu hình hộp, một Canvas2D readback hint và một extension shader compile không có trong SwiftShader. ERR_ABORTED từ nhả fetch ref/hủy generation được giữ trong chẩn đoán, như công cụ game-shot của hộp; mọi LOD hoàn tất vẫn phải attach và vẽ pixel hợp lệ. Không có HTTP lỗi hoặc request hỏng ngoài các abort đó.

Lệnh tập trung trước smoke: `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/npc5/nk1l.test.mjs tests/phone_activities.test.mjs tests/j13b_adapter.test.mjs tests/j12a_hold.test.mjs tests/j12a_kite_hook.test.mjs tests/j12bG_pose.test.mjs tests/j12bH_pose.test.mjs tests/j12b_kite_session.test.mjs` → 82 pass, 0 fail, 1 skip có sẵn vì thiếu N1 full. Các hold nam/nữ lite, thả diều rồi quay lại câu cá và cleanup đều đạt. Harness chạy lại NK1l 33/33 và nhóm hold/Board/Activities 49 pass, 0 fail, cùng 1 skip full; không sửa hoặc bỏ qua test gốc.

`node tests/npc5/nk1l_mutation_check.mjs` kiểm mỗi mutant riêng bằng cả suite NK1l, yêu cầu lỗi hành vi ở đúng test thay vì lỗi import/syntax, và restore trong `finally`:

| Mutant | Kết quả |
| --- | --- |
| payload-plus-one | killed: true, exit 1 |
| resident-plus-one | killed: true, exit 1 |
| resident-strict-boundary | killed: true, exit 1 |
| file-hash-check | killed: true, exit 1; GLB hợp cấu trúc chỉ đổi byte vertex |

`out/mutation-check.json`: `ok:true`, `restored:true`, `treeClean:true`, cả bốn `killed:true`. SHA-256 assets.js trước/sau đều `cb196e661f2f6020b3ea74286e2920e6ecc269dd63e17ed164b085351fe2c4b3`; unit sau restore 33/33, không skip/TODO, `git diff` nguồn sạch.

Selector: `node /work/attach/primer/test_select.mjs --base a34d9043dd7eadba7d81f01a96232db30d8ba9cb --run` → `TEST_SELECT pass=161 fail=1 files=19 ms=272318 skip=14`. Lỗi E10 census được chạy lại trên checkout nguyên vẹn của snapshot: cùng một assertion và cùng 10 tệp nền chưa khai báo environment contract; không có tên harness mới trong lỗi. So sánh tại `/work/evidence/nk1lfu/base-comparison.json`, log tại `e10-base.log` và `test-select.log`; không mở rộng sang sửa lỗi nền.

Bằng chứng liên tục tại `/work/evidence/nk1lfu/`: baseline/hash nguồn, từng mutant, unit sau restore, screenshot, summary và các lần thử harness. Các lần đầu chỉnh khoảng cách fixture theo đúng LOD tier và phân loại abort của vòng đời; không chứng minh lỗi production. Game-shot nền đạt tại `/work/evidence/shots/nk1lfu-base/`. Biên nhận nghiệm thu sau commit: `/work/evidence/nk1lfu/accept-check.json`, dùng `accept_check.mjs --tag NK1lFU --base a34d9043dd7eadba7d81f01a96232db30d8ba9cb`.

STATUS: GO
