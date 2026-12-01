# NX236 — Photography controls and cues in English

Dispatch source/base: `34d36c5ae5510e82424ba7bb19aa8eb584cd5eb7`; clean checkout on `mac/NX236`, recorded before edits. The local moving base ref was not used. Production source SHA-256: `8ec9df1991a4087fcd5462ba76f97e66fedbf99a2bc9b65577955828211918b9`; Git blob: `e207a8094a370231901a416d6a0669b09fab1916`.

Evidence directory: `/Users/macstudio/hp-world-work/jobs-out/NX236`. All test/tool commands use its `deadline.mjs` wrapper. Checks run on native arm64 macOS with existing dependencies. NX236 uses CPU DOM/input fixtures and injected camera/scene/capture ports; it makes no rendering, GPU or performance claim.

## Deliverable

Only `js/jobs4/service/photo.js` changes production behavior. Exact `options.lang === 'en'` selects English and `en-US` number formatting; other/missing values retain Vietnamese and `vi-VN`. A local, scanner-recognized catalogue supplies 35 paired entries, including templates with identical placeholders. Task `.en` pose/check-in copy takes precedence where available; stable pose IDs and light enums supply finite generic labels. Missing English place copy preserves the supplied proper name; unknown data receives labelled fallbacks.

The existing controls, shortcuts, pose icon URLs, selectors, D1/D5 composition and mount lifetime remain. Briefs, pose controls, viewfinder/zoom ARIA, numeric bands, live lighting/horizon, tripod state, shot labels/counters/selection and capture/deliver hints use the selected language. The leaf supplies its translated `step` word to `frame.feedback(grade, vars)` without changing shared frame text.

Capture validation, codec calls, geometry/scoring, timing, scene/input handling, controller/inspection fields, `qaPlan` and the mount alias remain compatible. Static byte comparisons cover unchanged core sections and the receive path except its display label. A deterministic VI/EN pair deep-compares event bytes, encoded payloads, metrics, grades, final score and keyboard/touch plans. Service dispatcher, capture host, shared frame/scorers, I1, JSON/generators and audio sources remain read-only.

Implementation commit: `da7ece0016af1e4effcfc46b6560b68370936b7a` (the report is committed separately). Feature work finished before the T+145 cutoff; subsequent work only verified the implementation and recorded evidence.

## Regression and validation

Tests and the private fixture were written first while the production source still matched the captured base. A1 `base-red.tap` exits 1 with 4 pass / 12 fail / 0 skip / 0 TODO. The required behavioral failure sees `Chụp · Space` and `Dáng 3 · Nghiêng sáng`, where English expects `Shoot · Space` and `Pose 3 · Point into the distance · Side lighting`. Imports and setup completed, and the original capture/scoring parity case passed. An initial camera placement in the new fixture was corrected before production changes; `base-red-initial.tap` retains that first run.

A2 `final.tap` exits 0 with 16 pass / 0 fail / 0 skip / 0 TODO. The regression covers all six pose IDs in both languages, authored English overrides and preserved proper names, unknown labels, all light directions, horizon state, tripod absent/off/on, initial and updated zoom formatting/ARIA, accepted and delayed captures, stale/future/duplicate/post-pose rejection, capture-to-elapsed conversion and an invalid clock, five attempts and strip selection, readiness, completion, cancellation, expiry and disposal. An identical VI/EN action pair deep-compares event bytes, encoded hp-photo-shot payloads, measured geometry, perfect/good/miss grades, keyboard/touch qaPlans and final score 1.25. Shared-frame titles, settings, cancel copy and feedback templates are never asserted; only the leaf's step substring is checked.

The supplied-kit dispatcher test and the unchanged real I1 caller both reach this existing mount with lang=en. The caller test changes document language, starts its original photography runner and completes a real capture-port exchange. Existing registrations, action/slot selectors, synchronous controller fields and aliases are pinned by structural assertions.

All commands below run from this checkout unless the recorded command JSON specifies the existing server working directory. `deadline` means `node "$OUT/deadline.mjs"`, using the supplied process-group timeout wrapper. Counts in the following tables are pass/fail/cancelled/skip/TODO unless stated otherwise. Exits are retained, including unsuccessful attempts.

| Check | Exact command after `deadline` | Evidence and result |
| --- | --- | --- |
| A1 | `900 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=600000 tests/v2/nx236_photo_lang.test.mjs` | `base-red.tap`, `base-red.exit`: 1; 4/12/0/0/0 |
| A2 | Same A1 command after implementation | `final.tap`, `final.exit`: 0; 16/0/0/0/0 |
| A3 plan | `180 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 34d36c5ae5510e82424ba7bb19aa8eb584cd5eb7 --json --no-cache` | `test-select.json`, exit 0; full=false, 480 of 1474 files |
| A3 first run | `1800 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 34d36c5ae5510e82424ba7bb19aa8eb584cd5eb7 --run --no-cache --concurrency 1` | `test-select-run-initial.log`, exit 124 after an owned interruption of the I1e cleanup hang |
| A3 bounded retry | `1800 node --import "$OUT/git_scope.mjs" /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 34d36c5ae5510e82424ba7bb19aa8eb584cd5eb7 --run --no-cache --concurrency 1 --test-timeout 240000` | `test-select-run.log`, exit 124 at the overall Pages deadline; root 626/4/0/2/0, v2 2329/20/0/2/0 |
| A3 Pages group | `1800 node --import "$OUT/git_scope.mjs" "$OUT/resume_group.mjs" 2` | `resume-group-2.log`, exit 124; completed first 2 files, retained interruption at nx165 |
| A3 other group | Same command with argument `3` | `resume-group-3.log`, exit 1; 495/2/0/8/0 |
| A3 server group | Same command with argument `4` | `resume-group-4.log`, exit 124; first 121 files completed, interruption at nx102 |
| A3 Pages tail | `1800 node --import "$OUT/git_scope.mjs" "$OUT/resume_tail.mjs" 2 2 pages` | `tail-pages.log`, exit 124; nx165 and nx17 completed; interruption at nx83 |
| A3 server tail | Same command with `4 121 server` | `tail-server.log`, exit 124; 62 more files completed; interruption at rep_flag |
| A3 final server tail | Same command with `4 183 server-final` | `tail-server-final.log`, exit 1; final 37 files, 245/1/0/0/0 |
| A4 i18n | `180 node tools/check_i18n_js.mjs --ci --json` | `i18n.json`, exit 1; identical base/env ratchet; this leaf 25 findings to 0 |
| A4 whitespace | `60 /usr/bin/git -C "$PWD" --git-dir=/Users/macstudio/hp-world/.git/worktrees/NX236 --work-tree="$PWD" diff --check 34d36c5ae5510e82424ba7bb19aa8eb584cd5eb7` | `diff-check-final.txt`, exit 0 |
| A4 diff summary | Same scoped Git prefix, `diff --stat 34d36c5ae5510e82424ba7bb19aa8eb584cd5eb7` | `diff-stat-final.txt`, exit 0; four allowed paths |
| A4 hermetic | `300 node --test --test-concurrency=1 --test-timeout=240000 tests/e10_hermetic_census.test.mjs tests/nx20_hermetic_inputs.test.mjs` | `hermetic.tap`, exit 1; 27/2/0/0/0, identical base/env |

The selector already ran the required read-only g6c_client and nx26_photo_host files, plus g6f_client. Those files pass, including all 22 NX26 host tests and all 16 NX236 tests in the selected run. They were not rerun separately. No test assertion, shared fixture, census or selected file was weakened or omitted.

The selector's full=false plan is inspected before execution. Its 480 files split into root 76, v2 148, Pages 6, other 30 and server 220. Overall 1800-second deadlines interrupted this large selection. Evidence-only resume helpers call the provided selector's exported runTests on the remaining original group/tail lists and assert membership in that exact plan. `selector-results.json` records 480/480 attempted files and the non-overlapping coverage lists; it does not claim that every legacy test passes. Already completed files are retained from their original runs. Interrupted files are resumed or rechecked. The earlier 900-second build_pages timeout is retained; its final recheck and pinned-base result are recorded below.

At first, the resume watchdog also imposed a 600-second whole-worker cap. Asset fixtures still making progress showed that cap was unsuitable, so it was removed (`watchdog-correction.json`). The affected files were rechecked under ordinary exact-file 900-second command bounds, without changing assertions or forcing test success. The genuine I1e post-assertion cleanup leak still requires an owned-worker cleanup; ownership/start-time checks and the resulting failure remain in `selector-worker-guard.json` and the base replay guard record. At most three test workers ran concurrently, within the four-worker limit.

A read-only plan temporarily resolved Git's top level to another job and reported truthy full. That plan was refused (`test-select-with-report.json`). Explicitly binding selector Git calls to this worktree restores full=false with the same 480 files, also after adding the report (`test-select-final-plan.json`, `selector-report-delta-bound.json`). `git_scope.mjs` is an evidence-only preload for the selector process's Git calls; it is not passed into test workers. No shared Git configuration or other job directory was changed. All commits use the native scoped Git invocation shown above.

These are literal emitted TEST_SELECT footer lines. There is no invented aggregate footer for the interrupted 480-file run; coverage and inherited failures are recorded separately.

```text
TEST_SELECT pass=495 fail=2 files=30 ms=848232 skip=8
TEST_SELECT pass=245 fail=1 files=37 ms=346831
TEST_SELECT pass=25 fail=0 files=1 ms=514424
TEST_SELECT pass=6 fail=1 files=1 ms=12452
TEST_SELECT pass=6 fail=1 files=1 ms=36232
TEST_SELECT pass=1 fail=3 files=1 ms=458573
TEST_SELECT pass=18 fail=0 files=1 ms=172187
TEST_SELECT pass=9 fail=2 files=1 ms=148224
TEST_SELECT pass=96 fail=0 files=1 ms=8974
TEST_SELECT pass=2 fail=0 files=1 ms=212381
TEST_SELECT pass=0 fail=3 files=1 ms=52828
TEST_SELECT pass=0 fail=1 files=1 ms=4947
TEST_SELECT pass=7 fail=0 files=1 ms=12986
TEST_SELECT pass=32 fail=2 files=1 ms=438774
```

Exact-file follow-ups use `deadline 900 node --import "$OUT/git_scope.mjs" "$OUT/recheck_file.mjs" FILE`; the helper invokes the published selector runTests for that one original selected file. Prior follow-ups are `recheck-pages-build` (124, no completed assertion), `recheck-voice-host` (0, 25/0/0/0/0), `recheck-i1a-economy` (1, 6/1/0/0/0), `recheck-i1e-internal` (1, 6/1/0/0/0), `recheck-pages-nx83` (1, 1/3/0/0/0), and `recheck-pages-rel2` (0, 18/0/0/0/0). Their .log/.exit files retain results. The GLB diagnostic uses `deadline 900 node "$OUT/recheck_glb.mjs"`, exit 1, to rerun only the failing HEAD-plan case after the whole selected file had already completed; `recheck-glb-pattern.command.json` records the exact name pattern. No extra success/skip claim comes from that filtered diagnostic.

After base comparison, the 7 files below were rechecked against the restored final source because they had transient failures, missing diagnostics from an interrupted group's footer, or a long asset-build timeout. `post-base/*.command.json` records each exact command and cwd, and `post-base-results.json` records all exits. These checks do not replace the original failure evidence.

| File | Exit | Counts | Evidence |
| --- | --- | --- | --- |
| `server/test/nx102_route_census.test.js` | 1 | 9/2/0/0/0 | `post-base/server__test__nx102_route_census.test.js.log` |
| `server/test/nx140_gateway_seq_fuzz.test.js` | 1 | 0/3/0/0/0 | `post-base/server__test__nx140_gateway_seq_fuzz.test.js.log` |
| `server/test/nxzcap_port_room.test.js` | 1 | 0/1/0/0/0 | `post-base/server__test__nxzcap_port_room.test.js.log` |
| `server/test/v2_g0b_hooks.test.js` | 0 | 7/0/0/0/0 | `post-base/server__test__v2_g0b_hooks.test.js.log` |
| `tests/pages/build_pages.test.mjs` | 1 | 32/2/0/0/0 | `post-base/tests__pages__build_pages.test.mjs.log` |
| `tests/v2/fixtures/nxjc/rendered.test.mjs` | 0 | 2/0/0/0/0 | `post-base/tests__v2__fixtures__nxjc__rendered.test.mjs.log` |
| `tests/v2/g17b_cups_tab_dom.test.mjs` | 0 | 96/0/0/0/0 | `post-base/tests__v2__g17b_cups_tab_dom.test.mjs.log` |

## Pinned-base comparison and remaining legacy failures

`deadline 1800 node "$OUT/replay_base.mjs"` replays only the 17 originally failing selected files, with at most three workers and a 900-second bound per file. The exact node command/cwd for every file is retained in `base-replay/*.command.json`. Before the replay, the final source was saved, the three new deliverables were held in the evidence directory, and native scoped Git verified zero tracked differences from the pinned base and zero untracked deliverable files. `BASE_TREE_EXACT` is recorded in `base-replay-run.log`; a finally/signal handler restores all final deliverables. The restoration is verified by the production SHA-256. This is a bounded exact-file comparison, not a base full-suite run. The base replay exits 1; its nonzero result also records the intentionally retained differences between original transient failures and later passing base runs.

| Originally failing selected file | Base exit | Base counts | Final disposition |
| --- | --- | --- | --- |
| `server/test/i1a_economy.test.js` | 1 | 6/1/0/0/0 | base/env: same ENOENT mkdtemp /work path |
| `server/test/i1e_internal.test.js` | 1 | 6/1/0/0/0 | base/env: same ENOENT /proc/self/task/PID/children |
| `server/test/nx102_route_census.test.js` | 1 | 9/2/0/0/0 | base/env: same two route/control and cleanup assertions; earlier extra adult-control failure passes on exact recheck |
| `server/test/nx140_gateway_seq_fuzz.test.js` | 1 | 0/3/0/0/0 | base/env: same assertions, resource-baseline child-rss-ceiling and owned callsites |
| `server/test/nxzcap_port_room.test.js` | 1 | 0/1/0/0/0 | base/env: same 2 != 0 assertion and owned callsite |
| `server/test/v2_g0b_hooks.test.js` | 0 | 7/0/0/0/0 | resolved on final exact recheck (base also passes) |
| `tests/i18n/nx131_js_scan.test.mjs` | 1 | 12/1/0/0/0 | base/env: same js/lm/index.js ratchet fingerprint; photo findings removed |
| `tests/nx86_mackit_negative_fixture.test.mjs` | 1 | 2/4/0/0/0 | base/env: same missing native prctl symbol in Linux supervisor |
| `tests/pages/build_pages.test.mjs` | 1 | 31/3/0/0/0 | base/env: same HEAD-plan and guarded deployment-fixture refusal assertions; initial timeouts retained |
| `tests/pages/glb_parts.test.mjs` | 1 | 0/1/0/0/0 | base/env: same HEAD-plan source-context assertions in unchanged source |
| `tests/pages/nx83_release_fixture_lifetime.test.mjs` | 1 | 1/3/0/0/0 | base/env: same primary issues/code/signal/leak fields and interruption assertion; PIDs, durations and scratch inventories differ |
| `tests/v2/fixtures/nxjc/rendered.test.mjs` | 0 | 2/0/0/0/0 | resolved on final exact recheck (base also passes) |
| `tests/v2/g17b_cups_tab_dom.test.mjs` | 0 | 96/0/0/0/0 | resolved on final exact recheck (base also passes) |
| `tests/v2/i1e_activation.test.mjs` | 124 | 10/1/1/0/0 | base/env: same primary ENOENT scandir /proc and post-assertion cleanup hang; base adds interrupted-file wrapper at owned cleanup deadline |
| `tests/v2/nx07_migration_scope.test.mjs` | 1 | 0/2/1/0/0 | base/env: same two explicit unsupported darwin supervisor errors; base-only negative-control timeout retained |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 1 | 2/4/0/0/0 | base/env: same startup hold assertion and explicit unsupported darwin supervisor errors |
| `tests/v2/nx76_phone_fixture_ownership.test.mjs` | 1 | 0/8/0/0/0 | base/env: same NX08 session startup failure and owned callsite |

The final-source exact rechecks clear the transient GPU-lock, club DOM and server hook failures; all original exits remain in the evidence. Remaining final failures have matching pinned-base primary diagnostics and owned callsites and are classified base/env. The route census extra adult-control failure cleared; base-only negative-control/cleanup failures are retained separately. NX83 structured assertion records match their issue lists and code/signal/leak fields; their process IDs, durations and scratch inventories vary. NX236 has no remaining owned failure.

`selected-details-comparison.json` compares primary diagnostics and owned source callsites, retaining assertion values. Its normalization removes only local loopback ports, owned temporary suffixes, proc PIDs, durations and Node-internal dispatch stack frames. The I1e primary /proc failure matches exactly; base cleanup additionally emits an interrupted-file wrapper at 240 seconds, while the original selected run emitted the primary failure and was closed by its owned cleanup guard. That wrapper/exit difference is explicitly recorded, not reported as byte-identical full logs. `verification-disposition.json` records the reviewed classification for every file, including any such wrapper or transient differences.

The A4 global i18n command fails on the identical js/lm/index.js:85 literal/fingerprint in both trees. `i18n-base.json` and `base-check-comparison.txt` show matching ratchet growth and this leaf's findings falling from 25 to zero. A4 hermetic checks fail at the same native floating-point values in the legacy G5b fixture, one subtest plus its parent; `hermetic-base.tap` and `hermetic-comparison.json` confirm matching 27/2 counts and normalized diagnostics. These inherited findings are base/env under the Mac test rule. No shared baseline or assertion was changed.

## API, brands and write scope

`base-contract.txt`: 8/8 REQUIRES source signatures match the captured pinned base, including the unchanged I1 common language field. Dependency log gates came from trusted admission. `source-scope-final.json` and the new behavioral test verify both Provides regexes on final source: `export function mountPhoto(` and `export { mountPhoto as mount }`.

`deadline 60 node "$OUT/brand_final.mjs"` uses published validateAllowlist, scanBrandText and brandHits from the repository root, with only changed file text. The existing 60-entry allowlist validates; `brand-final.json` records zero scanner/raw hits or exemptions for all four files, including this report. An initial auxiliary command used an incorrect allowlist filename; its setup failure remains in `brand-initial.*` and was corrected to tools/data/brand_grep_allow.json. A report-text scan also matched a spelled-out count; the report now uses its digit, and `brand-report-first.json` retains that exit-1 result. Neither scanner nor allowlist was changed.

`deadline 60 node "$OUT/source_scope_check.mjs"` checks tracked and untracked paths, branch mac/NX236, fixture caps, no pinned SHA/host path in tests, no imported test module, Provides and byte-identical core sections. The only production change is js/jobs4/service/photo.js. The exact four paths are:

- js/jobs4/service/photo.js
- tests/v2/nx236_photo_lang.test.mjs
- tests/v2/fixtures/nx236/photo_env.mjs
- docs/NX236_REPORT.md

The sole self-made JS fixture is 3,596 bytes, below 64 KiB per file and 256 KiB total. No incidental census/fixture row, route, runtime event/key, content/entitlement key, generated task field, visual/geometry, asset/audio change, dependency install or download was added. Shared frame, dispatcher, capture host, scorers, I1 and data/generators remain read-only. Native arm64 checks use existing dependencies; NX236's own assertions are CPU DOM/input checks, and selected legacy GPU tools use the preloaded shared GPU lease. No GPU or performance claim is made.

The implementation and report are committed on mac/NX236 with Vietnamese messages and the required Co-Authored-By trailer. No push, deploy, release, restart, queue/dependency/log mutation or credential access occurred. docs/NX236_REPORT.md and the evidence copy are identical. The final mandatory item-by-item review is `$OUT/self_review.md`, written after final checks and commits.

## NX236 (2026-11-12)

- Keep a service leaf's complete private catalogue as literal paired vi/en leaves with matching placeholders. The existing scanner recognizes it without a global allowlist or generated-data edit.
- Prefer authored .en values, map finite generic labels by stable IDs/enums, and preserve supplied proper names. Keep display formatting separate from input values, codecs and event envelopes.
- Assert only the leaf's frame.feedback placeholder word. Prove unchanged language forwarding through supplied-kit dispatch and the actual I1 path.
- On this Mac, retain runner deadlines and exact-file base comparisons for Linux-only cleanup and transient host-resource failures; never hide their original exits or substitute a full-suite run.

STATUS: GO
