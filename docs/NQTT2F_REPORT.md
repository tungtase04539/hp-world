# NQTT2F — sửa chip đếm hoa và hiển thị tri ân

BASE ghim: `098206490145ee215c0400589d65ccc05ccabd25`; nhánh `mac/NQTT2F`. E = `/Users/macstudio/hp-world-work/jobs-out/NQTT2F`. Một vòng sửa; không push, deploy, restart, cài dependency, tải mạng hay dùng tác tử con.

## Những gì thay đổi

Đã chạy `git merge --no-ff fix/NQTT2` trước tiên. Ref này còn ở `5e0a5302f`, trả “Already up to date” nhưng chưa có module vase. Vì vậy đã merge chính commit mã/pin `1fc2d2d4fca3f80299fb045a9961d483e02a15f6` được báo cáo NQTT2 đính kèm chỉ định; merge commit `4bb41d534`. Hai commit sửa của vòng này: `5b4af2c72` và `7b31ae671`.

Chip sân dùng chung helper trong `js/nq/vase/overlay.js` với chip hội trường. Nó hiện cùng tổng trường/khóa như header bảng khi không có cell và `inSchool()` đúng; ẩn khi ra khỏi trường hoặc vào phòng khác. Factory vẫn bất động khi sync tắt/thiếu transport; offline không có chip/request; server disabled chỉ thăm dò GET rồi nghỉ theo cơ chế cũ. Tổng lấy từ JSON đã đăng ký → `contentText/uiFormat`; giá trị runtime qua `userText(checkBoardText(raw,{freeSay:true}))` → `setUiText`, không ghép chữ trong glue.

Các lỗi S/M phát hiện và sửa trong write set NQTT2:

| Phát hiện | Sửa |
|---|---|
| Header bảng sân không đọc được ở khoảng cách chơi | Thêm chip sân chữ 15 px; giữ nguyên font/layout blackboard dùng chung |
| Chip hội trường đè tiêu đề trên phone | Đặt chip dưới rectangle tiêu đề đang hiện |
| Chip/toast có thể đè HUD, coach hoặc nút NQ | Xếp từ trên xuống, tránh HUD đang hiện; đo `.coach-tip` thay vì root toàn màn hình |
| Lời cảm ơn đè phụ đề, hộp thoại thầy hoặc nút cảm ứng | Đẩy lên trên các rectangle phụ đề/dialog/chat/joystick/nút; giữ lề safe-area cả trái/phải |
| Hoa bay nhạt, dễ chìm trong hộp thoại | Tăng tương phản hồng/kem, giữ đục tới 75% quãng bay 900 ms và vẽ trên dialog |
| Toast chạm lời cảm ơn ở viewport 390×763 | Khi nhãn trên/dưới chạm nhau, giảm đệm và dùng chữ 15 px; ảnh GPU đỏ trước sửa, xanh sau sửa |

Layout cập nhật bằng tick một giây sẵn có và resize; dispose thu hồi listener. Không thấy lỗi mới ở confetti: giữ 60/120/200/300 hạt theo TIER, reduced motion chỉ chữ. Chưa có bình hoa/bục MC 3D; vẫn chờ B1→B3 như quyết định gốc.

`KNOWLEDGE.md` thêm kỹ thuật đo HUD/coach thật, xử lý viewport thấp và chụp nguyên viewport. `protected-files.json` xác nhận mapdata, blackboard, Activities, Board host API v1 và các nguồn câu cá/diều không đổi so BASE. Các tab “Đời sống phố / Câu cá & diều / Bàn cờ” được giữ. `write-set-audit.json` tách phần kế thừa NQTT2 và bốn file mã/test/Knowledge của vòng này, kèm báo cáo; không có file sửa bất ngờ.

## Kiểm thử

Client chạy đúng cả hai lệnh, **18 đạt / 0 lỗi** mỗi chế độ:

```sh
node --test tests/nq/nqtt2_vase.test.mjs
node --import ./tests/net/register.mjs --test tests/nq/nqtt2_vase.test.mjs
```

File test tự nạp register ở câu đầu, rồi mới import động module repo. Hai ca NQTT2F kiểm chữ tổng/khóa, cập nhật tổng, ra/vào sân, phòng khác/hội trường, offline và các nhánh sync off/thiếu transport/server disabled; kiểm cả dọn node/timer/listener. Log: `client-final-plain.log`, `client-final-preload.log`.

Đối chứng đỏ: cùng test mới trên BASE ghim thất bại vì BASE chưa có module vase; đây là lỗi thiếu tính năng, không phải lỗi môi trường. Trên bản NQTT2 đã merge nhưng chưa sửa, assertion chip sân đỏ đúng hành vi: nhận `[]` thay vì dòng “Hôm nay cả trường gửi 18 bông · khóa bạn 9 bông”. Ca inert vẫn xanh. Cả hai đối chứng đều chạy plain/preload; `base-red.log` tập hợp bốn log gốc.

| Gate | Kết quả / bằng chứng |
|---|---|
| Nhóm NQ bị ảnh hưởng, mã cuối, plain | 725 đạt / 0 lỗi / 10 skip, 735 ca; `nq-group-final-plain.log` |
| Nhóm NQ bị ảnh hưởng, mã cuối, preload | 725 đạt / 0 lỗi / 10 skip, 735 ca; `nq-group-final-preload.log` |
| Server `nq_flowers` | 14 đạt / 0 lỗi trong selector; `test-select.log` |
| TXP1, brand, nội dung vi/en và hai regex nq05 | Đạt; client kiểm `checkContent/releaseText errors=[]` trên vase; `brand.log` exit 0 |
| i18n content/js `--ci` | Exit 0; 413 content, 167 finding đã biết; 9036 finding JS hiện có; `i18n-content.log`, `i18n-js.log` |
| planBuild default + phocang | Đạt trong NQCLASS2 của nhóm NQ, kiểm cả byte JPEG dist; không phát hành |
| waterbfs | Exit 0; `waterbfs.log` |
| diag GPU native | HEAD/BASE cùng 7 lỗi console 404; bất biến giao thông đều sạch; `head-diag-native.log`, `base-diag-native.log` |
| Regression selector | 7590 đạt / 36 lỗi nền đã đối chứng / 43 skip; `test-select.log` |

### Selector và đối chiếu BASE

**SELECTOR_FULL_SKIPPED**: kế hoạch theo đúng BASE yêu cầu FULL vì `server/test/fixtures/nx102/adapters.json` được 92 test dùng (>40). Spec cấm full suite nên không chạy FULL. `select-affected.mjs` dùng dependency reach/modes/stem của selector cho từng file thay đổi, rồi hợp danh sách regression NQ bắt buộc: 658 file seed, selector mở thành 696/1928 file. Chi tiết: `selector-plan.json`, `per-file-selection.json`, `selected-tests.txt`, `selector-scoped-plan.json`.

Lệnh thực chạy, bọc `subprocess.run(timeout=7200)` (120 phút, vượt mức tối thiểu 90 phút):

```sh
node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 098206490145ee215c0400589d65ccc05ccabd25 --files-from /Users/macstudio/hp-world-work/jobs-out/NQTT2F/selected-tests.txt --concurrency 1 --test-timeout 600000 --run
```

CLI ưu tiên `--files-from`, nên INFO ghi `base=files`; kế hoạch gốc và phép tính danh sách vẫn dùng đúng BASE ghim, không dùng local noibo. Đã nhận `TEST_SELECT_WAIT 1 slot=2/6` và chờ bình thường. Browser test cũ do selector chọn được chạy headless theo fixture, không bỏ vì phạm vi test mới là Node-only: `tests/tour_overlay_policy.test.mjs` đã đạt (Chromium headless, fixture HTML/CSS tắt GPU/WebGL). Hai test schools có nhánh CLI `--gpu` riêng không được kích hoạt; các probe CLI street dùng browser fixture giả. Danh sách: `selected-browser-candidates.json`.

Dòng cuối nguyên văn, exit 1 do các lỗi nền đã phân loại:

```text
TEST_SELECT pass=7590 fail=36 files=696 ms=6030405 skip=43
```

Toàn bộ **17/17 file báo lỗi** có đối chứng trên BASE ghim; không có file chưa phân loại. Vị trí/tên các ca trong phần chẩn đoán khớp BASE, không so timing/PID. `selector-classification.json` và `base-location-comparison.json` giữ đối chiếu đầy đủ. Chi tiết năm lỗi thuộc ba file server của HEAD có phần trích nguyên văn ở `head-server-selector-failures.log`.

| File / nhóm lỗi | Phân loại và đối chứng |
|---|---|
| `tests/cifix73_hermetic_fixtures.test.mjs`, `cifix84_nqoc_env_gate.test.mjs`, `cifix94_nqocq3_input_contract.test.mjs`, `e10_hermetic_census.test.mjs`, `nx20_hermetic_inputs.test.mjs`, `nx225_hermetic_census.test.mjs` | base/env: census gặp các pinned Git input ACTGEAR2 chưa khai báo từ BASE; cùng lỗi trên BASE, `base-root-failures.log` |
| Nhánh g5b trong `tests/nx20_hermetic_inputs.test.mjs`; `tests/v2/g5b_integration.test.mjs` | base/env: deep-equal với fixture constants/geometry lịch sử lệch trên arm64; cùng lỗi trên BASE, `base-root-failures.log`, `base-v2-failures.log` |
| `tests/net/nx77_traffic_fixture_isolation.test.mjs` (NX188) | base/env: kiểm bằng chứng native ownership/RSS/memory không đạt trên Mac; cùng assertion trên BASE, `base-root-failures.log` |
| `tests/nx86_mackit_negative_fixture.test.mjs` | base/env: supervisor cần Linux `prctl`; bốn ca cùng lỗi trên BASE, `base-root-failures.log` |
| `tests/v2/i1e_activation.test.mjs` | base/env: cleanup đọc `/proc`; cùng ENOENT trên BASE, `base-i1e.log` |
| `tests/v2/nx07_migration_scope.test.mjs`, `nx75_migration_fixture_lifetime.test.mjs`, `nx76_phone_fixture_ownership.test.mjs` | base/env: fixture cần môi trường Linux `/proc`/`prctl` hoặc `/opt/box/game-shot.mjs`; cùng các ca lỗi trên BASE, `base-v2-failures.log` |
| `tests/pages/build_pages.test.mjs:263` | base/env: ledger `assets/art/cde/D_portrait_man_ga.webp` ghim 42648 byte nhưng blob có 10650 byte, blob HEAD=BASE; `head-pages-selector-failure.log`, `base-pages-build-focus.log` |
| `server/test/i1a_economy.test.js:51`, `server/test/i1e_internal.test.js:31` | base/env: `/work` và `/proc` không có trên Mac; cùng ENOENT trên BASE, `base-server-i1.log` (12 đạt / 2 lỗi) |
| `server/test/nx140_gateway_seq_fuzz.test.js:18,33,44` | base/env: hai negative case cùng `verified=false`; seeded case cùng `child-rss-ceiling/resource-baseline` trên arm64; `base-server-nx140.log` (0 đạt / 3 lỗi) |

Các nhóm selector (đạt/lỗi): root/net **891/14**, root serial **4/0**, v2 **1235/16**, Pages **449/1**, other **1788/0**, server **3223/5**. Nhóm other gồm client NQTT2F trên mã cuối; server gồm 14/0 ca flowers, route census và actor gate. Không có dòng `TEST_SELECT_DARWIN_SKIP` trong lượt này; raw skip của toàn selector là 43. Lượt chạy kết thúc trước timeout 7200 giây.


I1e lỗi Linux `/proc` để lại helper trên cả HEAD/BASE. Chỉ dọn đúng các PID con của runner do phiên này tạo, sau khi kiểm lại PID/start, cwd trong worktree/E và toàn bộ chuỗi tổ tiên. `selector-owned-processes.json`, `selector-fixture-cleanup.json`, `base-i1e-owner.json`, `base-i1e-cleanup.json` giữ bằng chứng; không signal runner hoặc tiến trình job khác.

## Khung hình

Duy nhất gói chính `E/owner/`, có `index.html`, `tom_tat.txt` và **bốn JPEG nguyên viewport**, không lớp chữ phóng đại, không ẩn HUD:

| Ảnh | Viewport | `__hp.tier` |
|---|---|---:|
| `san_1280x720_t3.jpg` | 1280×720 | 3 |
| `san_phone_lite.jpg` | 390×844 | 1 (LITE) |
| `hoi_truong_1280x720_t3.jpg` | 1280×720 | 3 |
| `hoi_truong_phone_lite.jpg` | 390×844 | 1 (LITE) |

Tất cả ghi `__hp.gpu = ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)` và xác minh renderer phần cứng, giữ lease `tools/qa/gpulock.mjs`. `frames-final.json` và `capture-final-verified.log`: 0 page error, kiểm lề viewport và các nhãn không chồng HUD/nhau. Manifest SHA-256 của ảnh cuối ở `owner-manifest.json`.

`E/art/` có hoa đang bay desktop/phone và confetti desktop. `frames-matrix.json`/`E/matrix/` bổ sung desktop LITE và phone TIER 3, hoàn thành bốn tổ hợp viewport×tier; lượt này trước chỉnh compact, nhánh layout thông thường giữ nguyên. `frames-compact.json`/`E/compact/` xác nhận mã cuối ở 390×763. `capture-compact-red.log` ghi lỗi toast/caption trước sửa, `capture-compact-green.log` xanh sau sửa. Phone bấm nút `rotateDismiss` thật; nhận/tặng hoa dùng nút giao diện thật.

## Vấn đề còn lại và giới hạn bằng chứng

- Không còn lỗi mới của deliverable hoặc test NQTT2F. Các lỗi nền/base-env trong selector có đối chứng riêng ở trên; không sửa công cụ text, asset hoặc test không thuộc hành vi được giao.
- Tổng hoa trong ảnh là aggregate QA qua transport chỉ thay ở HTTP phục vụ chụp, không sửa file repo. Do checkout offline thiếu N1, hall capture chọn nhánh actor thủ tục sẵn có trong phản hồi phục vụ; controller repo giữ nguyên. Không tuyên bố đã kiểm server production.
- CSS có safe-area và đã kiểm lề/touch controls ở portrait thường và chiều cao rút ngắn. Chrome hiện tại không có CDP `Emulation.setSafeAreaInsets` (`capture-safe.log`), nên chưa chứng nhận notch vật lý với inset khác 0.
- Chữ trên blackboard dùng chung vẫn nhỏ theo B-gate; chip sân cung cấp bản đọc rõ cùng số. Bình hoa/bục MC 3D vẫn là việc duyệt B1→B3 sau này.

## Test oracles updated

Không cập nhật oracle ngoài write set trong vòng NQTT2F. Trong hai ca sẵn có của `tests/nq/nqtt2_vase.test.mjs`, ba assertion chỉ đổi kỳ vọng không có node sang có chip sân, đúng hành vi mới; giữ các kiểm tra milestone, lifecycle và sync. Các pin kế thừa từ merge NQTT2 đã được tác giả NQTT2 liệt kê trong báo cáo đính kèm.

## Incidental

Không có chỉnh sửa census/count/registry ngoài write set do thêm file. Bằng chứng chỉ ghi trong E; không xóa tệp hoặc giải phóng port của job khác.

STATUS: GO
