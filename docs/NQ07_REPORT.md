# NQ07 — Lõi bảng lời tri ân

BASE: `c414b9d7c6d39c197c7f5bb4cb8213d551c26f86` (HEAD trước sửa, trùng base đã ghim; không dùng local noibo). Nhánh: `mac/NQ07`. Ngày: 2026-11-13, macOS arm64.

Hoàn thành rules thuần, store ngoại tuyến và modal DOM độc lập. Có 180 tổ hợp VI và 180 EN, dài nhất 103/107 code point; 42 seed song ngữ tự viết. Không thêm import từ module hiện hữu; NQ13 giữ quyền bật flag mặc định OFF.

## TASK và A0–A5

| Mục | Kết quả | Bằng chứng |
| --- | --- | --- |
| TASK 1 | PASS: 3 openers × 6 targets × 10 wishes, pattern, 3 chữ ký vai trò, 4 schoolNames pairs, UI labels; 42 seed độc nhất và khác mọi combo | content/nq/*.json; final.tap; scope.json |
| TASK 2 | PASS: IDs ổn định, giới hạn CHAT.MAX_CHARS; NFC; guard freeSay trước filter; whole-word tên trường, ưu tiên dài; lọc token và gốc; brand toàn câu/từ/2-gram; khôi phục cách viết; latestLines | rules.js; verdicts.json; final.tap |
| TASK 3 | PASS: quota ngày VN, giữ 200 mục, chống day/at giả, whitelist sâu, bản sao list; lỗi getter/get/set/parse chuyển memory | store.js; store.json; final.tap |
| TASK 4 | PASS: template/signature/list textContent; chỉ tạo textarea khi đủ quyền lúc open; kiểm lại quyền lúc submit; một emit/success; Esc/focus/dispose sạch, không timer | ui.js; fake-doc tests trong final.tap |
| A0 | PASS: đọc CLAUDE.md, phần KNOWLEDGE.md liên quan E10/G23/i18n; 8/8 REQUIRES trên BASE | requires.json; census-raw.txt |
| A1 | PASS: grep BASE trước mọi sửa repo; 692 hit/349 file, một quyết định mỗi hit; không đổi census/fixture/allowlist | census.txt; census-files.json |
| A2 | PASS: base đỏ đúng hành vi tên trường; final 30/30, 0 fail/skip/todo | base-red.tap; base-red-original.log; final.tap |
| A3 | PASS cho thay đổi NQ07; lỗi i18n JS kế thừa được đối chứng trên detached BASE, không phát sinh finding mới | regress.tap; base-regress.tap; base-comparison.json |
| A4 | PASS về kết quả kiểm: full=false, 370/1553 file được chọn; hoàn tất --run trên checkpoint sạch; hai lượt 2400 s trước commit chưa hoàn tất, lượt bổ sung dùng hạn ngoài 3600 s | selection.json; selector.log; selector-comparison.json; checkpoint.json |
| A5 | PASS: 29 verdict (27 thực sự gọi cả hai filter), store counters, 7/7 Provides, đúng 7 file WRITE_SET, changed JS 0 brand/i18n/source-context finding, content mới 0 finding | verdicts.json; store.json; provides.json; scope.json; source-context.json; diff-stat.txt |

## API bàn giao

`composeTemplate(templates, {o,t,w}, lang)` trả null nếu ID không biết; `listCombos` giữ thứ tự opener/target/wish trong JSON. `latestLines({entries,seed,templates,n,lang})` trả chuỗi nội dung mới nhất trước, store trước seed; mặc định n=4 và VI. Dòng free giữ ngôn ngữ người viết; dòng tpl đổi ngôn ngữ theo ID. UI thêm chữ ký qua pattern song ngữ `ui.line`.

`createBoardStore({storage,key,max,perDay,now})` giữ nguyên tên option cho NQ15/NQ20. Mặc định key=`hp3d.nq.board.v1`, max=200, perDay=5; truy cập localStorage bên trong try/catch để cả getter bị chặn cũng không ném. Blob v1 gồm `{version,entries,counter:{day,count}}`; counter độc lập retention để max nhỏ vẫn không làm mất quota. `list()` trả bản sao mới nhất trước; `post()` trả `{ok:true,persisted}` hoặc reason; day/at luôn lấy từ clock của store. Không lưu name/class/birthYear hoặc khóa lạ trong tpl.

`createBoardUI({doc,L,templates,seed,store,canFreeSay,emit,now})` nhận L(pair, values), không import contract.js. L nhận cặp VI/EN, UI cũng thay placeholder còn lại. API `{open,close,dispose,isOpen}`, isOpen là hàm. Seed/store được tiêm sẵn; UI không fetch. Default emit dùng window của doc (hoặc global window), CustomEvent `hp3d:nq`; detail chính xác `{type:'board_post',kind,sig}`, không kèm nội dung. Ui now chỉ là input metadata; store tự xác định timestamp chuẩn.

## Commands và exits

`dl` bên dưới là `node "$E/deadline.mjs"`; E=`/Users/macstudio/hp-world-work/jobs-out/NQ07`. Helper chỉ signal child đã xác minh PID cha và cwd thuộc job khi hết hạn. Các lượt sau dùng TMPDIR=`$E/tmp`; không cài dependency. Các file TAP có thêm `--test-reporter=tap` để output ổn định.

| Lệnh | Exit | Kết quả |
| --- | --- | --- |
| dl 120 node "$E/preflight.mjs" | 0 | 8/8 requires; census trước sửa |
| dl 30 node "$E/census-decisions.mjs" | 0 | 692 quyết định |
| dl 300 node --test --test-reporter=tap --test-concurrency=1 tests/nq/nq07_board.test.mjs trên BASE, chỉ chép test mới | 1 (expected) | 1 fail đầu tiên; 29 skip vì implementation absent |
| cùng lệnh trên candidate | 0 | 30 pass; 0 fail/skip/todo |
| dl 1200 node --test --test-reporter=tap --test-concurrency=1 tests/v2/g23_client.test.mjs tests/v2/g23_places.test.mjs tests/rel1_worker_imports.test.mjs tests/a11_lm_budget.test.mjs tests/i18n/nx131_js_scan.test.mjs tests/e10_hermetic_census.test.mjs tests/nx225_hermetic_census.test.mjs tests/asset1_brand_grep.test.mjs | 1 candidate; 1 BASE | cả hai 63 pass/1 fail/0 skip/todo; cùng assertion NX131 inventory |
| dl 300 node tools/check_i18n_content.mjs --ci | 0 candidate; 0 BASE | Content VI/EN: ci; 317 files; 167 findings; OK; finding rows cũ giống nhau |
| dl 300 node tools/check_i18n_js.mjs --ci | 1 candidate; 1 BASE | 9.283 finding rows giống nhau; owner files 922 so với 919 vì thêm 3 module sạch |
| dl 300 node tools/ci_brand_grep.mjs | 0 | gate toàn JS đạt; 0 hit riêng 3 JS mới |
| dl 180 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base c414b9d7c6d39c197c7f5bb4cb8213d551c26f86 --json --no-cache | 0 | full=false; 370/1553 |
| A4 attempt 1: cùng --run --no-cache | 1; interrupted/incomplete | nhóm server chưa xong gần hạn 2400 s; không dùng aggregate này để nghiệm thu; selector-attempt1.log, attempt1.json, attempt1-cleanup.json |
| A4 attempt 2: dl 2400 cùng --run --no-cache | 1; interrupted/incomplete | phát hiện các harness cần nguồn đã commit; giữ selector-attempt2.log, attempt2.json, attempt2-cleanup.json |
| Lượt bổ sung: dl 3600 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base c414b9d7c6d39c197c7f5bb4cb8213d551c26f86 --run --no-cache | 1 | checkpoint sạch; dòng literal dưới; failure cuối đều đã đối chứng; không đổi ngưỡng test/concurrency |
| dl 120 node "$E/audit.mjs" | 0 | assertions A5; 29 verdict; 9 counter rows; 7 Provides |
| dl 60 node "$E/compare-base.mjs" | 0 | failure A3/finding rows giống BASE |
| các lệnh đối chứng selector trong selector-comparison.json | như log từng lượt | đúng mode register/plain của selector; không full suite |
| git diff --check "$BASE"; git diff --stat "$BASE"; git ls-files --others --exclude-standard | 0 | đúng WRITE_SET; không có file ngoài scope |

Base-red duy nhất: `school name blocked: ["school","flag"]`. Không dùng lỗi thiếu module làm regression.

Literal TEST_SELECT:

```text
TEST_SELECT pass=3520 fail=25 files=370 ms=3217491 skip=16
```

Hai lượt trước commit được giữ nguyên trong `selector-attempt1.log` và `selector-attempt2.log`, gồm aggregate của các lượt **chưa hoàn tất**. Lượt đầu gần giới hạn 40 phút khi còn nhiều test server. Lượt hai phát hiện yêu cầu snapshot sạch: `server/bots/v2_scen_social.mjs:21` liệt kê file trong index rồi đọc blob HEAD nên hai JSON mới chưa có blob HEAD; `server/test/nx112_u18_cohort.test.js:32` từ chối diff trong content. Không sửa các harness này. Chỉ dừng cây tiến trình của nhóm server do lệnh NQ07 khởi tạo, có kiểm ancestry/cwd trước từng signal.

Đã tạo checkpoint `43a10c26d99a0b6db4a683fd2ebf2ef7a20e6ac3` trên nhánh mac/NQ07 sau hai lượt selector trước commit. Lượt bổ sung chạy lại nguyên 370 file trên cây sạch, cùng flags/concurrency/threshold, hạn ngoài 3600 s để đủ thời gian chạy các ca server thật; dọn sớm fixture I1e đã báo lỗi môi trường, không bỏ test hoặc sửa assertion. Đây là khác biệt hạn ngoài so với lệnh A4 2400 s trong đề; cả hai lượt theo hạn gốc được giữ trong bằng chứng. Báo cáo được amend sau lượt cuối; sáu file triển khai/nội dung/test giữ nguyên SHA-256 theo `checkpoint.json`.

## Các failure kế thừa / môi trường

Theo MAC TEST RULE, các ca dưới đây giữ nguyên failure trên BASE trên cùng Mac; chúng được ghi là base/env và không làm thay đổi verdict của deliverable NQ07. Không sửa test, baseline, fixture hoặc module của owner khác để làm xanh.

| File | Ca lỗi | Phân loại | Nguyên nhân đối chứng | Bằng chứng |
| --- | --- | --- | --- | --- |
| `server/test/i1a_economy.test.js` | 1 | base/env | Đường dẫn Linux /work/i1a-restart không tồn tại trên Mac; cùng ENOENT mkdtemp | `base-selector-i1a.tap` |
| `server/test/i1e_internal.test.js` | 1 | base/env | Không có /proc/self/task/<pid>/children trên Mac; cùng ENOENT | `base-selector-i1e-server.tap` |
| `server/test/nx140_gateway_seq_fuzz.test.js` | 3 | base/env | Mac resource-baseline báo child-rss-ceiling; hai ca minimizedReplay.verified cũng false trên BASE | `base-selector-nx140.tap` |
| `tests/i18n/nx131_js_scan.test.mjs` | 1 | base/env | Cùng false !== true ở inventory baseline; 9.283 finding rows cũ, module mới 0 finding | `base-regress.tap` |
| `tests/nx86_mackit_negative_fixture.test.mjs` | 4 | base/env | macOS không có prctl; Python supervisor báo dlsym symbol not found | `base-selector-root.tap` |
| `tests/pages/build_pages.test.mjs` | 2 | base/env | Source-context errors cũ của plan HEAD; dry-run deploy dùng stub và cùng refusal | `base-selector-pages.tap` |
| `tests/pages/glb_parts.test.mjs` | 1 | base/env | Cùng source-context errors cũ khi lập kế hoạch HEAD | `base-selector-pages.tap` |
| `tests/pages/nx83_release_fixture_lifetime.test.mjs` | 3 | base/env | Cùng barrier/input-helper lifetime và assertion interruption trên Mac | `base-selector-pages.tap` |
| `tests/v2/g16a_ingestion.test.mjs` | 1 | base/env | Artifact content/v2/so16/art.json cũ không khớp generator trên BASE | `base-selector-v2.tap` |
| `tests/v2/i1e_activation.test.mjs` | 1 | base/env | ENOENT scandir /proc trên macOS; cùng lỗi trước cleanup fixture riêng | `base-selector-v2.tap` |
| `tests/v2/nx07_migration_scope.test.mjs` | 2 | base/env | Hai target dùng NX75 supervisor, cùng unsupported platform darwin vì thiếu Linux /proc/prctl | `base-selector-v2-more.tap` |
| `tests/v2/nx46_so_release_metadata.test.mjs` | 1 | base/env | Cùng artifact so16 không khớp generator trên BASE | `base-selector-v2-more.tap` |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 4 | base/env | Supervisor yêu cầu Linux /proc/prctl; cùng timeout chờ cancellation và unsupported darwin | `base-selector-nx75.tap` |

Các lệnh đối chứng BASE đã chạy (dl là helper có timeout; marker UI/GPU không được bật):

| Cwd | Command | Exit | Evidence |
| --- | --- | --- | --- |
| `$E/base` | `dl 300 node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/nx86_mackit_negative_fixture.test.mjs` | 1 | `base-selector-root.tap` |
| `$E/base` | `dl 600 node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/v2/g16a_ingestion.test.mjs tests/v2/i1e_activation.test.mjs` | 1 | `base-selector-v2.tap` |
| `$E/base` | `dl 600 node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/v2/nx07_migration_scope.test.mjs tests/v2/nx46_so_release_metadata.test.mjs` | 1 | `base-selector-v2-more.tap` |
| `$E/base` | `dl 600 node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 1 | `base-selector-nx75.tap` |
| `$E/base` | `dl 900 node --test --test-reporter=tap tests/pages/build_pages.test.mjs tests/pages/glb_parts.test.mjs tests/pages/nx83_release_fixture_lifetime.test.mjs` | 1 | `base-selector-pages.tap` |
| `$E/base/server` | `dl 300 node --test --test-reporter=tap --test-concurrency=1 test/i1a_economy.test.js` | 1 | `base-selector-i1a.tap` |
| `$E/base/server` | `dl 300 node --test --test-reporter=tap --test-concurrency=1 test/i1e_internal.test.js` | 1 | `base-selector-i1e-server.tap` |
| `$E/base/server` | `dl 600 node --test --test-reporter=tap --test-concurrency=1 test/nx111_social.test.js` | 0 | `base-selector-nx111.tap` |
| `$E/base/server` | `dl 600 node --test --test-reporter=tap --test-concurrency=1 test/nx140_gateway_seq_fuzz.test.js` | 1 | `base-selector-nx140.tap` |

NX131 A3: assertion `actual js inventory is byte deterministic, complete per-owner, and covered by version:1 baseline` cùng false !== true trên hai cây. CLI JS có finding rows hoàn toàn giống nhau; ba module NQ07 riêng lẻ 0 finding.

I1e dùng /proc trong census timer nên để fixture chờ trên Mac. Chỉ dọn PID fixture do các lượt NQ07 tạo ra sau khi kiểm chuỗi cha tới deadline wrapper đã khởi tạo và cwd của job, ghi `process-audit.json`, `fixture-cleanup.json`, `fixture-cleanup-attempt2.json`, `fixture-cleanup-attempt3.json`. Việc dừng nhóm server của hai lượt trước có hồ sơ riêng `attempt1-cleanup.json` và `attempt2-cleanup.json` (mỗi lượt hai PID, kiểm trước SIGSTOP/SIGKILL). Không signal theo tên, port hoặc base SHA, không đụng tiến trình job khác. Giữ nguyên lỗi I1e trong log; không coi cleanup là test pass.

## Verdict table

Dữ liệu đầy đủ (text chuẩn hóa và toàn bộ hai kết quả filter) nằm ở `$E/verdicts.json`. Dấu — là gate từ chối trước filter. Những chuỗi dài lặp được ghi gọn bằng số lượng ký tự ở cột input; JSON giữ input chính xác.

| Case | Input | Tokenised | Token filter | Original filter | Verdict |
| --- | --- | --- | --- | --- | --- |
| school | Em cảm ơn thầy cô trường Ngô Quyền | Em cảm ơn thầy cô NQSCHOOL | pass | block [school, flag] | accept |
| full-school | Em cảm ơn thầy cô trường THPT Ngô Quyền | Em cảm ơn thầy cô NQSCHOOL | pass | block [school, flag] | accept |
| abbreviated-school | Em cảm ơn thầy cô THPT Ngô Quyền | Em cảm ơn thầy cô NQSCHOOL | pass | block [school, flag] | accept |
| landmark | Em cảm ơn thầy cô Ngô Quyền | Em cảm ơn thầy cô NQSCHOOL | pass | pass | accept |
| lowercase | em cảm ơn thầy cô trường ngô quyền | em cảm ơn thầy cô NQSCHOOL | pass | pass | accept |
| unaccented | Em cam on thay co truong ngo quyen | Em cam on thay co NQSCHOOL | pass | pass | accept |
| uppercase | Em cảm ơn thầy cô TRƯỜNG THPT NGÔ QUYỀN | Em cảm ơn thầy cô NQSCHOOL | pass | block [school, flag] | accept |
| english | Thank you Ngô Quyền High School | Thank you NQSCHOOL | pass | pass | accept |
| english-unaccented | Thank you Ngo Quyen High School | Thank you NQSCHOOL | pass | pass | accept |
| punctuation | Cảm ơn (trường Ngô Quyền). | Cảm ơn (NQSCHOOL). | pass | block [school, flag] | accept |
| two-names | Cảm ơn trường THPT Ngô Quyền và Ngô Quyền. | Cảm ơn NQSCHOOL và NQSCHOOL. | pass [caps] | block [school, flag] | accept |
| nfd | Em cảm ơn thầy cô trường Ngô Quyền | Em cảm ơn thầy cô NQSCHOOL | pass | block [school, flag] | accept |
| normalisation |   Em   cảm ơn thầy cô trường Ngô Quyền   |   Em   cảm ơn thầy cô NQSCHOOL   | pass | block [school, flag] | accept |
| generic-vi | Cảm ơn thầy cô đã luôn kiên nhẫn. | Cảm ơn thầy cô đã luôn kiên nhẫn. | pass | pass | accept |
| generic-en | Thank you for your patient guidance. | Thank you for your patient guidance. | pass | pass | accept |
| phone | Gọi em 0912 345 678 nhé | Gọi em 0912 345 678 nhé | block [phone] | block [phone] | reject: phone |
| address | Nhà em ở số 12 Ngô Quyền | Nhà em ở số 12 NQSCHOOL | block [address, flag] | block [address, flag] | reject: address, flag |
| address-full | Nhà em ở số 12 trường Ngô Quyền | Nhà em ở số 12 NQSCHOOL | block [address, flag] | block [address, school, flag] | reject: address, flag, school |
| url | xem tại abc.com nhé | xem tại abc.com nhé | block [url] | block [url] | reject: url |
| other-school | Em học trường Trần Phú | Em học trường Trần Phú | block [school, flag] | block [school, flag] | reject: school, flag |
| two-schools | Em học trường Trần Phú, cảm ơn Ngô Quyền | Em học trường Trần Phú, cảm ơn NQSCHOOL | block [school, flag] | block [school, flag] | reject: school, flag |
| phone-and-school | Cảm ơn Ngô Quyền, gọi 0912 345 678 | Cảm ơn NQSCHOOL, gọi 0912 345 678 | block [phone] | block [phone] | reject: phone |
| brand-word | Thank you VIETTEL | Thank you VIETTEL | pass | pass | reject: brand |
| brand-two-words | Thank you TH TRUE | Thank you TH TRUE | pass | pass | reject: brand |
| school-suffix | Em học trường Ngô Quyềna | Em học trường Ngô Quyềna | block [school, flag] | block [school, flag] | reject: school, flag |
| empty | (empty) |  | block [empty] | block [empty] | reject: empty |
| length-140 | a × 140 | aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa | pass [flood] | pass [flood] | accept |
| sentinel | Thank you NQSCHOOL | — | not called | not called | reject: token |
| length-141 | a × 141 | — | not called | not called | reject: too_long |

## Store counter table

| Step | UTC timestamp | Result | countToday | list size |
| --- | --- | --- | --- | --- |
| same-day-1 | 2026-11-12T16:59:59.999Z | ok; persisted=true | 1 | 1 |
| same-day-2 | 2026-11-12T16:59:59.999Z | ok; persisted=true | 2 | 2 |
| same-day-3 | 2026-11-12T16:59:59.999Z | ok; persisted=true | 3 | 3 |
| same-day-4 | 2026-11-12T16:59:59.999Z | ok; persisted=true | 4 | 4 |
| same-day-5 | 2026-11-12T16:59:59.999Z | ok; persisted=true | 5 | 5 |
| same-day-6 | 2026-11-12T16:59:59.999Z | daily | 5 | 5 |
| midnight-before-post | 2026-11-12T17:00:00.000Z | read | 0 | 5 |
| next-day | 2026-11-12T17:00:00.000Z | ok; persisted=true | 1 | 6 |
| reload | 2026-11-12T17:00:00.000Z | read | 1 | 6 |

Retention: post 201 giữ 200; oldest=retention-1, newest=retention-200; quota counter vẫn 201. Throwing storage: ok=true, persisted=false, list/count=1. Privacy: outer keys `at, day, id, kind, sig, tpl`, tpl keys `o, t, w`; không tồn tại name/class/birthYear trong blob. Ca max=1/perDay=5 qua reload vẫn chặn mục thứ sáu. Mốc chuyển ngày là 17:00:00.000 UTC = 00:00 UTC+7.

## Census và source contracts

`$E/census.txt` ghi một quyết định cho từng 692 grep hit trên BASE. Các census thực sự bao gồm file mới: E10/NX225 tests/**/*.mjs (repo-relative, không pinned Git/host/box path), lexer asset1 toàn js, brand grep toàn js, i18n JS/content, audio-event literals, icon/sensitive-site/import-isolation/shader walkers. NQ07 không tạo icon/audio/shader/route/asset/legacy-owner import; các walker theo owner/fixture hoặc AST giữ nguyên. E10, NX225, asset1 đều qua A3; không có incidental edit. Route nx102/nx167: N/A.

REQUIRES: git show BASE:path, RegExp m:

| Path:line | Regex | Result |
| --- | --- | --- |
| `js/shared/textfilter.js:1730` | `export function filterChat\(` | PASS |
| `js/shared/textfilter.js:1683` | `if \(schoolHit\(wds\)\) add\('school', 'blockflag', 'school'\)` | PASS |
| `js/shared/constants.js:108` | `MAX_CHARS: 140,` | PASS |
| `js/brands.js:175` | `export const isBrand\b` | PASS |
| `js/brands.js:159` | `export const brandWatchHit\b` | PASS |
| `js/shared/v2/clock.js:22` | `export const vnDay\b` | PASS |
| `tools/ci_brand_grep.mjs:183` | `export function scanBrandText\b` | PASS |
| `tools/check_i18n_js.mjs:486` | `export function scanJsLiterals\b` | PASS |

Provides: mỗi regex m và hành vi đều được test trong 30 ca NQ07:

| Path | Regex | Result |
| --- | --- | --- |
| `js/nq/board/rules.js` | `export function checkBoardText\(` | PASS; nq07_board.test.mjs |
| `js/nq/board/rules.js` | `export function composeTemplate\(` | PASS; nq07_board.test.mjs |
| `js/nq/board/rules.js` | `export function listCombos\(` | PASS; nq07_board.test.mjs |
| `js/nq/board/rules.js` | `export function latestLines\(` | PASS; nq07_board.test.mjs |
| `js/nq/board/store.js` | `export function createBoardStore\(` | PASS; nq07_board.test.mjs |
| `js/nq/board/ui.js` | `export function createBoardUI\(` | PASS; nq07_board.test.mjs |
| `content/nq/board_templates.json` | `"schoolNames"` | PASS; nq07_board.test.mjs |

Diff stat:

```text
content/nq/board_seed.json      |  44 ++++
 content/nq/board_templates.json |  65 ++++++
 docs/NQ07_REPORT.md             | 212 ++++++++++++++++++
 js/nq/board/rules.js            | 113 ++++++++++
 js/nq/board/store.js            |  93 ++++++++
 js/nq/board/ui.js               | 145 +++++++++++++
 tests/nq/nq07_board.test.mjs    | 463 ++++++++++++++++++++++++++++++++++++++++
 7 files changed, 1135 insertions(+)
```

## Gaps và phạm vi nghiệm thu

Hai tài liệu tham chiếu `/Users/macstudio/hp-world-work/jobs-out/NQ2011/DESIGN_1211.md` và `SCOUT_sys.md` không tồn tại ở đường dẫn được cấp; không có MAC_ATTACH. Không tìm thấy bản sao theo tên trong worktree. Đã hỏi đường dẫn qua kênh bất đồng bộ và tiếp tục theo toàn bộ contract cụ thể trong đề NQ07. `inputs.json` ghi rõ tình trạng; không suy đoán đã đọc tài liệu thiếu.

Không thay world/3D; GPU/browser, diag, waterbfs, tour: N/A theo phạm vi task. Modal mới được kiểm bằng fake-doc; không tuyên bố đã nghiệm thu hình ảnh hoặc owner approval. Flag/boot/wiring NQ13, render NQ02/NQ11 và sync NQ15 thuộc các gói khác. Không push, deploy, release, restart server triển khai, cài dependency hoặc gọi paid API; không dùng child agent; không đọc auth home/credentials. Chỉ commit WRITE_SET trên nhánh hiện tại. Detached BASE được gỡ sau đối chứng. Self-review cuối: `$E/self_review.md`.

## NQ07 (2026-11-13)

- Bảng tri ân cần giữ nguyên danh tính địa danh được vinh danh nhưng không được tạo ngoại lệ rộng cho thông tin riêng tư: thay đúng whole-word variant dài nhất bằng token riêng, chạy filter trên cả hai văn bản, chỉ miễn school/flag của bản gốc; kiểm địa chỉ/phone/url/trường khác trước khi nhận.
- Ánh xạ offset khi fold NFD giúp khôi phục đúng cách người dùng viết tên trường; kiểm sentinel đầu vào và số token đầu ra tránh trộn tên khi filter chuẩn hóa. Ký tự đếm theo code point sau NFC; đầu ra giữ chuẩn hóa của filter.
- LocalStorage getter cũng có thể ném; bảo vệ cả lúc lấy storage, get, parse và set. Counter ngày VN phải độc lập retention; lưu bản sao whitelist sâu để không giữ dữ liệu định danh không cần thiết.
- Modal kiểm quyền lại tại submit; không tạo textarea khi chưa đủ quyền ở open. Dùng cặp nội dung VI/EN qua L được tiêm, textContent và một đường submit/emit; dọn listener khi close/dispose, không cần timer.
- Mac thiếu /proc/prctl có thể làm test Linux báo lỗi và giữ fixture chạy; ghi base/env bằng đối chứng cùng assertion, chỉ dọn PID do lượt này sinh ra sau kiểm ancestry/cwd, giữ literal TEST_SELECT và lỗi thô. Bài học append-ready; KNOWLEDGE.md giữ read-only theo task.
- Harness định danh nguồn bằng index/HEAD có thể từ chối content mới chưa commit: giữ log selector trước commit, tạo checkpoint riêng trên nhánh của job, kiểm toàn bộ lựa chọn trên cây sạch rồi amend riêng báo cáo; đối chiếu hash các file code/content/test để chứng minh không thay triển khai sau kiểm. Không sửa harness của owner khác để vượt guard này.

STATUS: GO
