# LTOVAL2 — hành lang W đỏ chỉ trong đoạn thẳng

Ngày 17/11/2026; nhánh `mac/LTOVAL2`; BASE duy nhất `aaf1e4182d3a1972cdac279ffc6feb238c4797bf`. Áp dụng lựa chọn chủ duyệt 08:04 “Duyệt hết”, đối chiếu hai ảnh MAC_ATTACH và hồ sơ LTOVAL1. Đã đọc CLAUDE.md, phần KNOWLEDGE.md liên quan và primer. E = `/Users/macstudio/hp-world-work/jobs-out/LTOVAL2` (được liên kết từ thư mục E/ bị ignore).

Đã giao hành lang W đỏ chỉ trong đoạn thẳng u = −46,76…44,62 m. Ca-bin/cửa hầm vẫn trên nền đỏ, giữ mép AA, cỏ apron, OSM oval và sáu làn. Sáu test LTOVAL đạt; toàn bộ lỗi selector đều có đối chứng BASE.

## Thay đổi và pin trước → sau

| Thuộc tính | BASE | AFTER |
|---|---:|---:|
| W_CORRIDOR.u0 / uniform.x | −63,83 | −46,76 = TRACK_OVAL.u − TRACK_OVAL.s |
| W_CORRIDOR.u1 / uniform.y | 62,63 | 44,62 = TRACK_OVAL.u + TRACK_OVAL.s |
| Chiều dài hành lang (m) | 126,46 | 91,38 |
| d0 / d1 / góc bo (m) | 43 / 49,9 / 1 | 43 / 49,9 / 1 |
| Min sdTrack của 12 góc footprint ca-bin/hầm (m) | 7,460081306 | 7,460081306 |
| Min khoảng cách footprint tới mép hành lang (m) | 0,660081306 | 0,660081306 |
| Phân lớp 12 footprint | 12/12 TRACK | 12/12 TRACK |

Nguồn thuần và uniform inline đã đồng bộ; test parity sáu vec4 tới 1e−6 giữ xanh. CPU dùng hành lang thẳng mặc định. Đã tìm mọi consumer: không caller nào dùng tuỳ chọn `straightCorridor` hoặc đối số boolean của `sdCorridor`, nên gỡ nhánh chọn phương án rộng không còn dùng. Hai “tai” hành lang cũ nay trả về cỏ apron; ca-bin và cửa hầm vẫn nằm hoàn toàn trên nền đỏ.

`js/landuse.js` chỉ đổi đúng hằng uLtCorridor. PARS và MAIN giữ nguyên byte so với BASE, bao gồm SDF góc bo, `fwidth(ltCorridor)` ở luồng đồng nhất và hòa lớp kề bằng smoothstep theo R6 của LTOVAL1. Bằng chứng hash và 12 footprint trước/sau: E/source-footprint-proof.json. FIELD, OSM oval, thảm cỏ trơn, sáu làn, raster, hình học ca-bin/hầm/khán đài và ASSETS_SHA giữ nguyên; không thêm geometry hay draw call do thay uniform.

## Ảnh chủ dự án và kiểm mép

GPU thật dưới `node tools/qa/gpulock.mjs run -- …`: `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`. Chụp T3 và T1; errors/pageerrors/httpErrors đều [], cả bốn lượt `__hp.diag()` đều []. BASE là worktree sạch ở SHA ghim, phục vụ bằng cổng 0 riêng; AFTER dùng cổng 0 khác. Nguồn BASE nguyên vẹn; binary thiếu được phục vụ read-only từ Git object ở ASSETS_SHA đã ghim. Mạng ngoài bị chặn.

Đã xem riêng cả bốn JPEG q85, 4:4:4, chú thích tiếng Việt vẽ canvas, không SVG text:

- E/owner/truoc_sau_B1.jpg — toàn sân, BEFORE | AFTER, đúng camera LTOVAL1: viewport 2400×1600, tâm u=0/d=37, half=145, up theo FIELD và shift 265/2400.
- E/owner/goc_W_NW.jpg — góc W đầu u âm, tâm u=−55/d=42, half=26.
- E/owner/goc_W_SW.jpg — góc W đầu u dương, tâm u=53/d=42, half=26.
- E/owner/mat_khan_dai_W.jpg — tầm mắt từ W: eye=(0;9,5;60), target=(40;2;0), FOV=60, cùng LTOVAL1.

Ma trận camera trước/sau bằng nhau ở cả bốn view; cùng seed 314159, 13:00, trời quang, ẩn UI/player. Mỗi panel 1500×1000. E/owner/tom_tat.txt có 6 dòng; E/owner/capture.json giữ hashes, tier/GPU, matrices và 16 frame gốc, gồm hai góc T1 và dolly 0,25 m.

| Tự kiểm | BASE | AFTER |
|---|---:|---:|
| Max chuyển tiếp 10–90%, 12 pháp tuyến trên JPEG T3 (px panel) | 1,646572 | 1,619749 |
| Max chuyển tiếp 10–90%, 12 pháp tuyến PNG T1, quy về panel (px) | 0,986430 | 0,999972 |
| Phân lớp màu phía trong/ngoài cap và tai cũ | 8/8 đúng | 12/12 đúng |
| Max sai lệch vị trí mép sau bù projection, dolly 0,25 m (px panel) | — | 0,123721 |

Đo chroma đỏ−xanh, trung bình tiếp tuyến 9 px, nội suy song tuyến bước 0,025 px. Mỗi góc lấy sáu pháp tuyến tại d=44,4…46,4 m. Mẫu d=47,6 m trùng bóng mái T3 nên giữ riêng trong dữ liệu chẩn đoán, không dùng đo bề rộng mép vật liệu ở vùng sáng. Lượt chẩn đoán đầu giữ nguyên ở E/corridor-pixels-initial.json và logs/corridor-pixels-initial.log (max bị trộn bóng 18,965 px BASE / 2,602 px AFTER); không sửa shader hay ngưỡng 2 px để làm xanh. Script đo và toàn bộ profile ở E/corridor_pixels.mjs, E/corridor-pixels.json và capture.json. Đã xem thêm E/T1-corners.png. Không thấy mép cứng hoặc crawl ở hai đầu mới.

## Kiểm thử

`tests/ltoval1_track.test.mjs`: AFTER plain 6/6, preload 6/6; cùng byte test chạy trên worktree BASE qua LTOVAL1_ROOT cho 5 pass / 1 fail trong cả hai chế độ. Hồi quy mới đỏ đúng assertion đầu hành lang phải trùng đầu đoạn thẳng. Test mới kiểm cả hai cap, phía trong/ngoài, vùng tai cũ, góc bo và đường AA; test footprint cũ được tăng pin và kiểm từng góc, in đầy đủ trước/sau. Log: E/logs/{base-clean,after-regression}-{plain,preload}.log; các lượt trước khi sửa source cũng được giữ.

Hai chế độ: `node --test tests/ltoval1_track.test.mjs` và `node --import ./tests/net/register.mjs --test tests/ltoval1_track.test.mjs`; lượt BASE đặt thêm LTOVAL1_ROOT tới worktree sạch của SHA ghim. File test tự nạp register ở câu đầu và chỉ import module repo động sau đó.

Đã chạy đúng lệnh `HPW_NO_DEPLOY=1 timeout 5400s node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base aaf1e4182d3a1972cdac279ffc6feb238c4797bf --run`. Chọn 656/1979 file, FULL=false; thực chạy 655 file sau một quarantine Darwin `tests/fix2fu_watchdog.test.mjs` (TEST_SELECT_DARWIN_SKIP, base/env; CI Linux chạy lại). Không chạy full suite. Các test browser có sẵn do selector chọn vẫn chạy headless. Khi thêm report, lựa chọn cuối vẫn đúng 656 file, không thêm/bớt test (E/selection-final.json).

```text
TEST_SELECT pass=7539 fail=40 files=655 ms=4088720 skip=30
```

Selector exit 1 vì 40 assertion đỏ trong 20 file có sẵn; cả 40 có đối chứng BASE, không có lỗi chưa phân loại hoặc lỗi LTOVAL2. 30 ca skip thuộc test có sẵn; quarantine Darwin một file được đếm riêng trước khi chạy. Log đầy đủ: E/logs/test-select.log; danh mục từng file, số lỗi và hash log BASE: E/selector-classification.json. Cả sáu ca LTOVAL cũng đạt trong lượt selector này (log dòng 933–938).

Đối chứng lỗi selector bằng worktree BASE sạch, cùng SHA ghim và dependency read-only. Các lỗi đã xác minh:

| File / nhóm | Số assertion đỏ | Phân loại và bằng chứng BASE |
|---|---:|---|
| tests/e10_hermetic_census.test.mjs | 1 | base: 2 input Git ACTGEAR2 lịch sử chưa gated; base-e10.log và after-e10.log giống nhau |
| tests/gfx_patch_audit.test.mjs | 3 | base: thiếu anchor `col *= uGain;` tại js/gfx/xb4_install.js:356, isWebGL2 tại js/actor_material.js:29 và pin NX227 đi kèm; base-red-gfx.log |
| tests/gfx_xb5bsl_slices.test.mjs | 1 | base: dispatch tape 206449 byte có cùng digest c665cb47… thay vì pin 8344fb6b…; base-red-gfx.log |
| tests/nx86_mackit_negative_fixture.test.mjs | 4 | base/env: Darwin thiếu Linux prctl; base-nx86.log |
| tests/v2/i1e_activation.test.mjs:153 | 1 | base/env: ENOENT scandir /proc; base-i1e.log |
| tests/v2/nx07_migration_scope.test.mjs; nx75_migration_fixture_lifetime.test.mjs; nx76_phone_fixture_ownership.test.mjs | 2 + 4 + 8 | base/env: supervisor Linux, /proc/prctl và thiếu /opt/box/game-shot.mjs; base-v2-linux.log. Log có thêm 4 lỗi NX08 control, không cộng vào selector |
| tests/pages/build_pages.test.mjs; cifix111_rgclean3c_integration.test.mjs; glb_parts.test.mjs; rgclean3{b,c,d,e,n}_slice.test.mjs | 2 + 1 + 1 + 1 + 1 + 1 + 1 + 2 | base: cùng 3 UiText findings tại js/nq/vase/overlay.js:52:20,54:41,55:41; base-pages.log, base-cifix111.log, base-rgclean3n.log, base-portrait-glb.log |
| tests/nq/nqdanhnhan1.test.mjs:253 | 1 | base: cùng 3 UiText findings ở overlay.js; base-portrait-glb.log |
| server/test/i1a_economy.test.js:50 | 1 | base/env: ENOENT mkdtemp /work/i1a-restart-XXXXXX; base-server-i1a.log |
| server/test/i1e_internal.test.js:24 | 1 | base/env: ENOENT /proc/self/task/PID/children; base-server-i1e.log |
| server/test/nx140_gateway_seq_fuzz.test.js:9,24,39 | 3 | base/env: minimizedReplay.verified=false tại :18/:33 và child-rss-ceiling ở resource-baseline; base-server-nx140.log, base-server-nx140-async.log. Ca async đạt trong batch BASE đầu, đỏ cùng assertion khi chạy riêng; giữ cả hai log, ghi rõ tính gián đoạn |

Toàn bộ log đối chứng nằm trong E/logs/. Ba finding UiText có sẵn cũng được ghi ở docs/DACAU2AFUF_REPORT.md:26; không sửa bộ quét hay source ngoài nhiệm vụ. Ca test guard deploy dùng stub của test, không deploy, không đọc thông tin đăng nhập. Fixture I1e mắc do /proc được dọn bằng SIGTERM chỉ sau khi xác minh lại PID là con của shell phiên này và cwd đúng worktree/output BASE; biên nhận ở E/owned-fixture-cleanup.json. Không signal process của job khác.

Commit mã `fb90fb0fb8be0473ff5f0e2177803fd345505055` (nhánh mac/LTOVAL2), “Thu hành lang đỏ W Lạch Tray về đúng đoạn thẳng”. Sau commit, gọi planBuild chỉ đọc cho mặc định và phocang: cả hai cùng đúng ba lỗi nền UiText ở trên, không có lỗi mới (E/postcommit-plans.json). E/production-integrity.json xác nhận hash tám file nguồn trong capture bằng byte commit và cả bốn cặp camera trước/sau bằng nhau.

Diag, waterbfs và tour đã exit 0 qua driver hiện có `tools/qa/ltoval/gates.mjs`, dưới CLI gpulock và timeout 5400 s. Diag T3 Metal: 0 lỗi JS, mọi bất biến thực thể/giao thông đạt; tour: 27 ảnh, NO JS ERRORS. Đã xem cả 27 frame qua ba contact sheet E/tour-sheet-{1,2,3}.png; ảnh gốc và bảng map ở E/tour/ và E/tour-sheets.json. E/gates.json ghi missing=[].

ESM syntax check bốn file JS/MJS thay đổi bằng `node --input-type=module --check < file` và `git diff --check` đạt (E/logs/syntax-final.log). Bộ ảnh đủ bốn JPEG, 16 frame gốc và tóm tắt sáu dòng; hash ở E/package-check.json.

Đã dọn worktree BASE tạm sau khi đối chứng xong; trước khi dọn, HEAD đúng SHA ghim và tracked/untracked status sạch. Chỉ gỡ hai symlink dependency do phiên này tạo, giữ nguyên đích dependency; biên nhận E/worktree-cleanup.json. Nghiệm thu tĩnh sau commit lưu ở E/accept-check.json, chạy `--no-tests` để không lặp selector đã hoàn tất; cảnh báo tests_skipped của bước tĩnh này được ghi rõ, kết quả test lấy từ log chính ở trên.

## Danh mục file

| File | Nội dung |
|---|---|
| js/shared/lachtray_track.js | mặc định hai đầu thẳng; gỡ selector rộng không dùng; CPU dùng cùng dữ liệu |
| js/landuse.js:793 | chỉ đổi hai số uLtCorridor |
| tests/ltoval1_track.test.mjs:33 | pin clearance/12 footprint và log trước/sau |
| tests/ltoval1_track.test.mjs:107 | hồi quy hai đầu hành lang và AA, fail trên BASE |
| tools/qa/ltoval/capture.mjs | mode --corridor-only dùng lại boot/camera/Metal/PNG/canvas hiện có, bốn ảnh và T1/dolly |
| KNOWLEDGE.md:29029 | một dòng LTOVAL2 trong phần LTOVAL1, nêu mặc định mới thay số lịch sử |
| docs/LTOVAL2_REPORT.md | báo cáo này; bản jobs-out và E cùng byte |

## Test oracles updated

Không sửa test ngoài WRITE_SET. Các pin hiện có về hình học/raster/clearance giữ nguyên; bổ sung pin corridor và assertion đúng hành vi mới trong tests/ltoval1_track.test.mjs như bảng trước/sau.

## Ngoài WRITE_SET (cần thiết)

Không có.

## Incidental

Không có. E/ và mọi evidence không được commit. Không dùng child agent, không đọc credentials/auth homes, không sudo, không signal process của job khác, không push/deploy/release. Baked street plans cần re-bake theo source landuse mới trước khi dùng; không có test pin baked/source mới đỏ và không ghi js/gfx/**.

Mã và báo cáo được commit cục bộ trên mac/LTOVAL2. Tổng diff có sáu file trong WRITE_SET; E/ chỉ giữ evidence bị ignore. Bản docs, E và jobs-out cùng byte; SHA commit cuối và kiểm tra đồng nhất nằm trong E/deliverable-integrity.json.

STATUS: GO
