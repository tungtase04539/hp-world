# NX237 — Guided-tour English controls and cues

The existing guide now selects English only for `options.lang === 'en'`; other and missing values retain Vietnamese. Controls, route/group/ring cues, reading/card copy, feedback step values and tourist accessible labels use a local paired catalogue. Authored fields use the selected language. Missing counterparts have an unavailable label. Numbers use the selected locale; authored names, placeholders and units remain intact.

Base/source SHA at dispatch: `34d36c5ae5510e82424ba7bb19aa8eb584cd5eb7`; initial HEAD matched this pin and the checkout was clean. Branch: `mac/NX237`. Validated guide SHA256: `18635f226c48cef336a506802fee5cbabda162a5ebb130631b6add5d8aaf955f`. Native environment: `darwin arm64`, Node `v24.22.2`. Evidence: `/Users/macstudio/hp-world-work/jobs-out/NX237`.

Only `js/jobs4/service/guide.js` changes production behavior. The shared frame, service dispatcher/I1 caller, capture host, scorers, generators/content, audio, layout/CSS, action/slot selectors and controller/qaPlan fields are unchanged. No new route, wire event, entitlement or generated catalogue field is added. Frame-owned title/cancel/settings/feedback templates are untouched; the three leaf-owned feedback step words are localized through the existing API.

## Functional evidence

- A1 was written and executed before production changed. Exit 1 (expected red), 13 tests; 2 pass; 11 fail; 0 skip. The real guidePlugin task with `lang=en` showed `Gom đoàn · Space` and `Xong điểm · Enter`. `base-red-proof.json` and the empty `base-production-unchanged.diff` verify the original production bytes. No setup/import/timeout/skip/TODO was used as red evidence.
- A2 final: exit 0, 13 tests; 13 pass; 0 fail; 0 skip. All 13 cases also passed in both selector attempts. Coverage includes exact-en/default-VI selection; normal/slow and blocked pace changes; old-quarter/food/night routes; localized fractions; walking, arrival, gather and late-tourist states; dynamic ARIA; authored VI/EN stories/questions/tasting; locked/missing counterparts; minimum story/stop delays; tell/complete flow; cancellation, expiry and idempotent disposal.
- The unchanged real mountServiceJob caller receives supplied kit/ports and reaches the canonical mount with English labels. I1 common is checked for `lang`. Alias identity, action/slot census and synchronous controller/qaPlan fields are asserted. Tests assert only leaf-owned step substrings, not frame-owned language.
- Hải Phòng place names and authored NPC/dish/species names remain exact. An opaque-name fixture also preserves `{n}` and `2.5 m` verbatim. Shared frozen task snapshots remain byte-equal after play.
- Twelve deterministic traces cover VI/EN × keyboard/touch × three tour variants. The final task/plugin scoring quality is exactly 1.25. BASE/final trace equality: PASS (12/12, identical log/plan/task hashes and score). Evidence: `trace-base.log`, `trace-final.log`, `trace-comparison.json`.
- Final test harness corrections (caller spread pattern, optional QA selector and a known authored fact fixture) are retained in the intermediate logs. No existing test or fixture was weakened or edited.

## Commands and results

All commands ran in the worktree with the supplied process-group deadline wrapper (`/Users/macstudio/hp-world-work/jobs-out/NX237/deadline.mjs`). No full suite was run.

| Check | Exact command after `deadline` | Exit / evidence |
| --- | --- | --- |
| A1 | `900 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=600000 tests/v2/nx237_guide_lang.test.mjs` | 1 expected; `base-red.tap` |
| A2 | same A1 command | 0; `final.tap` |
| A3 selection | `180 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 34d36c5ae5510e82424ba7bb19aa8eb584cd5eb7 --json --no-cache` | 0; `test-select.json`, `test-select-retry.json` |
| A3 run | `1800 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 34d36c5ae5510e82424ba7bb19aa8eb584cd5eb7 --run --no-cache --serial "$OUT/selector-serial.json"` | 124; `test-select-attempt1.log` |
| A3 retry | same run with `--serial "$OUT/selector-parallel.json"` | 124; `test-select-run.log` |
| A3 remainder | `900 node "$OUT/selection-batches-bounded.mjs" other`; bounded server batches use the same published runner | see literal lines below; `selection-*.log/.exit` |
| A4 i18n | `180 node tools/check_i18n_js.mjs --ci --json` | 1; `i18n-ci.json` |
| A4 hermetic | `300 node --test --test-concurrency=1 --test-timeout=240000 tests/e10_hermetic_census.test.mjs tests/nx20_hermetic_inputs.test.mjs` | 1; 29 tests; 27 pass; 2 fail; 0 skip; `hermetic-final.tap` |
| BASE comparisons | `660 node "$OUT/with-base.mjs"`; exact inner file commands and bounds in `baseline-plan.json` / `base-replay-results.json` | 0; `base-clean.txt`, `base-replay.log`, `base-*.log` |
| API / Provides | `60 node "$OUT/contracts.mjs" --final` | 0; `contracts-base.txt`, `contracts-final.txt` |
| Changed-text audit | `60 node "$OUT/audit.mjs"` | `audit.json`, `audit.log` |
| Whitespace / scope | `60 git diff --check "$BASE"`; `60 git diff --stat "$BASE"` | `diff-check.txt`, `diff-stat.txt` |

The selector was inspected before execution: `full=false`, 478/1474 selected; truthy full values were refused. Both JSON selections matched. Root/v2/server retained one worker. The first external schedule capped pages/other at one; the retry capped them at four. Later three independent server batches ran one worker each, within the host cap. The published runner was used for exact remaining files. A 600000 ms test bound was added to remainder runs; assertions were unchanged and force-exit was not used.

Existing G6c client/guide regressions were green in the completed v2 runs and were not redundantly run standalone. E10 passed in selection and in the exact hermetic bundle. NX20 also ran separately during diagnosis (`hermetic-nx20.tap`: 26 tests, 24 pass, 2 fail).

## Selector evidence and incomplete checks

The completed root/v2 runs account for 224 files. Reconciled completed coverage: 417/478 files. The six-page group stalled without a completion result, including on an isolated retry with the test bound. The third server batch reached its 900-second command bound without a completion summary. Their exits were retained as 124. No completion line was fabricated for an unfinished run.

Literal TEST_SELECT lines from completed remainder batches:

```text
TEST_SELECT pass=484 fail=1 files=28 ms=239709 skip=8
TEST_SELECT pass=274 fail=0 files=55 ms=518363
TEST_SELECT pass=395 fail=2 files=55 ms=538857 skip=1
TEST_SELECT pass=353 fail=0 files=55 ms=439951 skip=3
```

Incomplete files are listed exactly in `selection-coverage.json` (`incompleteFiles`). They comprise all six files in the pages group and the 55 files of server batch 3. This missing verification is the NO-GO reason. Verified inherited assertions are not treated as owned failures.

## BASE/environment comparisons

BASE replay used the captured pin, restored the production guide from Git, removed only the three new files for an actual clean BASE worktree, and restored the saved deliverable bytes in finally/signal handling. Clean-base evidence: `base-clean.txt`. Restored status: true.

The global i18n command reports one unchanged finding in `js/lm/index.js:85` (the civic place-name literal). The guide itself has zero strict findings, down from its 31 baseline entries. Matching BASE/global finding set: PASS. No shared baseline or allowlist changed.

Recorded BASE inner results:

- `base-final-regression`: exit 1; `base-final-regression.log` (bound 900 s).
- `trace-base`: exit 0; `trace-base.log` (bound 180 s).
- `i18n-base`: exit 1; `i18n-base.log` (bound 180 s).
- `base-i18n-regression`: exit 1; `base-i18n-regression.log` (bound 180 s).
- `base-hermetic`: exit 1; `base-hermetic.log` (bound 300 s).
- `base-known-server`: exit 1; `base-known-server.log` (bound 240 s).
- `base-known-clients`: exit 1; `base-known-clients.log` (bound 900 s).

Known candidate diagnostics include Linux-only prctl / /proc supervision (NX86/NX87/NX07/NX75/I1e), GPU lease contention before the rendered fixture, the G17b night CSS parity assertion, NX76 startup ownership, the i18n ratchet, native floating-point drift in the G5b fixture inside NX20, and the server I1a/I1e/NX140 cases. Only failures actually reproduced in the exact BASE logs are classified base/env in `base-comparison.json`; unmatched or interrupted cases remain unverified. No shared test, fixture, assertion, snapshot or owner number was changed to hide them.

## Scope and remaining gaps

- Changed files: `js/jobs4/service/guide.js`, `tests/v2/nx237_guide_lang.test.mjs`, `tests/v2/fixtures/nx237/dom.mjs`, `docs/NX237_REPORT.md`. Incidental census/fixture rows: none.
- New fixture: one self-made structural DOM file, 4740 bytes; below 64 KiB/file and 256 KiB total. The new regression imports no *.test.* file and contains no pinned-SHA or host-path literal.
- Audit uses scanBrandText / brandHits with validateAllowlist on added text only. Local catalogue, brand and exact write-set results are in `audit.json`; untracked additions are included. Recording, payload, scene/camera poses and the entire qaPlan/export tail match BASE.
- All eight captured-BASE API requirements and both final Provides regexes pass; alias/caller behavior passes. Dependency log gates were trusted admission inputs; live queue/log/CI state was untouched.
- New DOM/input validation is CPU-only. No new geometry, art, renderer, GPU/performance claim, global language listener, translation service or async controller method is introduced. No installs/downloads, child agents, push, deploy or release occurred.
- The primary unresolved delivery gate is the incomplete selected verification described above; unmatched legacy comparisons also remain unverified in base-comparison.json. Core guide language behavior is green. The reports are copied byte-for-byte to the required external path.

## NX237 (2026-11-12)

- Localize both runtime controls and authored-field consumption. A bilingual data generator alone leaves consumers fixed in Vietnamese.
- Keep frame templates with the frame owner; localize the leaf step variables and assert their substrings independently of the frame language.
- Compare deterministic event bytes, IDs, plans and scoring across languages. Apply locale formatting only to display quantities, and keep authored names/placeholders opaque.

STATUS: NO-GO: required selected verification incomplete for 61 files (pages group and server batch 3)
