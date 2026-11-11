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


## NXJccF — F-round (2026-11-11)

Lượt F dùng nhánh `mac/NXJccF`, BASE ghim `e6afb60f87f220c2a21e62be68b2d7b40003cfe5`. Mọi kết quả PARTIAL ở trên là lịch sử NXJcc. NXJa merge `bf76e17ad00eb2411d6d00e93b8c6cd5c5c2f2b8` là ancestor của BASE (git ancestry check exit 0). Phạm vi mở rộng của F1 chỉ áp dụng focus fallback trong `origin.js`; không đổi CSS, pickerLayout, copy, sáu lựa chọn, authority/save/API hoặc NXJa phase guards.

F1/F2: hồi quy native mới `NXJcc native saving focus stays in the active dialog after disabling, resizing and both Tab directions` đỏ trước sửa runtime: cả bốn hàng VI/EN fresh/legacy có activeElement=BODY ngay sau disable và qua hai layout resize. Hash origin trước sửa đúng BASE `307e27bb3490e6a14d22f5f829aaa4c986617557c449b4fc1b011d282587b988`. Bằng chứng `regression-base/`, `logs/regression-base.tap`, `base-focus-proof.json` trong `/Users/macstudio/hp-world-work/jobs-out/NXJccF/`.

Khi native focus không thể theo control disabled mới, restoreFocus chuyển đến dialog hiện hành có tabindex=-1. Giữ key focus logic khi container dự phòng nhận focus, kể cả lúc đổi phase sau reject, để resize/retry phục hồi đúng ý định; vòng Tab xử lý container dự phòng và dialog không còn control enabled. Các vùng cuộn tự nhận focus của Chromium giữ thứ tự Tab cũ. Start/accept/review vẫn disabled, notice đang lưu còn thấy và choose chỉ gọi một lần. Đã giữ log lượt kiểm đầu ở `after-initial/`: fallback đã đạt nhưng nhánh Tab quá rộng ảnh hưởng scrollport; lượt cuối thu hẹp đúng dialog dự phòng. Không bỏ hoặc nới assertion.

C2 `after/` thoát 0: **54/54 state rows, 14/14 real viewport rows, 16/16 keyboard records**, calibration 28/28. Bốn pending rows có 12/12 focus observations trong dialog và 80/80 Tab/Shift-Tab observations đạt containment/focus-visible/geometry/hit. Retry, read-only/Continue/conflict, close-before-result và external focus đều đạt. NX43 + g18b: **38/38, 0 fail/skip** (`logs/C3-mandatory-delivery.tap`).

F3: giữ checker nguyên byte và đúng tên `docs/NXJcc_REPORT.md`; đã lưu literal output của `check.mjs final`. Chỉ lỗi `outside WRITE_SET: docs/NXJcc_REPORT.md` được dung sai theo chỉ định. Supplemental audit kiểm allowlist, byte CSS/notebook/breakpoints/copy, delta thương hiệu, syntax, REQUIRES/Provides, source hashes và toàn bộ runtime sau loại đúng các đoạn focus fallback.

F4: đã in và lưu `git config --list --local`, `git rev-parse --git-dir` trước test (`git-isolation-before.json`). Không kế thừa GIT_DIR/GIT_WORK_TREE/GIT_INDEX_FILE trong bất cứ test/selector nào. Base comparisons chạy từ clone local có metadata riêng tại `private/base/.git`, HEAD original base `ecdbef7d36c5d8f77ef90c174ec63075f58a217f`; object pool chỉ đọc, config/HEAD/index riêng. Không chạy I1e với binding tới metadata worktree.

F5: CSS BASE và candidate cùng SHA-256 `ce3c91500f56ee7b28d4271b5bbf0f9ed74a4f3c00b86fce001a3d59454a55e7`. Ở 640×360, số dưới là scrollHeight/clientHeight (px); BASE = candidate trong cả 12 thẻ:

| Card | VI hook | VI copy scrollport | EN hook | EN copy scrollport |
| --- | --- | --- | --- | --- |
| sinh_vien | 60/60 | 102/90 | 40/40 | 90/90 |
| dan_chai | 40/40 | 90/90 | 40/40 | 90/90 |
| van_phong | 40/40 | 90/90 | 40/40 | 90/90 |
| tho_cang | 40/40 | 90/90 | 40/40 | 90/90 |
| bep_que | 40/40 | 90/90 | 40/40 | 90/90 |
| tai_xe | 40/40 | 90/90 | 60/60 | 102/90 |

Candidate không tệ hơn BASE nên không sửa CSS. VI Sinh viên và EN Driver có 12px nội dung cuộn nội bộ như trước; dòng cuối sát mép là follow-up của chủ layout, không được mô tả thành hết mọi clipping. `visual-audit.json` giữ đủ số đo của hai phiên bản.

Bốn ảnh native mới tại `owner/real-vi-640x360.png`, `owner/real-vi-390x844.png`, `owner/real-en-1280x800.png`, `owner/real-vi-1280x800-zoom200.png` đã được mở trực tiếp ở kích thước gốc. Start đều thấy/hit đúng, cao 56px; controls nhỏ nhất 44px. Bản portrait giữ native probe as-is DPR1, maxTouchPoints=0/fine pointer vì candidateMatrix không có DPR3/touch context; không nhận là đo thiết bị thật. Zoom200 là browser zoom thật, CSS viewport 640×400, DPR2/visual scale1. GPU Apple M5 Ultra qua ANGLE Metal, gpulock, software renderer bị từ chối. Màu computed Start `rgb(255,243,219)` trên `rgb(22,72,76)`; body `rgb(42,27,23)` trên trắng. Tỷ lệ tương phản Start **9,245:1**, body tối thiểu **16,567:1**, từ màu computed trong `visual-audit.json`; không nhận phê duyệt thẩm mỹ/hiệu năng hoặc Safari.

Đầu vào: tar gốc tìm thấy tại `/Users/macstudio/hp-world-work/macq/jobs/NXJcc/incoming/inputs/box-attach/NXJc-in.tar`, checksum `40563d1c0cb9d7ec6691a703a43bdd93378dab8a54e27e1519a0d16a75578ea5` khớp `.sha256`; đã list trước extract vào private scratch, không extract evidence.tar.gz. INPUT=`/Users/macstudio/hp-world-work/jobs-out/NXJccF/private/NXJc-in`. C1 inputs 7/7 và requires 7/7 đạt. Đã đọc bản task gốc đã staging ở `macq/jobs/NXJcc/task.md`, D1/FACTS/SOURCES, CLAUDE, phần KNOWLEDGE G18b và docs/NX43_REPORT.md; đường dẫn phaseD/jobs/NXJcc.md và APPROACH_NXJ.md không có trên host này.

Ghi chú append-ready: native focus không theo được một button disabled vừa thay DOM; dùng modal container tabindex=-1 làm điểm giữ focus, giữ logical key khi saving và xử lý Tab khi không có control enabled. Đừng chặn thứ tự Tab của scroll containers native chỉ vì chúng không nằm trong selector control.

Bản cuối của cùng hồi quy đã chạy lại trên checkout độc lập `private/focus-base`, HEAD đúng BASE ghim; chỉ chép hai tệp QA/test hiện hành, toàn bộ production giữ byte BASE. `focus-base-source-proof.json` và `regression-base-delivery/summary.json` xác nhận hash test/probe trùng candidate, 14 real rows + 54 state rows đầy đủ, không fatal/setup red. Lỗi đúng bốn pending focus/tab và hai direct-fresh-retry focus. Native test mới thoát 1 trên BASE; hai native tests đều xanh trên candidate qua selector. Hai direct-fresh-retry VI/EN trả focus về Start trước bất kỳ phím Tab nào.

C2 CLI in `rows=15`: gồm 14 real-page rows và một calibration row riêng, không thay thế real rows. Toàn bộ 83 PNG của C2 cuối đã được xem (79 hash khác nhau qua 20 contact sheets, bốn ảnh owner xem native/original). Native PNG giữ nguyên byte; contact sheets chỉ là bản xem QA. `image-inventory.json`, `image-inspection.json`, `owner/image-inspection.json` ghi mapping/hash/cách xem. Các cắt mép của card kề bên và detail continuation là vùng cuộn có phép đo reachability; F5 được giữ nguyên như bảng.

Lệnh nghiệm thu chính (từ worktree; mỗi test/selector đều unset ba biến Git trước khi chạy):

```sh
INPUT=/Users/macstudio/hp-world-work/jobs-out/NXJccF/private/NXJc-in
OUT=/Users/macstudio/hp-world-work/jobs-out/NXJccF
BASE=e6afb60f87f220c2a21e62be68b2d7b40003cfe5
unset GIT_DIR GIT_WORK_TREE GIT_INDEX_FILE
node "$INPUT/deadline.mjs" 120 node "$INPUT/check.mjs" inputs
node "$INPUT/deadline.mjs" 120 node "$INPUT/check.mjs" requires "$BASE"
node "$INPUT/deadline.mjs" 1800 node tools/qa/gpulock.mjs run -- node tools/qa/nxj_origin_viewports.mjs --phase after --base "$BASE" --out "$OUT/after"
node "$INPUT/deadline.mjs" 240 node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/v2/nx43_origin_viewports.test.mjs tests/v2/g18b_picker.test.mjs
node "$INPUT/deadline.mjs" 180 node "$INPUT/test_select.mjs" --base "$BASE" --json --no-cache
```

Plan cuối `test-select-plan-delivery.json`: **full=false, 76/1294 files**; không chạy full suite. Primer và INPUT selector cùng SHA-256 `db096e3529f88c4f4648d8a33f431fbc4798327b79d18441263020d5b96d4d43`. Hai lượt --run dùng `run_owned.mjs` ghi đầy đủ log/exit, GPU wrapper `run --timeout-sec 1800 --`, cùng deadline 1800s và TMPDIR riêng trong OUT. Lệnh selector con chính xác:

```sh
node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base "$BASE" --run --no-cache
node "$INPUT/test_select.mjs" --base "$BASE" --run --no-cache
```

Primer đã hoàn tất, literal:

```text
TEST_SELECT pass=854 fail=6 files=76 ms=823631 skip=11
```

Lượt staged hoàn tất, literal:

```text
TEST_SELECT pass=854 fail=6 files=76 ms=745778 skip=11
```

Cả hai lượt chọn đúng 76 tệp, có sáu failure baseline và 11 skip; native rendered tests không skip. Không có lỗi của test mới/đổi trong deliverable.

Đối chứng primer (`test-select-primer-failure-comparison.json`) có đúng sáu lỗi baseline của spec, cùng exact name trên original base `ecdbef7d36c5d8f77ef90c174ec63075f58a217f`: E10 host path NK1b; SENS1 crane pin; I1e smoke timeout; ba build/Pages plan tests. E10 cùng dòng host path, SENS1 cùng actual/expected hash; ba Pages failures có cùng multiset 3674 source-context diagnostic, kể cả số dòng nguyên bản. I1e cùng `ENOENT: no such file or directory, scandir '/proc'`, phân loại **base/env**; năm lỗi kia là **base**. Lượt staged cũng khớp cả sáu exact names và toàn bộ 3674 diagnostic nguyên bản, không có failure mới của deliverable (`test-select-staged-failure-comparison.json`). Các bản TAP gốc ở `logs/base-exact-names.tap`, `logs/base-glb-exact-name.tap`; không sửa assertion/repin.

| Exact failure name (cả primer/staged) | Phân loại | Đối chứng original base |
| --- | --- | --- |
| E10 every pinned Git, host or box input declares its environment contract | **base** | `logs/base-exact-names.tap` |
| SENS1: ports, cargo jobs, scenery, labels and generated footprints stay identical to the approved base | **base** | `logs/base-exact-names.tap` |
| I1e smoke timeout cleans a real detached grandchild before returning | **base/env** | `logs/base-exact-names.tap` |
| kế hoạch dựng từ HEAD: không lỗi, không tệp cấm, không GLB IP_REMOVED, đủ cặp gốc/lite, version.json = HEAD | **base** | `logs/base-exact-names.tap` |
| deploy_pages: giữ cổng cấm phát hành; khi được phép kiểm đăng nhập thì thoát 2, không lộ tài khoản | **base** | `logs/base-exact-names.tap` |
| kế hoạch dựng từ HEAD: bản gốc OVERSIZE được phát hành = các phần (không còn tệp nguyên), lite nguyên tệp, mọi tệp ≤ 25 MiB | **base** | `logs/base-glb-exact-name.tap` |

I1e để lại fixture interval trên Mac sau lỗi `/proc`. Chỉ reclaim đúng parent/grandchild có PID/ancestry và câu lệnh fixture đã xác minh, sau khi unchanged FAIL được ghi; receipt trong `base-exact-run.json` và các `test-select-*-run.json`. Không biến FAIL thành PASS. Lượt primer đầu bị GPU wrapper mặc định dừng ở 300s, chưa có TEST_SELECT; giữ `logs/test-select-primer-timeout.log` và relocation receipt. Lượt hoàn tất dùng timeout GPU 1800s, không đổi source test. Không nhận lượt bị ngắt là nghiệm thu.

C4 nguyên bản (exit 1), literal output được giữ nguyên trong `logs/C4-final-original.log`:

```text
file:///Users/macstudio/hp-world-work/jobs-out/NXJccF/private/NXJc-in/check.mjs:12
const assert=(ok,message)=>{if(!ok)throw Error(message);};
                                         ^

Error: outside WRITE_SET: docs/NXJcc_REPORT.md
    at assert (file:///Users/macstudio/hp-world-work/jobs-out/NXJccF/private/NXJc-in/check.mjs:12:42)
    at file:///Users/macstudio/hp-world-work/jobs-out/NXJccF/private/NXJc-in/check.mjs:26:23
    at ModuleJob.run (node:internal/modules/esm/module_job:561:25)
    at async node:internal/modules/esm/loader:647:26
    at async asyncRunEntryPointWithESMLoader (node:internal/modules/run_main:101:5)

Node.js v24.22.2

```

Đây đúng lỗi filename duy nhất được dung sai ở F3; checker và contracts giữ nguyên checksum. Supplemental `final_review.mjs` đạt: bốn paths trong WRITE_SET, 7 REQUIRES/1 Provides, không brand hit mới, syntax/whitespace đạt; CSS/notebook/pickerLayout/model/copy/NXJa tests/kit/loader/gpulock giữ byte; normalize đúng các đoạn focus fallback rồi toàn bộ origin JS bằng BASE. Hash nguồn native cuối:

| Tệp | SHA-256 |
| --- | --- |
| js/phone/origin.js | `0b63189b30536ddf8d277929b54f2d2c9eb113ff7fe04c0ed9bbfd16752d3cb1` |
| css/v2/origin.css | `ce3c91500f56ee7b28d4271b5bbf0f9ed74a4f3c00b86fce001a3d59454a55e7` |
| tools/qa/nxj_origin_viewports.mjs | `26e06203ce081943d613ae8b30d9a60d63198b19e4992f11fbdc3379e616fc05` |
| tests/v2/fixtures/nxjc/rendered.test.mjs | `24d5d47f93aa0c70794968754fb2feeb51d0e88b64f3c360c5f7e48b836f93b1` |

Supplemental audit được lưu tại `final-review.json`; `self_review.md` ghi từng gate và `commit-final.json` ghi SHA/tree/config sau commit trong OUT. Không push/deploy/release, không child agent, không tải dependency/art mới hoặc truy cập auth homes.

STATUS: GO
