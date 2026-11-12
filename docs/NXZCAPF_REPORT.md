# NXZCAPF — informational receipt flags in boards and cups

Pinned base: `3de5165536689abd83918f2f5a503bd9bedc162b`.
Branch: `mac/NXZCAPF`. Native macOS arm64. Evidence: `/Users/macstudio/hp-world-work/jobs-out/NXZCAPF`.

The initial flag grep was empty. `git merge --no-ff fix/NXZCAP` could not resolve that local ref; the explicitly trusted NXZCAP commit `3804308b5` was merged instead. Both pre-fix consumers contained `flags.length` and matched the pinned base byte for byte.

## Change and authorization

`js/shared/v2/receipt_flags.js` exports the frozen informational allowlist (`daily_cap_crossed`, `daily_soft_cap`, `daily_cap_clamped`) and `abnormalFlags`. Both `jobBoardScore` and the cups shift predicate use it. Every other flag, including AFK mixed with an informational flag, still excludes the shift. Existing flag-shape, quality, validity, explicit abnormal, status and time checks are preserved; receipt arrays are not mutated. Fishing flags are unchanged.

The receipt-only flag change is the approved SOFT deliverable of NXZCAP under **OWNER_DAYCAP_RULE SOFT 12/11 11:29**. Only the `ship_settle.js` SHA-256 entry in `tests/fixtures/SENS1_preservation.json` changes: `241e9d0420ea46377a47950efd3215a9ea1daebd697c34b63d65246d58a359bb` → `d662916bf04f53750e722603a2486a987cea3b6791fa87b664e8b6a6cf0c6a69`. No other pin changes. D1/SPEC.md:143 changes only the requested sentence: shifts starting below the cap pay in full; those starting at/above it show ×0.5.

NXZCAP's money logic, optional host detail, settlement source and both original tests remain byte-identical to the trusted input. No content, jobs3, econ, port controller, migrations, packages or lock files change.

## Regression evidence

The new tests call the real `jobBoardScore`, cup `jobScore` and relay shift predicate. They cover empty flags, all three allowlisted annotations, combinations, AFK/unknown/malformed flags and the existing quality/validity boundaries. The server regression reuses the migrated PGlite club-cup actor/task fixture and rep router contract: 19 ordinary shifts plus one stored annotated shift must still produce 20 shifts, mean quality 1.01, a persisted rank and cup score 1.2. AFK leaves 19 shifts, an unranked account and cup score 1.

Failing-first: the two consumer files matched the pinned base (`failing-first-consumer-base.diff` is empty). `base-red.tap` has 13 pass / 13 fail; both new informational flags fail in both real consumers, and all four stored informational cases fail. A read-only module overlay of all four changed runtime files from the pinned base independently reproduces 13 pass / 13 fail in `pinned-base-red.tap`. No protected source is temporarily restored or edited. An earlier DB-fixture attempt incorrectly expected a cup best score to decrease; the fixture now gives each case a fresh entry, preserving production's best-score retention.

The final regression uses the real `lai_cau` rotation week (2026-11-09 VN), not a replacement cup table. The final, identical regression bytes give **26 pass / 0 fail**, no skip/cancellation/TODO (`final-regression.tap`, `regression-hashes-{pinned-base,final}.txt`).

## Required validation

Every long command is bounded with GNU `timeout`; commands use `node --test --test-reporter=tap --test-concurrency=1`. `run-required.py` and `required-results.json` preserve the exact file lists, argv, exits and durations. `consumer-test-files.txt` is the union of the requested Git grep, any `tests/v2/rep*.test.mjs` (none exist), and the server rep/cup flag tests.

| Check | Result |
| --- | --- |
| Both final NXZCAPF files | 26/26 pass, including persisted port rows and real rep route/cup authority |
| Original NXZCAP daily-room tests | 3/3 pass; full crossing payout, post-cap ×0.5, 1/2/3/4 real crews and host detail retained |
| Original NXZCAP port route | 1 base/env failure: unchanged assertion at line 182 expects `groupRealPlayers=0`, current integration supplies 2 |
| `tests/sensitive_sites.test.mjs` | 9/9 pass |
| NXZCAP A2 V2 seven-file list | 39 pass / 1 base/env failed file (`i1f_followup`, unresolved `three`) |
| NXZCAP A2 server seven-file list | 124/124 pass |
| Rep/cup V2 consumer list, excluding the already-run I1f file | 91 pass / 4 failures including parent, all three failing viewport assertions reproduced on base |
| Rep/cup server consumer list | 65/65 pass |

`base-env-required.tap` independently runs the unchanged NXZCAP route regression and I1f file against all four pinned-base runtime sources. It reproduces `2 !== 0` at the same line and the exact `ERR_MODULE_NOT_FOUND` for `three` in `stevedore_props.js`. The current snapshot's `server/src/game/v2/integration/jobs.js:131-170` hydrates the device ID; this stale zero-device fixture assumption predates this fix. No original test or crew rule is changed, and the route's later replay assertions are **not reached** in this run.

The pre-existing G17b DOM parity test races external SVG `<use>` geometry readiness (0×0 versus 18×18). `base-env-g17b.tap` and `base-env-g17b-repeat.tap` reproduce the same assertion for every candidate-failing viewport (390 day/night, 1280 day); the failing viewport sets vary between runs. `required-base-comparison.json` records that union rather than claiming an identical single-run viewport set. The test uses DOM-only Chromium, no WebGL; no render/performance claim follows.

Scope validation (`scope-check.json`) confirms all four NXZCAP source/test files match trusted `3804308b5`, the SENS1 JSON changes exactly one pin and no other fields, and final regression hashes equal the pinned-base run. Whitespace checks pass. Code commit: `4515f4448513b93aa391e3d3f86b9b7841e40ff3`; the report commit is recorded separately in `commit.json`.

## Current selected-test run

`timeout -k 15 4200 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 3de5165536689abd83918f2f5a503bd9bedc162b --run --concurrency 2 --test-timeout 240000` selects **554/1454 files, full=false**. The supported timeout option bounds test cases; the outer timeout bounds the entire command. No full suite is run. The exact serial-profile timeouts below remain historical; this run does not claim that profile is green.

After I1e's existing Linux `/proc` failure was already recorded, its detached interval fixture kept the V2 worker open. `cleanup-i1e.py` verifies ancestry under this selector, matches the exact I1e fixture-parent command and its interval child, and terminates only those fixtures. The test worker, assertion result and source stay intact. The same supervised cleanup is used for the matching base failure. `fixture-process-cleanup.json` records both actions; no test is skipped or converted to pass.

The base comparator supplies pinned bytes for all four changed runtime files through module and file-read hooks; source-reading loopback fixtures receive those bytes too. Other runtime files are unchanged. It leaves protected files on disk intact. Exact per-file argv, TAP and failure details are retained in `selected-base-results.json` and `base-selected-*`; root-case comparisons are in `base-env-root.tap`. Base/env attribution compares named assertions and diagnostics; variable process IDs, durations and the DOM readiness viewport sets are not represented as byte-identical logs.

The completed selector exits **1**, with the original results preserved in `selector-run.log` and `selector-summary.json`:

```text
TEST_SELECT pass=6030 fail=45 files=554 ms=1851550 skip=22
```

`selector-classification.json` accounts for all 45 failures:

| Classification | Count | Evidence |
| --- | ---: | --- |
| base/env: root/net | 6 | E10 undeclared host inputs, NX86 native fixture supervision, J12b generated hash mismatch; matching `base-env-root.tap` assertions |
| base/env: V2 | 17 | G17b SVG readiness, I1e `/proc`, NX07/NX75/NX76 fixture failures; matching base cases, including the G17b parent failure |
| base/env: Pages | 6 | Two source/signage-plan refusals, GLB plan refusal, three NX83 fixture lifecycle assertions; matching base cases |
| base/env: i18n | 1 | Existing inventory ratchet assertion; `base-env-i18n.tap`; all three added/edited runtime files have zero findings (`i18n-change-check.json`) |
| base/env: server | 12 | I1a `/work`, I1e `/proc`, two NX140 handler-observation assertions, seven NX143 503 assertions, original NXZCAP zero-device assumption; matching base cases |
| Uncommitted-source gate, resolved | 2 | NX112 refuses dirty runtime sources (`47 !== 0` is the Git filename-output byte count); after the code commit the unchanged file passes **6/6**, exit 0, no skips |
| Inherited resource observation, **UNMEASURED** | 1 | NX140 seeded case stops at `child-rss-ceiling` / `resource-baseline`; focused candidate repeats that failure, focused base passes |

Thus **42** failures have matching base/env assertions. The two NX112 failures are recorded separately as validation-state failures; a source overlay cannot satisfy their Git-clean contract. `postcommit-results.json` records the successful committed-source rerun and the exact, unchanged NX140 focused commands. The NX140 candidate failure occurs before protocol behavior and matches the asymmetric resource observation already documented in the NXZCAP input report. Its resource-baseline comparison remains **UNMEASURED**, with no protocol-regression or resource-performance conclusion claimed. It is not relabelled base/env. All 26 new NXZCAPF tests also pass inside the completed selector.

## Inherited non-blocking items

NXZCAP's exact serial selector profile timed out twice at 2400 seconds for 502 selected files. Its completed concurrency-2 run reported `TEST_SELECT pass=5335 fail=108 files=502 ms=1831339 skip=17`; that report classifies the matching failures as base/env and retains two unmeasured observations. These historical results are not presented as new runs or as an exact-profile pass.

The owner-requested D1 wording correction is completed here under OWNER_DAYCAP_RULE SOFT. The existing `i1f_followup.test.mjs` package-`three` resolution failure is an inherited base/env item, reproduced by the current paired check in `base-env-required.tap`.

## Final review

The fix changes exactly the authorized consumers, shared helper, two new regressions, one SENS1 pin, one D1 sentence and the two reports. The trusted merge supplies the original NXZCAP files unchanged. All requested A2 and consumer lists were run; no original assertion was changed. Both original NXZCAP compatibility/preservation blockers are resolved, and `docs/NXZCAP_REPORT.md` is revalidated with a final GO line. The job's MAC TEST RULE makes GO about this deliverable and its new/changed checks; the inherited failures and unmeasured resource observation remain visible above. Final scope, hashes, report parity and local commits are recorded in `final-audit.json`, `commit.json` and `self_review.md`. No push, deploy, release, dependency installation or child agent was used.

STATUS: GO
