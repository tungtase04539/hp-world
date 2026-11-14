# TRJAMNEW — source-join repair preflight

TRJAMNEW_DECIDED: NO_CANDIDATE
JAM_GATE_8_12: NOT_MET 0/12 certified
MERGE_ADVICE: HOLD

The required first full BASE replay exceeded its 900-second cap. It completed 45/66 jobs with exit 0: all 12 headline jobs (36 rows), and 33/54 harness cells. Three active jobs were interrupted, three subsequently started jobs have no successful runner receipt, and 15 were not launched. There is no complete BASE pair or frozen 90-cell retention floor. No production candidate was admitted.

The delivered runtime is byte-identical to pinned BASE. The source index, sparse projections, activation detector, controller integration and generated traffic artifact were not implemented. This report does not establish that the requested repair is impossible; the execution and evidence preflight failed.

## Revisions and scope

- Branch: `mac/TRJAMNEW`.
- BASE: `375d0a1bae195e4f760da4b38143a608864f24ca`; initial HEAD matched it and the worktree was clean.
- FINAL code commit: none. The delivery commit contains this report only.
- OUT: `/Users/macstudio/hp-world-work/jobs-out/TRJAMNEW`.
- Attached calibration remains labelled with its original revision and host. No historical measurement is relabelled as this job's BASE run.

The seven source REQUIRES pass. The supplied `advreview/state/TRJAMFIX2.out` quotes the required `REDO_NEEDED TRJAMFIX2` owner decision; the original host log was not accessed. All 55 supplied scope files match their hashes. Conservative path/glob checks find zero intersections, with no dependency cycle or RGBUILD2→TRJAMNEW path in the supplied snapshot; deps remain empty. Evidence: `requires.json`, `scope.json`, `scope-hash-proof.json`, `scope-recheck.json`.

## Inputs and sealed controls

| Input | SHA-256 |
| --- | --- |
| TRJAM-in.tar | `ba61c78102fe7d418da11fe668b1ff2412fcbd4d34e86377847bdba2d35e2fea` |
| SHA256SUMS | `78f12145bdb7ed37c4fb1db0f2e497767270bad7d348f2d1594020ed0946a186` |
| cand3-tests.tar | `78a5c295432a018d654a90b3c0bdc20c5a6c8bdd0c05f7e3e82dd258db6100ed` |
| trjams-tests.tar | `537aec51bbf0b27e8b63cbc30b48e40940e3d28baa7971cb81e01d3ab960c9ed` |
| Frozen body/swept oracle | `93f0910dba9ed4ef1bea0d42d2d4731e521694f9c2eceb628811dff1d442242e` |
| Supplied progress regression | `b39dd340339da778ffeb23446f22d544f66c1559869fd28f7b8c0312fe7ee6d5` |

All 1,771 archive members are safe relative regular files; all 1,770 payload hashes match INPUT_REPACK/SHA256SUMS. Extraction wrote 619 permitted inputs under OUT/in and omitted 1,152 archived runtime files. Original attachments remain read-only. Test archives supplied harness/oracle inputs only; no rejected candidate runtime was executed.

The OUT deadline preserves the original start and 10,800-second budget with a 600-second delivery reserve. It uses `mach_absolute_time`: Python 3.9 on this Mac gives process-local origins to `time.monotonic`, which cannot directly represent a shared deadline. Original port, runner, plan, seeds, observer and stubs remain unchanged; argv imports carry the passive observers because the runner replaces NODE_OPTIONS. Harness dt=.05 and 36,000 ticks remain unchanged.

The draft ledger records successful spawn/recycle attempts, source geometry/direction, initial pose, RNG before/after, birth/death events, every 50 ms pose and body/swept observations outside raw globs. The pilot parser reconciles 36,000 ticks, 1,475,317 pose rows and 445 births. A draft auditor's 15 mutation controls pass. An early parser prototype misclassified birth records because their `kind` field carries the agent kind; the corrected parser recognizes their birth/source/RNG fields. Neither the draft nor the pilot is a complete G5 certificate.

`helper-seal.json` records 27 helper/runner/plan/oracle hashes before any production edit. No production edit followed. No complete floors, genesis certificate, all-cell source progress clocks, a0-causes census or sinks certificate was frozen.

## G0 failure and fresh observations

Commands use `python3 OUT/deadline.py <cap-seconds> ...`; full argv/exits are retained in `commands.jsonl` and per-job run receipts.

| Command | Cap s | Exit | Wall s |
| --- | ---: | ---: | ---: |
| launch.py run pilot --revision BASE --kind harness --cells 1,22 --workers 1 | 180 | 0 | 35.67 |
| launch.py run base1 --revision BASE --kind full --workers 3 | 900 | 124 | 900.40 |
| launch.py run base2 --revision BASE --kind full --workers 3 | — | NOT RUN | — |
| sealed-audit.mjs --out OUT --base base1 --repeat base2 --freeze | 180 | 1 | 0.08 |

The pilot simulation itself took 13.29 s; fresh full-run headline jobs took 42.6–276.3 s and dense T3-b1 took 149.4 s. The pilot did not establish the required complete forecast with 25% slack. The first full cap miss is retained as a failure and was not converted into a passing completed matrix by resuming missing jobs. This is this job's evidence failure, not a test-slot wait or base/env exemption.

The unchanged analyzer produced a partial 33-harness/36-headline summary. Its BASE1-versus-itself comparison is only a completeness inspection, never a BASE repeat. The sealed auditor then rejected the freeze with `AssertionError: 54 harness cells; 33 !== 54`, exit 1; no frozen floor file exists. Evidence: `base-partial-analysis.log`, `G0-freeze-rejected.log`, `base-run-status.json`, `a0-decision.json`.

Only these six P cells have successful fresh full-run receipts:

| Cell | Raw max s | Episodes >120 s |
| --- | ---: | ---: |
| T1-b1 | 1772.80 | 472 |
| T1-b10 | 1234.20 | 94 |
| T1-b14 | 1797.15 | 85 |
| T1-b22 | 1753.40 | 28 |
| T1-b25 | 1145.35 | 40 |
| T3-b1 | 1753.35 | 1021 |

The other six P cells are uncredited. No missing row is represented by zero, and no full twelve-cell sum, repeat envelope or candidate gain is claimed. Source sinks remain in the required denominator. There is no b10 indirect, b11 walker or b26 safety credit.

The supplied progress regression was copied unchanged and overlaid on exact detached BASE. All four runs (T1/T3 × plain/preloaded, concurrency 1, 180 s cap) fail with `AssertionError [ERR_ASSERTION]` at `each original t0 birth must clear the join alive before 900 s`. T1 has six natural t0 births and max 1753.4 s; T3 has five and max 1789.0 s; zero births clear alive. Every run has zero skips/cancellations/TODOs and no setup or timeout red. Evidence: `red-green.json`, `base-t{1,3}-{plain,preload}.tap`. Candidate GREEN is NOT RUN.

A separate BASE-versus-BASE production dormancy control passes at T1: 900 s, 18,000 ticks, independent graphs/controllers, centre (-892,1039), trafficContext:null, OWNER_SIGNALS:[], exact per-tick state/instance/RNG identity, native maximum 9.3 s. `candidateLoaded:false` is retained. This is a control, not candidate G6 acceptance; T3 candidate dormancy is NOT RUN.

## Gate disposition

| Gate | Disposition |
| --- | --- |
| G0 input/contract/scope/oracle checks | PASS for the checks listed above |
| G0 complete Mac BASE pair, forecast and frozen floors | FAIL |
| G1–G2 source repair, complete behavior tests, GREEN and generation | NOT RUN after G0 failure |
| G3 full final matrix, k>=8/12 and every retention floor | NOT RUN / NOT MET |
| G4 each-cell flow and each-type/window vehicle-seconds | NOT CERTIFIED |
| G5 exact lineage/safety, all lifecycle rows, inherited b26 witness | NOT CERTIFIED |
| G6 candidate dormancy/determinism/observer identity | NOT RUN; BASE-only T1 control is separate |
| G7 delivered-tree selector | Completed, exit 1: 700 pass / 4 base/env failures / 8 skips; four exact BASE failure matches |
| G8 paired CPU24, real Metal captures and both full/lite diagnostics | NOT RUN; no candidate |

No CPU/FPS/GPU, visual approval, NEW-contact-zero, generation parity or complete safety claim is made.

## Delivered-tree verification

The draft auditor and unchanged failing regression are exported under OUT/rejected with SHA-256 manifest, tar and patch. `git apply --check` passes on exact detached BASE. The empty runtime patch records that native runtime was never changed. Only the two owned untracked draft files and the owned BASE test overlay were removed; no existing test, QA file or runtime file was reverted or edited.

The original host selector and supplied attachment are byte-identical, SHA-256 `b787c706c256b349470c836de819baa09b98d29c7464513dee1170555298c01a`. Planning and execution use pinned BASE, `full=false`, and the report as the only changed file. The selector chose 41/1,814 files; its unchanged Darwin policy quarantined `tests/fix2fu_watchdog.test.mjs` as base/env because of its `/proc` cleanup dependency. Forty files ran with original group/preload modes, concurrency 1 and original serial/quarantine/exclusive rules. No FULL expansion or full-suite command was used.

```sh
TMPDIR=/Users/macstudio/hp-world-work/jobs-out/TRJAMNEW/tmp \
python3 /Users/macstudio/hp-world-work/jobs-out/TRJAMNEW/deadline.py 5400 \
node --import /Users/macstudio/hp-world-work/jobs-out/TRJAMNEW/process-guard.mjs \
/Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs \
--base 375d0a1bae195e4f760da4b38143a608864f24ca --run --no-cache --concurrency 1
```

```text
TEST_SELECT pass=700 fail=4 files=40 ms=567429 skip=8
```

The selector exited 1 after 1,666.21 s, including 1,096.794 s waiting for its Mac-wide slot. The slot wait is not a NO-GO reason. Its result remains red; all four failures reproduce on exact detached BASE:

| Assertion location | Identical BASE failure |
| --- | --- |
| tests/pages/build_pages.test.mjs:178 | Build plan contains existing source-context findings and the refused docs/gfx/sampler_budget.json edge instead of an empty error array |
| tests/pages/build_pages.test.mjs:472 | Stubbed dry-run returns 1 instead of 2 because the same build plan is refused |
| tests/tools/tsport_test_select.test.mjs:154 | Fixture expects job=-, but authorized OUT/TMPDIR produces job=TRJAMNEW |
| tests/tools/tsport_test_select.test.mjs:171 | Fixture's critical-slot acquisition returns null; reading slot fails |

Both failing files were replayed plain, concurrency 1, with the same process guard and TMPDIR. BASE Pages exits 1 in 274.18 s (600 s cap); BASE TSPORT exits 1 in 2.84 s (300 s cap). The comparison preserves all assertion values, source coordinates, stack frames and `job=TRJAMNEW`; it normalizes only worktree roots, decorative reporter durations, ISO log timestamps, PIDs and lease wait/held metadata. All four complete normalized failure bodies have equal SHA-256 values. The first comparison exposed an ISO timestamp after a literal escaped newline; the timestamp normalizer was corrected, with the original comparison/diff retained. No assertion or test was edited. Evidence: `test-select.log`, `test-select-receipt.json`, `base-selected-{pages,tsport}.log`, `base-env-comparison.json`, `selected-failures/`. These base/env results do not waive any candidate gate.

Final review verifies 55 immutable scope hashes, 18 protected source hashes, an empty native diff against pinned BASE, only this report in the tracked/untracked allowlist, exact report mirroring and clean whitespace. The brand gate exits 0 with zero content hits in 36 files. Evidence: `final-verification.json`, `diff-base-stat.txt`, `brand.log`, `self_review.md`.

The timeout wrapper signals only live descendants after verifying their cwd is within TREE or OUT. `timeout-8718.json` records four permitted targets. `base-process-check.json` checks all 51 ledger-recorded simulation PIDs and finds none remaining; that check sends no signals. The test process guard records 49 permitted signals, three denied attempts and 18 already-gone results. Its final read-only PID/start-identity check covers 36 recorded targets, including the denied attempts, with none still live (`process-final-check.json`). The clean detached BASE worktree was removed normally with `dl 180 git worktree remove OUT/base`, exit 0. Shared ports and other jobs' temporary files were not touched. No install, network action, child agent, push, deployment or server restart was used.

## Incidental

None.

## Test oracles updated

None. The supplied regression remains byte-identical in the exported evidence; existing tests were not edited.

## Lesson

Pilot the complete lifecycle observer against a dense T3 cell and a 30-minute headline before treating a small b22 probe as a matrix-time forecast. Full 50 ms pose and successful-recycle evidence materially changes replay cost. A partial BASE run cannot establish the per-cell envelope needed to admit a lineage-preserving repair.

TRJAMNEW_DECIDED: NO_CANDIDATE
JAM_GATE_8_12: NOT_MET 0/12 certified
MERGE_ADVICE: HOLD

STATUS: NO-GO: required full BASE replay exceeded 900 s; complete pair and frozen per-cell floors unavailable
