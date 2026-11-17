# ENTRYFIX1FU — kiểm bằng mắt thông báo lỗi tên V2

Base ghim: `daf0c29ff3e291353e3c4c6628d073bf731c2887`. Nhánh: `mac/ENTRYFIX1FU`. Commit mã và regression: `30a0fb30f`. E: `/Users/macstudio/hp-world-work/jobs-out/ENTRYFIX1FU`.

## Kết quả và thay đổi

Đã kiểm đủ taken, length, chars, forbidden và other, VI/EN, day/night, trên Apple M5 Ultra qua ANGLE Metal. Bản base để nameLength trên 1 dòng, chưa đúng yêu cầu 2–3 dòng của Task 1. Thêm duy nhất `max-inline-size:28ch` cho `#entryV2NameError` trong media query điện thoại tại `css/ui3/entry_v2.css:65`; bề rộng đo được 227.125 CSS px. Giữ nguyên toàn bộ copy lỗi, token màu và logic entry.

Precondition trước sửa: `nameForbidden` có ở 2 dòng của `js/entry_v2.js`; `ENTRYFIX1` có trong KNOWLEDGE.md. `protection-receipt.json` xác nhận 11 tệp bảo vệ không đổi byte so với base, gồm entry JS/machine/flag/brand, manifest, ba text/build checker và hai guard RGCLEAN3b/3d. Cờ nguồn vẫn OFF.

| Lý do | Dòng VI | Dòng EN | Quan sát cả day/night |
|---|---:|---:|---|
| taken | 2 | 1 | Không clipping; submit bottom=711/844 |
| length | 2 | 2 | Không clipping; submit bottom=711/844 |
| chars | 2 | 2 | Không clipping; submit bottom=711/844 |
| forbidden | 2 | 3 | Không clipping; submit bottom=711/844 |
| other | 2 | 3 | Không clipping; submit bottom=711/844 |

Đã mở và xem bằng mắt cả 4 PNG gốc. Chữ lỗi không mất dấu, không cắt glyph, không đè lên năm sinh hay submit. Card top=278–324, bottom=844; scrollHeight−clientHeight=0. Submit nằm tại y=655–711, cao 56 px; còn 133 px tới đáy viewport.

## Bản dựng, GPU và ảnh owner

Bản dựng local đúng target online: `node tools/build_pages.mjs --project phocang --entry2 --out E/build-online --json`, từ commit `30a0fb30f`; build thành công, 4.544 tệp. Artifact không chỉnh tay. `ENTRY_V2_DEFAULT=true` chỉ trong bản dựng và `PUBLIC_SOLO_SITE=false`; URL ảnh không cần `?entry2=1`. CSS artifact khớp chính xác `releaseText` của source candidate; SHA source/artifact nằm trong `visual-evidence.json`.

Lệnh capture: `TMPDIR=E/tmp timeout 600 node tools/qa/gpulock.mjs run --timeout-sec 420 -- node E/owner_shots.mjs`. Chromium 157.0.8103.79; renderer `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`; phone Lite TIER=1. Server tự cấp port 0; đóng browser/server sau chụp. Options, Supabase identity, captcha và đăng ký bị từ chối dùng fixture; mọi request ra ngoài được chặn trước mạng. Giữ request main.js trong lúc đo card đang dựng phố; không tuyên bố perf/render phố hoặc kiểm thiết bị iPhone thật/bàn phím ảo.

Đúng 4 lần chụp, 4 PNG gốc 5850×2700. Mỗi contact sheet chứa 5 tài liệu sản phẩm độc lập 390×844 CSS px, DPR3 (mỗi phone 1170×2532 pixel), theo thứ tự taken/length/chars/forbidden/other:

- `name-errors-vi-day.png`
- `name-errors-en-day.png`
- `name-errors-vi-night.png`
- `name-errors-en-night.png`

Cả 4 ảnh có ở E và E/owner/, SHA-256 hai bản khớp. `owner/index.html` mở từng phone bằng CSS crop từ pixel ảnh gốc; không chụp thêm hoặc sửa pixel. `owner/visual-evidence.json`, `owner/visual-review.json` và README đi kèm. Caption QA thô có lỗi encoding ở dấu phân cách; viewer có heading UTF-8 riêng, còn chữ VI trong cả 20 tài liệu sản phẩm đều đúng.

## Tương phản

Đo computed color của lỗi (var(--alert)) và nền đặc của card. Dùng WCAG sRGB linearization, luminance 0.2126R+0.7152G+0.0722B, ratio=(Lmax+0.05)/(Lmin+0.05).

| Theme | Alert | Card | Tương phản | Ngưỡng |
|---|---|---|---:|---:|
| Day | #B3261E | #FFF8EE | 6.198325:1 | ≥4.5:1 |
| Night | #FF5A4D | #13263A | 4.993754:1 | ≥4.5:1 |

Phạm vi số đo là card solid của phone Lite trong ảnh; không gán số này cho nền blur hoặc cảnh khác.

## Test và fails-on-base

| Gate | Kết quả | Bằng chứng E |
|---|---|---|
| Ba tệp bắt buộc với --import | 39/39 PASS | required-tests.log |
| Regression bố cục mới, plain | 21/21 PASS (20 case + parent) | layout-candidate-plain.log |
| Regression bố cục mới, preload | 21/21 PASS | layout-candidate-preload.log |
| Cùng regression trên source base, plain/preload | Cả hai exit 1; 4 case nameLength đỏ, parent đỏ; 16 case khác xanh | layout-base-plain.log, layout-base-preload.log |
| Bản online --entry2 | PASS | build-online.log, build-online.build.json |
| Capture native + kiểm hình học/tương phản + xem bằng mắt | 20/20 card, 4 ảnh | owner-shots.log, visual-evidence.json, visual-review.json |

Lệnh bắt buộc đã chạy: `timeout 900 node --import ./tests/net/register.mjs --test tests/entry1_fix.test.mjs tests/entry1_release.test.mjs tests/entry1_resume.test.mjs`.

Regression mới `tests/entry1_name_layout.test.mjs` tự nạp register ở câu đầu, mở card production thật, gửi form tới fixture, đo font/Range rects, clipping, viewport/card/submit, scroll và contrast; không pin CSS để thay cho kiểm hành vi. Chạy bằng `node --test tests/entry1_name_layout.test.mjs` và `node --import ./tests/net/register.mjs --test tests/entry1_name_layout.test.mjs`, đều dưới gpulock CLI trên Mac. Đối chứng dùng `ENTRY1_NAME_SOURCE_ROOT=E/base`: source browser lấy từ git archive đúng base ghim; cùng test/mocks/390×844 DPR3, không sửa assertion. Đỏ chính xác “length: expected 2–3 lines, got 1” ở cả VI/EN × day/night.

## Selector

Đã gọi đúng: `timeout 5400 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base daf0c29ff3e291353e3c4c6628d073bf731c2887 --run`. Selector chọn 94/1999 tệp, full=no; không chạy full suite. Thời gian chờ suất toàn Mac là hàng đợi được phép, không dùng làm lý do NO-GO. Những browser test được chọn vẫn chạy headless; regression mới dùng Metal và lease GPU. Log đầy đủ: `test-select.log`.

`TEST_SELECT pass=1294 fail=13 files=93 ms=734382 skip=18`

`TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs`: base/env, /proc không có trên Mac; Linux CI chạy lại.

Đối chứng đủ 13/13 lỗi ở 6/6 tệp đỏ trên checkout base ghim. Không có lỗi mới thuộc ENTRYFIX1FU. 11 lỗi là fixture Linux trên Darwin; 2 lỗi Pages là oracle đã có trên base (không gọi chúng là lỗi OS). Theo MAC TEST RULE, ghi tất cả dưới nhóm base/env và không dùng chúng riêng lẻ làm lý do NO-GO. Lượt other/server không có lỗi. 18 skip là skip sẵn của các test được chọn; regression mới có 0 skip. Một Darwin quarantine được selector ghi riêng trước lượt chạy.

| Tệp | Phân loại | Đối chứng |
|---|---|---|
| tests/nx86_mackit_negative_fixture.test.mjs | base/env | 4 ca cùng lỗi thiếu symbol prctl trên Darwin; base-nx86.log, source test không đổi. |
| tests/v2/i1e_activation.test.mjs | base/env | 1 ca cùng ENOENT scandir /proc; base-i1e.log. Dọn đúng các process fixture có ownership proof; owned-i1e-cleanup.json. |
| tests/v2/nx07_migration_scope.test.mjs | base/env | 2 ca cùng supervisor yêu cầu Linux/prctl/proc, unsupported platform darwin; base-nx07.log. |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | base/env | 4 ca cùng lỗi startup must be held và supervisor Linux không hỗ trợ Darwin; base-nx75.log. |
| tests/pages/build_pages.test.mjs | base/env (oracle có sẵn) | 1 ca cùng pin ảnh assets/art/cde/D_portrait_man_ga.webp: actual 10650, expected 42648; base-pages.log. Oracle có sẵn trên base, không do CSS. |
| tests/pages/cifix127_entry_manifest.test.mjs | base/env (oracle có sẵn) | 1 lỗi module cùng AST callback count 0 !== 1 tại dòng 20; base-pages.log. Oracle cũ trên base; job này không đổi test đó. |


Các lượt đối chứng chỉ chạy đúng tệp đỏ trên checkout E/base-wt, HEAD đúng base ghim; dependency nối tới bộ preinstalled của worktree. Lệnh có timeout 300/600 giây, không có full-suite ở base. `base-env-proofs.json` đối chiếu tên ca lỗi và fingerprint lỗi, đồng thời xác nhận source test không đổi; `base-pages.log` giữ đối chứng riêng của hai lỗi Pages.

Fixture I1e của cả candidate và base ném lỗi /proc trước khi tự dọn process. Đã SIGTERM đúng bốn PID fixture 71663/71662 và 74872/74871, sau khi kiểm PID generation, chuỗi tổ tiên về timeout/shell launch của chính session và cwd trong worktree/E/base-wt. `owned-i1e-cleanup.json` giữ toàn bộ chuỗi kiểm; đã xác nhận cả bốn PID biến mất. Không signal process group hoặc process chọn theo tên/port/command line, không chạm process của job khác.

## Test oracles updated

- `tests/entry1_release.test.mjs:57–60` (trong WRITE_SET): trước so toàn bộ CSS với dispatch chỉ đổi entry-google→entry-idp; sau vẫn so toàn bộ byte, cộng đúng một rule `#entryV2 #entryV2NameError{max-inline-size:28ch}` sau mobile form gap. Quyết định viện dẫn: ENTRYFIX1FU Task 1 yêu cầu lỗi dài trên phone wrap 2–3 dòng và cho phép sửa css/ui3/entry_v2.css. Các assertion provider phrase, default OFF, token/maxHits, manifest và mutation guard giữ nguyên.

## Incidental

Không có sửa incidental ngoài WRITE_SET. Các tệp đổi của job: css/ui3/entry_v2.css, tests/entry1_name_layout.test.mjs, tests/entry1_release.test.mjs, KNOWLEDGE.md và docs/ENTRYFIX1_REPORT.md.

## Quan sát ngoài phạm vi bản sửa

Artifact giữ nhãn submit “Entering the city…” sau lỗi server vì renderer base còn đọc phase=exchanging khi pending=false; nút vẫn bật, nhận lần submit kế tiếp và nằm trọn viewport. Code JS và machine liên quan không đổi byte. Bản sửa này chứng nhận copy lỗi tên và vị trí nút; không tuyên bố đã sửa hành vi nhãn phase đó. Ảnh không phải bằng chứng Safari trên máy iPhone thật hoặc bàn phím ảo.

## Bàn giao

Chỉ commit trên nhánh mac/ENTRYFIX1FU; không push/deploy/release, không cài dependency hoặc fetch mạng. Không có child agent. Ba bản report docs/ENTRYFIX1_REPORT.md, E/ENTRYFIX1_REPORT.md và E/ENTRYFIX1FU_REPORT.md cùng nội dung. E/commit.json ghi commit bàn giao cuối.

<details>
<summary>Báo cáo ENTRYFIX1 lịch sử trước follow-up (giữ nguyên từ base, không phải kết quả ENTRYFIX1FU)</summary>

# ENTRYFIX1 — sửa entry sau audit 17/11

Base ghim: `62515e60264292eb2f25796343ee10461f41ef8f`. Nhánh: `mac/ENTRYFIX1`.

Đầu vào đã đọc: `CLAUDE.md`, phần ENTRY1/kiểm thử liên quan trong `KNOWLEDGE.md`, ba finding `group=entry` trong bản `AUDIT_1711.json` qua MAC_ATTACH. Mốc release-1 đối chiếu là `6f01789e7`, không dùng ref noibo cục bộ.

## Thay đổi

1. `js/entry.js`: legacy gọi thẳng `session.refresh()`, ném nguyên lỗi khi thất bại, chỉ ghi appearance và trả thành công sau refresh thành công. Toàn khối refresh giống từng byte release-1. Không rơi tiếp vào SDK/callback/form tạo nhân vật khi mất phiên, khác người dùng hoặc cần terms. Card V2 vẫn gọi `resumeIdentity`: giữ cảnh báo mất phiên, xác nhận đổi người và phục hồi cùng identity.
2. `js/entry_v2_machine.js` giữ `nameReason` từ validator hoặc phản hồi server; `js/entry_v2.js` dùng copy bất biến VI/EN để phân biệt tên trùng, độ dài 3–16, ký tự sai, từ không phù hợp/giả danh. Mã không có lý do chi tiết dùng lời nhắc tên hợp lệ. Thêm alias `invalid_nickname`; không hiển thị trực tiếp tên/năm sinh hoặc reason của server.
3. `tests/entry1_release.test.mjs` chỉ đối chiếu hai khóa auth: allowances không thuộc ENTRY1OR giữ nguyên dispatch; mô tả bằng dispatch cộng phần chủ dự án đã duyệt; các row ENTRY1OR giữ toàn bộ token/maxHits và kiểm đường dẫn duy nhất. Bỏ pin các khóa include/policy do task khác sở hữu. Hai pin SHA phần auth RGCLEAN3b/3d và đối chứng mutation vẫn giữ nguyên.

`js/brand.js`, cờ ENTRY_V2 mặc định OFF, manifest, các text checker/build tool và hai tệp guard RGCLEAN3b/3d không đổi byte. Chi tiết SHA và so sánh khối release-1: `protection-receipt.json` trong thư mục kết quả.

## Kiểm chứng

| Kiểm tra | Kết quả | Bằng chứng trong jobs-out/ENTRYFIX1 |
|---|---|---|
| Hồi quy mới trên checkout riêng của base ghim, plain | 3 đạt / 19 lỗi, không skip | base-checkout-regression-plain.log |
| Cùng byte test trên base, preload | 3 đạt / 19 lỗi, không skip | base-checkout-regression-preload.log |
| Hồi quy mới sau sửa, plain | 22/22 đạt | regression-plain.log |
| Toàn bộ tests/entry1*.test.mjs, plain | 101/101 đạt | entry-plain.log |
| Entry + tests/d9_*.test.mjs, preload | 110/110 đạt, gồm 22 hồi quy mới | entry-preload.log |
| ESM syntax của 7 tệp JS/MJS đổi bằng node --input-type=module --check < file | Đạt | Đã kiểm trực tiếp; SHA nguồn trong source-provenance.json |
| Selector đã hoàn tất | 4727 đạt / 30 lỗi / 484 tệp / skip=24; exit 1, toàn bộ lỗi được phân loại bên dưới | test-select.log; selector-final-classification.json |
| Chọn lại sau cùng với --json, timeout 7200 | Vẫn 485/1981, full=no, không thêm/bớt test | selection-final-compare.json |

Hồi quy mới thực thi máy trạng thái thật, bảng copy và phép gán DOM lỗi tên thật, cùng callback gate ENTRY1OR thật. Ba ca đối chứng xanh trên base là refresh legacy thành công, hành vi V2 giữ nguyên và lỗi tên trùng; 19 ca đỏ gồm ba lỗi legacy, năm validator, mười lỗi server và một gate manifest. Các ca gate còn bắt mutation token, maxHits, mô tả và allowances ngoài ENTRY1OR, đồng thời chấp nhận include nội dung mới.

Lệnh chính đã chạy, đều có timeout:

```text
HPW_NO_DEPLOY=1 timeout 300 node --test --test-reporter=tap tests/entry1_fix.test.mjs
HPW_NO_DEPLOY=1 timeout 900 node --test --test-reporter=tap tests/entry1*.test.mjs
HPW_NO_DEPLOY=1 timeout 900 node --import ./tests/net/register.mjs --test --test-reporter=tap tests/entry1*.test.mjs tests/d9_*.test.mjs
HPW_NO_DEPLOY=1 timeout 7200 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 62515e60264292eb2f25796343ee10461f41ef8f --run
```

Các lượt đối chứng dùng checkout tách biệt tại `jobs-out/ENTRYFIX1/base625`, HEAD đúng base ghim; dependency được nối chỉ đọc tới dependency đã có của worktree. Test mới được chép nguyên byte vào checkout đó. Log base giữ nguyên lỗi thực tế, không đổi assertion để tạo kết quả đỏ. Sau đối chiếu cuối, đã gỡ riêng checkout này; `base-cleanup.json` ghi lại HEAD và kết quả dọn.

## Selector và phân loại đỏ

```text
TEST_SELECT_INFO base=62515e60264292eb2f25796343ee10461f41ef8f changed=9 selected=485/1981 full=no graph_ms=624 parsed=5642 reparsed=0
TEST_SELECT pass=4727 fail=30 files=484 ms=3324043 skip=24
```

Không chạy full suite; `full=no`, không cần SELECTOR_FULL_SKIPPED. 485 tệp được chọn, một tệp bị quarantine Darwin nên lượt chạy có 484 tệp. Selector chạy test hiện có theo nhóm của primer, gồm các fixture/browser headless mà bộ chọn yêu cầu; không dùng lượt này để chứng nhận GPU. Các dòng WAIT của test selector lồng nhau được giữ trong log, không tính là lý do NO-GO.

Selector trả exit 1: 27 lỗi tái hiện trên checkout base ghim; ba lỗi GBRc là va chạm cổng tạm thời, chạy riêng đạt trên cả base và candidate. Không có lỗi mới thuộc ENTRYFIX1. Đã đối chiếu đủ 17 tệp lỗi và tổng 30 ca trong `selector-final-classification.json`; chi tiết từng nhóm ở `selector-groups-final.json`.

| Nhóm đỏ | Phân loại và đối chiếu base |
|---|---|
| E10, 1 ca | Base có sẵn: hai Git input chưa khai báo của tests/actgear2.test.mjs và tests/actgear2_rods.test.mjs. base-first-reds.log tái hiện cùng finding; candidate-e10-after-stage.log xác nhận test mới đã vào index vẫn chỉ có hai finding cũ. Không phải input mới của ENTRYFIX1. |
| GBRc, 3 ca | Môi trường tạm thời: fixture cổng cố định 18270 gặp EADDRINUSE, kéo theo thiếu cell/status. Chạy riêng cùng byte test đạt 23/23 trên cả base và candidate (base-gbrc.log, candidate-gbrc-recheck.log); không gọi đây là lỗi tái hiện trên base. Không giải phóng cổng hoặc dừng tiến trình khác. |
| NX86, 4 ca | base/env macOS: thiếu prctl; base-nx86.log tái hiện 4 lỗi giống nhau. |
| I1e, 1 ca | base/env macOS: ENOENT scandir /proc; base-i1e.log tái hiện. Hai fixture của mỗi lượt đã được dọn đúng PID sau kiểm ancestry và cwd, ghi selector-i1e-owned-cleanup.json và base-i1e-owned-cleanup.json. Không signal tiến trình của job khác. |
| NX07, 2 ca; NX75, 4 ca | base/env macOS: supervisor yêu cầu Linux /proc/prctl; base-v2-reds.log tái hiện cả sáu lỗi. |
| Pages, 10 ca | Base có sẵn: ba text sink của js/nq/vase/overlay.js:52:20, :54:41, :55:41. build_pages (2), glb_parts (1), CIFIX111 (1), RGCLEAN3b/c/d/e (4), RGCLEAN3n hai site (2) tái hiện trong base-pages-reds.log và base-pages-sites.log. Không sửa file vase hoặc text checker để bỏ finding. |
| Server I1a/I1e, 2 ca | base/env macOS: I1a tạo /work/i1a-restart-XXXXXX, I1e đọc /proc/self/task/.../children; đều ENOENT. base-server-i1a.log và base-server-i1e.log tái hiện từng lỗi. |
| Server NX140, 3 ca | base/env trên Mac arm64: hai replay tối giản không đạt verified tại dòng 18/33; ca seeded-valid báo child-rss-ceiling ở resource-baseline. base-server-nx140.log tái hiện đủ ba lỗi trên base ghim, cùng Node v24.22.2/arm64; candidate có cùng assertion và mã lỗi trong selector-server-reds.log. |

`TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` là base/env theo primer, laptop CI chạy lại trên Linux; dòng nguyên văn có trong test-select.log. Cả năm nhóm root/net, V2, pages, other và server đều đã hoàn tất. Chọn lại cuối cùng vẫn cùng tập 485 tệp, không cần chạy thêm delta.

## Test oracles updated

Quyết định được viện dẫn: ENTRYFIX1 mục 1 yêu cầu khôi phục chính xác release-1 khi flag OFF; mục 3 yêu cầu bỏ pin manifest ngoài phần auth. Audit `group=entry` xác nhận cả hai nguyên nhân. Mọi tệp dưới đây nằm trong WRITE_SET:

- `tests/entry1_resume.test.mjs:19`: trước đòi legacy refresh unauthorized trả true và exchange SDK; sau đòi reject unauthorized, không đọc SDK/exchange/anonymous.
- `tests/entry1_resume.test.mjs:73`: trước cho unauthorized phục hồi và lost/terms đi callback; sau giữ success, buộc cả năm lỗi refresh dừng trước callback. Các test resumeIdentity/V2 khác giữ nguyên.
- `tests/d9_review.test.mjs:29`: trước đòi legacy unauthorized exchange cùng identity; sau đòi reject và bắt lỗi nếu legacy đọc SDK. Các kiểm D14/net, solo, account-link giữ nguyên.
- `tests/entry1_release.test.mjs:62`: trước deepEqual mọi khóa không phải auth với dispatch bd85b535; sau chỉ đối chiếu auth thuộc phạm vi task, giữ assertion token/maxHits và replay cả hai guard thật. Không repin dispatch hoặc SHA auth.

## Ngoài WRITE_SET (cần thiết)

Không có thay đổi mã/test ngoài WRITE_SET.

## Incidental

Không có fixture census/registry ngoài WRITE_SET cần sửa.

## Gói bàn giao

- `E/owner/index.html`: chú thích tiếng Việt và bảng thông báo VI/EN lấy từ code production qua Node; `messages.json` giữ kết quả đọc thật, `tom_tat.txt` có 8 dòng tiếng Việt.
- Đề bài GPU=0: không tạo ảnh giả hoặc tuyên bố kiểm GPU; gói owner chứng minh logic, không phải ảnh chụp game.
- Báo cáo docs/ENTRYFIX1_REPORT.md được đồng bộ nguyên byte sang E/ENTRYFIX1_REPORT.md và jobs-out/ENTRYFIX1/ENTRYFIX1_REPORT.md sau kiểm chứng cuối. E/ bị ignore và không được commit.
- Chỉ commit trên mac/ENTRYFIX1, không push/deploy/release; test deploy_pages dùng --dry-run và stub_wrangler, không tài khoản Cloudflare. SHA commit cuối sẽ ghi trong jobs-out/ENTRYFIX1/commit.json.

STATUS: GO

</details>

STATUS: GO
