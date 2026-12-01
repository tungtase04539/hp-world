# LINHSEAT — kết quả nghiệm thu

**NO-GO: nền bàn ghế và nền tiếp đất khác nhau 0,25 m.** N1 đã ngồi đúng tâm/chiều cao danh nghĩa, Linh đã nhận ghế chéo đối diện trong hai cảnh. Hai regression tiếp đất thực và ảnh native vẫn đỏ; nhánh này chưa đủ điều kiện gộp.

Thực hiện trên Mac arm64 ngày 14/11/2026 (Asia/Ho_Chi_Minh). Base ghim `00036700e5439aed2ef8876b65ddf0bece96363b`, nhánh `mac/LINHSEAT`. Merge dependency NPCSEATFIX: `30e618f1d4d0972ad58b2c6a050befc867b55074`. Asset pin giữ nguyên `0120be106238e95d8db230ce960061a1defa15ec`. Commit mã: `e560c611ed9384881265df8ca5ba92bddde2752f`.

## Chặn nghiệm thu có số đo

Raycast mesh `benches` tại opera-tea cho mặt ghế `2,420000076 m`, mặt bàn `2,599999905 m`; `surfaceY` là `2,00 m`. Mặt đứng thực qua `footSurfaceY` là `2,25 m` tại cả ghế 0 và 3, ở cả T3/T1.

| Đại lượng | BASE | Ứng viên | Yêu cầu thực |
|---|---:|---:|---:|
| Hips N1 nam, ground fixture 3 m | 3,161 | 3,500 | 3,500 ± 0,05 |
| Hips N1 live, ground bàn 2 m | nam ~2,16; nữ ~2,25 | 2,500 | 2,500 ± 0,05 |
| Lowest Foot N1 live | ~1,63–1,67 | ~2,015 | mặt lát 2,25 ± 0,05 |
| Hips Linh live | ~3,11, đang đứng | 2,750 | ghế + 0,08 = 2,500 ± 0,05 |
| Lowest Foot Linh live | ~2,31 | 2,275 | mặt lát 2,25 ± 0,05 |
| Knee Linh live | chưa ngồi | ~2,680 | ≤ 2,430 theo bàn đang vẽ |
| Min leg/box N1; Linh | không đạt cảnh ngồi | ~0,08479; ~0,07500 | ≥ 0,07 |
| Khoảng cách actor Linh tới ghế 3 | ~3,28 m | 0 | ≤ 0,01 |

Updater NPCSEATFIX lấy `a.y = world.footSurfaceY(...)`, rồi đặt hông `a.y + seatTop + .08`; với `.42`, hông thành `2,75`. Công thức group/ankle N1 được đặc tả lại dựa trên nền `surfaceY=2,00`, nên chân còn thấp hơn mặt lát khoảng `0,235 m`. Hai nguồn cao độ này cũng giải thích ghế bị vùi một phần và Linh lơ lửng trên ảnh.

Task khóa công thức pose và cấm sửa `js/world.js`, `js/benches.js`, `js/shared/benches.js`, `js/character.js` cùng các hunk NPCSEATFIX ngoài API mới. Cần một follow-up thống nhất nền của props, pose provider và actor trước khi nghiệm thu lại; thay yaw/padding XZ không giải quyết sai lệch Y này.

## Đã triển khai trong WRITE_SET

1. `bench.js`: ba pure export `teaFeetAvoid`, `teaSeat`, `seatFromPose`; giữ nguyên HIP/SH/pickSeat/seatPose và công thức y, thêm metadata vào state provider. Bốn chân bàn có box nửa cạnh `.04`; box gần ghế có tâm z≈`.36`, |x|≈`.12`.
2. `applyPose`: đo ground trước khi ghi đè pState rồi truyền seat options. Giữ số dòng các thay đổi import/applyPose để audit X0a còn đúng các vị trí nguồn 125/946. AST trước/sau sửa layout giống nhau; audit cuối 27/27 đạt.
3. N1: `poseSeat()` khôi phục rest, đặt Hips group-local `(0,.94,-.04)`, lean `.12`, giải từng `[leg]`, tránh box bằng mẫu `.03`, cap gối, giữ đế phẳng và tay trên giữa đùi. Cache search theo seat key và root; steady frame giải một lần/mỗi chân. Ghế có options bỏ clip SitDown vì clip đã có dịch hông không phù hợp với group đã hạ. Không có options và đang lái giữ BASE bones; fallback gọi stool với `groundY=.86-seatTop`.
4. NPC4: chỉ một hunk thêm `seatNamed`, validate số/range, fresh-copy storySeat/boxes, null xóa, unknown false; disabled lưu/khôi phục rig một lần và dùng stool. Phần còn lại của npc4 tái dựng khớp byte BASE.
5. Trà và bữa sáng gọi API một ghế đối diện, clear khi đứng/đóng/dispose; các cảnh không còn ghi trực tiếp group/sit của Linh. N1 nam/nữ full/lite và Linh P2 ở cả bốn ghế đều đạt kiểm tra skeleton trên nền thống nhất giả lập.
6. Props bữa sáng đặt `ground+.60`; tâm cốc trà `ground+.665`, đáy đúng mặt bàn `.60`.
7. Generator fixture đọc local Git tại asset pin bằng MeshoptDecoder, ghi rest TRS/scale và Idle/SitDown/Sit/Stand tại 0/.05/mid/end. Hai lần sinh khớp byte; fixture SHA256 `8f42519519cca7a4aad3aa4035b21e9b115a554613ebc97ed472585f7a087806`. Fixtures không chứa host path/GPU string.

## Kiểm tra và bằng chứng

Evidence root: `/Users/macstudio/hp-world-work/jobs-out/LINHSEAT` (E).

| Gate | Kết quả | Bằng chứng |
|---|---|---|
| A0 hợp đồng BASE | PASS 16/16, dependency merge có trong Git | `requires.json` |
| A1 census | PASS; không sửa test ngoài WRITE_SET | `census.txt` |
| Base-red | PASS đối chứng: assertion `LINHSEAT hipsY=3.161`, 0 skip | `base-red.tap` |
| A2 plain + preload | **FAIL: cả hai 26 pass / 2 fail / 0 skip** | `own-final.tap`, `own-final-preload.tap` |
| A3 regression chỉ định, 25 file | 233 pass / 0 fail / 21 skip trên ứng viên và BASE đã đồng bộ dependency | `regression-final.tap`, `regression-base-aligned.tap` |
| A3 selector | FAIL kết quả; đã hoàn tất 473 file lượt đầu + replay đúng 241 server file = hợp 714 file; không full suite | `selection.json`, `selector-run.log`, `selector-server-replay.log` |
| A4 native T3/T1 | **FAIL vật lý**; 32 PNG BASE/final, 0 JS error, 0 tài nguyên thiếu | `shots/index.md`, `capture_manifest.json`, `self_review.md` |
| A5 diag / waterbfs / tour | PASS: cả ba exit 0, 0 JS error/tài nguyên thiếu; BFS 5/5; đã xem 27 ảnh tour | `gates.json`, `diag.log`, `waterbfs.log`, `tour.log` |
| A5 tickN1 300 ticks T3 | PASS, max delta +0,019667 ms ≤ +.10 ms | `perf.json` |
| A6 scope/provides | PASS: 14 file thuộc WRITE_SET; Provides 7/7; syntax 10/10; npc4 một hunk; diff --check sạch | `scope-preservation.json`, `final_scope.json`, `functions_touched.txt` |

Hai lỗi A2 là `LINHSEAT real opera pavement: N1 soles meet the visible surface` và `LINHSEAT real opera pavement: Linh hips meet the rendered stool`. Đây là lỗi nghiệm thu của deliverable; không xếp vào ngoại lệ base/env. Test đầu tiên về Hips đã xanh, nhưng hai lỗi này phải giữ NO-GO.

Ảnh dùng server loopback cổng 0 riêng, GLB đọc từ local object pin, `openGame`/gpulock và ANGLE Metal. T3 `quality=full`, T1 `qa=1&qaTier=1&quality=lite`; assert tier thực; time=8/timefreeze=1/weather=clear. Mỗi tier gồm nam/nữ × breakfast/tea × 90°/45° ở khoảng 3 m. QA dùng các scene và staging thật; API QA chỉ gắn trong `qaAllowed()`.

GPU thực ở cả hai tier: `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`. Đã xem từng tile PNG trong contact sheet và ảnh gốc cận. Linh đúng ghế/hướng, props trên mặt; Linh còn nổi và chân người chơi chìm theo sai nền nên review FAIL. Các lượt camera/staging lỗi đầu được giữ trong E và không dùng làm bằng chứng nghiệm thu cuối.

Số đo before → after theo tier, ảnh breakfast 90°; đơn vị m, cùng GPU Metal nêu trên:

| Tier / người chơi | Hips N1 | Lowest Foot N1 | Hips Linh | Lowest Foot Linh |
|---|---:|---:|---:|---:|
| T3 nam | 2,161 → 2,500 | 1,640 → 2,015 | 3,115 → 2,750 | 2,310 → 2,275 |
| T3 nữ | 2,248 → 2,500 | 1,665 → 2,015 | 3,117 → 2,750 | 2,310 → 2,275 |
| T1 nam | 2,161 → 2,500 | 1,640 → 2,015 | 3,101 → 2,750 | 2,305 → 2,275 |
| T1 nữ | 2,248 → 2,500 | 1,665 → 2,015 | 3,105 → 2,750 | 2,305 → 2,275 |

Ảnh/JSON chuẩn: `shots/base-t3-r3`, `shots/base-t1`, `shots/final-t3-locked`, `shots/final-t1-locked`. Hash sáu file runtime khớp cả hai summary final; `capture_manifest.json` ghi hash từng PNG/JSON. Không dùng ảnh trước khi giữ lại layout nguồn main.js làm ảnh final.

## Selector, đối chứng BASE và host

`SELECTOR_FULL_SKIPPED`: selector yêu cầu FULL vì fixture mới bị 56 test đọc (>40). Theo ngoại lệ của job, không chạy toàn bộ 1.747 file; dùng chính API `reach/modesOf/stemHits/runTests` của attachment để lấy hợp các lựa chọn theo từng file: 715 file, bỏ 1 quarantine Darwin, còn 714 file được chọn. Giữ semaphore/serialOnly/fixed-port policy của selector. Global selector và attachment khớp SHA256 `b787c706c256b349470c836de819baa09b98d29c7464513dee1170555298c01a`; CLI `--base 00036700e5439aed2ef8876b65ddf0bece96363b --json --no-cache` ghi `selection-cli-final.json`. Thay lượt CLI FULL `--run` bằng per-file API theo đúng ngoại lệ. Các command selector có deadline 5.400 giây; không lấy việc chờ slot làm lý do NO-GO.

Lượt đầu chờ slot 230.586 ms, hoàn tất 473 file thuộc root/net, v2, pages và other. Watchdog 5.400 giây ngắt nhóm server trước khi JSON reporter đóng; dòng TEST_SELECT của lượt này có một lỗi tổng hợp `[server] node thoát 1`, không phải kết quả hoàn tất 714 file. Lượt replay chỉ chạy đúng 241 server file đã chọn, nhận slot sau 1 ms. Không chạy full suite.

```
# Lượt đầu, PARTIAL do watchdog exit 124; server JSON chưa đóng:
TEST_SELECT pass=6541 fail=40 files=714 ms=5167212 skip=57
# Replay hoàn tất đúng 241 server file đã chọn:
TEST_SELECT pass=2024 fail=4 files=241 ms=2241159 skip=4
# BASE riêng NX140, cùng cấu hình selector:
TEST_SELECT pass=2 fail=1 files=1 ms=46751
# Ứng viên riêng NX140, cùng cấu hình selector:
TEST_SELECT pass=2 fail=1 files=1 ms=47129
```

Lỗi shader provenance do đổi số dòng đã được xử lý trong mã thuộc WRITE_SET và kiểm tra lại `gfx-patch-final.tap` 27/27. `main-provenance-layout.json` chứng minh AST không đổi qua bước giữ layout. Kết quả selector nguyên bản vẫn lưu lỗi trước sửa này; không sửa log để làm xanh.

Đối chứng BASE: 34 case Node thuộc root/v2/pages/other có cùng các mảnh thông báo lỗi sau khi chuẩn hóa đường dẫn; hai case world-cache có cùng horizon PNG bị thiếu ở T1/T3. `base-message-comparison.json` và `world-env-comparison.json` ghi chi tiết. Gồm snapshot/hash cũ (M1c, AO, R1, XB5b), sai khác float arm64 G5b, `/proc`/`prctl`/`/opt/box/game-shot.mjs` không có trên Mac, cùng các finding text tồn tại sẵn ngoài WRITE_SET. Hai case server I1a `/work/i1a-restart-XXXXXX` và I1e `/proc/self/task/.../children` cũng đỏ trên BASE; `base-server-failures.tap` đối chiếu replay. Các lỗi này ghi base/env theo quy tắc của host; không dùng riêng chúng để kết luận NO-GO.

NX140 chưa ổn định: BASE TAP trực tiếp trước đó 3/3 PASS; BASE riêng theo selector 2 pass / 1 fail ở seeded-sequence (`child-rss-ceiling`), ứng viên riêng cũng 2 pass / 1 fail nhưng ở asynchronous-handler (`minimizedReplay.verified` false), seeded-sequence của ứng viên PASS. Hai tổng đếm giống nhau không chứng minh cùng lỗi. Giữ các lỗi trong nhóm 241 file và kết quả đối chứng tại `nx140-replay-comparison.json`, `base-nx140-selector.log`, `candidate-nx140-selector.log`; không gán blanket base/env, chưa chứng nhận nhóm này ổn định. NO-GO của tính năng vẫn do hai regression tiếp đất thực thuộc deliverable.

| NX140 case | BASE TAP | BASE selector riêng | Ứng viên selector riêng | Nhóm server replay |
|---|---|---|---|---|
| observes a swallowed synchronous handler throw | PASS | PASS | PASS | FAIL |
| observes an asynchronous handler rejection | PASS | PASS | FAIL | FAIL |
| seeded valid sequences preserve policies, canary and cleaned memory | PASS | FAIL | PASS | PASS |

BASE detached ở E/base dùng cùng pin; đã xóa checkout tạm sau khi đối chứng xong và xác nhận không còn cwd đang mở (`base-cleanup-check.json`, `base-remove.log`). Hai symlink dependency trong base trỏ tới các directory đã có trong worktree (`server/node_modules`, `tools/qa/node_modules`); không cài thêm. Lượt BASE đầu thiếu sharp được giữ riêng, lượt đồng bộ đạt cùng 233/0/21 như ứng viên. Các test health browser cũ chạy headless như selector chọn và dùng SwiftShader theo mã có sẵn; chúng chỉ là hồi quy chức năng, không phải bằng chứng GPU/perf.

I1e cũ lỗi `/proc` rồi giữ process fixture mở. Đã xác minh PID thuộc cây starter của chính lượt này và cwd trong worktree/base trước từng signal; dừng tạm consumer, kết thúc các fixture theo thứ tự con-trước-cha, tiếp tục consumer để selector chạy tiếp. Audit tại `selector_fixture_cleanup.json` và `base-i1e-processes.json`; không phải lý do NO-GO của tính năng.

## Giới hạn và câu hỏi đã giữ nguyên

- Giữ chiều cao ghế danh nghĩa `.42 m`; câu thoại gợi ghế khoảng `.28 m` cần chủ dự án quyết ở việc riêng, job này không đổi content/model/server.
- Remote seated avatars vẫn gọi N1 không có seat options và giữ BASE pose.
- Test ổn định 30 fps của lite ở distance 40 bắt đầu đo sau ba frame chờ cadence hiện có; chưa chứng nhận tiếp đất ngay các frame đầu đổi rig/ghế. Clip SitDown có options được bỏ như đã ghi ở TASK 3.
- `ctx.npc4` null làm Linh không nhận ghế; scene vẫn xử lý người chơi/props. Test đã kiểm nhánh này.
- Tên sprite còn theo neo staging của updater đã khóa; ảnh thể hiện nhãn lệch khỏi actor đang ngồi. Chưa sửa ngoài API được giao.
- Mac Metal không chứng nhận GPU Radeon của chủ máy. Tick time là chi phí CPU của tickN1, không phải GPU time/FPS.

## Vướng gì / tính gì / cần quyết gì

Vướng: mặt props, pose provider và actor đang dùng hai nền lệch 25 cm; ảnh và hai regression thực còn FAIL. Tính: giữ thay đổi IK/API/lifecycle cùng bằng chứng đỏ trên nhánh riêng để follow-up thống nhất nguồn cao độ, rồi chạy lại A2/A4. Cần quyết: phạm vi follow-up cho nền props/actor; câu hỏi `.42` so với `.28` vẫn dành cho chủ dự án. Chưa có nghiệm thu của chủ máy.

## Incidental

Không có chỉnh sửa incidental ngoài WRITE_SET. Ảnh water_debug do gate tạo được chuyển vào E. Không push, deploy, release, cài/download asset, gọi paid API hoặc tạo child agent.

## LINHSEAT (2026-11-16)

Fixture skeleton với một ground hằng có thể chứng minh IK đúng mà bỏ lọt khác biệt giữa terrain và mặt lát thực. Gate ngồi phải đo đồng thời mặt ghế bằng raycast, mặt tiếp đất, Hips và đế chân trong cùng hệ cao độ, trên cả native T3/T1. Khi spec khóa hai nguồn khác nhau, ghi số và giữ regression đỏ; cần thống nhất hợp đồng nền trước khi gộp.

STATUS: NO-GO: surfaceY và footSurfaceY lệch 0.25 m tại opera-tea; hai regression tiếp đất thực và ảnh native chưa đạt
