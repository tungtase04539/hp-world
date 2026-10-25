# TAL-B — báo cáo bàn giao

Ngày26/10/2026. Worktree `C:/Users/Admin/hp-world-work/phaseD/d-tal-b`, nhánh `d-tal-b`, BASE tonghop `5f4ac3b5`. Một commit bàn giao; SHA được ghi trong bản báo cáo bàn giao ngoài worktree sau khi commit (bản trong commit tự tham chiếu: `git log -1 --format=%H -- phaseD/talent/TAL_B_REPORT.md`). Không push/deploy/áp production.

## Mã và hợp đồng

- `js/shared/talent/branches-b.js`:20 NodeDef v1, VI/EN namespace talent.node.*, gate/cost/chain, nodesB/stringsB/applyB, bốn T5 capability role.<branch>.
- `server/src/game/talent/effects-b.js`: phép tính từ baseline bất biến và adapter DI, reel deadline, tour pause một lần, replay terminal, bốn pattern nhịp tự sáng tác không kèm âm/ảnh/asset.
- `tests/talent/b/effects.test.mjs`, `server/test/talent_b_contract.test.js`, `server/test/talent_b_life2.test.js`: unit/contract và LIFE2 thật với PGlite + hook kiểm thử.
- `phaseD/talent/impl/B/{manifest.json,fixture-v1.json,INTEGRATION.md}`: import/hooks/catalog/i18n/pages/docker, schema action và giới hạn. Đã chép manifest/hướng dẫn sang thư mục bàn giao chung cùng đường dẫn tương đối.
- `tools/qa/tal_b{.sh,_game.mjs,_server.py,_ports.mjs}`: browser cuối cùng cleanup, server trap;10430 cho static/GPU,10431–10439 cho CPU. Server QA lấy ảnh chân trời từ ASSETS_SHA trong bộ nhớ, không sửa asset.
- `docs/knowledge/10/TAL_B.md`: nhật ký §10 riêng; không sửa KNOWLEDGE.md gốc hay tệp legacy/đặc tả đóng băng.

## Hành vi đã kiểm

10 unit/contract pass.20 ID duy nhất, cost1/2/2/2/3 và level1/3/5/8/10; mốc tầng/chain/chuỗi VI/EN. LIFE2 baseline thật2800ms→3500ms. Test chạy service LIFE2 thật trên PGlite với hook đề xuất được tiêm tại ranh giới transaction: cast trước00:00VN, reel ở3200ms sau nửa đêm thành công; expiry lưu và response cùng3500ms; retry giữ kết quả; reel khác cùng cast bị no_cast; thay node không reset cap12000 hay tạo thêm cá. Đây là test hook, chưa là nối sản phẩm.

Untangle10→8s; drift giảm25%; checkpoint40→50s; pause60s một lần lưu qua serialize/reconnect và giữ rankDeadline. Sport216/300ms; từng người có/không node giữ216/360s hoặc180/300s, không đồng hồ vẫnnull. Replay chỉ terminal+endedAt; không engine/gợi ý/đi hộ. Arts200ms/5pose/8s. B không thay lương/giá/XP/cap hay thêm thưởng.

Kiểm chéo module hiện có ở worktree CORE/A/GROUP (chỉ đọc): CORE validateCatalog đủ40, river10 điểm, thiếu story gate bị từ chối. GROUP rankFor: sport.t2/3điểm→expert shuttle; sport.t1→skilled relay; arts.t3→expert performance; heritage.t2→expert clue_hunt. Chưa phải nghiệm thu worktree ghép.

## Lệnh và bằng chứng

Evidence ngoài Git: `C:/Users/Admin/hp-world-work/phaseD/tal-b-evidence/`.

| Kiểm | Kết quả |
|---|---|
| `node --test tests/talent/b/*.test.mjs server/test/talent_b*.test.js` |10pass; unit.log |
| `node --check` tất cả JS/MJS mới; `git diff --check` |pass |
| CORE+A+B schema/gate |pass; cross-core.log |
| `node --test tests/pages/*.test.mjs tests/wave7*.test.mjs` |79pass/1skip/0fail; pages-installed.log |
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/net/*.test.mjs` |437pass/1skip/1fail D16 (439tests); net.log |
| `npm test` tại server với NODE_OPTIONS preload tal_b_ports |761tests:754pass/3skip/4fail; xem đối soát bên dưới; server-ports.log |
| `node --test server/test/c1b_resume.test.js` với preload/CPU_FIRST10438 |1pass; c1b-remapped.log |
| `node --test --test-concurrency=1 server/test/pre_c2b_ops.test.js server/test/workers.test.js` với preload cuối |9tests:8pass/1fail worker crash; server-targeted.log |
| gpulock igpu + `bash tools/qa/tal_b.sh` |exit0; lite TIER1/full TIER3 đều errors:[]; Radeon890M; game.log, lite.png/full.png, quick_review.html |

Cài dependency từ lockfile bằng `npm ci --ignore-scripts` tại server/tools/qa,0vulnerability. Lượt đầu thiếu ws/PGlite/esbuild/Playwright đã được thay bằng lượt sau cài; không dùng lỗi setup làm chứng nhận. Preload ban đầu chặn cổng legacy C1b9743/9744; đã sửa remap vào B và kiểm lại1pass, không hạ assertion. Các adapter sản phẩm thiếu vẫn503.

Đã xem cả lite.png/full.png: cảnh phố nền khởi động, không phải UI fixture. Lượt smoke đầu thiếu ảnh horizon/land.png gây404; QA server cuối phục vụ bytes đúng ASSETS_SHA và cả hai quality hết lỗi. Không dùng thời gian khởi động hay ảnh này để kết luận hiệu năng. `quick_review.html` chứa trực tiếp __hp.tier/__hp.gpu và lỗi của từng lượt. HTTP server/Chrome đã đóng sau script.

Đối soát4lỗi server: C1b do preload cũ chặn9743, đã remap và kiểm riêng1pass. Storage test ghi URL10222 cố định trong config trong khi listener đã chuyển vào B; preload cuối truyền map vào child và chỉ rewrite fetch localhost, kiểm riêng đạt. SO-9 tái hiện `bao-ve-bi-mat.ps1` thiếu Exit-Ops/Wait-Dong/Read-Host (ngoại lệ cho phép). Worker crash vẫn lỗi khi chạy riêng, ghi blocker bên dưới. Không tuyên bố nguyên bộ xanh; không chạy lại toàn bộ sau thay đổi preload vì chỉ hai lỗi setup cần kiểm lại và worker đã tái hiện.

## Gate đỏ và giới hạn

1. CORE chưa nối LIFE/LIFE2/D4/timing/clock/tour, manifest Pages/Docker/i18n, pin snapshot/roster, receipt lookup-before-revision/fingerprint và transaction nguồn. Cần test online hai người, ngày VN/reconnect/rankfloor và solo thật trên bản ghép. Không tuyên bố hoàn tất bằng fixture.
2. Net D16 `tests/net/traffic16_sim.test.mjs:47`:40 xe không tiến đủ1m trong150s, expected0. Không sửa tệp ngoài quyền B; ghi blocker cụ thể cho CORE/C2. Đây không phải ngoại lệ SO-9 và gate net vẫn đỏ.
3. Smoke gameplay nền và import catalog không chứng minh hiệu ứng đã nối hoặc hiệu năng phố. Chỉ ghi tier/GPU và lỗi thực; không chứng nhận performance từ fixture. Timing nhận ý định vẫn cần chính sách bù mạng chung của host; B không tự tạo chính sách mới.
4. `server/test/workers.test.js:213`: test “a dead worker closes its own sockets1011, the other keeps playing, a replacement is added” thất bại `every player lost its socket (the crash killed the wrong scope)`. Tái hiện nguyên bộ và kiểm riêng9test (8pass/1fail). B không sửa workers/transport/test legacy ngoài quyền. CORE/C2 cần xử lý trước nghiệm thu; đây không phải ngoại lệ SO-9.

Không cần khoá/login, không tạo tác tử con, không âm/ảnh mới có bản quyền. Chi phí API thực không được công cụ cung cấp; không ước đoán. Thời gian phiên khoảng40phút (00:58–01:38 máy địa phương), gồm chờ runner hồi quy và hàng GPU; không báo thành4–5giờ công thực.
