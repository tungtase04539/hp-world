# PHONEACT — mở đúng hoạt động

Biển Đá cầu mở hoạt động Đá cầu; biển chụp ảnh solo và E chụp ảnh mở Photo4. Resolver dùng danh sách interactions tại thời điểm bấm, ưu tiên source rồi kind và khoảng cách. Tuy nhiên **chưa đạt điều kiện phát hành**: M trong pilot jobs4 vẫn mở Map qua listener riêng ở `js/phone/registry.js:169–171`, là file bị đóng băng. Guard trong HUD không thể ngăn listener đó khi phải trả quyền xử lý phím mà không preventDefault/stopPropagation.

- Pinned BASE và HEAD ban đầu: `11122f1d4be9bf832e9c150bca0ff5c97d86fc29`; không dùng ref noibo cục bộ.
- Nhánh: `mac/PHONEACT`.
- Commit code được đo: `2a8ce2501cd7eec701ee6fbcd11589f08d047852`. Commit báo cáo đi sau commit code.
- Thư mục bằng chứng E: `/Users/macstudio/hp-world-work/jobs-out/PHONEACT`.
- Báo cáo repo và E được ghi cùng nội dung. Lần dựng báo cáo: 2026-11-13T14:26:38.296461+00:00.

## Thay đổi

`experienceAction` là hàm thuần; bốn nghề online bị ẩn khi solo, còn photographer dùng camera nếu có. Năm provider chỉ thêm `experienceSource`/`experienceKind`. `openJobExperience` giữ nguyên byte của hàm và vẫn export.

Biển và greeting gần gọi action mới; biển xa hiện thông báo lại gần, không đặt đích. Greeting xa giữ lớp trải nghiệm trên Map. E nghề gọi `openJobOffer(id)`; tên bắt đầu bằng Thử/Try không bị lặp tiền tố; toast nghề đã sửa Unicode. E chụp ảnh được ưu tiên trước khoảng cách cache của quầy nhiệm vụ cũ.

`openJobOffer` mở dòng nghề được focus ở UI cũ hoặc jobs view trong sách v2; ID lạ toast và trả false. Request mới thay request cũ để bấm liên tiếp không tạo hai sách. Coach nghề trên touch không trỏ về điện thoại. HUD B/P/M trả quyền phím cho modal, act-overlay, photo, cine và marker jobs4; lỗi listener registry độc lập còn tồn tại như trên.

Thông báo lại gần có trạng thái riêng trong `map2.css`, vì arbiter hint cũ che thông báo trên mobile. Tên/mô tả content ở các sink mới dùng `loadContentTable` → `contentText` → `setUiText`. Pointer capture giữ thao tác nhấn khi biển được chiếu lại sang vị trí màn hình khác.

## Kiểm chứng

| Gate | Kết quả | Bằng chứng E |
|---|---|---|
| A0 | PASS: 20/20 REQUIRES trên BASE | `requires.json` |
| A1 | PASS: census 40 file test; không sửa test có sẵn | `census.txt`, `census_tests.txt` |
| A2 BASE | Đỏ đúng lỗi: 2 pass, 60 fail, 0 skip | `base-red.tap`, `base-red-tap.exit.json` |
| A2 final | PASS: 62/62, 0 fail/skip; plain cũng 62/62 | `final.tap`, `phoneact-plain.log` |
| A3 | PASS: 12 file JS/mjs qua node --check; không viết shell | `syntax.json` |
| A4 biển/E/entry | BASE 40 raw Map records, 39 có thao tác; T2 và T1 cuối đều 89 record, 0 Map | `sweep_base_t2.json`, `sweep_final_t2.json`, `sweep_final_t1_touch.json` |
| A4 jobs4 M | **FAIL**: một lần nhấn phát hai lifecycle event maps | trường `jobs4` trong cả hai sweep cuối |
| A5 hồi quy nêu tên + census | PASS: 425/425, 0 fail/skip trên code cuối | `regression-final.log`, `.exit.json` |
| A5 tập trung / CSS selector bổ sung | PASS: 137/137 và 55/55 | `focused-final.log`, `selector-extra.log` |
| A5 selector đầy đủ được chọn | Hai lượt giới hạn 2400 s đều timeout; không có footer 495-file hoàn tất trong một lượt | `initial-test-select.*`, `test-select.*` |
| A5 recovery phần server | Exit `124`; footer thật bên dưới | `selector-server-recovery.*` |
| A5 batch đuôi server đã chọn | Exit `124`; 117 file qua runTests của attachment, concurrency 1 | `selector-server-tail.*`, `server-tail-files.json` |
| A6 | Chỉ 14 file WRITE_SET; 4/4 Provides; provider tag-only và dot3q additive | `provides.json`, `scope-proof.json`, `scope-final.json`, `diff-stat.txt` |

Assertion đầu tiên trên BASE là `PHONEACT sign opened phone: [["layer"]]`, không phải SyntaxError, timeout hoặc skip. Test giữ nguyên vị trí người chơi (-9,101) và assert entry.run chạy một lần khi xanh. Các ca còn lại kiểm tra 15 biển gần/xa, solo/online, greeting lúc bấm, quan/waypoint controls, phím HUD, UI nghề legacy/v2, ID lạ và bấm nghề liên tiếp. Các import repo của test đều động sau register đầu file.

Lệnh A2 đã chạy theo yêu cầu; thêm `--test-reporter=tap` để lưu TAP thật:

```sh
dl 600 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/phoneact.test.mjs
dl 600 node --test --test-concurrency=1 tests/phoneact.test.mjs
```

## Native GPU và 15 điểm

GPU BASE/T2/T1: `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`. Tier được lấy từ `__hp.tier`, GPU từ `__hp.gpu`; Chrome dùng `--use-angle=metal`, lease qua gpulock. Không dùng software renderer cho các kết luận GPU này. Tool hash: `f426fa6801f7e2d34a8936ff2c51a683761af15f69654f0e60af9993dd1f329e`; source hashes ở `final-source-shas.json`.

T2 cuối hoàn tất `2026-11-13T13:18:12.865Z`. T1 xác nhận riêng hoàn tất `2026-11-13T13:34:51.099Z`, exit 0 (`native-t1-confirm.*`); bản JSON này được chép sang tên canonical `sweep_final_t1_touch.json`. Lượt batch trước trả exit 124 sau 300 s ở wrapper; không dùng phần T1 sau wrapper đó làm bằng chứng lease. Xác nhận T1 riêng diễn ra sau mốc A4 T+105; không tuyên bố đạt mốc thời gian đó.

| Spot | BASE Map, có thao tác | T2 biển gần | T1 biển gần | T2 ở catalog | E T2 / T1 | Xa T2 / T1 |
|---|---:|---|---|---|---|---|
| cafe-opera | 2 | overlay | overlay | overlay | overlay / overlay | n/a (ẩn) / n/a (ẩn) |
| chess-opera | 2 | board3d | board3d | board3d | board3d / board3d | n/a (ẩn) / toast lại gần |
| exercise-opera | 3 | overlay | overlay | overlay | overlay / overlay | toast lại gần / toast lại gần |
| shuttle-opera | 3 | overlay | overlay | overlay | quests (quầy cũ) / quests (quầy cũ) | toast lại gần / toast lại gần |
| fish-tambac | 3 | fish | fish | toast lại gần | fish / fish | toast lại gần / toast lại gần |
| kite-opera | 1 | n/a (ẩn) | n/a (ẩn) | route (provider cũ) | kite / kite | n/a (ẩn) / n/a (ẩn) |
| photo-opera | 3 | overlay | overlay | overlay | overlay / overlay | toast lại gần / toast lại gần |
| quan-chosat | 3 | quan | quan | quan | quan / quan | toast lại gần / toast lại gần |
| shipper-station | 1 | n/a (ẩn) | n/a (ẩn) | n/a (ẩn) | quests (quầy cũ) / quests (quầy cũ) | n/a (ẩn) / n/a (ẩn) |
| photo-job-opera | 3 | photo4 | photo4 | photo4 | photo4 / photo4 | toast lại gần / toast lại gần |
| music-opera | 3 | n/a (ẩn) | n/a (ẩn) | n/a (ẩn) | quests (quầy cũ) / quests (quầy cũ) | n/a (ẩn) / n/a (ẩn) |
| guide-opera | 3 | n/a (ẩn) | n/a (ẩn) | n/a (ẩn) | route (provider cũ) / route (provider cũ) | n/a (ẩn) / n/a (ẩn) |
| quancoc-lake | 3 | n/a (ẩn) | n/a (ẩn) | n/a (ẩn) | quests (quầy cũ) / quests (quầy cũ) | n/a (ẩn) / n/a (ẩn) |
| shop-opera | 3 | interior | interior | interior | interior / interior | toast lại gần / toast lại gần |
| mall-central | 3 | interior | interior | interior | interior / interior | toast lại gần / toast lại gần |

`n/a (ẩn)` nghĩa là chưa bấm vì biển không hiển thị tại vị trí đó: solo online-only, giới hạn 20 m, budget một biển hoặc phép chiếu. Mọi far sign thực sự hiển thị ở hai lượt cuối đều có toast lại gần, không Map và không đặt đích. BASE raw count 40 có một record kite-far n/a giữ snapshot Map từ thao tác trước; chỉ 39 record Map có thao tác được tính trong bảng.

Mọi entry interaction được chạy, kể cả entry không có tag. Các quầy nhiệm vụ cũ không có tag vẫn mở app `quests`, được liệt kê riêng trong bảng, không suy diễn thành đường mở hoạt động. 20 entry có tag ở mỗi tier cuối không mở Map. Greeting gần/xa được đo ở harness Node; sweep native không có riêng path greeting, nên không tuyên bố có đo browser cho path đó.

Đã xem ảnh BASE T2, final T2 và final T1 touch cho shuttle/photo-job trong `shots/`; ảnh thể hiện Map trên BASE và activity/Photo4 trên final. `reviewed-shots.json` lưu hash ảnh đã xem. Đã xem 27 ảnh tour final (`reviewed-tour.json`); các nhãn NPC cỡ lớn/che cảnh có sẵn vẫn xuất hiện. Đây là kiểm tra của tác tử, không phải phê duyệt hình ảnh của owner.

## TEST_SELECT và BASE/env

Selector dùng attachment read-only được giao, với base ghim. Không chạy full suite 1694 file.

```text
TEST_SELECT_INFO base=11122f1d4be9bf832e9c150bca0ff5c97d86fc29 changed=14 selected=495/1694 full=no graph_ms=1646 parsed=4968 reparsed=4968
RECOVERY_TOTAL: UNMEASURED — chưa có TEST_SELECT footer
# Batch đuôi 117 file, không phải một lượt 495 file:
SELECTED_TAIL_117: UNMEASURED — timeout, chưa có TEST_SELECT footer
# selector-server-last50 (batch riêng):
TEST_SELECT pass=346 fail=0 files=50 ms=309947
# selector-server-gap (batch riêng):
TEST_SELECT pass=95 fail=0 files=13 ms=82326 skip=3
```

Lệnh yêu cầu đã chạy hai lần với timeout 2400, đều `--run --no-cache`, base ghim. Recovery dùng thêm `--files-from E/server-selected.txt`: selector chuyển sang files mode, chọn 290 file (247 server + 43 phụ thuộc), `full=false`; ba file server phụ thuộc thêm ngoài selection 495 ban đầu được ghi trong bằng chứng. Footer recovery không được coi là footer của một lượt 495-file. `selection.json` là selection cuối; `selection-server.log` giữ selection recovery. `SELECTOR_FULL_SKIPPED` không áp dụng vì selector không quyết định FULL.

Do các ca server dùng đồng hồ thật, 117 file cuối từ `nx110_transport.test.js` được chạy riêng bằng `runTests` export của chính attachment, giữ concurrency 1. Prefix 130 file trước đó đã hoàn tất khi file này bắt đầu, được chụp log ở `recovery-prefix-at-tail.log`. `server-prefix-files.json`, `server-tail-files.json` và `coverage.json` phân biệt coverage đã có với phần còn pending; chỉ khi có footer cuối mới xác nhận union 251 nonserver + 247 server = 498 file, bao gồm toàn bộ 495 file ban đầu và ba file phụ thuộc thêm. Bộ test PHONEACT mới được chạy lại riêng sau chỉnh harness.

Các nhóm hoàn tất trong lượt 495-file: root 1110 ca (1092 pass, 10 fail, 8 skip), v2 971 (961 pass, 8 fail, 2 skip), pages 320 (314 pass, 6 fail), other 711 (703 pass, 0 fail, 8 skip). Existing browser tests được chạy headless như selector chọn. Các skip ở đây thuộc test cũ; 62 test PHONEACT và 425 test hồi quy bắt buộc không skip.

Các lỗi được đối chứng trên BASE, không tự quy cho PHONEACT:

| Nhóm | Lỗi BASE/env khớp | Bằng chứng BASE |
|---|---|---|
| cityx + NX78 | So sánh float cuối chữ số; thiếu `/usr/bin/prlimit` | `selector-base-early.log`, `selector-base-nx78-nx86.log` |
| watchdog + I1e smoke | Thiếu `/proc`; worker interval Linux cần dọn sau assertion lỗi | `selector-base-early.log`, `selector-base-i1e.log` |
| NX86 | `prctl` không có trên Darwin | `selector-base-nx78-nx86.log` |
| NX07/NX75/NX81 | Supervisor Linux không chạy, startup/allocation assertion | `selector-base-v2.log` |
| pages/NX83 | Finding release source-text có sẵn, refusal fixture và Linux fixture | `selector-base-pages.log` |
| server NX140 | Ba assertion khớp, gồm child-rss-ceiling trên Mac | `selector-base-nx140.log`, `selector-final-nx140.log`, `nx140-control.json` |
| server I1a/I1e | Thiếu `/work/i1a-restart-*`, `/proc/self/task/.../children` | `selector-base-server-known.log` |

`base_env.json` ghi từng nhóm; BASE v2 còn có ba failure setup riêng do dependency/oracle trong detached tree, không gộp thành failure của final. Chỉ các worker do phiên này tạo mới được dọn sau khi kiểm tra ancestry và cwd; proof nằm ở `*-cleanup.json`. Lỗi BASE/env không phải lý do riêng để NO-GO. Ca M jobs4 là yêu cầu hành vi của deliverable và vẫn FAIL dù BASE cũng có lỗi đó.

I18n content: BASE/final đều 358 file, 167 findings, CI exit 0. JS findings 9071 → 9068, CI exit 0. Brand: 0 hit. UiText classifier: 0 error, 4 typed sinks và 4 literal content references; không sửa công cụ kiểm tra hoặc baseline. Bằng chứng: `i18n-*.log`, `brand-verified.*`, `ui-text.json`.

`waterbfs` exit 0, đủ 5 đích. `diag` final/BASE cùng exit 1 vì đúng cùng 7 dòng console 404; bất biến giao thông cùng 0 lỗi (`diag-control.json`). Tour final và BASE đều tạo 27 ảnh và exit 1 vì checkout thiếu asset; không thay asset, shader, geometry hay traffic. Lượt diag đầu chờ GPU hết hạn được giữ lại; kết luận dùng lượt đo lại thành công ở `diag-final-confirm.log`.

Coverage cuối đã được xác minh bằng prefix 184 file server (snapshot PID/cwd của worker Node serial), 13 file gap và 50 file cuối: đủ 247 server + 251 nonserver = 498 file; gồm toàn bộ 495 selection ban đầu. Hai batch 117/113 chạm timeout, nên không tuyên bố có footer hoàn tất của chúng. Bằng chứng: `server-progress-*.json`, `server-gap-files.json`, `server-last50-files.json`, `coverage.json`. Các số pass ở footer chỉ thuộc batch được ghi tên.

## Map được giữ và các khoảng trống

- Giữ các nút Chỉ đường, hàng bản đồ, `.trackedWaypoint`, greeting ngoài tầm và lệnh story; quan vẫn mở riêng app `quan`.
- Kite có catalog (60,80), provider (-6,91), lệch khoảng 66,9 m: tại provider không có biển trong bán kính 20 m; E mở kite. Ở catalog, entry chỉ đường legacy được tag và vẫn đặt đích. Provider chỉ được thêm tag trong WRITE_SET nên nhánh này được báo cáo, không sửa hành vi.
- Fish catalog lệch provider khoảng 10,6 m: provider anchor mở fish, tại catalog hiện lại gần. Nhánh `life2` thu-vui `params.overlay` khi fish cách trên 3 m có thể tự mở Map; đây là đường riêng chưa thay đổi, báo cáo theo spec.
- E generic của quầy nhiệm vụ cũ có thể thắng E shuttle ở cùng chỗ; nó mang nhãn bàn tin, không phải nhãn hoạt động. Run trực tiếp entry shuttle và bấm biển shuttle đều mở đúng overlay.
- `online browser UNMEASURED`: công cụ có sẵn không cung cấp boot online local/ephemeral phù hợp đã chạy trong phạm vi job. Các assertion online dùng spy/fixture Node; không tuyên bố browser online đạt.
- M trong jobs4: FAIL bắt buộc, không sửa registry đóng băng để vượt gate. Hai lượt selector đầy đủ cũng timeout; chỉ báo cáo coverage recovery khi có footer và manifest.

## Incidental

Không có. Không sửa test cũ, content, frozen files hoặc census fixture ngoài WRITE_SET. Chỉ commit trên nhánh hiện tại; không push, deploy, release, cài hay tải dependency. Commit chạy với hooks path rỗng riêng của task để không thực thi hook ngoài các đường dẫn được giao; các gate yêu cầu được chạy tường minh và lưu ở E.

## PHONEACT (2026-11-13)

Tên hoạt động phải đi cùng metadata provider và được resolve lại khi người chơi bấm. Không dùng lớp Map làm fallback cho nút mang tên hoạt động. Range/facing do provider sở hữu; phải kiểm cả anchor thật lẫn tọa độ catalog. Guard phím ở một listener chưa đủ nếu listener capture khác vẫn nhận cùng phím. Kiểm native đã phát hiện ưu tiên E, pointer release của biển và listener registry mà harness đơn lẻ không thấy.

`self_review.md` rà lại TASK 1–7, A0–A6; còn FAIL bắt buộc nên không ghi GO.

STATUS: NO-GO: phím M trong jobs4 vẫn mở Map qua listener bị đóng băng ở js/phone/registry.js
