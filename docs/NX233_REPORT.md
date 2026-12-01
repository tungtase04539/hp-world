# NX233 — Front offer deadlines

Pinned admitted base: `34d36c5ae5510e82424ba7bb19aa8eb584cd5eb7`. The initial checkout was clean on `mac/NX233` at this SHA. Implementation source commit: `766b8bf945b2930adb87477f38f5c3ee608f5cda`.

Evidence directory: `/Users/macstudio/hp-world-work/jobs-out/NX233`. Commands use `node "$OUT/deadline.mjs" SECONDS …`; the helper is the dispatch-specified process-group deadline wrapper. Existing dependencies only; functional queue checks use the CPU DOM and real G14 kit.

## Result and implementation

GO for the NX233 deliverable: 17/17 new behavioral tests and 11/11 existing G8 client tests pass. All 348 selected files are accounted for. Unchanged native/base failures and file bounds are retained below; they are not attributed to this implementation under the dispatch's Mac test rule.

The queue now anchors the received `serverNow` snapshot to elapsed `performance.now()` time. Client wall-clock jumps cannot move an offer deadline. VI/EN copy names real days, real hours and real minutes; the entire final hour, including exactly sixty minutes, uses minutes, and a positive final millisecond displays one minute.

Waiting and offered rows use the same supplied zone-name lookup. Waiting rows show the actual position without a guessed ETA. Front rows retain canonical buy/rent amounts; stalls retain rental only. Amount text is captured from the actual kit before action labels are replaced. Tests use G14's real child replacement; no accumulating paragraph leak is claimed.

Each row captures its own lot, expiry and stall status. Every repaint binds working `onclick` properties to the new controls. Deadline and view/disposal checks run both at click time and inside `view.run`, so saved, repainted and deferred callbacks cannot send after expiry or disposal. Expired rows use the real kit's expired state and have no offer controls. Commands, hold values and authoritative server expiry checks remain unchanged.

One owned one-second interval serves all offers. Disposal is synchronous and idempotent, clears that interval, removes the view and rejects delayed ticks/callbacks. There is no shop API request per tick and no optimistic lot allocation.

## Behavioral evidence

The regression and its fixture were written first. `git diff --exit-code -- js/phone/shop4_queue.js tests/v2/g8_client.test.mjs` confirmed production and the existing consumer were unchanged before the initial red run.

- `base-red.tap`, exit 1: 16 tests, 4 pass, 12 fail, no skips/TODOs. The required behavioral assertion observes `Time left: 3d 0h` becoming `Time left: 2d 0h` after a one-real-day wall-clock jump with no monotonic advance. This is a countdown assertion failure, not an import, setup or timeout failure.
- `base-red-finaltests.tap`, exit 1: the final strengthened regression also runs against the captured base source in the isolated snapshot: 17 tests, 4 pass, 13 fail, no skips/TODOs. The required wall-jump assertion remains the same behavioral red.
- `final.tap`, exit 0: 17 tests pass, no failures, cancellations, skips or TODOs. Exact assertions cover wall-clock jumps in both directions, monotonic expiry between interval ticks, saved/repainted handlers, deferred execution, both languages and prices, localized zones, stall rental only, two independent deadlines, reordered snapshot arrays, one command per click with correct buy/rent hold and lot, exact final-hour/minute/millisecond boundaries, initially expired offers, back/unmount/account cleanup, delayed callbacks and the direct solo path.
- `g8-final.tap`, exit 0: all 11 existing G8 client tests pass after the final formatter boundary correction. Its numerical setup, expiry and command assertions are preserved.

The initial post-fix run (`final-initial.tap`) had two test-harness failures: its VI price filter treated the letter `đ` in ordinary prose as currency. The filter now requires a number followed by the currency unit; canonical price equality assertions remain exact. All intermediate logs and exits are retained. The deferred callback case was strengthened into separate expiry/disposal checks, and exact one-hour and one-millisecond-below-hour assertions were added during self-review.

## Required commands and selection

```
deadline 900 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=600000 tests/v2/nx233_queue_offers.test.mjs
deadline 900 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=600000 tests/v2/g8_client.test.mjs
deadline 180 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 34d36c5ae5510e82424ba7bb19aa8eb584cd5eb7 --json --no-cache
deadline 1800 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 34d36c5ae5510e82424ba7bb19aa8eb584cd5eb7 --run --no-cache --concurrency 1
deadline 180 node tools/check_i18n_js.mjs --ci --json
deadline 60 git diff --check 34d36c5ae5510e82424ba7bb19aa8eb584cd5eb7
deadline 60 git diff --stat 34d36c5ae5510e82424ba7bb19aa8eb584cd5eb7
deadline 300 node --test --test-concurrency=1 --test-timeout=240000 tests/e10_hermetic_census.test.mjs tests/nx20_hermetic_inputs.test.mjs
```

The selector was inspected before execution: `full: false`, 348 selected files of 1474. `--concurrency 1` caps the host's worker use; it changes neither selection nor assertions. The selected set includes both named G8/NX76 consumer files. The original bounded run completed 100 root/v2 files before timing out in the native page group (exit 124). Its log and all failures remain in `test-select-run.log`.

The same published selector `runTests` API continues the original selected paths with their original preload/cwd modes and serial-only exclusions. The root/v2 groups complete 100 files (1124 pass, 19 fail, 4 skip). The non-page continuation completes the 23-file other group (389 pass, 1 fail, 8 skip), then reaches both unique tests in `server/test/fix_server_capacity.test.js` before its outer bound. Node file concurrency is one; the 51 earlier server arguments therefore completed. The boundary file has no incoming test imports and is conservatively included again in the 168-file suffix. That serial suffix completes another 73 files before its bound. The live primary-file tracker supplies the next conservative boundary.

The final 95-file server tail completes normally with 985 pass, 4 fail, 3 skip and zero cancellations. It uses 3 file workers after confirming `TEST_DB_URL` is absent and checking the fixture's in-memory databases and ephemeral ports; serial-only exclusions remain in force. At most one additional exact-file base check runs alongside it, respecting the 4-worker host cap. No assertion or fixture input was weakened. The genuine completion line from the selector's published runner is:

```
TEST_SELECT pass=985 fail=4 files=95 ms=447382 skip=3
```

This line describes the final continuation, not a fabricated total for the earlier bounded runs. `closing-verification.json` verifies the disjoint coverage partition: 100 root/v2 + 23 other + 124 completed server-prefix files + 95 final server files + 6 page files = 348/348, with no omissions, unexpected files or duplicate partitions. Interrupted boundary files were conservatively repeated. All nonzero exits remain in their original logs.

Continuation commands are `deadline 1800 node "$OUT/run_owned.mjs" 1740 <ownership.json> node "$OUT/run_nonpages.mjs"` (exit 124), the same form with `run_server_suffix.mjs` (exit 124), and `deadline 1200 node "$OUT/run_owned.mjs" 1140 <ownership.json> node "$OUT/run_server_tail.mjs"` (ordinary exit 1 from the 4 matched base failures). An earlier `resume_selection.mjs` attempt was intentionally stopped while still in its page group (exit 1/SIGTERM) before any later group started; its empty ownership record is retained and it contributes no completed files to coverage.

All 6 selected page files are separately invoked in the same plain-Node mode. This retains every selected file without repeating the 100 completed root/v2 files. `selection-coverage-final-plan.json` records the selected set; the final source query (`selection-final-source-comparison.json`) confirms the same 348 paths and `full: false` after the final code changes.

| Page file | Final | Base comparison |
| --- | --- | --- |
| `build_pages.test.mjs` | exit 124, native file bound | Same bound, both ownership records empty |
| `glb_parts.test.mjs` | exit 1; 9 pass, 1 fail | Same 10 cases and byte-identical normalized assertion body |
| `nx165_publication_recovery.test.mjs` | exit 124, native file bound | Same bound, both ownership records empty |
| `nx17_text_context.test.mjs` | exit 0; 14 pass | Passing file retained without repetition |
| `nx83_release_fixture_lifetime.test.mjs` | exit 124, native file bound | Same bound, both ownership records empty |
| `rel2_release_blockers.test.mjs` | exit 0; 18 pass | Passing file retained without repetition |

Page commands use `deadline 900 node "$OUT/run_owned.mjs" 870 <ownership.json> node --test --test-concurrency=1 --test-timeout=600000 <exact-file>`. The owned wrapper retains the real command exit and drains detached descendants at the bound. These are command deadlines, not timing/performance acceptance gates. `glb-exact-comparison.json` retains the complete matched release-plan assertion; no shared release baseline or asset was edited.

## Base and native-environment comparisons

Base comparisons use an output-directory snapshot of the pinned commit, existing dependency links and a separate Git repository/object reference. Large unrelated `audit/` and old `jobs-out/` artifacts and the environment template are excluded; any missing-input difference is kept distinct from a matched failure. Exact-file logs and exits are retained.

The completed root/v2 and other groups contain 20 matching `base/env` failures across 6 unchanged files. `base-env-comparison.json` compares every failure name and normalized first error:

| File | Failures | Matching base cause |
| --- | ---: | --- |
| `tests/nx86_mackit_negative_fixture.test.mjs` | 4 | Native `prctl` symbol unavailable |
| `tests/v2/i1e_activation.test.mjs` | 1 | Linux `/proc` collection; leaked fixture work required owned cleanup |
| `tests/v2/nx07_migration_scope.test.mjs` | 2 | Supervisor explicitly requires Linux `/proc` and `prctl` |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 4 | Same Linux supervisor and held-startup failure |
| `tests/v2/nx76_phone_fixture_ownership.test.mjs` | 8 | Same NX08 owner startup deadline in its shared setup hook |
| `tests/i18n/nx131_js_scan.test.mjs` | 1 | Same pre-existing global i18n baseline failure; base has 12 pass, 1 fail |

Further server failures are checked in bounded exact-file base runs and `closing-verification.json`:

| File | Failures | Matching base evidence |
| --- | ---: | --- |
| `server/test/i1a_economy.test.js` | 1 | Same missing hard-coded `/work/i1a-restart-*`; both runs have 6 pass, 1 fail |
| `server/test/i1e_internal.test.js` | 1 | Same missing `/proc/self/task/<tid>/children`; both runs have 6 pass, 1 fail |
| `server/test/nx140_gateway_seq_fuzz.test.js` | 3 | Same assertion values and `child-rss-ceiling` fault class; base has 0 pass, 3 fail; raw resource diagnostics retained |
| `server/test/nxzcap_port_room.test.js` | 1 | Same near-cap receipt assertion; isolated base and final both have 0 pass, 1 fail |

The earlier NX102 live-census 90-second timeout also occurs in the bounded base attempt. Its final exact-file serial rerun (`final-server-nx102_route_census.tap`) passes all 11 tests, with no failures/cancellations/skips. The initial timeout and base's bounded attempt are retained; the final serial pass resolves this check without changing its assertions.

I1e's isolated base attempt retains its identical `/proc` failure and eventual bounded process exit. `base-i1e-owned.json`, `fixture-process-cleanup.json` and the selector ownership record document cleanup. The original selector, interrupted continuations, page checks and completed server tail all end with zero remaining processes. `final-cleanup-summary.json` confirms that all 26 owned-process records are empty.

The final i18n command exits 1 on both base and final because the same pre-existing `js/lm/index.js:85` finding is outside the shared baseline. The inventory decreases from 9657 to 9655 findings; `js/phone/shop4_queue.js` decreases from two findings to zero. `i18n-final-comparison.json` proves identical global new-finding and growth arrays. No shared baseline was edited.

The final hermetic command has 29 cases: 27 pass and 2 fail (one G5b case and its parent). All 3 E10 census cases pass with the new files staged. `base-nx20-isolated.tap` has 26 cases, 24 pass and the same 2 failures. It reproduces the exact native floating-point error, including `-0.7253087079993067` versus `-0.7253087079993069`; `nx20-exact-comparison.json` records exact error equality.

One early base comparison incorrectly inherited Git-directory/worktree overrides into a test's disposable Git fixture. It made one temporary fixture commit on this job branch. The commit was removed from the branch, the admitted base pointer and index were restored, sparse state was reapplied, and the worktree path and Git identity were recovered using the original job-branch creation reflog. `git-comparison-recovery.json`, `git-config-recovery.json` and scope verification retain the evidence. That invalid comparison is not used to classify failures; subsequent comparisons use isolated Git metadata without overrides.

## Contracts, scope and checks

`contract-base.json` verifies all 7 REQUIRES API/source expressions against the captured base. The dependency log gates were supplied by trusted admission; live dependency/queue/log state was not edited. Final Provides is `export function mountQueue\(`; existing exports remain compatible.

Permitted changes are exactly:

- `js/phone/shop4_queue.js` — the only production file.
- `tests/v2/nx233_queue_offers.test.mjs` — the new real-kit behavioral regression.
- `tests/v2/fixtures/nx233/queue_fixture.mjs` — a 3416-byte self-made clock/DOM fixture; no test-file imports, pinned SHA or host-path literals.
- `tests/v2/g8_client.test.mjs` — only `/Time left: [23]d/` becomes `/Time left: [23] real days/`; all other bytes remain unchanged.
- `docs/NX233_REPORT.md` — this report and append-ready lesson.

`verify_scope.mjs` passes for the exact 5 tracked/untracked paths, the 3416-byte fixture, the exact incidental G8 replacement, compatible exports, final Provides, no pinned-SHA/host-path/test imports in the new regression inputs and absence of wall-clock authority. Changed-file brand checks pass with zero hits after validating all 60 existing allowlist entries and calling `scanBrandText`/`brandHits` from the repository root. An ordinary English count word in the draft report was replaced with a numeral after the raw prose scan flagged it; its failed attempt is retained in `scope-report-count-word.*`. Final whitespace/stat/scope checks and report identity are recorded alongside `self_review.md`.

Remaining deliverable gaps: none. No renderer/world change or GPU/performance certificate is claimed. The native/base exceptions above remain visible for the prescribed Linux CI rerun. Implementation and report commits are local to `mac/NX233`; no push, deployment or release was performed.

## NX233 (2026-11-12)

- Anchor a received server-time snapshot to `performance.now()` elapsed time. Use actual milliseconds to choose the display unit, and round only the positive minute value upward so the final millisecond stays meaningful.
- G14 keeps row roots but replaces children. Capture canonical price text before changing action labels, bind `onclick` on each repaint, and retain row-local lot/deadline values rather than indexing a mutable snapshot array.
- A visible expiry state is insufficient protection: recheck the monotonic deadline and disposal/current-account state at callback execution, including inside a deferred runner. Keep one interval under the existing synchronous disposer.
- Do not export Git-directory/worktree overrides into regression subprocesses that create disposable Git fixtures; use an isolated snapshot repository instead.

STATUS: GO
