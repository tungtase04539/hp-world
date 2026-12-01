# NX41 — Dữ kiện truyện solo và claim bền vững

Base hộp: `599a4fa077e17628fff66b221edf378dfa3f7e9a` (snapshot `noibo`). Nguồn đính kèm xác minh upstream `544dd32b986871c3ffa1a54104bf388c73ebb57d`; 47/48 bản ghi hash khớp, khác hash toàn tệp `js/dot3q.js`. Không có bản upstream để quy nguyên nhân; vùng tạo/attach origin 89–95 giữ nguyên so với base hộp và tệp này không sửa. Bằng chứng nằm ở `/work/evidence/nxhb/`.

## Hợp đồng triển khai

- `createSoloStoryFactsReader({getState,tables,context,getDurableState})` trả hàm đọc đồng bộ, snapshot frozen sâu, không cache facts/context/lỗi. Đọc đúng năm khóa solo từ store G20; không gọi business `state()`, `set`, `tx`, command, quan sát quest hay trả thưởng.
- Origin mặc định dùng accessor `getV2Enabled`/`solo` hiện hữu. Mỗi lần đọc xác minh `wallet.store`, persistence trước/sau đọc, và owner bằng WeakSet riêng chứa các giá trị `state()` của đúng instance. Hỗ trợ raw origin và facade I1; kiểm `.store`/`.current()` khi có. Story context rõ ràng chỉ bỏ kiểm owner; vẫn kiểm persistence và store từng domain. Domain thiếu/khác store không ảnh hưởng domain khác; exception đóng toàn bộ G20 và giữ rank legacy của chính origin.
- Không có hàng quan sát giữ `null`; ward bed quan sát được có năm boolean false, không mở sở hữu phòng. Nhà room/apartment/townhouse mọi hold đang giữ, lot holder solo theo kind, xe trong danh sách đang giữ; không mô phỏng thu hồi. XP v2 hiện diện ghi đè rank legacy kể cả thấp hơn; ruleError xóa riêng nghề, thiếu entry giữ legacy. Dùng `jobRankState`, `hasVenue:false`, rankCap; tiền không sinh XP. NPC chỉ khóa `npc80:solo`, canonical ID và `relLevel`; quality chỉ taskId khác nhau done/valid/finite quality >=1. Reputation luôn null.
- `getDurableState()` được thêm vào quest API cũ: chỉ ghi nhận sau unpack giá trị đã lưu và upgradeStory, hoặc sau setItem thành công ở storage không volatile. Snapshot structuredClone frozen sâu, cache mỗi giá trị durable và tách khỏi state có thể sửa. Tự fallback thiếu localStorage và chuyển memory sau quota đều đặt volatile; các lần memory save sau không thay durable.
- Khi enabled, chỉ lastQuestId của `chapterClaims` ở trạng thái claimed trong getter durable mở hoàn thành chương; độc lập G20. Không getter/lỗi getter/done/active/nonfinal/claim volatile đều đóng. Cờ tắt giữ nguyên byte biểu thức `chaptersDone` cũ. `advanceFacts`/`observeBus` vẫn sở hữu tiến triển, `claimMoney` dùng taskPay cũ.

## Kiểm tra và bằng chứng

- Starter đính kèm chạy đầu tiên, trước sửa production: exit 1, 0/2 đạt; lỗi thiếu room và done mở chương. `/work/evidence/nxhb/base_fail.txt`. Commit đỏ đầu tiên `d5f7ddb`.
- Starter sau sửa: exit 0, 2/2 đạt, `starter_green.txt`.
- Ma trận B1–B4 đạt 27/27, exit 0, không skip/todo: `nx41_green_final.txt` (bản trước: `nx41_green.txt`). Dùng store/wallet/home/shop4/fleet/jobs4/NPC thật, reload, registry mới mỗi ca, singleton trong process riêng và facade `createI1Solo` thật. Hai origin cùng chọn `sinh_vien` vẫn phân biệt owner; store/current/copy/missing được kiểm riêng với đúng-instance state. 100 facts đọc đúng năm key mỗi lần, zero writes/tx/commands/observe/claim; ví/receipt/progress không đổi.
- Ba regression bắt buộc nguyên byte: exit 0, 71/71 đạt (`regressions.txt`; lần đầu cũng đạt `regressions_initial.txt`). Biểu thức chaptersDone khi tắt cờ nguyên byte; `dot3q`, `quest3_solo.js` nguyên byte: `protected.json`.
- Bộ chọn JSON: exit 0, `full=no`, 77/1261 tệp, `test_select.json`. Lượt chạy bắt buộc exit 1: `TEST_SELECT pass=892 fail=18 files=77 ms=818674 skip=24`, `test_select_run.txt`. Không chạy whole suite. 18 lỗi trên 7 tệp gồm 16 tên khác nhau vì G3a/G3c được import chạy lại trong NX21; tất cả đã tái hiện đúng tên/assertion trên base sạch, không lỗi mới chưa giải thích (`inherited_compare.json`). Các skip thuộc bộ cũ/môi trường, không tính là đạt đầu vào thiếu.
- Brand toàn repo: exit 0 (`brand.txt`); encoded-literal diagnostics có sẵn không phải brand hit. Kiểm local REQUIRES 22/22, Provides 3/3, scope năm tệp, changed-file brand không hit: exit 0 (`contracts.txt`). REQUIRES_LOG do host gate sở hữu, hộp không có lịch sử upstream để tự xác nhận.
- Chỉ sửa năm tệp allowlist: ba production, một test, báo cáo này. `diff_stat.txt`, `status.txt`, `diff_check.txt` ghi kết quả chốt; danh sách lệnh/true exit trong `commands.json`. Snapshot mã trong `candidate_sources.json`; bằng chứng dưới trần 20 MB.
- Tự rà B1–B6 và từng Provides: `self_review.md`. Nghiệm thu sau commit dùng `node /work/attach/primer/accept_check.mjs --tag NX41 --spec /in/task.md --report docs/NX41_REPORT.md --out /work/evidence/nxhb/accept_check.json`; kết quả máy ở `accept_check.json`, đầu ra/true exit ở `accept_check.txt`. Lệnh này chạy lại bộ chọn và các tệp lỗi trên base, không bỏ test hoặc đổi gate.
- Lỗi fixture lúc mở rộng test (trace sai rank và trả xe đẩy không hỗ trợ) đã sửa trong test, không sửa adapter. Log giữ tại `matrix_first.txt`; bản xanh 27/27 ở trên.
- GPU/Chromium/diag/waterbfs: N/A, không sửa render/world.

## Lỗi nền đã đối chiếu

| Nhóm | Assertion trùng base | Bằng chứng / exit |
| --- | --- | --- |
| E10 | `tests/npc5/nk1b.test.mjs: host path` chưa khai môi trường | `base_static_failures.txt` / 1 |
| XB2a | Cạnh `js/gfx/kits/ao_geometry.js -> js/gfx/kits/dialects.js` | `base_static_failures.txt` / 1 |
| SENS1 | Pin `js/jobs4/port/crane.js`: `c48dd612…` khác `1464f6d5…` | `base_static_failures.txt` / 1 |
| G3a/G3c | `NX21_CRANE_LAYOUT: 390x844 host rectangles predictor clipped outside stage` | `base_port_failures.txt` / 1 |
| I1d queue | Không có `.v2k-queue-card`, `assert.ok(row)` | `base_queue_failure.txt` / 1 |
| NX21 | Cùng lỗi layout ở ordinary consumers, các positive controls G3a/G3c, source export; proof matrix thiếu hàng sau consumer fail | `base_nx21_failures.txt` / 1 (35 đạt, 12 lỗi) |

Các lượt đối chiếu chạy trong `/work/nxhb-base` ở đúng base SHA, tracked status sạch, có stub loader hiện hữu; tên lệnh chính xác trong `commands.json`. Không sửa các nguồn/test ngoài phạm vi để làm xanh bộ chọn. Primer phân loại lỗi cũng hỏng trên base là cảnh báo; kết luận NX41 dựa trên không có lỗi mới và các điều kiện B1–B6.

## Bàn giao và ghi chú sẵn để nối KNOWLEDGE

- Venue producer missing: `ctx.venues` có consumer trong jobs4/port nhưng chưa có producer production. Cả reader solo và reader online NX40 phải giữ `hasVenue:false`; quyết định này thay câu venue eligibility cũ của PLAN_NEXT4 NX40. Không lấy nhà/cửa hàng/xe để tạo quyền `chu` ở level 10.
- Reputation scalar chưa có nguồn truyện: không cộng reputation từng lot hay bịa ngưỡng.
- NPC80 dùng hudIdentity playerId có thể lưu dưới khóa khác `solo`; reader cố ý không scan/migrate. I1/NPC cần bàn giao account/key thống nhất.
- Memory mode vẫn chơi được nhưng claim mới không mở chương bền vững; giữ snapshot durable trước đó, reload từ disk không nhận claim memory.
- Lot thu hồi lười vẫn được tính khi holder còn solo, đến khi producer thực sự xóa/đổi holder; đọc facts không chạy simulation.
- Snapshot owner cần identity của giá trị trả từ đúng origin, không so chuỗi origin hoặc facade object identity (registry copy/freeze facade).
- `loadV2Story` chỉ cung cấp bảng truyện/nghề, không có bảng fleet; bộ đọc không đòi thêm bảng business hay import asset để thấy xe đã giữ.

STATUS: GO
