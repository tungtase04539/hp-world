# NX301 — traffic-wave measurement evidence

BASE: fc37caa1416af6a7da853d462802d1da7e5f7213. Branch: mac/NX301. Dispatch date: 2026-11-12.
OUT: /Users/macstudio/hp-world-work/jobs-out/NX301. INPUT: OUT/input. SELECTOR: INPUT/test_select.mjs. All base/diff commands use the pinned SHA; no local noibo ref is used.

## Behavior and deliverable

The original tool divided by an empty link count and by zero eligible legacy green samples. NaN/Infinity serialized as null, and comparisons against NaN could exit successfully. Importing the module also built the source graph and ran the CLI.

The tool now exports pure computeTrafficWaveReport(junctions, {legacy, corridorPass}) and async main(argv). Graph imports/construction, optional legacy import and output writes occur inside main. The CLI entry guard calls main only for direct execution. Invalid evidence has valid=false, passed=false and explicit link/direction reasons. Unavailable measurements and aggregate summaries are omitted. Valid reports retain all original fields and arithmetic; null baseline fields still mean no baseline was requested. Measurable values below a quality threshold remain valid measurements with passed=false.

Validation requires a nonempty coordination set, finite coordinates, exactly one parent distinct from its child, finite positive distance, usable referenced phases and finite corridorPass probabilities in [0,1] in both directions. Requested legacy baseline directions require usable arm directions and at least one eligible green sample. Any invalid link invalidates the aggregate, so a valid subset cannot hide unavailable evidence. Invalid CLI evidence exits 1 and emits a JSON diagnostic, also through --out when writable.

The standard buildRoadNet/compoundBoxes calculation, speed 8, baseline [0,102) step .05, per-direction floor .25 and requested-baseline improvement .15 are unchanged. All traffic runtime, map data, signal_corridors, observers, existing tests, census allowances, configuration and KNOWLEDGE.md remain read-only.

## A0–A4 commands and outcomes

Every long command used the supplied deadline.mjs. CPU tests ran serially, with preinstalled dependencies. No full suite was run.

| Step | Command | Exit and evidence |
| --- | --- | --- |
| A0 | Capture/export BASE with git rev-parse HEAD; create native OUT; run the supplied bounded hash/type/extraction bootstrap on the named tar | 0; bootstrap-validation.json confirms matching SHA-256 and exactly 6 regular files. Only the supplied input tar was unpacked |
| A0 | `node "$INPUT/deadline.mjs" 60 node "$INPUT/audit.mjs" inputs` | 0; INPUTS_OK NX301 in inputs.log |
| A0 | `node "$INPUT/deadline.mjs" 120 node "$INPUT/audit.mjs" contracts "$BASE"` | 0; REQUIRES_OK NX301 in contracts.log |
| A1 | `node "$INPUT/deadline.mjs" 300 node --test --test-concurrency=1 tests/qa/nx301_wave_evidence.test.mjs` | 1 on untouched BASE; base-red.tap/base-red.exit: 2 pass, 13 fail, 0 skip/TODO |
| A1 control | Identical new test/fixture bytes in a detached worktree at BASE; same command with explicit --test-reporter=tap | 1; base-control-red.tap: 2 pass, 13 fail, 0 skip/TODO. base-identity.json and identical-regression.sha256.json verify byte identity and no tracked base changes |
| A2 | `node "$INPUT/deadline.mjs" 300 node --test --test-concurrency=1 tests/qa/nx301_wave_evidence.test.mjs` | 0; final.tap: 53 pass, 0 fail/skip/TODO. final-reporter.tap also preserves explicit TAP output |
| A2 | `node "$INPUT/deadline.mjs" 2400 node "$INPUT/audit.mjs" regressions` | 1; regressions.tap: 119 pass, 2 fail, 0 skip/TODO across the exact four required files. Both failures are the NX20 g5b subtest and its parent, with the same underlying assertion on BASE |
| A2 | Same exact classified regression command in the pinned detached worktree | 1; base-regressions.tap: same 119 pass/2 fail. regressions-attribution.json compares the complete assertion diagnostic byte-for-byte |
| A2 | `node "$INPUT/deadline.mjs" 300 node "$INPUT/audit.mjs" references` | 0; REFERENCES_OK NX301 files=5 in references.log |
| A3 | `node "$INPUT/deadline.mjs" 180 node "$SELECTOR" --base "$BASE" --json --no-cache` | 0; inspected plan.full=false before execution, 46/1524 files selected. test-select-plan.json |
| A3 | `env -u CHROME_PATH -u PW_PATH node "$INPUT/deadline.mjs" 1800 node "$SELECTOR" --base "$BASE" --run --no-cache --concurrency 1` | 1; test-select.log/test-select.exit. All 46 selected files ran. Browser opt-ins were omitted to honor the no-browser task boundary |
| A4 | `node "$INPUT/deadline.mjs" 120 node "$INPUT/audit.mjs" final "$BASE"` | 0; SCOPE_PROVIDES_OK NX301, five allowed files; a4-final.log |
| A4 | `node "$INPUT/deadline.mjs" 30 git diff --stat "$BASE"` | 0; diff-stat.log |
| A4 | `node "$INPUT/deadline.mjs" 120 node "$OUT/scan_changed_brands.mjs" "$BASE"` | 0; brands.json/brands.log: 5 files, validated 60-row repository allowlist, 0 findings and 0 raw brandHits |

The staged selector is byte-identical to the host canonical primer: SHA-256 db096e3529f88c4f4648d8a33f431fbc4798327b79d18441263020d5b96d4d43; selector-identity.json. One worker keeps the selected run within this CPU job scope.

Literal selector summary:

`TEST_SELECT pass=624 fail=15 files=46 ms=913222 skip=12`

## Red/green and deterministic coverage

The test was written before editing the tool. untouched-source.diff is empty and base-source.sha256 pins the untouched tool. The named empty-corridor assertion fails because the original CLI exits 0, rather than because of setup, import, timeout, skip or TODO. The zero-green legacy assertion independently fails for the same false-success behavior. Both positive CLI fixtures pass on BASE.

The identical test now passes all 53 cases. It covers empty links; orphan, duplicate and self parents; absent/invalid parent and child phases; nonfinite/nonpositive distances; nonfinite, out-of-range and nonnumeric probabilities in each direction; measurement exceptions; missing legacy arm directions; both zero-green baseline directions; valid no-baseline and baseline fixtures; unchanged inclusive thresholds; output files and CLI diagnostics. Invalid reports round-trip through JSON with no nonfinite numbers or fabricated aggregate fields.

For valid fixtures, every original report field agrees with the retained old computation within 1e-12. Legacy call traces agree exactly in signal mapping, sample times, ordering and travel speed. Input plans remain unchanged. Import traps reject graph/baseline/FS loading; an import-only child with CLI-like arguments emits no report and creates no output file.

All loader controls are explicitly synthetic. These fixtures establish audit behavior and arithmetic parity. They do not establish real-city improvement, historical CI root cause or a scene speedup.

## Selected failures and base/env attribution

All 15 selected failures reproduce by exact-file controls at BASE, with matching names and diagnostic signatures. selected-attribution.json lists every exact name and control log; selected-attribution.log reports 15 reproduced and 0 unattributed. No selected test was dropped.

| File | Candidate failures | Matching BASE observation |
| --- | --- | --- |
| tests/nx86_mackit_negative_fixture.test.mjs | 4: actual original consumer; supervisor failure, abort and deadline cases | Missing native prctl symbol; 2 pass/4 fail |
| tests/v2/g16a_ingestion.test.mjs | 1: all182 exact outputs reproducible | content/v2/so16/art.json mismatch; 2 pass/1 fail |
| tests/v2/i1e_activation.test.mjs | 1: smoke timeout cleans a real detached grandchild | ENOENT scanning /proc; 10 pass/1 fail |
| tests/v2/nx07_migration_scope.test.mjs | 2: migration 220 and migration 240 catch-up targets | Existing supervisor rejects darwin; 1 pass/2 fail |
| tests/v2/nx46_so_release_metadata.test.mjs | 1: portable ICN1-complete generation matches current outputs | Same art.json output mismatch; 6 pass/1 fail |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | 4: NX07 cancellation, G7 cancellation, ownership faults, parent-exit/deadline cleanup | Same startup-held assertion and unsupported-platform diagnostics; 2 pass/4 fail |
| tests/pages/build_pages.test.mjs | 2: HEAD build plan and deployment-denial dry-run | Same source-context refusals and resulting assertion failures; 31 pass/3 fail in the base control, including one additional BASE-only case described below |

The 7 exact-file controls use the trusted planRuns loader/cwd, concurrency 1, explicit TAP, bounded children and owned-process cleanup. Commands, per-file exits and counts are in base-selected-controls.json; each failing test command exits 1. The control harness itself exits 0 when collection/cleanup succeeds. No real deployment or account access is used by the Pages fixture; its command adapter is the existing local stub.

The Pages error comparison normalizes rendered string columns: all 1547 distinct source-context diagnostics match between candidate and BASE. The base control additionally failed the existing NX106 catalog scratch-directory census, which passed in the candidate run. That extra temporary-directory entry has no established ownership; no global temporary-directory cleanup was attempted. It is recorded as an additional BASE-only observation, not as a candidate regression.

The classified NX20 g5b fixture differs in strict geometry equality at approximately 2e-16 on this host. Its complete assertion text is identical on BASE and candidate. The two counted failures are one underlying subtest plus its parent. These and the 15 selected failures are classified base/env under the Mac test rule, with no threshold or assertion relaxation.

Existing selector skips: 2 explicit attachment opt-ins, 2 optional browser cases, and 8 image-processing dependency cases. test-select.log preserves every name and reason. These 12 skips provide no acceptance coverage. All mandatory NX301 cases run natively and unskipped; no new skip, TODO, census allowance or fixture bypass was added.

The Linux-only I1e fixture cannot clean its detached children after /proc fails. Two stuck fixture processes in each candidate/base run were stopped only after verifying owned ancestry, PID identity and cwd inside this worktree or its owned output checkout. selector-fixture-cleanup.json and the base I1e cleanup JSON record the proofs and empty remaining-process lists. No process from another job was signalled.

## Required CPU graph observation

Command, executed once without a baseline requirement:

`node "$INPUT/deadline.mjs" 180 node tools/qa/traffic_wave_metrics.mjs --out "$OUT/current-wave.json"`

Exit 0. current-wave.json/current-wave.log/current-wave.exit record 8 links, valid=true, passed=true, mean=0.5786257862296773 and minimumDirection=0.3870967741935484. Every direction exceeds the unchanged .25 floor. baselineMean and improvementPp are null because no baseline was requested; the .15 improvement requirement is inapplicable to this run. This is a CPU signal-model observation with no traffic-performance or visual claim. No real-graph failure was hidden by tuning.

## Contracts, references, scope and final review

REQUIRES passes 3/3 on pinned BASE; Provides passes 2/2 on final source. contract-details.json also confirms all three original required expressions remain present in final source. The exported functions implement their named behaviors. No synthetic admission marker is used.

The supplied facts.json/references.md classify traffic_plan.test.mjs as the corridorPass regression; gfx/xb2b_report.mjs has unrelated baselineMean display fields. The tool is the write-set producer. E10 census, NX20 inputs and script hygiene are read-only regression gates. audit references checks the five unique supplied read-only files.

Every additional nonempty code literal, named function and file path, plus the old moved literals, was searched with git grep -n -F on BASE across the test and tool trees. additional-grep-queries.json records all 199 exact commands and exits; 107 have no hit. additional-grep.raw.txt and additional-grep-classification.jsonl preserve every unique hit with exact path, line, source and matching terms. Of 865196 hits, 864011 are unrelated lexical occurrences or unchanged provider uses, 1161 are in the supplied read-only regression/reference files and 24 are in the writable tool. There are no additional direct consumers. An initial combined keyword query hit its deadline; the completed separate-query run is the acceptance evidence.

The staged E10 census passes 3/3. SPECCHK scans all 3 newly tracked mjs files with zero pinned-Git, host-path or box-path patterns. Script hygiene passes all 87 tests, scanning the unchanged 1774-file inventory with zero unallowlisted or stale findings. Existing names, assertions, fixture enumerations and allowances remain unchanged. See census-tracked.tap, regressions.tap, scope-details.json and delivery-verification.log.

Only these five files change: tools/qa/traffic_wave_metrics.mjs; tests/qa/nx301_wave_evidence.test.mjs; tests/qa/fixtures/nx301/graph.mjs; tests/qa/fixtures/nx301/loader.mjs; docs/NX301_REPORT.md. There are no incidental or untracked deliverable paths. All files outside WRITE_SET are unchanged. The report in OUT is byte-identical to this file. The detached control checkout is removed after evidence collection. OUT/self_review.md maps every TASK and A0–A4 item to commands, exits and evidence as the final review step.

No network fetch, download, install, real GPU, browser capture, runtime tuning, generated production artifact, push, deployment, release or child agent is used. World/render diagnostics and GPU evidence are N/A. Selector timing is descriptive; no performance result is gated on wall-clock noise. GO applies to this scoped audit deliverable, with the inherited failures/skips above retained for the later Linux CI run.

## NX301 (2026-11-12)

QA probabilities need structural and numerical validation before aggregation. Empty cohorts and zero eligible sample denominators represent unavailable evidence. Keep those diagnostics distinct from measurable values below a quality floor, and keep a CLI import-safe so deterministic fixtures exercise the same report path. Retain the exact old sampling/arithmetic as an independent valid-input oracle. Use loader controls only as synthetic evidence, and verify native-host failures against the pinned base before attributing them. This lesson is append-ready; KNOWLEDGE.md is unchanged.

STATUS: GO
