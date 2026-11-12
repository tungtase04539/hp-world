# NX287 — HLOD palette component validation

The implementation passes its new regression and the required focused regressions. Job acceptance is NO-GO: an incorrectly typed base in a selector retry caused a prohibited full selection to start. That owned process group was stopped after detection. This report records the violation separately from inherited test failures.

Base captured before edits: `1a577891ce34d4a40343cc5f864b4ae3137e0533`.
Branch: `mac/NX287`. Environment: native arm64 macOS, Node v24.22.2.
Evidence: `/Users/macstudio/hp-world-work/jobs-out/NX287/` (abbreviated as OUT below).

## Cause and change

The old decoder filtered malformed entries and accepted vectors whose first three components were outside the byte range or were not finite numbers. Uint8 writes could wrap or become zero; unusable distances could leave token zero selected. The exact base probe returned normally and changed `[40,50,60]` to `[44,255,0]` for roof `[[300,-1,NaN]]`.

The selected tables now decode and validate every entry before the first colour write. Invalid vectors produce English technical errors with table kind, authored index and component index. Invalid hex payload types produce the same controlled validation error. Both tables are checked even when only one face class, or no vertices, is present. Invalid entries are never filtered out.

Array, rgb, srgb and hex forms retain their precedence, including table aliases and nullish fallback. Both primitive and boxed hex strings remain accepted. Valid fractional values remain fractional during matching and use the existing Uint8 conversion at the write. Metadata and extra vector components are retained. The vertex loop, return identity, threshold, distance, tie order, packed layout and worker interfaces are unchanged.

## TASK and numeric checks

| Requirement | Result | Evidence |
| --- | --- | --- |
| TASK 1: complete selected-table validation | PASS | Every first component triple must contain finite numbers in inclusive `[0,255]`; 288 invalid-component combinations cover both tables, three positions and three vector forms. |
| TASK 2: refusal before any mutation | PASS | Exact corrupt-roof probe, invalid first/last and sparse entries, unused opposite table, empty vertices, shared buffers and overlapping aliases. Every backing byte is compared on refusal. |
| TASK 3: valid semantics and ABI | PASS | In-place identity, offsets, lengths, guards, normal-Y `>=89`, squared RGB distance, lower authored-index ties and fractional conversion; frozen caller/data hashes. |
| TASK 4: controls and independent parity | PASS | 1,458 grid vertices plus all 127 generated tokens: 30 roof and 97 wall entries, 1,585 vertices total. Whole backing buffers match the independent ranking reference exactly. |
| Provides | PASS | Export regex and imported function behavior; no caller argument, import or sibling runtime dependency added. |

The new file has 19 tests: final 19 pass, 0 fail, 0 cancelled, 0 skipped, 0 TODO. The unchanged production source produced 7 pass and 12 behavioral failures, all missing expected rejection. The 7 valid-input controls already passed on that source. The final test file, including the boxed-string compatibility control, was also run identically on the detached base: 7 pass/12 fail. hex-compat-red.log records the intermediate compatibility guard failure that this control caught before correction. Existing malformed packed-buffer and late-response tests remain byte-identical and pass.

Runtime/test editing ended at 15:18:25 UTC, approximately T+58 minutes, before the T+80 feature cutoff. Final A2 and A3 both passed after that edit. Remaining work is validation, reporting and cleanup.

## A0–A6

| Gate | Verdict | Commands, exits and evidence |
| --- | --- | --- |
| A0 instructions and contracts | PASS source checks | Read CLAUDE.md and relevant KNOWLEDGE.md sections on XB8a, packed HLOD, ring ownership and brand checks. AGENTS.md and APPROACH_NX287.md are absent in this checkout. `dl 60 node OUT/contracts.mjs base` and `final`: exit 0; Requires 5/5 and Provides 1/1 using JavaScript RegExp with flag m against captured base blobs and final sources. |
| A1 census/callers | PASS | Required pinned-base grep: exit 0, nine original read-only hits preserved verbatim. Ten added hits belong only to the private test. Supplemental symbol/error grep: four base hits and 7 final hits, all implementation-local. The added local hexValue has zero base hits and two final decoder hits. See census-base.txt, census-final.txt, symbols-base.txt, symbols-final.txt and hex-symbol-*.txt. |
| A2 failing first | PASS | Exact prescribed command below: base exit 1, final exit 0; base-red.tap, final.tap and base-probe.json. Production was unchanged when the red result was captured. The host uses its default spec reporter at the prescribed .tap paths. |
| A3 focused regressions | PASS | Exact prescribed command below: exit 0; 11 pass, 0 fail/skip/TODO. regressions.log and regressions.exit. |
| A4 selector | FAIL workflow and incomplete broad validation | Initial/final JSON exits 0, full=false, 354/1,508 selected. Both correctly pinned whole runs reached the server group, then exit 124 at 1,800 seconds. The 128 non-server files completed. Bounded server followups completed two slices and interrupted two others; complete 354-file validation was not achieved. |
| A5 diagnostic | ADVISORY-FAIL | Existing browser and automation package were available. `dl 900 node OUT/diag-runner.mjs` ran the unchanged diag module with `--software --quality lite --port 53886`: exit 1, 7 console resource 404s. One CPU SwiftShader browser, no GPU lease; all job-owned browser handles and loopback server closed in finally. diag.log. |
| A5 water | PASS | `dl 180 env HPW_DEBUG_DIR=OUT node tools/waterbfs.mjs`: exit 0; all five destinations reachable; debug PNG retained in OUT. waterbfs.log. |
| A6 contracts/scope/brands/census | PASS measured checks | Brand CLI exit 0; changed-file scanner exit 0; census exit 0, 3/3 tests; diff whitespace check exit 0. Exactly the three allowed files differ. All eleven read-only fingerprints remain equal to the base. |
| A6 i18n | base/env | `dl 300 node tools/check_i18n_js.mjs --ci`: exit 1 on both revisions, 9,600 strict findings in 918 owner files. Complete output is byte-identical; cmp exit 0. No localized literal or baseline was changed. |

Trusted dependency admission owns the external merge-log gate. Dispatch supplies XB8aFUFU evidence at planning log line 3754 (abbreviated commit 92dae349, 05:10). No final_gate.log exists in this checkout; it was not independently re-read and no admission marker was fabricated.

Commands for A2 and A3, each wrapped by the supplied OUT/deadline.mjs helper:

```sh
dl 600 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=540000 tests/gfx_nx287_hlod_palette_validation.test.mjs
dl 1200 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=1140000 tests/gfx_xb8a_remap.test.mjs tests/nx174_horizon_t01.test.mjs
```

A6 commands:

```sh
dl 180 node tools/ci_brand_grep.mjs --json
dl 300 node tools/check_i18n_js.mjs --ci
dl 300 node --import ./tests/net/register.mjs --test tests/e10_hermetic_census.test.mjs
```

## Selector evidence and process incident

The required initial JSON inspection confirmed exactly three changed paths and full=false. The first run used the correct pinned base and the exact requested --run command, but spent time in an inherited I1e fixture leak and hit the outer deadline after entering the 226-file server group. Evidence: selection.json and selector-attempt1.log; exit 124.

The next invocation incorrectly used `1a577891ce34d4a403cc5f864b4ae3137e0533`. The selector falls back to a full selection for an unknown base. It planned 1,508 files and began the 639-file root group before its owned process group was killed. The captured log contains 59 passing display rows and one failing display row before termination; these are partial output, not a completed suite or accepted validation. The wrapper recorded exit 1 after the kill. Evidence: selector-attempt2-invalid-base.log and invalid-base-incident.json. This breached the pinned-base and no-full-suite requirements and determines NO-GO.

The corrected repeat obtains BASE from the pre-edit capture, checks that it matches contracts-base.json and resolves as a commit, then inspects fresh JSON for that exact argument before --run. selection-run3.json confirms the correct base, full=false and the same 354 selected files. It also reached the server group before exit 124. The original selector and its assertions are unchanged.

After the boxed-string compatibility edit, final A2/A3 were rerun and passed. Fresh selection-final.json confirmed full=false and exactly the same 354 paths. The long selector had already passed its root group before this compatibility edit; final A2/A3 and A6 cover the final source bytes.

The whole-run deadline prevented a 354-file aggregate TEST_SELECT line. The unchanged primer runTests export is therefore used on three disjoint slices of the same selected server group, at its original serial concurrency. Each followup has a 900-second deadline. Literal completed-batch output:

```text
TEST_SELECT pass=527 fail=2 files=100 ms=899521 skip=1
TEST_SELECT pass=154 fail=0 files=26 ms=272080
```

Followup 1 (indices 0–99): exit 1 with the first literal line above; both failures reproduce on base. Followup 2 (100–199): exit 124 after 237 passing display rows, during nx112_u18_cohort.test.js. At serial concurrency, the preceding 24 files completed. Followup 3 (200–225): exit 0 with the second literal line above. The interrupted NX112 file passed all six tests on the detached base in 99,925 ms.

Followup 4 resumed index 124 through 199, including NX112, under a 720-second cap that reserved cleanup/report time. It exited 124 near nx92_food_proofs.test.js after 292 passing display rows and three failure display rows. These partial rows are not an aggregate result or proof that all 76 files completed. The three failed titles are from NX140 and also fail on base; that base run has 0 pass/3 fail and reports child-rss-ceiling before handler-fault observations. Complete candidate failure diagnostics were not emitted before interruption. Remaining broad coverage is unverified and no checks were weakened, skipped by name or edited to hide it.

The exact whole-run commands used the captured BASE for the valid invocations:

```sh
dl 60 git grep -n -E 'horizon_buffers\.js|remapHorizonColours|HLOD colour remap|HLOD palette' "$BASE" -- 'tests/**' 'server/test/**' 'tools/**'
dl 180 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base "$BASE" --json --no-cache
dl 1800 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base "$BASE" --run --no-cache
```

Followup commands used OUT/server-followup.mjs, which checks the pinned full=false selection and calls the unchanged primer runTests export: `dl 900 node OUT/server-followup.mjs 0 100`, then `100 100`, then `200 100`; the final resume was `dl 720 node OUT/server-followup.mjs 124 76`. Logs/exits are server-followup-1 through -4 and server-followup-summary.json.

The I1e test failed on both candidate and detached base with `ENOENT: scandir /proc`, then left two interval fixture children alive on each revision. Ownership was established from process ancestry and fixture arguments. Only those four fixture processes were killed; both test runners remained alive and retained the failures. All four exits were verified. The repeat guard applies the same cleanup only after observing the reproduced failure. Evidence: selected-base-i1e.log, i1e-cleanup.json, i1e-cleanup-verified.json and i1e-guard.log.

A process-inspection helper initially printed unrelated working-directory metadata when lsof returned a transient nonzero exit during a PID race. It was replaced with inspection restricted to the recorded selector process group. No unrelated process was signalled or file edited.

## Base comparisons and limits

A detached worktree at the captured base was created in OUT/base. Its dependency links point to the same preinstalled server and QA packages; no packages were installed. The initial NX07 comparison without those links produced an extra missing-package failure; that invalid comparison is preserved as selected-base-nx07-unlinked.log, and the linked rerun is authoritative.

Failures reproduced on the detached base across completed groups:

| File | Failures | Classification/evidence |
| --- | ---: | --- |
| tests/nx86_mackit_negative_fixture.test.mjs | 4 | base/env: unavailable Linux prctl symbol; selected-base-early.log. |
| tests/v2/g16a_ingestion.test.mjs | 1 | base/env: existing content/v2/so16/art.json generated-output mismatch; selected-base-early.log. |
| tests/v2/i1e_activation.test.mjs | 1 | base/env: Linux /proc process census; selected-base-i1e.log. |
| tests/v2/nx07_migration_scope.test.mjs | 2 | base/env: Linux supervisor rejects darwin; selected-base-nx07.log. |
| tests/v2/nx46_so_release_metadata.test.mjs | 1 | base/env: same generated-art mismatch; selected-base-nx46-nx75.log. |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | 4 | base/env: Linux supervisor/startup barrier failures; selected-base-nx46-nx75.log. |
| tests/pages/build_pages.test.mjs | 2 | base/env: existing build-plan and release-refusal checks; selected-base-pages.log. |
| tests/pages/glb_parts.test.mjs | 1 | base/env: existing build-plan check; selected-base-pages.log. |
| tests/pages/nx83_release_fixture_lifetime.test.mjs | 3 | base/env: same fixture-consumer failures; selected-base-pages.log. |
| tests/i18n/nx131_js_scan.test.mjs | 1 | base/env: existing version:1 inventory baseline gap; selected-base-other.log. |
| server/test/i1a_economy.test.js | 1 | base/env: missing Linux /work directory; selected-base-server.log. |
| server/test/i1e_internal.test.js | 1 | base/env: Linux /proc/self/task process-child path; selected-base-server.log. |

The first ten rows account for twenty first-attempt failures matching test location, name and leading diagnostic in failure-comparison-attempt1.json; the final two rows add two server failures from completed followup 1. The first attempt also had a catalog-scratch cleanup assertion in build_pages and elapsed-time assertions in ds_fanout and ds_panel that did not reproduce in the detached-base batch. They are recorded as unreproduced first-attempt failures, not claimed as base/env. The base tool batch completed 51 pass/1 fail; the base Pages batch completed 42 pass/6 fail.

The corrected whole run and completed first server followup have 22 matched failures and no unmatched failures in failure-comparison.json. The only normalized diagnostic value is the process ID in /proc/self/task/PID/children. Base server controls completed 12 pass/2 fail. The three additional NX140 titles in interrupted followup 4 reproduce on base in selected-base-server-late.log, with the candidate diagnostic limitation described above. No additional functional failure was attributed to the HLOD change.

The advisory diagnostic is not a look, real-GPU, performance, phone or Gate B certificate. No new GPU or timing acceptance gate was added. All new fixtures are inline and self-made; they use no host paths or historical Git inputs. Existing selected tests remain unchanged.

## Fingerprints and scope

SHA-256 values:

| File | Base | Final |
| --- | --- | --- |
| js/gfx/lod/horizon_buffers.js | ee2111224d751fc52cbcbe227fbe742769dedd366800202e6c200f4984e4d920 | c5483b55a82f5bfce390c7d1f62c239c61cee5cff88899cbff7284afcb54c9cc |
| js/gfx/lod/horizon_data.js | 14bb77c8d2d862ed85d16401466205914b7d14435fd7b7969d77da37a8fd09d2 | unchanged |
| js/horizon_worker.js | fe5183417394551a7cdbf0c9540ef94b0719034116825e8a938b342035cac6b7 | unchanged |
| js/gfx/lod/horizon_look.js | 2269658203ca0d405938e99e0f9e8675d0fd3ea9ac967cb541116b8b79a83f7b | unchanged |
| tests/gfx_xb8a_remap.test.mjs | 19304eadd9d96ac264798fa4fa42b0e5a949dff3848eca57a878da04d7218678 | unchanged |
| tests/gfx_nx287_hlod_palette_validation.test.mjs | new | 376758dcf19d3affa1be0c71d4fc1fea4ff7d82297b41b59c8632ca777be4086 |

Complete frozen fingerprints, including NX174, the NX87 sample registry, the generator, localization baseline, scanner, CLAUDE.md and KNOWLEDGE.md, are in contracts-base.json and contracts-final.json. All eleven read-only files are unchanged. The required census rows at samples.json:221/1084, gfx_xb8a_remap:6/8/9/10, nx174:44, generator:2 and i18n baseline:9350 remain unchanged.

The write set is one existing runtime module, one private test and this report. No other runtime module, caller, packet/cache ABI, generated token, route, cell, catalog row, dependency, asset, library, owner default, look or hold was changed. Activities, Board API v1, fishing/kite and Gate B surfaces retain their sources.

Runtime brand scans are byte-identical on base/final: 918 files, 0 hits, 77 allowed matches and 0 stale entries. The 60-entry allowlist validates. Pure scanBrandText and brandHits checks of all three changed files have no new hits or raw candidates; brand-scope-audit.json records the final report hash. New errors use English; existing localized literals and snapshots are preserved.

The report is copied byte-for-byte to OUT/NX287_REPORT.md. Final path/whitespace audit and report equality are checked before commit. OUT/commit.txt records the resulting commit; OUT/self_review.md maps TASK/A0–A6 and host constraints to PASS/FAIL with commands and evidence. The prohibited full selection and incomplete broad validation remain required FAILs, so the job is not marked GO.

## NX287 (2026-11-12)

Validate the complete selected palettes before mutating shared packed buffers. Check numeric type, finiteness and the inclusive byte range before nearest-colour matching. Preserve fractional components until the existing Uint8 write, and test unused tables, invalid tails and overlapping views.

Carry the pinned base as captured data through every selector invocation. Validate fresh selection JSON against the exact argument immediately before --run: an earlier full=false result does not protect a manually retyped retry, and an unknown base can expand the selection to the full suite. A stopped prohibited run remains a workflow failure.

STATUS: NO-GO: an invalid-base retry started a prohibited full selection; broad selected validation remains incomplete
