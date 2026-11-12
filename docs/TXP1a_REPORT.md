# TXP1a: runtime UI text API

BASE: `bcfc73bb71fc83e4126dd3aafa8943546865122d` (pinned dispatch commit).
Branch: `mac/TXP1a`. Native arm64 macOS, Node 24.22.2.
Evidence: `/Users/macstudio/hp-world-work/jobs-out/TXP1a` (`OUT` below).
The attached text rule and selector were read through the supplied input paths.
The attached selector and the named host selector have identical SHA-256 bytes.

The module provides thirteen functions and one frozen moderator list. Its only
string extraction boundary is the private module-level `textOf(t)` declaration.
The private class stores strings in `#s`, requires a private symbol to construct,
freezes instances, and rejects implicit conversion. Static private-field access
closures distinguish minted instances from prototype copies and proxies.

## API and witness tests

Error names below mean `TypeError('ui_text_' + code)`. A plain string passed where
UiText is required produces `untagged`; implicit conversion produces `coerce`,
and external constructor calls produce `mint`. Witnesses refer to the numbered
test titles in `tests/ui_text/txp1a_api.test.mjs`.

| Signature | Behavior and errors | Witness |
| --- | --- | --- |
| `contentTable(json, path)` | Clones plain objects/arrays with `structuredClone`; recursively freezes and registers nested nodes, including cycles. Source identity caches the table and pins its path. `path`, `table`. | (1), (2) |
| `loadContentTable(path)` | Exactly one parameter; resolves relative to the repository root, coalesces and caches requests by path. `path`, `fetch` for an unsuccessful response; propagates content-table validation. | (3) |
| `contentText(table, key, lang = 'vi')` | Own-property dotted/segment-array lookup, registered nested nodes, vi/en selection, empty/missing English fallback, NFC. `unregistered`, `lang`, `key`, `empty`. | (1), (2) |
| `userText(verdict)` | Exact `ok === true`, string, NFC, nonblank, at most 500 code points. Otherwise null, including throwing getters and revoked proxies; never throws. | (5) |
| `uiFormat(t, vars)` | Exact placeholder/key coverage; UiText, finite numbers, or letterless strings up to 32 code points. NFC result. `untagged`, `format`. | (6) |
| `uiUpper(t, locale = 'vi')` | Locale uppercase followed by NFC. `untagged`, `lang` for invalid locale operations. | (6) |
| `uiSlice(t, a, b)` | Bounded integer UTF-16 indices; cannot split a surrogate pair. NFC result. `untagged`, `slice`, `empty`. | (6) |
| `uiJoin(parts, sep = '')` | Nonempty UiText array, letterless separator up to eight code points; NFC across boundaries. `join`, `untagged`. | (6) |
| `uiWrap(t, maxW, measure, { maxLines = Infinity } = {})` | Lazy vi grapheme segmenter; space-preserving word opportunities and grapheme fallback. Frozen UiText array; lossless join or capped prefix. `untagged`, `wrap` for invalid bounds/measurements or standalone combining clusters that cannot meet the line invariant. | (7), 200 fixed-seed Unicode cases |
| `isUiText(v)` | Boolean private-field brand check; never throws. | (4), (5), (7) |
| `uiPlain(t)` | Explicit private string extraction for measurement/aria. `untagged`. | (1)-(7) |
| `drawUiText(ctx, t, x, y, maxW, { stroke = false } = {})` | Four fixed canvas branches; maxW forwarded exactly when finite; returns undefined. `untagged` before the recording sink is called. | (4), (8) |
| `setUiText(el, t)` | One fixed DOM assignment; returns undefined. `untagged` before assignment. | (4), (8) |
| `UI_TEXT_MODERATORS` | Exactly the frozen single-entry list pinned below. | (8) |

Wrapping accepts nonnegative widths (including Infinity) and nonnegative integer
line caps (or Infinity); each measurement must be finite and nonnegative. It preserves
spaces on their preceding line. A grapheme wider than the limit occupies its
own line. A zero line cap returns an empty frozen array for ordinary text.
All successful transformations normalize to NFC. Runtime tests import only
the module and built-in modules; fetch stubs are restored in finally blocks.

## Sink contract and classifier probe

The four canvas calls are exactly:

```js
ctx.strokeText(textOf(t), x, y, maxW)
ctx.strokeText(textOf(t), x, y)
ctx.fillText(textOf(t), x, y, maxW)
ctx.fillText(textOf(t), x, y)
```

The DOM sink and moderator pin are exactly:

```js
el.textContent = textOf(t);
export const UI_TEXT_MODERATORS = Object.freeze(['js/nq/board/rules.js#checkBoardText']);
```

No other canvas/DOM text sinks occur in the module. Each `textOf` call takes
a parameter identifier. The file is ASCII, has no imports or re-exports, and
initializes no fetch, cloning operation, or segmenter during import.

A4 invokes `classifySourceText({path, source})` without writing a consumer into
the runtime tree. The supplied virtual `js/nq/txp1a_probe.js` source has zero
signs and zero parse errors. The module has zero parse errors and four unknown
canvas signs, each reporting unsupported text flow. This is the expected
classifier refusal until TXP1 relieves these exact sinks. Full records are in
`OUT/classifier_probe.json`; the classifier remains read-only.

## Acceptance evidence

All acceptance commands run from the worktree root unless a base comparison
is named. `dl` denotes `node "$OUT/deadline.mjs"`; every long command has a
deadline. Base comparisons use an isolated detached worktree at the pinned
commit, with the existing dependency directories linked by reference.

| Gate | Command / evidence | Exit and result |
| --- | --- | --- |
| A0 | `git show BASE:path` for five required patterns and two required absences; read `CLAUDE.md`, relevant `KNOWLEDGE.md` entries, attached `TEXT_RULE.md` | All seven contracts pass; `OUT/requires.json`. |
| A1 | `git grep -n -E "ui_text\|UiText\|drawUiText" BASE -- js tests tools` | 1, expected empty census; `OUT/census.txt`. |
| A2 red | `dl 600 node --test --test-concurrency=1 tests/ui_text/txp1a_*.test.mjs`, before adding the module | 1; assertion `TXP1a ui_text module missing`, 0 skipped/TODO; `OUT/base-red.tap`. |
| A2 final | Same A2 command, three times on the completed module | 0 each; 14 passed, 0 failed/cancelled/skipped/TODO; `OUT/final1.tap` through `final3.tap`. |
| Additional preload check | A2 command with `--import ./tests/net/register.mjs` | 0; 14 passed, 0 failed/skipped/TODO; `OUT/with-register.tap`. |
| A3 i18n | `dl 300 node tools/check_i18n_js.mjs --ci`, candidate and base | 1 on both, identical existing inventory and ratchet: 9,149 findings; new module has 0. `OUT/i18n-delta.json`. |
| A3 text scan | `dl 300 node tools/ci_brand_grep.mjs` and the same command with `--json` | 0 each; 0 hits/stale. Candidate JSON equals base after removing the one new code-state file entry. `OUT/brand-delta.json`. |
| A3 census | `dl 1200 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/e10_hermetic_census.test.mjs tests/nx225_hermetic_census.test.mjs tests/i18n/nx131_js_scan.test.mjs` | 1 on both; each has 20 passed, the same 1 inherited inventory failure, 0 skipped/TODO. No new census misses or allow edits. |
| A3 hygiene | `dl 600 node --test --test-concurrency=1 tests/tools/script_hygiene.test.mjs` | 0; 87 passed, 0 failed/skipped/TODO; `OUT/hygiene.tap`. |
| A4 | Classifier/scan probe described above | 0; `OUT/classifier_probe.json`. |
| A5 selection | `dl 180 node ATTACHED_SELECTOR --base BASE --json --no-cache` | 0; changed=3, selected=360/1610, full=false; `OUT/selection.json`. |
| A5 first run | `dl 1800 node ATTACHED_SELECTOR --base BASE --run --no-cache` | 124 in the unchanged server group, with no final TEST_SELECT line; `OUT/regression.log`. A bounded retry uses the identical selection and a 3,600-second deadline. |
| A5 completed retry | `dl 3600 node ATTACHED_SELECTOR --base BASE --run --no-cache`, through the owned-fixture bound wrapper | 1; all 360 selected files complete. Raw 35 failures = 31 reproduced on base + 4 admission failures resolved by green rechecks; 0 unresolved new failures. `OUT/regression-retry.log`. |
| A6 | `node --check js/shared/ui_text.js`, write-set/Provides checks, source scan, `git diff --check` | 0; all nine Provides patterns and AST parameter checks pass; `OUT/candidate-check.json`. |

Here `BASE` is always the full pinned SHA above, and `ATTACHED_SELECTOR` is
`/Users/macstudio/hp-world-work/macq/jobs/TXP1a/incoming/inputs/box-attach/primer/test_select.mjs`.

The i18n ratchet has 20 inherited unbaselined fingerprints, three growing owners
and 19 decreasing owners on both trees. Every existing owner's findings match
exactly; the only owner-count difference is 935 to 936 with a zero-finding file.
The inherited assertion is `tests/i18n/nx131_js_scan.test.mjs:238`.

## Selected regressions

The completed selector reports this literal line:

```text
TEST_SELECT pass=3423 fail=35 files=360 ms=2815161 skip=16
```

All 360 selected files completed with full=false. The 31 inherited failures and
four subsequently resolved source-admission failures are detailed below; there
are zero unresolved new failures. The 16 existing skips are preserved. New API
tests have zero skips/TODO. Existing headless browser paths remain in the
selected run without browser-disable overrides; this job makes no GPU claim.

The first attempt's 24 observed failures have matching base witnesses:

| Existing test file(s) | Failed cases | Classification / matching cause | Base evidence |
| --- | --- | --- | --- |
| `tests/fix2fu_watchdog.test.mjs` | 3 | base/env: missing `/proc`; its stalled fixtures require an external bound. | `base-watchdog.tap` |
| `tests/nx86_mackit_negative_fixture.test.mjs` | 4 | base/env: supervisor requires the Linux host contract. | `base-nx86.tap` |
| `tests/v2/i1e_activation.test.mjs` | 1 | base/env: missing `/proc` during child cleanup. | `base-i1e.tap`, bounded PID audit alongside it |
| `tests/v2/nx07_migration_scope.test.mjs` | 2 | base/env: Linux subreaper contract. | `base-v2-failures.tap` |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 4 | base/env: same startup wait / Linux supervisor failures. | `base-nx75.tap` |
| `server/test/i1a_economy.test.js` | 1 | base/env: missing `/work/i1a-restart-XXXXXX`. | `base-i1a.tap` |
| `server/test/i1e_internal.test.js` | 1 | base/env: missing `/proc/self/task/.../children`. | `base-server-i1e.tap` |
| `tests/i18n/nx131_js_scan.test.mjs` | 1 | inherited inventory ratchet assertion at line 238. | `base-census.tap`, `i18n-delta.json` |
| `tests/v2/nx48_asset_manifest.test.mjs` | 1 | inherited `i1_manifest_pin_invalid` in the SHA-256 fixture. | `base-v2-failures.tap` |
| `tests/pages/build_pages.test.mjs`, `tests/pages/glb_parts.test.mjs` | 3 | inherited source-context refusal lists; the new module is absent from those failure lists. Deployment-related tests use dry-run fixtures. | `base-pages.tap` |
| `tests/pages/nx83_release_fixture_lifetime.test.mjs` | 3 | inherited append-barrier/input-lifetime and interruption assertions. | `base-pages.tap` |

The base commands ran only these selected failing files: `base-nx86` exits 1
(2 passed/4 failed); combined `base-v2-failures` exits 1 (54/3);
`base-nx75` exits 1 (2/4); `base-pages` exits 1 (42/6);
`base-i1a` and `base-server-i1e` each exit 1 (6/1). All have zero skips/TODO.
The watchdog base command exits 124 at its 20-second bound after the same three
`/proc` failures; the I1e cleanup witness is bounded after the same `/proc` error.
Raw logs preserve the failures; no existing assertion or environment gate was
relaxed. `regression-base-comparison.json` maps each failed title to its witness.

Seven later failures also reproduce on base: three cases in
`server/test/nx140_gateway_seq_fuzz.test.js` (resource-baseline / child RSS ceiling
and the same replay assertions), and one owned-gap assertion in each of
`nx170_actor_gate`, `nx196_platform_gate`, `nx197_social_gate` and
`nx203_safety_routes`. The selected five-file base command exits 1 with
48 passed/7 failed/0 skipped/TODO (`base-policy-census.tap`). These bring the
confirmed inherited failures to 31.

Four additional scenario/cohort failures were caused by staging the new module
before HEAD contained it: `server/bots/v2_scen_social.mjs:21` lists index paths,
then reads HEAD blobs at line 24. The new file produced a missing-HEAD-blob
error. The cohort fixture likewise requires its source bytes to match HEAD.
The new files were returned to their normal untracked state until validation
finishes. The selector still chooses exactly the same 360 files, full=false
(`selection-identity.json`). No source bytes, fixtures, or admission checks were
changed. The affected cadence/social files pass 4/4 on recheck
(`recheck-nx111.tap`), and the cohort file passes 6/6 (`recheck-nx112.tap`),
both with zero failures/skips/TODO. The same cadence and social files also pass
on base. This preserves regression-before-commit ordering.

The required 1,800-second attempt ended in `test/kf1b_http.test.js`; the original
selector process group is empty afterward (`original-selector-cleanup.json`).
The retry uses `selector_retry.mjs` only to bound the two already-confirmed
Linux-only hangs after their failures. Each signal records fresh ancestry back
to the job shell and a working directory inside the worktree/output directory
in `selector-retry-audit.json`. The selector and selected test sources are unchanged.

## Host cleanup

The first standalone base watchdog reproduction left PIDs 5477 and 5499
reparented after its timeout. Both started at 03:55:01 local time and retain
the job's original base-worktree working-directory handle (`orphan-review-final.json`).
The detached base worktree was verified clean at the pinned SHA and removed
successfully (`base-removal.json`). A separate
approval question is pending for these two fixtures because the MAC HOST RULES
require shell ancestry before signaling, and the original shell has exited.
Neither orphan has been signaled without that approval.

## Incidental

None. Only the module, its runtime test, and this report are changed. Existing
classifiers, baselines, content, and census allow entries are unchanged.

## TXP1a (2026-11-13)

Quyền đọc chuỗi phải đi cùng giá trị được mint: private field và token riêng
chặn giả prototype hoặc gọi constructor từ ngoài; JSON cần clone rồi đóng băng
cả cây trước khi đăng ký. Giữ đúng một hàm textOf và năm hình dạng sink giúp
TXP1 kiểm chứng ranh giới runtime. Wrap theo grapheme cần giữ khoảng trắng và
kiểm đồng thời giới hạn đo, phép nối và tiền tố khi chạm maxLines.
Các controller băm nguồn có thể liệt kê index nhưng đọc blob HEAD: để tệp mới
untracked tới sau regression tránh admission lỗi mà không sửa gate; bộ chọn
vẫn phải chứng minh chọn đủ cùng tập tệp.
KNOWLEDGE.md is read-only for this task; the lesson is recorded here.

API/runtime delivery gates pass: A2 is green, A3 has zero new findings/misses,
A5 has zero unresolved new failures after the documented rechecks, and A6
passes every signature, shape, scope, and source check. Classifier relief remains
the downstream TXP1 task. The two base-fixture orphan signals remain separately
pending user approval under the host rule.

STATUS: GO

## Ghi chú cho nơi dùng (soát 13/11)

- `drawUiText(..., maxW)` chỉ là chặn an toàn: canvas nén chữ theo chiều ngang nên dấu tiếng Việt méo. Nơi dùng phải `uiWrap` hoặc giảm cỡ chữ trước, không dựa vào `maxW`.
- `uiWrap(..., maxLines)` cắt phần dư im lặng, không có dấu `…`. Nơi dùng cần tự đo và đảm bảo đủ dòng, hoặc dựng dấu `…` bằng UiText có kiểu.
- `userText` đọc `ok`/`text` của phán quyết kiểm duyệt (mã tin cậy); nếu sau này coi phán quyết là dữ liệu không tin cậy thì phải ép thuộc tính dữ liệu thường.
