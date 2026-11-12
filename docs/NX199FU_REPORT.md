# NX199FU — thẻ Lộ trình trong Danh tiếng

Base ghim: `77c12e390596f1facc813cfc05c4aa290bcac6fa`. Nhánh: `mac/NX199FU`. Evidence (E): `/Users/macstudio/hp-world-work/jobs-out/NX199FU`.

## Kết quả và phạm vi

Giao diện đã dựng xong và đạt kiểm tra hình ảnh ngày/đêm. Chưa đủ điều kiện merge vì hai điểm phạm vi cần chủ task xác nhận:

1. `rep.js (class names only)` không đủ để thêm icon qua `ui3/icon.js`, native progress và một dòng hint vào markup hiện tại. Bản review có thêm markup thuần trình bày theo Task 1–2; không đổi model, evaluator, threshold, facts, transport, resolver hoặc cấp danh hiệu.
2. `tests/v2/nx172_goals.test.mjs:147` có assertion cấm mọi SVG trong thẻ. Icon check mới làm bốn ca VI/EN × solo/online đỏ. Tệp này nằm ngoài WRITE_SET nên chưa sửa. Đây là regression/xung đột của deliverable, **không** phân loại base/env. Patch một dòng đề xuất ở `E/nx172-svg-contract.patch`: kiểm đủ bốn icon check và tiếp tục cấm SVG text. Thử patch qua overlay riêng đạt **27/27**, không tính là gate chính thức của repo.

Đã gửi hai yêu cầu xác nhận phạm vi, chưa có phản hồi. Không tự coi thời gian chờ là đồng ý.

## Thay đổi

- `css/v2/i1_phone.css`: stylesheet được `js/v2/phone/kit.js` nạp bằng lease `data-i1-phone`. CSS rep cũ nằm ở `css/v2/rep.css` nhưng không được nạp qua đường I1 này. Thêm rule scoped `.i1-phone .v2-rep-*`, dùng token Phố Cảng: padding 12 px, h3 16 px, h4 14 px; hàng flex, tiến độ bên phải với tabular numerals; hai khối cách nhau 28 px trong phép đo; tab có trạng thái chọn; progress 96×6 px.
- `js/phone/rep.js`: lớp trình bày, SVG check từ helper UI3 sẵn có, progress có label/value/max lấy nguyên DTO và hint VI/EN cho dòng homeZone đang blocked. Copy VI: “Khu của nhà phố được chọn khi mua nhà phố.” Giữ nguyên câu blocked và số tiến độ; hint biến mất khi khu đã được xác định. SVG chỉ hiện qua CSS khi `data-met="true"`, không dùng emoji hoặc tên thương hiệu trong copy mới.
- `tests/v2/nx199_goc_pho.test.mjs`: giữ mọi test/assertion cũ; thêm ba ca VI/EN và khu đã xác định, kiểm shared sprite, glyph decorative, native progress có tên/giá trị, hint và tính bất biến của dữ liệu. Statement đầu vẫn tự nạp `../net/register.mjs`; module repo được import động sau đó.
- `docs/NX199FU_REPORT.md`: báo cáo này; bản ở `E/NX199FU_REPORT.md` cùng nội dung.

Precondition đều đạt: rep có `v2-rep-roadmap`/`goc_pho`, goals xuất `evaluateGocPho`.

## Kiểm thử

| Gate | Kết quả |
| --- | --- |
| Ba regression mới trên source/CSS base ghim, trước khi sửa implementation | 0 đạt / 3 hỏng, thiếu shared glyph và markup dòng khu; `E/regression-base.log` |
| NX199 bằng `node --test` thường | 23 đạt / 0 hỏng / 0 skip; `E/nx199-plain.log` |
| NX199 + NX172 + NX56 standings + G17a + G17aFU + phone, với register | 85 đạt / 4 hỏng / 0 skip; cả bốn lỗi là assertion SVG cũ của NX172; `E/focused.log` |
| Đề xuất sửa assertion NX172, chỉ overlay review | 27 đạt / 0 hỏng; `E/nx172-proposed-only.log`; chưa áp dụng vào repo |
| Selector bắt buộc | 6031 đạt / 46 hỏng / 21 skip, 526 tệp; 42 lỗi base/env + 4 lỗi SVG NX172 |

Lệnh selector:

```text
node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 77c12e390596f1facc813cfc05c4aa290bcac6fa --run
```

`TEST_SELECT_INFO base=77c12e390596f1facc813cfc05c4aa290bcac6fa changed=3 selected=526/1616 full=no graph_ms=481 parsed=4780 reparsed=0`

Sau khi thêm báo cáo (4 tệp đổi), chọn lại bằng `--json` vẫn đúng cùng tập 526 tệp, không thêm/bớt tệp nào; `E/selector-final-list.log`.

```text
TEST_SELECT pass=6031 fail=46 files=526 ms=3898210 skip=21
```

21 tệp có lỗi được đối chiếu trong `E/candidate-base-failures.json`: 45 dòng lỗi có địa chỉ + 1 parent failure G17b, gồm 42 base/env và đúng bốn regression SVG NX172. Log đầy đủ: `E/test-select.log`. Watchdog được chuyển sang monitor có hạn thêm 3600 s để hoàn tất các trace server; chỉ pause/resume Python waiter của job sau khi kiểm tra ancestry/cwd, không dừng selector/test. `E/selector-deadline-handoff.json` ghi `selector_completed`.

Các test browser được selector chọn vẫn chạy headless; không bỏ chúng vì hạn chế Node-only. Không chạy full suite. Mọi lệnh dài có timeout; runner và log lệnh ở E.

## Ảnh GPU thật

Lệnh: `node tools/qa/gpulock.mjs run --timeout-sec 240 -- node E/capture.mjs` (E là đường dẫn tuyệt đối ở đầu báo cáo). Dùng cổng loopback **18221**, không chiếm/dọn cổng của job khác.

Production registry/tray/rep mount/kit/tokens/fonts/sprite và evaluator thật; DTO mục tiêu/bảng là fixture chỉ đọc được khai báo trong harness. Đây là bằng chứng UI/GPU, không chứng nhận hành trình gameplay hoặc hiệu năng/world boot. Theme dùng API `hp3dTheme.setGameClock(10/21, 2)` ở auto. Không fetch mạng ngoài localhost.

Chromium headless chạy ANGLE **Metal / Apple M5 Ultra**, CDP báo `gpu_compositing=enabled`, `rasterization=enabled`, `webgl=enabled`. Không dùng D3D11 hoặc SwiftShader. Viewport **390×844**, DPR **3**, mỗi PNG **1170×2532**.

| Frame trong E | Icon check / card | Hint / card |
| --- | --- | --- |
| `roadmap-day-1000-390x844-dpr3.png` — 10:00 | 4,9936:1 | 6,5554:1 |
| `roadmap-night-2100-390x844-dpr3.png` — 21:00 | 7,7529:1 | 6,7110:1 |

Hai goal và hint đều có trong khung ảnh. Audit xác nhận không tràn ngang viewport/phone/card, không chồng label/tiến độ; glyph sprite có geometry; icon của tiêu chí chưa đạt bị ẩn; thanh 1000/2000 có position 0,5; tab target tối thiểu 44 px. Sau rà soát cuối, bổ sung màu/nền token cho nút tab/phạm vi chưa chọn và chạy lại capture/audit GPU trên CSS cuối; đây là cặp PNG hiện có trong E. Tương phản nút tối thiểu 5,8998:1 ngày / 6,2185:1 đêm. Selector đã chạy các gate trước lần tinh chỉnh màu nút này; audit GPU cuối kiểm riêng thay đổi CSS đó. Page error, HTTP error, request failure và request ngoài localhost đều 0. Đã xem trực tiếp cả hai PNG. Chi tiết: `E/capture.json`, `E/capture.log`, harness tái lập `E/capture.mjs`. Hash nguồn cuối ở `E/source-hashes.json`.

## Đối chứng base/env

Base replay thay đúng ba tệp đã sửa bằng byte lấy từ commit ghim qua hook load/read riêng của tiến trình; worktree candidate không bị đổi khi selector đang chạy. Mọi tracked source còn lại vẫn nguyên trên HEAD ghim tại thời điểm replay. Hash/byte nguồn ở `E/pinned-inputs.json`, loader ở `E/base-inputs-loader.mjs`. Regression mới đỏ trên base được chạy trước sửa, không cần overlay.

- FIX2FU watchdog: ba ca đều `ENOENT scandir /proc` trên candidate và base; NX86: bốn ca đều thiếu symbol Linux `prctl`. Cả hai nhóm là base/env.
- G17b DOM: tái hiện đúng ca `390 px day`, cùng assertion `flag off stays identical after cups CSS has loaded` và cùng delta width/height/x/y trong snapshot SVG; base/env. Log đối chiếu đầy đủ `E/base-g17b-parity.log`; lần base replay trước cũng đỏ ở variant night. Metadata chung `E/base-replay.json`; delta khớp 24 dòng ở `E/g17b-exact-parity.json`.
- I1e smoke timeout: cùng `ENOENT scandir /proc` trên base/candidate; base/env, `E/base-i1e.log`.
- NX07: hai ca yêu cầu supervisor Linux `/proc`/`prctl` cùng đỏ trên base; `E/base-nx07.log` (1 đạt / 2 hỏng).
- NX48/NX75/NX76: cùng lỗi `i1_manifest_pin_invalid` cho repo SHA-256, supervisor Linux/startup barrier, và shared session trước test body; `E/base-v2-environment.log` (55 đạt / 13 hỏng).
- Guard SEVb so diff với commit lịch sử `5a3d75c…` đã đỏ trên base ghim vì literal có dấu ở các thay đổi lịch sử; `E/base-sevb-guard.log`. Base replay dùng đúng `git diff 5a3d75c… 77c12e3… -- js server/src` cho phép đọc Git này, thay vì diff vào worktree candidate. Không sửa guard hay literal lịch sử.
- Pages build/GLB plan và NX83 lifetime: cùng các assertion đỏ trên base; NX131 inventory cũng đỏ trên base. `E/base-pages-i18n.log` (54 đạt / 7 hỏng), trong đó deploy/login test chỉ dùng `tests/pages/stub_wrangler.mjs`, không tài khoản Cloudflare thật. Đối chiếu riêng scanner của `rep.js` giữ nguyên 8 findings cũ, không phát sinh finding mới: `E/rep-i18n-delta.json`.
- Server I1a/I1e, NX140 và census NX170/NX196/NX197/NX203: chạy đúng chín ca đỏ, từ cwd `server/` và source base ghim, đều tái hiện. I1a thiếu `/work`, I1e đọc `/proc`; NX140 cùng lỗi quan sát fault/RSS; các census giữ cùng lỗi policy/gap. `E/base-server-failures.log` (0 đạt / 9 hỏng). Không chỉnh classifier, limiter, policy hoặc fixture.

Fixture Linux để lại child/timer được dọn bằng PID chỉ sau khi kiểm tra lại toàn bộ ancestry về process do job khởi chạy và cwd thuộc worktree/E. Nhật ký `E/owned-fixture-cleanup.json`, `E/owned-i1e-cleanup.json`, `E/owned-base-i1e-cleanup.json`, `E/base-replay.json`. Không signal tiến trình job khác.

## Incidental

Không có chỉnh sửa incidental ngoài WRITE_SET. Patch assertion NX172 chỉ là tệp đề xuất trong E, chưa áp dụng. Không push, deploy, restart server, cài dependency hoặc tải mạng.

STATUS: NO-GO: Cần phê duyệt markup trình bày trong rep.js và sửa assertion SVG của NX172 ngoài WRITE_SET.
