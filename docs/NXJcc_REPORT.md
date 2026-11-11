# NXJcc — CSS xuất thân và nghiệm thu render NX43 trên Mac

Sửa lỗi Start nằm ngoài màn hình thấp bằng CSS có phạm vi `.v2-origin-layer` và hai layout hooks để cuộn control đang focus vào vùng nhìn thấy. Nghiệm thu tổng thể còn mở do focus native khi đang lưu. Không thay authority, API, save, copy, sáu lựa chọn, `pickerLayout`, mã state của NXJa hay notebook.

## Nguồn, admission và đầu vào

- Dispatch BASE được chốt trước sửa: `ecdbef7d36c5d8f77ef90c174ec63075f58a217f`, nhánh `mac/NXJcc`.
- Merge NXJa: `bf76e17ad00eb2411d6d00e93b8c6cd5c5c2f2b8`, ancestor của BASE. Đã đọc `docs/NX43_REPORT.md`; producer chỉ chứng nhận CPU/state, viewport giao NXJc. C1 ghi rõ log gate do host precheck kiểm; không tự tạo dòng `NOIBO_MERGED` hoặc đọc queue/control ngoài phạm vi.
- Tar qua MAC_ATTACH: SHA-256 `40563d1c0cb9d7ec6691a703a43bdd93378dab8a54e27e1519a0d16a75578ea5`, khớp checksum. Đã liệt kê toàn bộ entry, kiểm đường dẫn/link trước giải nén vào scratch riêng. Không có và không giải nén `evidence.tar.gz`.
- INPUT: `/Users/macstudio/hp-world-work/jobs-out/NXJcc/private/NXJc-in`. `FACTS.md`, `D1-origin.md`, `SOURCES.json` là tài liệu tham chiếu; không chép source lịch sử vào runtime.
- Evidence OUT: `/Users/macstudio/hp-world-work/jobs-out/NXJcc`. `base.sha`, `input-checksum.json`, `input-tar-list.txt`, `C1-inputs.log`, `C1-requires.log` giữ bằng chứng đầu vào. C1: INPUTS_OK 7, REQUIRES_OK 7.

## Đỏ thật trước sửa

Lệnh C2 dùng `deadline.mjs 1800`, `gpulock run`, `nxj_origin_viewports.mjs --phase before --base BASE --out OUT/before`; log `before.log`, raw `before/summary.json`, `before/real-vi-640x360.{json,png}`.

Trước mọi sửa production, CSS trên đĩa và `git show BASE:css/v2/origin.css` cùng SHA-256 `4cb4bf23aa4174f31042ed7a8ff3eed87f9702a96c101b8d352d3b37a3dd4629`. `preEditHashProof=true`. Real page chạy `index.html?quality=lite&v2=1&server=off&qa=1&aq=0&lang=vi`, context/storage mới. Dùng nút appearance Nam và Start thật, sau đó gọi loader `openGame` với `start:false`, CDP endpoint/baseURL/Chromium native đã chạy. Không tự chọn xuất thân hoặc dựng harness để tạo đỏ.

Ở 640×360: Start enabled, rect `(416,814,196,56)`, bottom=870; cả ba điểm click y=842 đều `elementFromPoint=null`. Picker cao 818px, body cao 646px, body computed `display:flex`, choices `overflow:visible`. Đây là lỗi hình học/hit test, độc lập với các 404 asset nền được giữ trong log. 640×360 đã đỏ nên không cần nhánh fallback 568×320/EN/legacy để biện minh sửa.

Hồi quy native mới `tests/v2/fixtures/nxjc/rendered.test.mjs` cũng chạy trước sửa CSS và thất bại tại assertion `startInViewport`, với cùng rect/hit tests: `regression-base.tap`, `regression-base/`. Không dùng assertion chuỗi CSS làm đỏ.

## Nguyên nhân và thay đổi nhỏ

Rules của I1 phone áp `.v2-origin` thành relative/height:auto/max-height:none/overflow:visible và body thành flex dọc; các rule layout cũ có specificity thấp hơn. Bởi vậy chỉ quy trách nhiệm cho hai hàng card 150px là chưa đủ. Số đo trước/sau chứng minh việc giới hạn overlay và khôi phục grid cần đi cùng nhau.

CSS khôi phục kích thước/position của **overlay** trong shell I1, thêm hàng `minmax(0,1fr)` và `min-height:0`, trả scrolling vào choices/detail; giữ footer ngoài phần scroll và vị trí riêng của desktop/portrait. Padding dùng `env(safe-area-inset-*)`; confirmation có vùng scroll được giới hạn. Embedded profile vẫn dùng flow của I1. Không hạ cỡ chữ, đổi token/art/copy hoặc giấu nội dung. Notebook từ comment/rules `.v2-story-book` trở xuống và shared selector của notebook giữ nguyên byte.

Final review phát hiện probe bàn phím ban đầu mới kiểm `:focus-visible`/outline, chưa đo clipping của control đang focus. Probe đã bổ sung giao của rect với visualViewport và mọi ancestor overflow, ba hit points trong phần còn thấy, cùng scroll offsets. Lượt `focus-before-hook` chứng minh End chọn `tai_xe` tại real 640×360 nhưng visible width=0; EN resize về grid chỉ còn 26px chiều cao của card được focus. Đây là lỗi layout sau khi giới hạn scroll pane. Hai hooks nhỏ trong `origin.js` gọi `scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'})` sau focus chọn card và sau restore focus thành công; không đổi control nhận focus hoặc state. Lượt `focus-after-hook` chạy cùng phép đo đạt 16/16 keyboard records và cả hai selection-resize rows. Audit loại đúng hai đoạn hook rồi so toàn bộ source còn lại với BASE, chứng minh copy, `pickerLayout` và NXJa state không đổi.

Sau sửa ở cùng real page 640×360: root fixed đúng 640×360; body computed grid với hàng 208px thay cho flex cao 646px; choices giữ nguyên hai hàng 150px + gap 12px, nhưng nằm trong scrollport 332×208, scroll content 624×312. Start `(432,292,196,56)`, bottom=348; ba điểm hit đều là button. Sáu choice và toàn bộ 36 cặp label/value của mỗi hàng đo đều được cuộn tới và hit test (504 cặp trên 14 real rows). Probe lưu cả trước và sau scrolling.

## Matrix real page

Mỗi ngôn ngữ boot solo riêng trong context mới; một Chromium native duy nhất cho toàn lượt probe, tái sử dụng qua mọi viewport và harness. `openGame` chỉ dùng tại 640×360; các cỡ lớn đặt trực tiếp trên page đã kết nối.

| Viewport yêu cầu | CSS viewport thực | Layout | VI | EN |
| --- | --- | --- | --- | --- |
| 640×360, 100% | 640×360 | grid | PASS hình học | PASS hình học |
| 390×844, 100% | 390×844 | carousel | PASS hình học | PASS hình học |
| 1280×800, 100% | 1280×800 | dialog | PASS hình học | PASS hình học |
| 1280×800, zoom 200% | 640×400 | grid | PASS hình học | PASS hình học |

Zoom dùng native `chrome.settingsPrivate.setDefaultZoom(2)` trên tab settings của profile QA riêng. Giữ viewport device-independent 1280×800, không dùng deviceScaleFactor để giả zoom; đo `innerWidth/innerHeight`, visualViewport width/height/scale, DPR và `Page.getLayoutMetrics`. Ở 200%: 640×400, visual scale=1, DPR=2. Reset zoom=1 trước context/ngôn ngữ tiếp.

Sáu hàng bổ sung VI/EN tại 640×360, portrait 390×844 và zoom CSS 640×400 dùng `Emulation.setSafeAreaInsetsOverride`: top=9, right=13, bottom=21, left=11 CSS px. Một phần tử đọc computed padding từ `env()` xác nhận đúng cả bốn giá trị; raw lưu requested/measured và padding thực của picker/footer. Đây là mô phỏng env của Chromium, không chứng nhận Safari/native thiết bị.

Mỗi hàng ghi rect/hit tests Start, enabled, sáu card, 44px controls/56px Start, selected name, 6×6 detail rows qua scrolling, overflow trang, viewport/zoom/insets, fonts, renderer, lỗi và hai PNG native (đầu hàng/detail cuối). Scrolling grid/carousel nội bộ được phép; overflow ngang trang=0. Các kết quả đầy đủ nằm ở `after/summary.json` và JSON riêng từng hàng.

Kết quả source QA cuối: **14/14 real rows**, **16/16 keyboard records**, calibration **28/28 coordinates**; **50/54 state rows**. Bốn state FAIL đều là `harness-{vi,en}-{pending,legacy-pending}: tabContained`. `after.log` thoát 1 đúng cổng fail-closed. Hồi quy riêng `regression-after.tap`: 0 pass / 1 fail / 0 skip; Start geometry/hit assertions đã qua, assertion tổng vẫn FAIL vì bốn cổng này. Không nhận test mới là xanh.

CSS candidate SHA-256: `ce3c91500f56ee7b28d4271b5bbf0f9ed74a4f3c00b86fce001a3d59454a55e7`. Origin JS sau hai layout hooks: `307e27bb3490e6a14d22f5f829aaa4c986617557c449b4fc1b011d282587b988` (BASE: `662147e2e167ee3d4216c646a632efafca09a354d7080759e40b33342f1c91a0`); notebook suffix giữ `af7d18c7d65160481cc010487cc352bb85158988e6f57ce2e66f37675711e54d`.

Đã xem **1117 PNG native**, 276 ảnh có hash khác nhau, qua 70 contact sheets PNG và xem trực tiếp các ảnh native tiêu biểu, gồm cả hai desktop language cuối và EN selection-resize sau hook. Desktop được thu nhỏ khi trình bày contact sheet; bản native không sửa. `image-inspection.json`/`image-inventory.json` nối từng screenshot với SHA-256 và bản xem; duplicate byte dùng chung inspection. `attempt-relocations.json` giữ mapping các lượt thử đã chuyển tên thư mục, không sửa raw JSON hoặc ảnh gốc. Ảnh có cả biến thể token sáng/tối; không suy chất lượng thẩm mỹ hoặc pixel parity từ các ảnh này.

## Harness state và bàn phím native

Harness chỉ dùng cho state có kiểm soát. Nó sao chép ordered stylesheet/style/importmap đã load từ real index và real `.v2-origin-layer`, rồi mount `origin.js`/I1 lifecycle/kit/tables thật qua fixture I1d. Calibration 640×360 so sánh x/y/width/height của 7 vùng, sai số tối đa 0,5px; raw trong `after/summary.json`. Harness không thay matrix/red real page.

Kiểm VI/EN gồm selection qua resize; confirmation legacy/Review/accept; unresolved choose giữ disabled và notice đang lưu; chỉ một choose dù click lặp; reject đưa retry vào DOM live; retry commit; readonly/Continue/conflict; close trước resolve/reject không callback/ghi DOM tiếp; giữ external focus. Tổng cộng 54 state rows: 28 hàng confirmation/retry ở đủ viewport/zoom/insets của matrix và 26 hàng chuyển trạng thái. Các raw state rows giữ geometry/hit tests/call counts, phím thật và ảnh.

Native keyboard Arrow/Home/End và Tab/Shift+Tab được đo trên từng real-page matrix row, đủ ba layout family, zoom và insets; confirmation của 14 viewport state rows cũng có vòng Tab native riêng. Phép đo cuối yêu cầu phần control không bị clipping có kích thước ít nhất 44×44px và ba điểm hit đúng, ngoài focus-visible/outline. Khi saving vô hiệu hóa nút đang focus, native focus rơi khỏi cây mới; Tab có thể ra ngoài dialog. Legacy saving không còn control enabled trong alertdialog, selector Tab hiện tại không có đích. Lỗi native này nằm ở logic state/focus của NXJa được giữ nguyên, ngoài giới hạn layout-hooks-only của NXJcc; hai hook cuộn không thay logic đó, không bỏ assertion và không nhận nghiệm thu tổng thể. Chưa chạy riêng focus-baseline trên source CSS cũ; không gán lỗi focus này là `base/env`. Follow-up: chủ NXJa cần quyết định đích focus modal khi control bị disabled, xử lý vòng Tab khi không còn control enabled và giữ nguyên viewState/authority/call-count guards.

## Kiểm thử và giới hạn

Lệnh C3 bắt buộc (đều bọc staged `deadline.mjs`):

```sh
node "$INPUT/deadline.mjs" 240 node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/v2/nx43_origin_viewports.test.mjs tests/v2/g18b_picker.test.mjs
node "$INPUT/deadline.mjs" 180 node "$INPUT/test_select.mjs" --base "$BASE" --json --no-cache
node "$INPUT/deadline.mjs" 1800 node "$INPUT/test_select.mjs" --base "$BASE" --run --no-cache
```

Mandatory sau hai scroll hooks: **38 pass / 0 fail / 0 skip**, `C3-mandatory-scroll-hooks.tap`. Plan cuối: **full=false, 88/1294 files**, `test-select-plan-scroll-hooks.json`; thay đổi origin.js mở thêm 35 tệp so với plan CSS/QA 53 tệp trước đó. Không chạy full suite. Primer tại đường dẫn host được yêu cầu và bản trong INPUT có cùng SHA-256 `db096e3529f88c4f4648d8a33f431fbc4798327b79d18441263020d5b96d4d43`; đã chạy cả hai lệnh selector.

```text
TEST_SELECT pass=610 fail=5 files=53 ms=785565 skip=10
TEST_SELECT pass=610 fail=5 files=53 ms=474512 skip=10
TEST_SELECT pass=992 fail=7 files=88 ms=622858 skip=11
```

Dòng đầu: `test-select-primer.log`; dòng thứ hai là lượt C3 staged trước hai layout hooks: `test-select-run.log`; dòng cuối là C3 staged sau hooks: `test-select-scroll-hooks.log`. C2 cuối `after/` và hồi quy native qua selector cuối `selected-scroll-hooks-rendered/` đều chạy source có hai hooks và phép đo focus geometry; mỗi lượt có 14 real rows, 16 keyboard records, 54 state rows, cùng bốn saving-focus gates FAIL. 11 skip của lượt cuối giữ nguyên outcome của selector, không được tính thành nghiệm thu browser.

| Failure | Phân loại | Đối chứng |
| --- | --- | --- |
| E10 every pinned Git, host or box input declares its environment contract | base: host path của `tests/npc5/nk1b.test.mjs` chưa gate | `base-isolated-exact-names.tap` |
| SENS1: ports, cargo jobs, scenery, labels and generated footprints stay identical to the approved base | base: pin của `js/jobs4/port/crane.js` đã khác trước job | `base-sensitive-exact-name.tap`: actual `9f95d248…`, expected `1464f6d5…`, cùng candidate |
| I1e smoke timeout cleans a real detached grandchild before returning | **base/env**: cùng ENOENT khi đọc `/proc` trên Mac | Cùng TAP, `selected-i1e-cleanup.json` |
| kế hoạch dựng từ HEAD: không lỗi, không tệp cấm, không GLB IP_REMOVED, đủ cặp gốc/lite, version.json = HEAD | base: source-context/resource policy | `base-pages-exact-names.tap` |
| deploy_pages: giữ cổng cấm phát hành; khi được phép kiểm đăng nhập thì thoát 2, không lộ tài khoản | base: build refusal trước kết quả dry-run mong đợi | Cùng TAP; test dùng stub, không triển khai thật |
| kế hoạch dựng từ HEAD: bản gốc OVERSIZE được phát hành = các phần (không còn tệp nguyên), lite nguyên tệp, mọi tệp ≤ 25 MiB | base: source-context/resource policy | `base-glb-exact-name.tap` |
| NXJc native origin Start remains reachable with the production stylesheet cascade | **gate nghiệm thu của job còn FAIL** | BASE đỏ tại Start; candidate Start đạt nhưng assertion tổng vẫn đỏ vì bốn saving-focus rows |

`failure-name-comparison.json` giữ đối chứng năm failure của lượt trước hooks; `failure-name-comparison-scroll-hooks.json` ghi cả bảy tên của lượt 88 tệp: sáu failure baseline và một gate native của job. Cả ba failure build có cùng multiset 3674 dòng source-context được reporter in trong các mảng diagnostic, không có dòng candidate-only/base-only. SENS1 có cùng actual/expected hash trên BASE; I1e có cùng `/proc` ENOENT. Không sửa/repin test khác owner. Lỗi `base/env` không phải lý do chặn deliverable này; lý do PARTIAL là native acceptance của job và sai tên report trong checker.

I1e lỗi `/proc` còn để lại interval parent/grandchild. Chỉ reclaim PID đã xác minh thuộc fixture của các lượt job này, sau khi FAIL gốc đã được ghi; không đổi assertion/result. Raw cleanup nằm trong `i1e-owned-cleanup.json`, `base-isolated-cleanup.json`, `selected-i1e-cleanup.json` và `test-select-scroll-hooks-i1e-cleanup.json`. Lượt C3 cuối vẫn giữ nguyên I1e FAIL và hoàn tất selector.

Chromium native trên Apple M5 Ultra, ANGLE Metal; vendor `Google Inc. (Apple)`, renderer `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`, quality lite TIER=1. Probe từ chối renderer software/SwiftShader. Không có tuyên bố hiệu năng, thẩm mỹ, Safari, full-world hoặc release.

Checkout thiếu GLB/audio nền; production dùng fallback sẵn có. Mọi console/request/HTTP/font outcome giữ trong raw, không biến 404 thành behavioral red hay giấu để nhận whole-page asset acceptance. Không tải dependency/asset/art mới. Lượt setup đầu không đo được vì persistent context không trả browser handle; lượt matrix đầu gọi sai tên CDP inset method. Hai lỗi QA đã sửa, log/ảnh gốc vẫn giữ ở `before-setup-failure*` và `after-matrix-1*`; không tính chúng là PASS.

Lượt `after-matrix-2` còn có hai lỗi measurement setup: keyboard chưa reset lựa chọn trước ArrowRight và notice không tương tác bị kiểm nhầm ngưỡng target 44px. Đã sửa đúng phép đo, giữ yêu cầu 44px cho controls và không sửa test của owner khác. Saving Tab vẫn FAIL ở mọi lượt cuối. Event ledger cuối giữ 142 console warnings, 28 HTTP failures, 18 real-page console errors và một console 404 chung của harness chưa gắn được URL; không có pageerror hoặc font face ở trạng thái error. Các hàng chỉ chứng nhận hình học/bàn phím đã đo, không chứng nhận trang không có resource errors.

Checker input ghim tên báo cáo của job BOX `docs/NXJc_REPORT.md`; WRITE_SET job Mac yêu cầu `docs/NXJcc_REPORT.md`. Giữ nguyên input/checker và dùng đúng tên của job này; báo cáo chính xác lỗi checker tên đường dẫn, không nới assertion hoặc tạo tệp ngoài WRITE_SET.

Lệnh C4 nguyên bản `node "$INPUT/deadline.mjs" 120 node "$INPUT/check.mjs" final "$BASE"` FAIL ở `outside WRITE_SET: docs/NXJcc_REPORT.md`, giữ trong `C4-final-original.log` và `C4-final-scroll-hooks.log`. Audit bổ sung `final_review.mjs` dùng WRITE_SET nguyên văn của job Mac để kiểm đủ sáu tệp, callable Provides, brand delta, syntax, bytes notebook, toàn bộ origin JS sau khi loại chính xác hai scroll hooks, và diff: `final-review.json`. Không sửa checker đính kèm. CSS giữ CRLF của BASE để notebook giữ đúng byte; kiểm whitespace với `cr-at-eol`, không chuyển line ending toàn tệp.

## Sự cố điều phối và recovery

Một đối chứng base ban đầu kế thừa `GIT_DIR/GIT_WORK_TREE` của checkout đang làm việc. Fixture I1e gọi `git init/config/add` đã thay Git metadata dùng chung; commit fixture không tạo được và HEAD vẫn đúng BASE. Đã dừng cả hai lượt bị ảnh hưởng, bỏ binding/identity của fixture, reapply sparse index, xác minh sáu hash source đã lưu và status chỉ còn đúng WRITE_SET. Sau đó tạo local shared clone với Git metadata độc lập cho archive đúng dispatch BASE; các đối chứng được dùng trong bảng trên chạy không có hai biến Git kế thừa.

`metadata-recovery.json`, `base-comparison-stop.json` và scratch recovery giữ chi tiết. Identity local được phục hồi từ committer của dispatch, là bằng chứng identity trước job sẵn có; không thu được chính xác các giá trị config local cũ nên không chứng nhận chúng giống byte ban đầu. Commit job dùng identity Codex riêng theo từng lệnh, không ghi thêm cấu hình dùng chung. Các log `base-known-failures.tap`/`base-exact-names.tap` ban đầu chỉ là diagnostic, không dùng làm đối chứng cuối. Source archive này chỉ dùng kiểm thử CPU; probe render luôn phục vụ checkout thật, không override runtime bằng archive.

## Ghi chú sổ tay có thể append sau

- Overlay origin nằm trong I1 phone lifecycle cần selector riêng để giữ D1 viewport layout; flow của embedded profile không nên áp lên first-hour overlay.
- Đặt giới hạn height/row và `min-height:0` ở đúng container scroll; đo cascade computed, không suy từ chuỗi CSS hoặc breakpoint model.
- Zoom browser thật làm thay đổi layout viewport; DPR riêng hoặc visual pinch scale không chứng minh zoom 200%.
- Fake DOM chấp nhận focus trên disabled control không chứng minh native modal focus/Tab containment.
- Sau khi biến grid thành scroll pane, `focus({preventScroll:true})` phải đi cùng scroll hook có đo clipping; `:focus-visible` một mình không chứng minh control còn thấy được.

STATUS: PARTIAL: CSS và matrix hình học đạt; còn bốn saving-focus gates và checker sai tên report; giới hạn recovery identity được ghi rõ.
