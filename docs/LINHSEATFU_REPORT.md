# LINHSEATFU — thống nhất mặt nền opera-tea

Đã đặt props, pose provider và actor theo mặt lát `footSurfaceY=2.25 m`. Bộ `tests/linh_seat.test.mjs` đạt **28/28, 0 todo, 0 skip**; hai assertion tiếp đất thật đã được bật lại, giữ nguyên dung sai `.05 m`. T3/T1 GPU thật đều đạt các ngưỡng và đã xem từng PNG. Selector hoàn tất 700 file; cả 33 lỗi đều đã khớp đối chứng base. Các ca Pages đọc `HEAD` đã kiểm lại sau commit, giữ nguyên lỗi base và không thêm finding từ bản sửa. Deliverable GO.

Base duy nhất: `fb9d6384e1df197d7d25c4a4a08d702c31a2bd65`. Evidence E: `/Users/macstudio/hp-world-work/jobs-out/LINHSEATFU`. Precondition kiểm bằng nội dung các tệp được nêu, không dùng ancestry. Đã đọc `CLAUDE.md` và phần `KNOWLEDGE.md` về foot surface/kiểm thử/GPU.

## Thay đổi và giới hạn

- `js/benches.js`: hunk tối thiểu, nhận `footSurfaceY` cho phép đặt mesh trên mặt nhìn thấy; hook `worldReady` truyền `ctx.world.footSurfaceY`. Fallback cũ `surfaceY`/2 m còn nguyên. Không sửa hình học, chiều cao, màu hoặc tọa độ ghế.
- `js/ui/bench.js`: `benchGround(ctx,i)` lấy mặt chân tại tâm bàn/ghế, cùng điểm và tham chiếu 2 m với mesh; provider dùng giá trị này. **Nguyên byte hàm `seatPose`**, công thức `ground + SH - .86`, SH tea `.42`/stone `.50`, và tọa độ server trong `js/shared/benches.js`.
- `js/main.js`: chỉ đổi biểu thức ground trong `applyPose` sang `footSurfaceY`, đo trước khi ghi player state; thiếu y thì dùng tham chiếu player hiện có. Không đổi phần đặt root hoặc nhánh cưỡi xe.
- Trà và bữa sáng lấy `benchGround` để đặt cốc/props và cấp seat Linh. NPC updater vốn đã lấy `world.footSurfaceY`, không cần sửa IK hoặc N1.
- `js/npc4.js`: đúng **một dòng** trong updater nhãn; khi `a.sit`, lấy x/z actor, khi đứng trả về `storyAnchor` nếu có, vẫn y=`a.y+2.2`. Test T3/T1 kiểm nhãn tại các ghế và sau đứng; native `labelActorDist=0`. Kích thước và độ cao nhãn kế thừa làm chữ bị cắt ở mép ảnh cận; ngoài phạm vi sửa một dòng.
- Fixture contact cập nhật bằng raycast native T3/T1. Test applyPose cũ chỉ cập nhật tên dependency được inject; thêm assertion nhãn vào hai ca Linh có sẵn, tổng vẫn 28 ca.
- Thêm `tests/fixtures/linhseat/ground.test.mjs`: tự nạp register ở câu lệnh đầu, import repo động, chạy được plain/preload. Kiểm cả hook dựng mesh, bốn provider opera, props hai cảnh, applyPose khác nền, và tất cả 16 bench/56 seat trên nền đồng nhất.

`js/world.js`, `js/n1_character.js`, `js/shared/benches.js`, `js/mapdata.js`, `assets/**`, `content/**` không đổi. Không đổi fishing/kite hold split, chess Board host API v1 hoặc Activities tabs “Đời sống phố / Câu cá & diều / Bàn cờ”. `scope-proof.json` ghi nguồn capture khớp mã cuối và formula không đổi. Incidental: không có sửa tệp ngoài WRITE_SET.

## Kiểm thử

| Gate | Kết quả | Evidence trong E |
|---|---|---|
| LINHSEAT + regression mới, plain | 32/32 (28 + 4), 0 todo/skip | `own-plain-final.log` |
| LINHSEAT + regression mới, preload | 32/32, 0 todo/skip | `own-preload-final.log` |
| Hồi quy chỉ định, mã cuối | 133/133, 0 skip | `regressions-final.log` |
| Đối chứng BASE với hai todo bỏ đi và regression mới | 27 pass / 5 fail / 0 skip | `base-red-final.log` |
| Selector theo tệp, 700 file | 8.447 pass / 33 fail kế thừa / 40 skip; 33/33 lỗi khớp BASE | `selector-run.log`, `base-failure-comparison.json` |
| Pages đọc HEAD sau commit | 1 pass / 3 fail kế thừa, cùng toàn bộ thông báo lỗi BASE | `postcommit-pages.log`, `postcommit-pages-comparison.json` |
| GPU T3 + T1, mã cuối | 16/16 PNG, 32 actor rows, 0 JS error/thiếu asset/threshold failure | `tier3-final/summary.json`, `tier1-final/summary.json`, `contact-metrics.csv` |
| Xem từng PNG | Đã xem đủ 16 ảnh, N1/Linh không chìm/nổi, gối clear bàn | `visual-review.md`, `capture-manifest.json` |

Lệnh hồi quy: `timeout 600s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/linh_seat.test.mjs tests/fixtures/linhseat/ground.test.mjs tests/net/bench_ui.test.mjs tests/net/n1_rig.test.mjs tests/npc4_seated.test.mjs tests/story2_fixes.test.mjs tests/foot_surface.test.mjs server/test/shared_benches.test.js`.

Đối chứng dùng byte base ghim, chỉ chép regression mới và bỏ hai todo ở bản sao E/base. Ba ca mới đỏ đúng hành vi (mesh 2.42 thay vì 2.67; cốc 2.60 thay vì 2.85; applyPose suy ra seat null từ terrain), ca bất biến toàn bộ bench xanh trên cả hai bản. Hai ca cũ đỏ với N1 Foot=2.015 so với 2.250 và Linh Hips=2.750 so với stool 2.420+.08. Đây là fails-on-base thật, không dựa vào tên hàm/hunk hoặc missing dependency.

## GPU thật và số đo

`tools/qa/linh_seat_shots.mjs` chạy qua `openGame`/gpulock, loopback cổng 0, ANGLE Metal, chỉ asset local tại SHA ghim; không fetch mạng. Cả hai tier ghi `__hp.gpu = ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)` và assert `__hp.tier` lần lượt 3/1. Mỗi tier: breakfast + tea × nam/nữ × 90°/45°, Linh ở ghế 3 đối diện chéo người chơi ghế 0. Đã chép 4 PNG nguyên bản vào `E/owner/`.

| Đại lượng (m) | T3 | T1 | Ngưỡng giữ nguyên |
|---|---:|---:|---|
| Mặt chân / ground cả cụm | 2.250 | 2.250 | cùng mặt lát |
| Stool top raycast | 2.670000076 | 2.670000076 | ground + .42 |
| Table top raycast | 2.849999905 | 2.849999905 | ground + .60 |
| Hips N1 / Linh | 2.750 / 2.750 | 2.750 / 2.750 | stool + .08 ± .05 |
| Lowest Foot N1 | 2.264999–2.265001 | 2.264999–2.265004 | pavement ± .05 |
| Lowest Foot Linh | 2.275000 | 2.275000 | pavement ± .05 |
| seatDist N1 / Linh | .040 / .040 | .040 / .040 | ≤ .10 |
| minLegBoxDist N1 / Linh | ≥ .084791 / .075000 | ≥ .084791 / .075000 | ≥ .07 |
| kneeY N1 / Linh | 2.657010–2.678982 / 2.679990 | 2.657010–2.678981 / 2.679990 | knee + .07 ≤ 2.75 |

Đo theo skeleton GLB thật và raycast mesh; kiểm hình ảnh bổ sung cho số đo xương, gồm mặt giày/mặt ghế. T1 giữ asset/LOD vốn có; không thay asset để làm bằng chứng. `sourceSha256` của 7 nguồn runtime ở hai summary khớp mã cuối.

## Selector và đối chứng kế thừa

`timeout 5400s node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base fb9d6384e1df197d7d25c4a4a08d702c31a2bd65 --json` quyết định FULL: `tests/fixtures/linhseat/opera_contact.json được 57 test dùng (> 40)`.

**SELECTOR_FULL_SKIPPED**: đặc tả cấm full suite. Dùng nguyên API `reach`, `modesOf`, `stemHits`, `runTests` của primer để hợp lựa chọn theo từng tệp thay đổi, thêm danh sách hồi quy bắt buộc; 701 file, sau Darwin quarantine còn 700. `run-selected.mjs --base fb9d6384e1df197d7d25c4a4a08d702c31a2bd65 --run` có timeout 14.400 giây, giữ semaphore, serialOnly và fixed-port policy gốc. Không gọi CLI `--run` trên kế hoạch FULL. Kế hoạch chi tiết: `selection.json`, `selection-per-file.json`, `selected-run-plan.json`.

`TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs`: test `/proc`/watchdog thiếu trên macOS, thuộc base/env; laptop CI chạy lại Linux. Lượt này nhận slot sau 1 ms, không coi việc chờ slot là NO-GO.

Đã hoàn tất 700 file: root/net 2.118 pass / 9 fail / 23 skip; v2 2.764 / 16 / 5; Pages 441 / 3 / 0; nhóm khác 1.101 / 0 / 8; server 2.023 / 5 / 4. Các health test cũ được chọn đã chạy headless, dùng SwiftShader theo mã gốc (hồi quy chức năng); bằng chứng GPU ở trên dùng Metal.

28 lỗi ngoài server đã đối chứng đúng ca trên base; `base-failure-comparison.json` ghi phép so lỗi và `world-cache-comparison.json` ghi riêng horizon 404 T1/T3. Gồm pin main cũ; hai horizon PNG thiếu; pin dispatch tape XB5b; gpulock poll 250 khác mặc định 3000 của test; bốn ca NX86 thiếu `prctl`; sai khác số thực arm64 G5b; I1e thiếu `/proc`; hai assertion migration NX07; bốn ca NX75 cần Linux; tám ca NX76 thiếu `/opt/box/game-shot.mjs`; ba ca Pages cùng finding source-context kế thừa (`act3d/textures.js`, `cellsink.js` và các nguồn ngoài WRITE_SET). Đối chứng Pages 1 pass / 3 fail, giữ nguyên guard; test dry-run dùng `stub_wrangler`, không đọc tài khoản thật. Lỗi pin main cùng assertion/expected pin đã đỏ trên base, actual hash ứng viên phản ánh đúng thay đổi applyPose được phép.

I1e tạo fixture detached rồi vướng census `/proc` trên cả ứng viên và base. Đã thu hồi đúng 4 PID fixture (hai tiến trình/cây), sau khi kiểm **từng PID** còn là hậu duệ shell do lượt này tạo và cwd đúng worktree/E/base-compare; không signal selector hoặc test worker. `i1e-owned-fixture-cleanup.json` lưu cây PID/cwd trước signal, các PID fixture đều đã thoát, worker tự thoát và selector tiếp tục. Không sửa/skip test hoặc mã ngoài WRITE_SET để chữa môi trường.

Năm lỗi server cũng khớp BASE: I1a thiếu `/work/i1a-restart-*`; I1e thiếu `/proc/self/task/<PID>/children`; hai ca NX140 có `minimizedReplay.verified=false`, ca seeded có `child-rss-ceiling/resource-baseline` trên Node24 arm64. NX140 dùng đúng API/reporter/semaphore của primer, BASE 0 pass / 3 fail đúng ba ca và cùng lỗi; chỉ chuẩn hóa đường dẫn evidence ngẫu nhiên. Không quy lỗi chỉ từ tổng đếm. BASE đợi suất 856.758 ms (14 phút 16,758 giây), rồi chạy 49.318 ms; việc xếp hàng được ghi nhận bình thường.

```
# Ứng viên, hoàn tất 700 file:
TEST_SELECT pass=8447 fail=33 files=700 ms=4861864 skip=40
# BASE, đúng một file NX140:
TEST_SELECT pass=0 fail=3 files=1 ms=49318
```

`base-server.log`, `base-nx140.log` và `base-failure-comparison.json` lưu đối chứng. Sau bổ sung assertion nhãn trở về anchor khi đứng, bộ hồi quy chỉ định 133/133, own plain/preload 32/32 và cả 16 PNG native đã chạy lại trên mã cuối; source hashes đều khớp. Không chạy lại toàn suite.

Các kế hoạch Pages đọc Git HEAD, nên đã chạy lại đúng nhóm 4 ca liên quan sau commit mã: 1 pass / 3 fail. Cả ba body lỗi trùng BASE sau chuẩn hóa đường dẫn, không có finding mới trong các tệp sửa. `postcommit-pages-comparison.json` ghim commit mã được kiểm; amend báo cáo cuối chỉ đổi tài liệu.

## vướng gì / tính gì / cần quyết gì

**Vướng gì:** hai lỗi tiếp đất thuộc deliverable đã hết; 33 lỗi selector và các ca Pages từ HEAD đều khớp đối chứng BASE. Các finding kế thừa ngoài WRITE_SET được ghi riêng, không có lỗi mới thuộc deliverable.

**Tính gì:** giữ ghế `.42 m` và bàn `.60 m`, nâng cả cụm `.25 m` theo mặt lát; dùng nguồn ground này cho props/pose, giữ IK và API đã có. Nơi `surfaceY == footSurfaceY`, mesh nguyên byte và pose chênh dưới `.01 m` trên toàn bộ bench/seat.

**Cần quyết gì (owner, còn mở):** giữ chiều cao ghế `.42 m` như hình học/hợp đồng hiện tại hay đổi thiết kế theo lời thoại mô tả ghế khoảng `.28 m`? Job này giữ `.42`, không sửa content/lời thoại. Việc này không chặn sửa lỗi ground.

Đã commit đúng 11 tệp WRITE_SET trên nhánh `mac/LINHSEATFU`, thông điệp tiếng Việt và trailer `Co-Authored-By: gpt-6.1-sol <noreply@openai.com>`. Không push/deploy/release.

STATUS: GO
