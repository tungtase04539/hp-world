# RG3 — độ chính xác của gate phát hành

Kết quả: mã và regression mới đạt hợp đồng RG3, nhưng A4 không đạt vì hai assertion REL2 hiện hữu yêu cầu hành vi ngược với grammar path mới. Hai test đó ngoài WRITE_SET và được giữ nguyên. Không chấp nhận GO khi còn xung đột này.

Base: `11122f1d4be9bf832e9c150bca0ff5c97d86fc29`; nhánh: `mac/RG3`; Node v24.22.2, macOS arm64. Bằng chứng: `/Users/macstudio/hp-world-work/jobs-out/RG3`.

## Hai quy tắc đã triển khai

1. Quyết định theo cạnh esbuild `(spec, kind)`: chỉ bỏ qua khi `isBuiltin(spec)` của `node:module` là true và `kind` thuộc đúng `{require-call, dynamic-import}`. Tính điều kiện từ cạnh trước lookup; mapping importmap khớp chính xác hoặc prefix vẫn ưu tiên và vẫn phải có đích trong release. Static import, re-export, `require.resolve`, `new URL` và bare package không phải builtin giữ các từ chối cũ. `checkRefs` thêm `nodeOnly: [{from, spec, kind}]`, sort và dedupe; plan, build summary, receipt summary và CLI JSON đều công khai trường này.
2. `isPathData(t)` chỉ nhận toàn chuỗi bắt đầu `M`/`m`, sau khoảng trắng ASCII/dấu phẩy tùy chọn phải có số. Token chỉ là `MLHVCSQTAZmlhvcsqtaz` và số thập phân `[-+]?(\d+\.?\d*|\.\d+)`, không exponent. Token cách bằng khoảng trắng/dấu phẩy; số có thể sát chữ lệnh hoặc dấu `+`/`-`. Mỗi lệnh trừ `Z`/`z` phải có ít nhất một số ngay sau các separator; tổng ít nhất bốn số. Chữ/ký tự khác, gồm `e`, `E`, `&`, non-ASCII và `${`, làm kết quả false. Hai helper quét chữ gọi phép kiểm sau `normSign`, trước các filter cũ. `pathDataSkipped: {file: n}` đếm occurrence còn được ship, một lần cho mỗi literal, trong plan và summary.

Shipped-filter, skip template `${`, số lượng chữ, chính sách dấu/biển, known/fresh, source context, checkContent, provenance, manifest và brand scan được kiểm byte-unchanged ngoài các hunk được giao. Các path vẫn đi qua brand scan trước bộ quét literal.

## A0–A2: điều kiện, census và regression

- `requires.json`: 10/10 điều kiện trên Git blob BASE đạt; test RG3 và export `isPathData` chưa tồn tại trên BASE. Đã đọc CLAUDE.md và phần build/sign gate liên quan trong KNOWLEDGE.md; không có docs/CZP2_REPORT.md, docs/TXP2c_REPORT.md.
- `census.txt`, `census-review.json`: không có deepEqual toàn return checkRefs. `tests/pages/nx165_publication_recovery.test.mjs:291` so toàn summary của stdout và receipt từ cùng builder nên tương thích. So hash receipt lịch sử có điều kiện `NX224_COMPARE_TOOLS` tại nx224:224 không được bật trong các lệnh nghiệm thu; hai trường summary mới có chủ đích làm đổi hash receipt lịch sử.
- `bare_edges.json`: BASE chọn 1.029 tệp .js/.html, tìm 262 cạnh bare; đúng ba cạnh builtin, tất cả thuộc hai kind được phép.
- FIRST trên BASE, builder chưa sửa: `base-red.tap`, exit 1, 0 đạt/1 hỏng/0 skip; lỗi chính xác là assertion `RG3 builtin edge refused` với fs/path/node:worker_threads. Không có SyntaxError hoặc lỗi thiếu export.
- `green-1.tap`: 18 đạt/0 hỏng/0 skip; exit 0. Ba lượt plain và một lượt preload. Test đầu tệp tự nạp register; mọi import repo sau đó là dynamic.
- `green-2.tap`: 18 đạt/0 hỏng/0 skip; exit 0. Ba lượt plain và một lượt preload. Test đầu tệp tự nạp register; mọi import repo sau đó là dynamic.
- `green-3.tap`: 18 đạt/0 hỏng/0 skip; exit 0. Ba lượt plain và một lượt preload. Test đầu tệp tự nạp register; mọi import repo sau đó là dynamic.
- `green-preload.tap`: 18 đạt/0 hỏng/0 skip; exit 0. Ba lượt plain và một lượt preload. Test đầu tệp tự nạp register; mọi import repo sau đó là dynamic.
- GREEN mới gồm dữ liệu thật basis/worker/musician, builtin subpaths, HTML module/attribute, importmap ưu tiên, audit module không reachable, sort/dedupe, grammar nguyên chuỗi, shipped-filter và summary/receipt trên Git repo tạm.
- RED vẫn bị từ chối: static fs/node:fs, re-export path, require.resolve(fs), import/require ws, three thiếu importmap và new URL(fs); chuỗi thừa chữ, exponent, lệnh thiếu số, dưới bốn số và suffix lấy động từ BRAND_WATCH đều không là path và còn fresh qua drawSign. Test SDK/ws hiện hữu giữ nguyên và đạt trong A4.

## A3: đối chiếu release plan

Worktree detached = BASE + cherry-pick `04c773c7a`, `05707065c` + commit FLAG ngày cố định. Không conflict. FLAG: `c9168b20f7b545f6c73e495b9dea9a6fb9703921`, author/committer date `2026-11-13T00:00:00Z`. Hai builder cùng đọc FLAG, ngày plan cố định như vậy.

| Lớp lỗi bị loại | Tệp | Số dòng lỗi |
| --- | --- | ---: |
| Builtin dynamic-import | js/gfx/kits/worker.js | 1 |
| Builtin require-call fs/path | lib/jsm/libs/basis/basis_transcoder.js | 2 |
| 24 literal path mới bị hiểu nhầm là chữ biển | js/jobs4/service/musician.js | 1 |

`plan_compare.json`: 838 → 834 lỗi; ADDED=0, REMOVED=4; mọi lỗi khác byte-identical và giữ thứ tự: true. Không dùng toàn bộ release plan còn đỏ làm chứng nhận release.

### nodeOnly

| from | spec | kind | Guard gốc |
| --- | --- | --- | --- |
| js/gfx/kits/worker.js | `node:worker_threads` | dynamic-import | js/gfx/kits/worker.js:82, globalThis.process?.versions?.node |
| lib/jsm/libs/basis/basis_transcoder.js | `fs` | require-call | lib/jsm/libs/basis/basis_transcoder.js:9, ENVIRONMENT_IS_NODE |
| lib/jsm/libs/basis/basis_transcoder.js | `path` | require-call | lib/jsm/libs/basis/basis_transcoder.js:9, ENVIRONMENT_IS_NODE |

Không có entry ngoài ba cạnh dự kiến. Chi tiết: nodeonly.json và nodeonly-guards.json.

### pathDataSkipped

| Tệp | Occurrence path được đếm | Từng được helper cũ trả về |
| --- | ---: | ---: |
| js/act3d/board-hud.js | 5 | 0 |
| js/act3d/chess-set-data.js | 1 | 1 |
| js/club_badge.js | 6 | 0 |
| js/hobby/kite_hud.js | 2 | 0 |
| js/hobby/kite_install.js | 2 | 0 |
| js/jobs4/port/ship_shift.js | 10 | 0 |
| js/jobs4/service/musician.js | 25 | 24 |
| js/life.js | 1 | 0 |
| js/tour/art.js | 7 | 0 |
| js/ui/hud-pc.js | 3 | 0 |
| js/ui3/board-directory.js | 2 | 0 |

Tổng 64 path; 25 từng xuất hiện trong helper cũ = 24 musician + 1 chess-set-data. Path chess đã có source-context/scoped relief nên không có thêm dòng lỗi plan bị loại. Musician có 25 path đúng grammar, helper cũ trả 24, helper mới trả 0. `pathdata_skipped.json` chứa mọi occurrence (file, string), toàn bộ 25 literal mới bị skip và counts từng tệp; tất cả chữ trong chúng thuộc tập lệnh được giao.

## A4: nghiệm thu mở rộng — FAIL

Candidate: 296 đạt/6 hỏng/0 skip; BASE: 298 đạt/4 hỏng/0 skip; cùng 302 test, exit 1 ở cả hai.

Hai lỗi mới, xác nhận riêng bằng `base-rel2-conflict.tap` (2/0/0, exit 0) và `candidate-rel2-conflict.tap` (0/2/0, exit 1):

- REL2 R2: only exact non-sign literals in js/act3d/chess-set-data.js are allowed
- REL2 scoped sign exceptions never allow the same literal in another file

Assertion thứ nhất đếm path SVG qua signLikeLiterals và đòi 1, trong khi hợp đồng RG3 bắt buộc trả 0. Assertion thứ hai đòi cùng path được báo fresh khi chuyển sang js/x.js, trong khi RG3 miễn path đúng grammar ở mọi tệp. Không thể thỏa hai assertion này cùng hợp đồng mới bằng thay đổi gate trong WRITE_SET; không sửa test, manifest hoặc allowlist để che xung đột.

Bốn lỗi chung: hai assertion release/preview trong build_pages.test.mjs, một assertion oversize release trong glb_parts.test.mjs còn các từ chối kế thừa; và g1_clock chạy plain thiếu package three (base/env). Phần diagnostic release thay đổi đúng bốn lỗi RG3 đã được plan_compare chứng minh; các lỗi còn lại không bị sửa. Hai tệp yêu cầu không tồn tại: tests/pages/czp2_release_refs.test.mjs và tests/pages/txp2c_modules.test.mjs; được liệt kê, không tạo.

Brand gate và --json đều exit 0. brand.json byte-identical với BASE: true, 89074 byte, SHA-256 `0f9d5cf1afa8f699c2e15cd2b5a201217ea9baf159c0075a32bf4caf5b03da06`; 0 hit, 0 stale.

## A5: regression selector

Selector qua MAC_ATTACH, pinned base; 94/1694 tệp, full=false. Không chạy full suite.

```text
TEST_SELECT pass=1255 fail=27 files=94 ms=1829173 skip=10
```

Lệnh chọn và chạy:

```sh
dl 180 node "$MAC_ATTACH_DIR/box-attach/primer/test_select.mjs" --base 11122f1d4be9bf832e9c150bca0ff5c97d86fc29 --json --no-cache
dl 2700 node "$MAC_ATTACH_DIR/box-attach/primer/test_select.mjs" --base 11122f1d4be9bf832e9c150bca0ff5c97d86fc29 --run --no-cache
```

Kết quả thật: 1255 đạt/27 hỏng/10 skip, 94 tệp. 27 lỗi gồm 23 kế thừa đã đối chiếu BASE, 2 timeout GPU lease đã được đối chứng và chạy lại xanh 2/0/0 ở cả hai cây, 2 xung đột REL2 mới. Không coi lỗi base/env là lý do riêng để NO-GO.

| Tệp selector đỏ | Số ca | Phân loại | Chứng cứ BASE / đối chứng |
| --- | ---: | --- | --- |
| tests/cityx_traffic_data.test.mjs | 2 | base/env | base-selected-root-failures.tap: Float32 strict equality: same 26.710436557693374 vs 26.71043655769337 |
| tests/fix2fu_watchdog.test.mjs | 3 | base/env | base-watchdog.tap; owned-fixture-cleanup.jsonl: Same three /proc ENOENT failures; baseline deadline 124 and owned-fixture cleanup recorded |
| tests/nx78_cityx_fixture_isolation.test.mjs | 1 | base/env | base-selected-root-failures.tap: Missing /usr/bin/prlimit |
| tests/nx86_mackit_negative_fixture.test.mjs | 4 | base/env | base-selected-root-failures.tap: Same Linux supervisor failures on macOS |
| tests/pages/build_pages.test.mjs | 2 | base/inherited | a4-base.tap; a4_compare.json; plan_compare.json: Same two release assertions remain red; expected four RG3 refusal removals only |
| tests/pages/glb_parts.test.mjs | 1 | base/inherited | a4-base.tap; a4_compare.json; plan_compare.json: Same oversize-release assertion remains red from existing release refusals |
| tests/pages/nx83_release_fixture_lifetime.test.mjs | 3 | base/env | base-selected-nx83.tap: Same three barrier/lifetime assertions on baseline; issues arrays match |
| tests/pages/rel2_release_blockers.test.mjs | 2 | RG3_CONFLICT | base-rel2-conflict.tap; candidate-rel2-conflict.tap: BASE 2/0/0; candidate 0/2/0; assertions require path data to remain sign-like |
| tests/v2/fixtures/nxjc/rendered.test.mjs | 2 | ENV_TRANSIENT_RESOLVED | candidate-selected-browser-rerun.tap; base-selected-browser.tap: Initial GPU lease timeout; candidate isolated 2/0/0 and baseline 2/0/0 with headless gpulock/Metal |
| tests/v2/i1e_activation.test.mjs | 1 | base/env | base-i1e-smoke.tap; owned-fixture-cleanup.jsonl: Same /proc ENOENT; owned detached child cleanup performed before test parent exited |
| tests/v2/nx07_migration_scope.test.mjs | 2 | base/env | base-selected-v2-failures-aligned.tap: Linux /proc/prctl supervisor unsupported on darwin |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | 4 | base/env | base-selected-v2-failures-aligned.tap: Same startup-hold and Linux supervisor failures |

BASE replay tái sử dụng dependency đang có của candidate qua symlink server/node_modules và tools/qa/node_modules trong worktree tạm, không cài/copy package. Lượt NX07 đầu thiếu package ở worktree tạm được giữ làm dữ liệu chẩn đoán; lượt aligned cho đúng sáu lỗi NX07/NX75 như selector. NX83 có cùng ba tên ca đỏ và cùng issues arrays. Các assertion release chung giữ các lỗi cũ ngoài đúng bốn từ chối RG3 đã loại.

Selector có chọn kiểm browser/headless hiện hữu (E9 và NXJc/NXJcc); chạy theo MAC RULES, qua gpulock/Metal khi test yêu cầu. Không suy số liệu GPU từ các kiểm Node. Watchdog Linux thiếu /proc tái hiện trên BASE; fixture bị kẹt đã được dọn theo PID sau kiểm ancestry/cwd, bằng chứng owned-fixture-cleanup.jsonl. Lượt base-watchdog riêng chạm timeout 124; trạng thái cleanup chi tiết bên dưới.

## A6: phạm vi, kiểm tĩnh và commands/exits

WRITE_SET đúng ba tệp: tools/build_pages.mjs, tests/pages/rg3_gate_precision.test.mjs, docs/RG3_REPORT.md. `scope.json`: scopePass=true; import/classifySourceText wiring, signFindings/checkContent, PROVENANCE và brand scan giữ byte; js/**, lib/** và các test khác giữ nguyên. Provides đạt đủ ba symbol. node --check và git diff --check exit 0.

Hunk headers (git diff BASE --unified=0):

```diff
@@ -38 +38 @@ import { createHash } from 'node:crypto';
@@ -233,0 +234,36 @@ const STR_RE = /'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"|`((?:[^`\\\n]|\\.)*)
@@ -242,0 +279 @@ export function signLikeLiterals(src, shipped = null) {
@@ -261,0 +299 @@ export function signCallLiterals(src, shipped = null) {
@@ -444 +482 @@ function jsRefs(src) {
@@ -446 +484 @@ function jsRefs(src) {
@@ -458 +496 @@ function htmlRefs(src) {
@@ -460 +498 @@ export function checkRefs(files, all) {
@@ -463 +501 @@ export function checkRefs(files, all) {
@@ -467,0 +506 @@ export function checkRefs(files, all) {
@@ -468,0 +508,5 @@ export function checkRefs(files, all) {
@@ -481,2 +525,2 @@ export function checkRefs(files, all) {
@@ -489,2 +533,2 @@ export function checkRefs(files, all) {
@@ -499,2 +543,2 @@ export function checkRefs(files, all) {
@@ -508 +552 @@ export function checkRefs(files, all) {
@@ -961 +1005 @@ export function planBuild({ repo = repoRoot(), commit = 'HEAD', manifest = null,
@@ -1016,0 +1061,4 @@ export function planBuild({ repo = repoRoot(), commit = 'HEAD', manifest = null,
@@ -1057 +1105 @@ export function planBuild({ repo = repoRoot(), commit = 'HEAD', manifest = null,
@@ -1139 +1187 @@ export function buildPages({ repo = repoRoot(), commit = 'HEAD', out = DEFAULT_O
```

| Cổng/lệnh | Exit | Bằng chứng |
| --- | ---: | --- |
| A0 a0.mjs: git show BASE + REQUIRES | 0 | requires.json |
| A1 git grep + compare.mjs edge probe | 0 | census.txt, bare_edges.json |
| A2 FIRST plain regression trên BASE | 1, assertion mong đợi | base-red.tap |
| A2 regression mới ×3 plain + preload | 0 ×4 | green-1/2/3.tap, green-preload.tap |
| A3 compare.mjs với date cố định | 0 | plan_compare.json, nodeonly.json, pathdata_skipped.json |
| A4 12 tệp hiện hữu, concurrency=1 | 1 candidate / 1 BASE | a4-candidate.tap, a4-base.tap, a4_compare.json |
| A4 hai ca REL2 xung đột | 1 candidate / 0 BASE | candidate-rel2-conflict.tap, base-rel2-conflict.tap |
| A4 ci_brand_grep và --json | 0 | brand.log, brand.json, brand-compare.json |
| A5 selector --json | 0 | selection.json (94, full=false) |
| A5 selector --run | 1 | selector-run.log |
| A6 scope.mjs, node --check, git diff --check | 0 | scope.json, build_pages.diff |

Incidental: không có chỉnh sửa ngoài WRITE_SET, kể cả census/count fixture. Không cài dependency, push, deploy hoặc restart dịch vụ.

## Cleanup

Đã xóa worktree FLAG sạch sau khi xác nhận không còn process dùng cwd. Lượt đối chứng base-watchdog của phiên này để lại ba PID 9523, 9534, 9542 sau timeout; các PID giữ thời điểm khởi chạy/cwd đã ghi nhận nhưng ancestry hiện tại về PID 1. MAC HOST RULES yêu cầu kiểm ancestry trước mọi signal; yêu cầu ngoại lệ cho đúng ba PID đã gửi, chưa nhận trả lời nên không signal tiếp. Base-worktree được giữ để chủ host kiểm/dọn; A5 cleanup vì vậy còn chưa hoàn tất. Bằng chứng: base-watchdog-orphans.json, cleanup-status.json, deadline-signals.jsonl. Các fixture selector còn sống trong cây phiên đã được dọn sau kiểm PID/ancestry/cwd, có owned-fixture-cleanup.jsonl; không đụng process của job khác.

## RG3 (2026-11-13)

Giữ loại cạnh của parser đến điểm resolve giúp phân biệt builtin require/dynamic import với cạnh browser bắt buộc phải ship. Grammar path phải tiêu thụ toàn chuỗi; suffix chữ hoặc lệnh không có số luôn quay về chính sách chữ hiện hữu. Trước khi đổi bộ quét lexical dùng chung, kiểm cả test đang coi dữ liệu path là chữ; xung đột hợp đồng đọc-only phải được ghi rõ, không thêm ngoại lệ theo tệp hoặc đổi allowlist để làm xanh.

STATUS: NO-GO: hai assertion REL2 ngoài WRITE_SET yêu cầu path SVG vẫn là chữ biển, trái hợp đồng RG3 và làm A4 tăng 2 lỗi so với BASE.
