G6f — báo cáo chặn semantic preflight, 06/11/2026.

Base dispatch: `0dca080535a822e5f245014b45896a241f271d02`, lưu ở `/work/evidence/g6f/base.txt`. Đã đọc primer trước khi tìm mã; đối chiếu SPEC, COMMON, BASE_FACTS, INPUTS, APPROACH_G6 và BUILD_G6 đính kèm. Attachment SHA256SUMS đạt; REQUIRES đạt 71/71. **Chưa đạt DEPS_OK** vì semantic gate nhóm thật không đạt. Đây là bàn giao tài liệu/bằng chứng, không phải bản tích hợp runtime.

Điều khoản quyết định là SPEC §Implementation.1: “Missing/different => NO-GO with exact contract, never edit G2 or add substitute settlement”, đồng thời APPROACH_G6 §8.1 yêu cầu dừng khi group API khác. Thử trên worktree base nguyên runtime với PGlite thật, createJobs4/createSoloJobs4 và fisherPlugin gốc cho kết quả:

| Hợp đồng bắt buộc | Quan sát trên base | Bằng chứng |
|---|---|---|
| night_net có tập vai kéo lưới thống nhất giữa group và task | group.roles có 5 vai gồm cả ngu_dan, còn task có 4 vai kéo lưới. Người thứ năm join vai ngu_dan thành công; start từ chối bằng invalid_pullers. Trước start, số lần gọi offerContext là 0. | preflight/groups.json, groups 1–5; groups.exit=1 |
| 1/2/3 người thật được NPC lấp các slot còn lại | Với groupTask=night_net, pullers=4, task.slots của mọi thành viên đều npc:false, kể cả nhóm chỉ có 1/2/3 người. Group.roles có cờ NPC riêng nhưng không khớp task. | groups.json, failures 6 ca roster |
| Solo NPC chỉ ở vai khác người chơi | Offer task.role=keo_luoi_1 và task.slots đánh dấu đúng, nhưng offer.npcRoles lại chứa chính keo_luoi_1 với npc:true. | groups.json, solo và failure cuối |

G2 chỉ nhận hai policy offerContext/accept; không có resolver vai hoặc hook create/join. Sửa cục bộ tập vai, bộ tạo task hay settlement sẽ vượt allowlist và không còn kiểm đúng sáu plugin gốc. Không thử né gate bằng bộ trả lương/nhóm thay thế. Việc từ chối nhóm năm người ở start là biện pháp chặn có thật; không kết luận năm người có thể bắt đầu hay được trả lương. Lý do dừng chính là roster/NPC group/task không khớp, cùng metadata NPC solo. Client dùng trực tiếp task.slots.npc để chạy cue và ghi số “NPC phụ nhịp” tại `js/jobs4/service/fishing.js:219` và `:220`, nên cờ thiếu không chỉ là trường chưa dùng. Chưa có chứng minh trả lương sai; probe dừng ở offer/group start và metadata solo.

Các anchor cụ thể: `server/src/game/jobs4/groups.js:47` lấy roleShares(plugin), `:70` kiểm join theo group.roles, `:114` tạo task trước `:122` xác định NPC; `server/src/game/jobs4/index.js:14` giới hạn hooks. `js/shared/v2/jobs/service/fishing.js:11` công bố năm vai, `:158` đặt cờ NPC qua groupTask chung. `js/v2/solo/jobs4.js:89` lấy NPC từ roles.slice(1). File:line đầy đủ và raw JSON nằm trong `/work/evidence/g6f/preflight/`.

| Nguồn base | SHA256 |
|---|---|
| server/src/game/jobs4/groups.js | 80c67ec132216ceff5565bcdff6809f7f7cf0530d888ee36fb4e42be9dd79183 |
| js/shared/v2/jobs/service/fishing.js | bb4ff75cde52e8368eec53a24a667496c32b3c4466efe64b714d1755b73d1ad1 |
| js/v2/solo/jobs4.js | 2c4f0264c701646f4bc12f408760aea53b1cbc78f7a10987c7aa69b0c4f17bf3 |

Mười ba hash nguồn liên quan được lưu trong `preflight/source_hashes.json`, so byte base với cây làm việc trước append KNOWLEDGE. Base chưa có migration 239; kiểm lại namespace là bắt buộc cho lượt tiếp theo.

Đã xác nhận qua đọc mã rằng G2 nhận plugin injection, có policy merge context, lưu public task_id riêng internal UUID, trả lương/XP qua host.settle, emit shiftId=result.taskId sau commit và dùng pending wallet được tài liệu hóa. Probe thực sự khởi tạo G2 với plugin/policy và migrate base; phần settle/all6/bus/catch chưa có kiểm hành vi hoàn chỉnh nên không ghi PASS. G14 có createV2Kit nhưng chưa chạy trình duyệt.

Trong phần đầu lượt, ba test mới đã được viết và overlay lên base trước các module nháp tương ứng; chúng fail bằng ERR_MODULE_NOT_FOUND, không phải lỗi thiếu tệp test. Tuy nhiên việc viết module nháp đã bắt đầu trước khi semantic group gate được kiểm đủ; đây là sai lệch thứ tự preflight. Sau khi gate thật fail, đã lưu rồi xóa cả tám tệp nháp/test chưa commit. Nguồn thử nghiệm giữ ở `/work/evidence/g6f/attempts/`; không sử dụng các nháp đó như kết quả xanh. `base_red_client.txt`, `base_red_core.txt`, `base_red_flag.txt` giữ red evidence; client red ban đầu thiếu loader được yêu cầu, không nhận là tuân thủ đầy đủ COMMON. Không có test mới hoặc runtime module nào trong patch cuối.

| Kiểm tra đã chạy | Kết quả / giới hạn | Bằng chứng dưới /work/evidence/g6f/ |
|---|---|---|
| SHA256SUMS attachment | PASS | input_hashes.txt, input_hashes.exit |
| verify_contracts requires | PASS 71/71 | requires.txt, requires.exit |
| PGlite semantic probe trên base | FAIL đúng hợp đồng nhóm/NPC; exit 1, stderr rỗng | preflight/groups.mjs, groups.json, groups.stderr, groups.exit |
| Full client base với loader khai báo | Hoàn tất: 2297 tests, 2182 pass, 9 fail, 105 skip, 1 todo; exit 1. Chỉ là số base, chưa có final comparison. | client_base.txt, exits.txt |
| Full server base npm test | Đã ngắt sau semantic NO-GO; log/exit không phải kết quả suite đầy đủ. Các test pending do ngắt không được nhận là lỗi kế thừa. | server_base.txt, baseline_interrupted.txt, exits.txt |
| Full v2 base với loader khai báo | Đã ngắt sau semantic NO-GO; không nhận log partial là kết quả suite hoặc bằng chứng lỗi kế thừa. | v2_base.txt, baseline_interrupted.txt, exits.txt |
| waterbfs base rồi final | Cả hai exit 0; năm đích đều tới được, raw output trùng nhau. Ảnh debug sinh ra chỉ giữ trong evidence. | waterbfs_base.txt, waterbfs_final.txt, waterbfs_comparison.json |
| brand grep base/final | Cả hai exit 1, raw output trùng byte: một hit có sẵn tại js/gfx/profile.js:4 và các encoded literal nền; không có hit mới. | brand_base.txt, brand_final.txt, brand_comparison.json |
| Scope / diff / static imports | Auditor gốc ENOBUFS ở KNOWLEDGE nền; cùng auditor với preload tăng buffer đạt, không đổi logic. Diff checks đạt; 4938 tệp runtime/data/test/tool trùng byte với base, default-entry git grep cùng rỗng. | audit_raw.txt, audit_buffer.txt, diff_check.txt, diff_cached_check.txt, static_imports.json |
| Các kiểm chứng sau gate | Được ghi đúng kết quả thực tế trong validation.json và self_review.md; mọi mục chưa chạy đều là FAIL/chưa kiểm, không GO. | validation.json, self_review.md |

Tên chín lỗi full client base được lưu nguyên trong `client_base_failures.txt`; các lỗi v2 base, waterbfs, brand và scope nếu có được lưu riêng. Không sửa lỗi nền. Không có claim “0 regression” dựa trên hai lần full suite, vì không chạy full candidate sau khi dừng semantic gate.

Không triển khai migration239, recorder/callback/sync, route state, solo adapter, service indices hoặc smoke. Provides 0/7; công cụ được chạy để ghi rõ phần thiếu. Chưa chứng minh catch concurrency/rollback/afterCommit/restart, authorization/playtime, group payment, cả sáu nghề finish/pay+XP, log lossless qua normalizeLog, guard flag/browser hoặc hobby-cap runtime. Không tạo table inventory/wallet/Sổ, không đổi jobs3/talent/life2/hobby hoặc G6a/c/d/e; source tree audit chứng minh phạm vi, không thay cho acceptance hành vi.

Không khởi chạy phiên Chromium custom G6f hoặc diag mặc định Windows, không có ảnh ba kích thước hay số tier/GPU mới. Một số bài DOM trong suite v2 baseline tự mở trình duyệt; đó không phải smoke G6f. Không có chứng nhận kit thật, giao diện, asset/SFX/pose sản xuất hoặc hiệu năng GPU. D5 references chỉ được đọc làm nguồn; không chép/fetch art, dependency hoặc sprite.

Handoff I1 và các port G16/G17b/G23/G8/G9/G11/G15/G21/G20/Pages được ghi trong [G6_INTEGRATION.md](v2/G6_INTEGRATION.md), tất cả là chưa nối. Điểm cần upstream xử lý là resolver vai/capacity theo mode/rank, roster NPC thống nhất giữa group/task và metadata NPC solo. Các proposal catch/timing/weather/display price giữ nguyên dữ liệu upstream, chưa hiệu chỉnh; hobby mặc định tiếp tục legacy cap, 12 loài mới không thành vật phẩm bán. Không tự quyết số tiền/giá mới.

Patch cuối chỉ thêm hai tài liệu được allowlist và append một mục G6f ở EOF KNOWLEDGE.md. Mechanical scope/contracts/brand/diff và kết quả self-review ghi ở evidence; nếu audit gốc gặp giới hạn buffer của KNOWLEDGE lớn, giữ lỗi thô và chạy lại cùng auditor bằng preload chỉ tăng maxBuffer. Commit tiếng Việt có Co-Authored-By theo yêu cầu; không push/deploy/amend.

STATUS: NO-GO: hợp đồng roster/NPC night_net và metadata NPC solo của G2/G6e chưa tương thích; cần upstream sửa trước khi triển khai G6f.
