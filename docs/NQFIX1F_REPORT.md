# NQFIX1F — ảnh lớp và trống THPT Ngô Quyền

Ngày 17/11/2026. Nhánh `mac/NQFIX1F`; base ghim `d5d3464759205afd2d73020cf5d58c1bb8a2a3fa`. E = `/Users/macstudio/hp-world-work/jobs-out/NQFIX1F`.

## Kết quả

Đã chặn nhận lại phiên ảnh online đã chụp sau khi rời `done`; phiên mới vẫn chụp được. Khi mở ảnh kết quả, bảng phiên bị ẩn, nền xem trước kín và nằm trên bảng. Đã phục hồi các sửa chữa NQFIX1 còn thiếu trên checkout được cấp, gồm solo fallback, nút Start, dọn listener, dùi trống N1, phím menu và bố cục trống ngang.

## Đầu vào và nhánh NQFIX1

Đã đọc `CLAUDE.md`, các phần liên quan của `KNOWLEDGE.md`, spec NQFIX1 và nhóm classphoto/drum của `AUDIT_1711.json` qua MAC_ATTACH. Đã chạy lệnh yêu cầu `git merge --no-ff fix/NQFIX1`; kết quả `Already up to date.` (E/merge.txt). Ref được cấp trỏ `62515e60264292eb2f25796343ee10461f41ef8f`, là ancestor của base ghim và không có các thay đổi NQFIX1. Vì yêu cầu giữ toàn bộ spec gốc hoạt động, lượt này triển khai cả phần thiếu đó; không coi nhánh cũ này là bằng chứng cho bản sửa NQFIX1 đã được review.

Mọi so sánh dùng SHA ghim, không dùng ref `noibo` cục bộ. Không push/deploy/release, không cài gói hoặc fetch mạng; `HPW_NO_DEPLOY=1`. E không nằm trong commit.

## Sửa lỗi

- `js/nq/classphoto/session.js`: đường lỗi là `tick()` kết thúc chụp → xóa session → Leave xóa `finished` → GET còn trả phiên tới `shootAt+60000` → `adopt()` dựng lại countdown. Ghi nhớ cặp `id/shootAt` đã xử lý tới TTL server và lọc trong `adopt()`. Leave ở `done` là cục bộ, xóa session/finished và tăng generation để bỏ GET đang bay. Không đưa phiên cũ trở lại trước hạn; cặp phiên/lần chụp mới được chấp nhận.
- `stage.js` báo `onPreviewChange` khi mở, đóng hoặc dispose kết quả; `ui.js` giữ `panel.hidden=true` qua render/frame/show khi còn preview. Card có nền `#123543` opaque, z-index 1500 trên panel 1300. Đóng preview khôi phục panel theo trạng thái mở trước đó; dispose thu hồi URL và listener cancel.
- Phần NQFIX1 được phục hồi: mặc định sync vẫn ON; Start solo khi offline, thiếu API/404, `enabled:false` hoặc `503 nq_classphoto_off`; lỗi 403/409/429 vẫn thất bại. Start hiện khi done không có session, kể cả sau poll báo server off. Ba fixture cố ý solo dùng `?nq2011sync=0`.
- Dùi trống ở worldRoot, theo `player.palmWorld('R')` mỗi frame; swing trong world space, đổi quaternion về parent space; lưu/khôi phục prop. Menu Enter/Space gọi đúng nút đang focus một lần; Space đang chơi vẫn đánh một lần. Touch ngang dùng hai cột để giữ pad và nút Đóng trong màn hình.
- Ghi kỹ thuật TTL/generation/preview vào `KNOWLEDGE.md`; giữ nguyên kiểu xuống dòng sẵn có của file.

## Ngoài WRITE_SET (cần thiết)

Chỉ `js/nq/world/drum.js` và `js/nq/world/drum_ui.js`. Chúng thuộc WRITE_SET spec NQFIX1 gốc; spec đó cho phép chỉnh tối thiểu file cần thiết ngoài WRITE_SET và yêu cầu liệt kê. Ref NQFIX1 được cấp không chứa sửa dùi trống/landscape/menu, nên phải phục hồi để đáp ứng “keep all of it working”. Không sửa `js/input.js` hay UI dùng chung.

## Test mới và đối chứng base

Hai tệp test mới và helper đều bắt đầu bằng `await import('../net/register.mjs')`; mọi module repo/three được import động sau đó. Không thêm skip/todo.

| Kiểm tra | Candidate | Đối chứng |
| --- | --- | --- |
| Hai tệp test NQFIX1F, chạy `node --test tests/nq/nqfix1f_classphoto.test.mjs tests/nq/nqfix1f_drum.test.mjs` | 11 pass, 0 fail | Base runtime: 10 fail, 1 pass |
| Cùng lệnh với `--import ./tests/net/register.mjs` | 11 pass, 0 fail | Base runtime: 10 fail, 1 pass |
| NQTT1, NQTT3/F, TRONG1 và test mới, chạy plain | 57 pass, 0 fail | NQTT1 + NQTT3 cũ trên worktree base: 26 pass, 4 fail đúng các lỗi gốc |
| Cùng nhóm có preload, thêm test hình học/finish trống gốc | 62 pass, 0 fail | Không đổi ngưỡng hình học/âm thanh/nhịp |
| Activities/chess/hold: phone_activities, activity_input, chess_overlay/fixes, j12a_hold, actgear2_kites/rods | 28 pass, 0 fail, 2 skip có sẵn | Hai skip do binary N1 không có tại root; GPU dùng N1 thật ở dưới |
| Layout trống ngang trên GPU Metal, cùng bộ đo | Candidate pass: đáy pad 272 px, scroll/client 286/286 | Chỉ thay drum_ui bằng base: fail, đáy pad 401,8125 px, scroll/client 462/341 |
| ESM `node --input-type=module --check < file` | 10 JS/MJS pass | E/logs/syntax.log |
| `git diff --check` | pass | Không có lỗi whitespace |

Đối chứng base mới dùng loader chỉ thay 5 module runtime bằng blob từ SHA ghim, để chạy cùng test/helper trên cùng dependency. Một test pass là negative control chấp nhận `shootAt` mới dù fixture dùng lại id. Các log: E/logs/new-{plain,preload}.log, base-new-{plain,preload}.log, regression-{plain,preload}.log, unchanged-contracts.log và base-original-nqtt.log.

Test chính: online capture → rời done ở +5 giây → 61 vòng poll/tick mỗi giây qua TTL → luôn idle, session null và đúng 1 capture → Start/Shoot phiên mới → đúng 2 capture. Đối chứng bổ sung chỉ phục hồi Leave cục bộ vào base tái tạo đúng lỗi chụp lần hai (`actual 2`, `expected 1`, E/logs/control-local-leave-only.log); đây là control dựng lại, không phải nội dung lịch sử nhánh fix/NQFIX1. Có thêm kiểm tra done không Leave, GET đang bay, solo hai vòng, sync mặc định/fallback, preview hai vòng, dispose, makeN1Player với GLTF fixture và phím menu.

## Test oracles updated

Không sửa test ngoài WRITE_SET. Các oracle trong phạm vi được cập nhật tối thiểu theo quyết định spec NQFIX1:

| File:dòng | Trước → sau | Quyết định |
| --- | --- | --- |
| `tests/nq/nqtt3_classphoto.test.mjs:123` | `search:''` → `search:'?nq2011sync=0'` | NQFIX1 mục 2: fixture cố ý solo phải tắt sync rõ ràng |
| `tests/nq/nqtt3_classphoto.test.mjs:137` | trường hợp `{search:''}` → `{search:'?nq2011sync=0'}` | Cùng quyết định; giữ các assertion countdown/stage/download |
| `tests/nq/nqtt3_classphoto.test.mjs:180` | `search:''` → `search:'?nq2011sync=0'` | Cùng quyết định; giữ kiểm lock/dispose/font |
| `tests/nq/trong1_play.test.mjs:85` | parent dùi `h.foreR` → `h.scene` | NQFIX1 mục 4: dùi phải ở worldRoot, ngoài rig ẩn |

## Hồi quy do selector chọn

```text
TEST_SELECT pass=4939 fail=17 files=479 ms=3648318 skip=24
```

479 tệp đã chạy; 1 tệp Darwin được selector bỏ qua theo quy tắc host. Tổng 17 đỏ: **13 base/env**, **3 base/pre-existing** (ảnh CDE và 2 ca replay NX140), **1 crash native đã pass rerun**. Không có lỗi mới quy về deliverable. Tệp lỗi và log đầy đủ ở E/logs/test-select.log; 9 tệp đỏ đều được phân loại bên dưới. Exit selector=1 do các lỗi này, không giấu hoặc đổi thành pass.

Đỏ đã đối chiếu: `tests/nx86_mackit_negative_fixture.test.mjs` có 4 fail/2 pass; cả candidate và worktree base có cùng 4 ca (consumer + failure/abort/deadline), cùng `AttributeError: dlsym(RTLD_DEFAULT, prctl): symbol not found`. Python supervisor cần syscall Linux, macOS không có. Log base E/logs/base-selector-nx86.log; phân loại **base/env**, không sửa fixture Linux ngoài phạm vi.

`tests/v2/i1e_activation.test.mjs:153` cũng fail giống base với `ENOENT scandir /proc` trong helper smoke (E/logs/base-selector-i1e.log). Fixture tạo vòng lặp con rồi không tự dọn được vì census Linux lỗi. Để selector tiếp tục, chỉ SIGTERM 4 PID fixture của chính 2 lệnh candidate/base, từ lá lên cha, sau khi kiểm chuỗi parent về PID lệnh đã khởi chạy, thời điểm/identity không đổi và cwd đúng worktree/E. Không dừng runner hay tiến trình job khác; lỗi vẫn được selector ghi đỏ. Audit tại E/process-ownership-before.json và E/process-cleanup.json.

`tests/v2/nx07_migration_scope.test.mjs` có 2 ca đỏ giống base: NX75 supervisor từ chối `unsupported platform: darwin`, yêu cầu Linux `/proc` + `prctl(PR_SET_CHILD_SUBREAPER)`. Log E/logs/base-selector-nx07.log; phân loại **base/env**.

`tests/v2/nx75_migration_fixture_lifetime.test.mjs` có 4 fail/2 pass trên cả candidate và base: cùng 1 assertion đợi startup migration 220 sau 35 giây và 3 lỗi từ chối supervisor darwin. Log E/logs/base-selector-nx75.log; phân loại **base/env**. 11 ca đỏ của 4 tệp Linux trên đều khớp base.

`tests/pages/build_pages.test.mjs:175` có 1 ca đỏ cũng trên base (lệnh plain lọc tên HEAD chạy 2 ca: 1 pass/1 fail). Oracle byte tại dòng 263 của ảnh CDE `assets/art/cde/D_portrait_man_ga.webp` nhận 10650, pin 42648; lỗi tồn tại trên SHA ghim, không liên quan module ảnh lớp/trống. Log E/logs/base-selector-build-pages.log; phân loại **base/pre-existing**. Không sửa oracle ảnh của nhóm khác.

`server/test/bench.test.js` (ghế đá) bị crash native trong selector: V8 `Check failed: end > addr`, stack `ThreadIsolation`/`WasmCodeAllocator`, trước khi hoàn tất tệp. Chạy riêng cùng cách gọi trên base: **8 pass/0 fail** (E/logs/base-selector-bench.log); rerun candidate: **8 pass/0 fail** (E/logs/candidate-selector-bench-rerun.log). Phân loại **native flake đã qua rerun**; không nói rằng crash đã tái hiện trên base. Test, fixture trực tiếp và toàn bộ `server/`, `js/shared/` không thay đổi so với base; không chỉnh test/VM hay giảm assertion để né crash.

`server/test/i1a_economy.test.js:50` có 1 ca đỏ giống base: fixture hard-code `/work/i1a-restart-XXXXXX` không tồn tại trên Mac (E/logs/base-selector-i1a.log). `server/test/i1e_internal.test.js:24` có 1 ca đỏ giống base do đọc `/proc/self/task/<pid>/children` (E/logs/base-selector-i1e-internal.log). Hai ca đều **base/env**; không thay đổi server hay fixture.

`server/test/nx140_gateway_seq_fuzz.test.js:9,24` có 2 ca đỏ ở assertion `minimizedReplay.verified` tại dòng 18/33: `false !== true`. Chạy riêng hai ca trên worktree base và candidate đều **0 pass/2 fail**, cùng assertion; ca seeded valid sequences vẫn pass trong selector. Log E/logs/base-selector-nx140.log và candidate-selector-nx140-rerun.log; phân loại **base/pre-existing trên Mac**, không khẳng định nguyên nhân Linux khi chưa có bằng chứng.

Lệnh bắt buộc: `node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base d5d3464759205afd2d73020cf5d58c1bb8a2a3fa --run`, timeout 7200 giây. Không chạy full suite. Selector chọn 480/1992 tệp, `full=no`; đã giữ nguyên cơ chế chờ suất Mac. `TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` là base/env theo quy tắc host. Bản plan cho riêng báo cáo chọn 62 tệp, tất cả đã có trong plan thăm dò ban đầu. Plan hiện tại gồm đủ 12 tệp thay đổi vẫn chọn 480/1992, full=no; ba test tăng từ plan thăm dò 477 đều đã xuất hiện và pass trong log lượt --run 480. Xem E/logs/selector-final-plan.log và selector-final-coverage.json; không phát sinh test cần chạy thêm từ tài liệu.

## Ảnh owner trên GPU thật

Chạy server localhost port 0 và Chromium headless qua `node tools/qa/gpulock.mjs run -- node E/native.mjs`; GPU `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`. PC 1280×720, TIER=3; phone 390×844 DPR3 và ngang 844×390 DPR3, TIER=1. DPR browser phone là 3; renderer game thực tế đặt DPR=1 theo cấu hình sản phẩm, không nhận là render DPR3. Không dùng SwiftShader/D3D11 để chứng nhận. Ma trận GPU dùng solo `nq2011sync=0` để kiểm hai vòng chụp thật; đường online được kiểm bằng fixture API/state-machine có TTL như server, không dùng tài khoản hay server live.

E/native.json lưu hai vòng ảnh của từng lane, renderer, kích thước, lỗi trang, số đo và SHA256 source trước/sau (không đổi); E/logs/native-final.log. N1 thật đã load, compatibility/fallback=false, rig thủ tục visible=false; toàn bộ ancestor dùi visible=true, khoảng cách dùi–palm=0. Tài nguyên GLB thiếu được phục vụ từ Git object asset pin `6fc748d06e09e28d3bfd5fd3ca66cc2aaec644ae` vào E/asset-cache, không fetch. Một số horizon/audio/n2s 404 có sẵn được ghi trong JSON; N1 Nam thực tải thành công. Zero pageerror.

| Ảnh tại E/owner | Kết quả quan sát |
| --- | --- |
| pc-round2-preview.png | PC vòng hai: panel hidden/display none, nền rgb(18,53,67), preview 1500 > panel 1300; không xuyên chữ |
| phone-round2-preview.png | 390×844 DPR3, cùng điều kiện ẩn/nền; không xuyên chữ |
| phone-landscape-preview.png | 844×390 DPR3: vẫn ẩn panel, card cao tối đa 342 px; có cuộn phần điều khiển khi cần |
| phone-landscape-frame.png | Đã mở và decode chính PNG phone-photo-2.png 1600×900 trong viewport ngang; đã xem ảnh |
| pc-photo-1/2.png, phone-photo-1/2.png | Bốn PNG ảnh lớp gốc 1600×900, tải về thiết bị, đã kiểm khung ảnh |
| pc-n1-drumstick.png, phone-n1-drumstick.png | N1 thật, dùi theo tay; góc camera QA ghi rõ trong caption |
| phone-landscape-drum.png | Hai pad cao 86 px, đáy 272 px trong viewport cao 390; panel scrollHeight=clientHeight=286, không cần cuộn |

Caption bằng HTML tiếng Việt; không có SVG text. E/owner/tom_tat.txt có 7 dòng. Các lần điều chỉnh góc camera/đóng hướng dẫn/đợi boot được lưu ở E/attempt*; không chỉnh UI ngoài phạm vi để tạo ảnh. Bản native bổ sung cho ảnh trống lưu riêng E/native-drum.json (ok=true, sourceStable=true). Đối chứng chỉ thay CSS/UI trống bằng blob base ghim thất bại đúng ngưỡng pad nằm trong màn hình; E/native-drum-base-layout.json và E/logs/native-drum-base-layout.log, ảnh tại E/base-layout/phone-landscape-base.png. Không coi kết quả fail có chủ đích này là lỗi candidate.

## Incidental

Không có sửa census/registry/count/snapshot ngoài WRITE_SET. Không đổi Activities “Đời sống phố / Câu cá & diều / Bàn cờ”, Board host API v1 hay phân chia hold câu cá/diều; các test hợp đồng trên đã chạy.

## Nghiệm thu

Đã hoàn tất kiểm chức năng, đối chứng base, ảnh GPU thật, ESM và selector; giữ nguyên các module runtime sau khi chụp. Hai báo cáo docs/E có cùng nội dung, 11 PNG owner và tom_tat.txt 7 dòng đã sẵn sàng.

Commit mã: `e583f93c731f25d6fa687af2e8d1d0523642a655` trên nhánh `mac/NQFIX1F`. Kiểm máy `accept_check.mjs --tag NQFIX1F ... --no-tests` sau commit mã đã đạt `ACCEPT_SUMMARY ok=1 status=GO fails=-`, `todo_skip=0`, `uncommitted=0` (E/accept-check-code.json). Hồ sơ được kiểm lại sau commit cập nhật báo cáo; kết quả cuối lưu E/accept-check.json và E/logs/accept-check.log. Cảnh báo `tests_skipped` chỉ xác nhận flag `--no-tests`: lượt selector bắt buộc đã hoàn tất ở trên. Không chạy full suite.

STATUS: GO
