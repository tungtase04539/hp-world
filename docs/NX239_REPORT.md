# NX239 — Playable English market controls and cues

Source BASE, recorded before edits: `34d36c5ae5510e82424ba7bb19aa8eb584cd5eb7`. Branch: `mac/NX239`. Native arm64 macOS / Node 24. Attachments: none. Evidence directory: `/Users/macstudio/hp-world-work/jobs-out/NX239`.

English market controls and cues are complete. The final new regression passes 32/32 and the required existing regression command passes 34/34. GO applies to this deliverable; inherited broad-check failures and the bounded continuation history are explicitly retained below.

## Implementation and scope

Only `js/jobs4/service/market.js` changes production behavior. Exact `options.lang === 'en'` selects English; every other or missing value keeps Vietnamese. One complete local VI/EN catalogue covers rank/title, goods and slots, stage tabs, appeal/freshness, mood, customer/weight text, offers and price display, weighing/wrapping, ARIA, cue countdowns and completion hints. Stable goods/mood IDs select generic copy. Existing task/prose language values take precedence when supplied; unknown goods and nondefault authored names on known IDs use a labelled original name or ID. Display currency uses en-US or vi-VN formatting; native numeric control values, grams, angles and serialized actions retain their original representation.

The frame receives translated leaf title/step values through its existing API. Its own cancel/settings/feedback labels remain frame responsibility (NX235). The leaf does not overwrite frame text. No layout, geometry, flow, route, wire/event/content/entitlement field, generated task field, service census, scorer, JSON/generator, capture host, audio code or sound trigger changes.

Intended changed files:

- `js/jobs4/service/market.js`
- `tests/v2/nx239_market_lang.test.mjs`
- `tests/v2/fixtures/nx239/market_host.mjs`
- `docs/NX239_REPORT.md`

The sole private fixture is 7,013 bytes, below both the 64 KiB per-file and 256 KiB total limits. It adapts the minimal structural DOM/kit shape without importing a test module. No incidental census/fixture rows change. KNOWLEDGE.md remains read-only; the final section is append-ready.

Production SHA-256: `344217a4ff9cef722f8eb854bf73b8011d6e9389a4461db0ecae5bd2b4ed1cf6`.

## Regression evidence

Before production edits, `git diff --exit-code -- js/jobs4/service/market.js` returned 0. The new test and fixture were written first. The required real-plugin English mount failed behaviorally: actual greet was `Chào`; the scale accessible label was `0 / 1500 g · chuẩn ±2% · vùng nền ±50 g`. The expected English controls retained the same task job/customer identities and gram target. This was an assertion failure, with no import/setup failure, timeout, skip or TODO.

The required new-test command, with `deadline` invoking the supplied external timeout helper, was:

```sh
deadline 900 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=600000 tests/v2/nx239_market_lang.test.mjs
```

| Evidence | Exit | Pass | Fail | Skip / TODO |
| --- | ---: | ---: | ---: | ---: |
| `base-red.tap` / `base-red.exit` | 1 | 13 | 19 | 0 / 0 |
| `final.tap` / `final.exit` | 0 | 32 | 0 | 0 / 0 |

The initial 32 NX239 cases also passed inside the original selected run. Final review additionally protected authored proper names on known goods IDs; the final 32-case command and all 34 required existing cases passed again after that correction. Cases cover dry goods/seafood, all four ranks, keyboard/touch, display/sell/weigh/completion, all six current goods IDs, all five mood IDs and segment ARIA, empty/fresh/fading freshness, source-backed money available/unavailable, normalized slider/number synchronization and invalid input, exact grams and dial angles, adding/removing scoop/grain portions, both paired roles and forbidden actions, countdowns, settings, cancellation, disposal/remount, authored task/prose copy and safe unknown/proper-name fallbacks.

For every rank and both input methods, EN and VI produce byte-identical `JSON.stringify(events)`, identical plans, scene data and sound calls, unchanged task JSON, and valid quality 1.25 replay. Mood labels remain Vietnamese in simulator state. The controller stays synchronous and frozen. Action/slot selectors are pinned independently of translated text.

The unchanged real `mountServiceJob` caller is exercised with supplied kit/ports and `lang: en`. The I1 caller source is checked for document language selection, `common` containing `lang`, and forwarding `common` to the service mount. The unchanged NX219 sound regression also exercises the existing real service caller and sound census. G6d market/mount regressions pass in the selector; the required files are included, then were rerun after the final proper-name correction; results are recorded in `relevant-final.tap`.

## Contract and scope checks

Eight REQUIRES source expressions match the captured pinned BASE (`requires.json`). Dependency log gates are trusted admission inputs; no live dependency/log state is edited and no readiness/merge marker is emitted. Both Provides expressions match final source and runtime behavior: `export function mountMarket(` and `export { mountMarket as mount }`.

`scope-provides.json` records the initial scoped audit. `final-audit.json` records all four final paths, hashes, fixture limits, Provides, exact unchanged scene/input/controller/qaPlan source spans, test portability, catalogue/brand results and identical report copies. All production files outside the leaf remain identical to BASE.

The shared Git `core.worktree` changed to another job tree during verification. Disk files were intact; the initial apparent deletions were Git comparing the wrong worktree. Subsequent job Git commands use explicit worktree overrides, without modifying shared configuration or another tree. A small evidence-only Git wrapper applies the same override solely when commands target this checkout; disposable Git fixtures keep their own roots. The staged implementation was preserved and its hashes checked (`scope-interruption.json`).

## Selected regressions

Selection was inspected before execution:

```sh
deadline 180 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 34d36c5ae5510e82424ba7bb19aa8eb584cd5eb7 --json --no-cache
```

`selection.json`: 478 / 1,474 files, `full: false`. All three required existing regressions are selected: `g6d_mounts`, `g6d_market`, and `nx219_job_sfx`. Every truthy full field is refused.

The initial bounded run used the public concurrency flag to respect the CPU limit:

```sh
deadline 1800 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 34d36c5ae5510e82424ba7bb19aa8eb584cd5eb7 --run --no-cache --concurrency 1
```

`selected.tap` / `selected.exit`: exit 124 after the root (75 files) and V2 (149 files) groups completed, during Pages. No final TEST_SELECT summary was produced by that timed-out invocation. The earlier attempted NODE_OPTIONS concurrency setting was rejected by Node before any tests ran (exit 9, `selected-option-rejected.log`); the public flag corrected that setup error.

The original selection was completed through the published `planRuns` / `runTests` API with unchanged explicit file lists, concurrency 1 and per-command bounds. The final report-inclusive selector preview still selects exactly the same 478 files with `full: false` (`selection-final.json`, `selection-comparison.json`). No selected file or assertion was removed.

The original completed groups retain their actual results:

| Group | Files | Tests | Pass | Fail | Skip |
| --- | ---: | ---: | ---: | ---: | ---: |
| root + net | 75 | 629 | 623 | 4 | 2 |
| V2 | 149 | 2,353 | 2,330 | 21 | 2 |

Continuations used `deadline 1800 node "$OUT/continue_selection.mjs" CHUNK` for other/server chunks, `deadline 1800 node "$OUT/run_list.mjs" selected-pages-rest FILE...` for the five remaining Pages files, and `deadline 1800 node "$OUT/run_server_rest.mjs"` for 25 remaining server files. Their literal, unedited public-runner lines are:

```text
TEST_SELECT pass=484 fail=1 files=28 ms=886817 skip=8
TEST_SELECT pass=317 fail=0 files=60 ms=697219
TEST_SELECT pass=436 fail=2 files=60 ms=804714 skip=1
TEST_SELECT pass=274 fail=0 files=40 ms=478912
TEST_SELECT pass=57 fail=4 files=5 ms=1319269
TEST_SELECT pass=282 fail=1 files=25 ms=190929 skip=3
```

The server-2 chunk also exhausted its outer 1,800-second budget. With concurrency 1, the 34 files before `nx95_tour` had completed; the tour file was interrupted by the group deadline. Its isolated final recheck passes 1/1 (BASE also 1/1), and all subsequent 25 files ran separately. The interrupted Pages build file was likewise run separately to completion. `coverage-final.json` proves exact set equality: 478/478 original selected files are covered by the 224 initial completed files, 218 completed continuation files, 34 completed server-prefix files, and the two isolated interrupted-file rechecks. There is deliberately no invented aggregate TEST_SELECT line.

The Pages continuation initially exposed an evidence-wrapper error: a scoped Git worktree flag also affected a temporary fixture `git init`. That attempt was explicitly invalidated and retained (exit 124, `selected-pages-0.guard-error.tap`, `pages-guard-correction.json`). The wrapper now passes init/clone and foreign fixture roots through unchanged; its own-root and fixture-root proof is `git-guard-proof.json`. The corrected long Pages group still reached its outer bound, so its first file and the other five files were completed separately. No test assertion or repository test file was changed.

I1e left two owned interval fixtures alive after its Linux `/proc` cleanup failed. Those specific descendants were terminated after assertions finished so the original runner could continue; failures were retained (`owned-i1e-cleanup.json`). Exact-file rechecks use `deadline 900 node "$OUT/run_exact.mjs" LABEL base|final FILE...`; commands, working directories, exits and narrowly owned I1e cleanup are recorded in each `*.command.json`. Server comparisons use server cwd and no net preload; Pages comparisons use the original plain mode. Long build comparisons used `deadline 1800 node [--import "$OUT/base-view.mjs"] --test --test-concurrency=1 --test-reporter=tap tests/pages/build_pages.test.mjs`.

## BASE / environment comparisons

The following failures are inherited on this Mac, rather than NX239 regressions. Exact case names, errors and values are retained; only elapsed durations, owned temporary-directory suffixes and process IDs in `/proc` paths are normalized. No actual/expected value or assertion is changed.

| Existing check | Result and evidence |
| --- | --- |
| NX86 supervisor | Same four failures: missing Linux `prctl` symbol; `base-nx86.tap` and original selected log. |
| NX07 migration targets | Same two explicit unsupported-darwin supervisor failures. The original final negative-control case passed; later BASE-only control runs reached their own 115-second test limit after reporting every mutation detected. That additional BASE diagnostic cancellation is retained, not represented as a passing control (`base-nx07-final.tap`). |
| NX75 / NX76 lifetime | Same 4 + 8 failures: Linux supervisor requirement / NX08 child startup; `base-dom-lifetime.tap` and `case-comparisons.json`. |
| Client I1e | Scoped rechecks on both views: 10 pass / 1 fail, identical `/proc` error; two initial Git-root-related failures clear in both corrected contexts (`base-i1e.tap`, `final-i1e.tap`). |
| JS i18n inventory | Same pre-existing lm/index baseline growth; local market findings are zero. Full CLI inventories and exact-file baseline test retained. |
| Server I1a / I1e | Same missing `/work/i1a-restart-*` and `/proc/self/task/<pid>/children`; BASE pair 12 pass / 2 fail (`base-server-i1.tap`). |
| NX140 gateway fuzz | Same three failures, including the same child-RSS ceiling and boolean assertion values (`base-server-observation.tap`, `final-gateway-fuzz.tap`). |
| NXZCAP port room | Same assertion actual 2 / expected 0 (`base-port-room.tap`, `selected-server-rest.tap`). |
| GLB parts / NX83 lifetime | Same four case failures and primary diagnostics, including pre-existing source-context refusals (`base-pages-parts-lifetime.tap`, `pages-rest-comparison.json`). |
| Public build plan / stub deploy check | Two identical long error payloads, with equal SHA-256 hashes (`base-build-pages.tap`, `final-build-pages.tap`, `build-pages-comparison.json`). Both invoke the existing stub flow; no live deployment/login occurs. |

The long build file completes on BASE with 32 pass / 2 fail and on final with 31 pass / 3 fail. The extra final NX106 scratch-census assertion saw another catalog scratch entry during concurrent catalog consumers. Its unchanged assertion passes alone with a private TMPDIR: 1 pass / 0 fail / 0 skip (`final-nx106-isolated.tap`); the full BASE run also passes that case. Original failure and recheck are both retained.

Other initial failures clear on fresh matched rechecks: native origin 2/2 on BASE and final, Cups DOM 96/96 on each, route discovery 11/11 on final (all cases pass on BASE), and tour 1/1 on each. There are no remaining final-only failures attributable to the deliverable. `case-comparisons.json` records 20 shared primary matches plus identical client-I1e/gateway-fuzz errors and values.

## Localisation, brands and hermetic inputs

```sh
deadline 180 node tools/check_i18n_js.mjs --ci --json
deadline 60 git diff --check "$BASE"
deadline 60 git diff --stat "$BASE"
deadline 300 node --test --test-concurrency=1 --test-timeout=240000 tests/e10_hermetic_census.test.mjs tests/nx20_hermetic_inputs.test.mjs
```

The i18n CLI exits 1 on both BASE and final with the identical pre-existing `js/lm/index.js:85` finding/growth. It scans 911 files. Total findings decrease 9,657 → 9,599; `market.js` decreases 58 → 0, and every other owner inventory is identical (`i18n-final.json`, `i18n-base.json`, `i18n-comparison-final.json`). The local scanner assertion passes with zero leaf findings. No shared baseline/allowlist is edited.

The hermetic command exits 1 on both views: 27 pass / 2 fail including parent counting, zero skips/TODO. E10 passes, including the staged new tests. The G5b fixture subcase has the identical arm64 floating-point deep-equality differences on BASE and final; normalized failure diagnostics are identical (`hermetic.tap`, `hermetic-base.tap`, `hermetic-comparison.json`).

Changed text is scanned from repository root with the published `validateAllowlist`, `scanBrandText` and `brandHits` APIs. The initial three files have zero raw and reportable hits (`changed-brand-i18n.json`); the final report-inclusive published-API scan also has zero raw/reportable hits across all four files (`final-audit.json`). Whitespace, exact write-set and final stat are rechecked after the report is complete.

Base comparisons use the captured BASE market source via evidence-only read/ESM hooks, leaving the live production file unchanged. All other production files are byte-identical to BASE. `base-view-proof.json` verifies the BASE English mount still returns Vietnamese greet/scale labels and the same 1500 g target. Comparison commands and results are retained; inherited failures are reported explicitly rather than skipped or weakened.

## Acceptance boundary

All TASK items and the new/changed tests pass. Existing relevant regressions pass, all 478 selected files are accounted for, remaining broad failures have BASE/environment evidence, and no shared baseline/census/assertion was weakened. This is not a claim that the repository-wide CI is green. The laptop Linux rerun remains the host workflow described in the dispatch.

The NX239 DOM/input regression is CPU-only; no GPU/performance certification or new visual/geometry claim is made. The shared frame labels remain NX235 responsibility. The final source correction occurred before T+155; subsequent work is verification, reporting and commit. The commit contains only the four authorized files, with the requested Vietnamese message and co-author trailer. The exact commit ID is retained in `commit.txt`; the final itemized review is `self_review.md` in the evidence directory.

## NX239 (2026-11-12)

- Sạp chợ chọn EN chỉ với `options.lang === 'en'`; bảng VI/EN cục bộ đầy đủ được scanner nhận. Dùng ID hàng/mood để chọn chữ hiển thị, không sửa nhãn trong task/simulator hoặc ID đã mã hóa.
- Chọn văn bản task/prose đúng ngôn ngữ khi có; hàng chưa biết giữ tên gốc/ID trong fallback có nhãn. Giá chỉ hiển thị theo locale; band, gram, góc, selector, payload và qaPlan giữ nguyên.
- Leaf truyền title/step qua API frame; chữ do frame sở hữu thuộc NX235. Không ghi đè DOM frame để dịch thay.
- Cùng seed/rank/input, EN và VI phải cho JSON log giống từng byte, replay đúng và dọn hết tài nguyên. Fixture riêng sao chép tối thiểu DOM cần dùng, không import tệp test.
- Trên Mac, ghim BASE thật và xác minh Git đang trỏ đúng worktree. Chỉ phân loại base/env khi có bằng chứng đối chứng; giữ nguyên exit và assertion, không đổi baseline/census để che lỗi.

STATUS: GO
