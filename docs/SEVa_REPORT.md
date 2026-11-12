# SEVa — Taxi chậm khi kẹt xe giờ tan tầm

Pinned base/source SHA: `5a3d75c049b1d2fd84a0b33dcd1f362f6671fd99`; implementation commit: `ce5282f5620edc7d91cc9d1f6d824269fdbe85c9`; branch: `mac/SEVa`. Native macOS arm64, Node 24.22.2. Evidence filenames below are relative to the task evidence directory E. Final report commit metadata is recorded in `commit.json`.

## Result and fixed offer terms

The base's taxi offer has no congestion terms, its ETA ratio is 1, and a 36 km/h recording retains violations grade 1.25. Both new files were run before production edits: their first test fails with `SEVa congestion undefined`. The final test sources also fail on a detached checkout of the pinned base with 15 feature assertion failures, one passing disabled-registration control, and no skip/TODO/import/syntax/timeout failure.

Taxi policies now derive congestion from the trusted offer position and `Math.floor(input.at)`, using shared `zoneOf` and `streetEventsAt`. The active taxiDelay occurrence with the smallest ID supplies its ID, type, zone and bilingual title. Missing street tables, invalid positions and schedule errors return null; the policy then omits the key. Other job contexts keep their existing values. Server policies remain async and solo policies synchronous; existing v2 registration gates remain intact.

`TAXI_CONGESTION.overspeedKmh = 25` is an owner-tunable proposal. A taxi task validates these fixed terms, derives `etaMul = 40/25 = 1.6`, and scales ETA and default booking time before filtering the shift. Explicit booking times stay fixed. Stored/accepted terms survive movement and event expiry. A memoised shallow table/defaults copy changes only the interval overspeed threshold; road and telemetry data retain identity. It does not clone the large transport table.

The HUD has exactly one new statement after the original red-signal statement. It keeps the speed limit, includes the content title when the complete hint fits 64 characters, and uses the same traffic interval rule for the overspeed cue. The original three hint lines are byte-identical. There is no new Vietnamese literal in production JavaScript.

## Measured rule results

| Fixture measurement | Control | Congestion |
| --- | ---: | ---: |
| Taxi overspeed limit | 40 km/h | 25 km/h |
| ETA, same seed and route | 267.4071788542631 s | 427.851486166821 s |
| Default booking, 100 m approach | 13370.358942713156 ms | 21392.57430834105 ms |
| Minimum duration | 137.13188659192977 s | 137.13188659192977 s |
| 36 km/h violations grade | 1.25 | 1 |
| 36 km/h quality | 1.25 | 1.175 |
| 21.6 km/h time grade | 1 | 1.25 |
| 21.6 km/h quality | 1.075 | 1.25 |

ETA and booking ratios are exactly 1.6 in `congestion_table.json`. Server/solo policy contexts deep-equal for K2 at game hours 9, 10, 11 and 8.99; K5 at absolute game hour 31; K1 at 10; and outside the play radius. K2 starts at 9 inclusive and ends at 11 exclusive. K5 at 31 is congested. Quiet taxi tasks and both xe om tasks deep-equal their captured base tasks. Fare/pay formulas, minimum-duration code, validation, xe om's existing event modifier and content tables are unchanged.

## TASK and A0–A6

| Requirement | Result | Command/evidence |
| --- | --- | --- |
| TASK 1: pure shared schedule resolver, exact shape and shallow memoisation | PASS | `final.tap`; `audit.json`; frozen output, bad-shape and identity assertions |
| TASK 2: trusted server/solo policy contexts | PASS | PGlite offers, real `/v1/jobs4` handlers and persisted task in `final.tap`; `congestion_table.json` |
| TASK 3: fixed taxi ETA, booking and interval limit | PASS | Both drive speeds, shift-filter boundary, invalid context and xe om controls in `final.tap` |
| TASK 4: one HUD statement, bounded bilingual hint and cue | PASS | Calm label, 9 m/s cue and worst-case vi/en hints in `final.tap`; original lines checked by `audit.json` |
| TASK 5: hermetic solo/shared/mount and server tests | PASS | 16/16 plain and 16/16 with register, zero fail/skip/TODO |
| A0: guidance and pinned source contracts | PASS | `requires.json`: 14/14; CLAUDE.md and relevant KNOWLEDGE.md sections read |
| A1: pre-edit pinned-base census | PASS | `census.txt` (73 lines), `census-zone-audit.txt`, `census-decision.txt`; no fixture/census allowance edits |
| A2: base red and final regression | PASS | `base-red.tap`, `base-final-tests.tap`, `final.tap`, `final-loader.tap`; exits 1, 1, 0, 0 |
| A3: required neighbours and source checks | PASS with inherited environment results | Detailed table below; old assertions untouched |
| A4: context parity, ratios and driving grades | PASS | `congestion_table.json`, `congestion-base.json`, `audit.json` |
| A5: required exact selector command | FAIL | `selection.json`: full=false, 516/1589 files. Required 2700 s run exited 124 during nx176_jobs_limits, without a footer. Frozen continuation covered all 516 files; details below. |
| A6: scope, Provides, syntax and preservation | PASS | `audit.json`: eight allowed paths, six Provides, seven syntax checks, 16 read-only hashes; `diff-stat.txt` |
| Validation restriction: no GPU/browser | FAIL | The selector's existing G17b DOM browser harness and its repeated base comparisons ran. The task's Node-only restriction should have blocked that harness. No further browser checks were launched after this was identified. |

## Commands and exits

`dl` denotes the local Node deadline helper, with a detached child, bounded SIGTERM/SIGKILL escalation and exit 124 on timeout. No full suite was requested or run.

| Gate | Command | Exit/result |
| --- | --- | --- |
| A0/A1 | `dl 60 node E/preflight.mjs` | 0; contracts and census captured before source edits |
| A2 | `dl 900 node --test --test-concurrency=1 --test-timeout=840000 tests/v2/seva_taxi_delay.test.mjs server/test/seva_taxi_delay.test.js` | Base 1; final 0: 16 pass |
| A2 loader control | Same command with `--import ./tests/net/register.mjs` | 0: 16 pass |
| A3 V2 | Required 12-file command: g5c_transport, g5c_mounts, g5a_common, g5a_boundary, g5g_rules, g5g_contracts, g5g_solo, nx118_rack_fit, nx25_transport_ports, g5d_acceptance, i1f_engine, g15a_street | 1 on candidate and base: 92 pass, 20 identical missing-three import failures, three inherited skips |
| A3 V2 loader control | Same unchanged 12 files with `--import ./tests/net/register.mjs` | 0: 143 pass, three inherited skips |
| A3 server | Required jobs4_transport_engine, jobs4_transport_ride, nx99_ride_quality and nx110_transport command | 0: 127 pass, zero fail/skip/TODO |
| A3 census | Required e10_hermetic_census, nx225_hermetic_census and rel1_worker_imports command with register | 0: 13 pass, zero fail/skip/TODO |
| A3 JS i18n | `dl 300 node tools/check_i18n_js.mjs --ci` | 1 on both trees; zero added/removed fingerprints against base |
| A3 content i18n | `dl 300 node tools/check_i18n_content.mjs --ci` | 0; existing 167 findings allowed by the unchanged baseline |
| A3 brands | `dl 300 node tools/ci_brand_grep.mjs` | 0; zero hits, zero stale allowances |
| A4 | `dl 60 node E/evidence.mjs` | 0 |
| A5 selection | Required selector `--base 5a3d75c049b1d2fd84a0b33dcd1f362f6671fd99 --json --no-cache` | 0; full=false |
| A5 run | Required selector with `--run --no-cache`, deadline 2700 s | 124; interrupted at nx176_jobs_limits; no final TEST_SELECT line |
| A5 continuation | `dl 1500 node E/run-selected-tail.mjs` | 0: 913 pass, zero fail, three inherited skips; 90 files |
| Committed capture checks | NX111 cadence/social, NX112 u18 cohort and NX140 fuzz file, unchanged assertions | 1: the three capture files pass 10/10; all three remaining NX140 failures reproduce on base |
| Committed SEVa checks | Same exact A2 command | 0: 16 pass, zero fail/skip/TODO |
| A6 | `dl 90 node E/audit.mjs` | 0 |

The required plain V2 import failures reproduce with the same names, error messages and counts on the detached base (`neighbours-base-compare.json`). The three inherited skips concern historical G5c/G5g source parity and the absent G5c attachment. The loader control exercises those modules without changing assertions. JS i18n has 9149 strict findings on both trees; the shipped baseline already has 20 outstanding findings on base and candidate. `i18n-compare.json` proves zero added/removed fingerprints. No baseline was edited.

## Selector coverage and inherited results

The required selector ran before the implementation commit and reached its exact 45-minute limit. It completed the 284 client files and a 142-file serial server prefix, then was interrupted in `test/nx176_jobs_limits.test.js`. No full-run footer was emitted; no aggregate result is synthesized. `recovery-coverage.json` records the ordered prefix and the frozen remainder. The continuation uses the official exported runner on the interrupted file in full plus every later selected file, without recalculating selection or dropping a file. The union is all 516 selected files, rather than the full 1589-file suite.

Actual continuation footer, scoped to its 90 files:

`TEST_SELECT pass=913 fail=0 files=90 ms=711139 skip=3`

| Failed file from the original run | Exact base comparison / disposition |
| --- | --- |
| tests/nx86_mackit_negative_fixture.test.mjs | base/env: four matching failures; unavailable prctl |
| tests/v2/g16a_ingestion.test.mjs | base/env: same art.json output mismatch |
| tests/v2/g17b_cups_tab_dom.test.mjs | base/env: DOM snapshot flake on both trees; base repeat reproduces the same 1280 px night assertion and zero-versus-18 SVG dimensions |
| tests/v2/i1e_activation.test.mjs | base/env: same missing /proc cleanup failure |
| tests/v2/nx07_migration_scope.test.mjs | base/env: same two migration fixture failures |
| tests/v2/nx46_so_release_metadata.test.mjs | base/env: same art.json output mismatch |
| tests/v2/nx48_asset_manifest.test.mjs | base/env: same SHA-256 repository manifest-pin refusal |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | base/env: same four fixture lifetime failures |
| tests/v2/nx76_phone_fixture_ownership.test.mjs | base/env: same eight NX08 startup failures |
| tests/pages/build_pages.test.mjs | base/env: same HEAD-plan/refusal checks; the full parallel base Pages group also reproduces NX106's shared scratch-directory census race |
| tests/pages/glb_parts.test.mjs | base/env: same HEAD-plan source-context refusals |
| tests/pages/nx83_release_fixture_lifetime.test.mjs | base/env: same three assertions, append-barrier and missing-input/helper issues; dynamic PIDs, temporary names and runtime counters differ |
| tests/i18n/nx131_js_scan.test.mjs | base/env: same baseline coverage assertion; no finding was added |
| server/test/i1a_economy.test.js | base/env: same durable-reopen failure |
| server/test/i1e_internal.test.js | base/env: same ENOENT at /proc/self/task/owned-PID/children |
| server/test/nx140_gateway_seq_fuzz.test.js | base/env: same assertion locations and values; resource-baseline child-rss-ceiling prevents the same replay controls |
| server/test/nx111_ride_cadence.test.js | Pre-commit HEAD context, resolved by the required local commit; committed test passes |
| server/test/nx111_social.test.js | Pre-commit HEAD context, resolved by the required local commit; committed file passes |
| server/test/nx112_u18_cohort.test.js | Pre-commit dirty-source refusal, resolved by the required local commit; committed file passes |

All 19 failed files have a completed disposition: 16 base/env and three resolved commit-context failures (`base-comparison-summary.json`, `postcommit-resolution.json`). NX111 computes a digest with `git show HEAD` for tracked source files; the new staged module cannot exist in that HEAD until committed. NX112 explicitly refuses a runtime diff from HEAD. Their unchanged three files pass 10/10 after commit. NX140 uses a different harness and is classified separately against base. No failed assertion was weakened or removed, and these inherited failures are not the reason for NO-GO.

The I1e Linux cleanup test left owned interval fixtures alive. They were stopped only after ancestry and working-directory checks; the failure was retained. Evidence is in `selector-owned-fixture-cleanup.json` and the per-comparison cleanup records. An initial comparison helper encountered a process-exit race after cleanup; its log is retained and excluded, and the corrected candidate/base comparison completed. The temporary detached base checkout was removed after comparisons.

## Preservation, census and remaining gaps

Only the eight WRITE_SET paths change. All old tests and census/fixture rows are unchanged. The generated `jobs_transport.json`, event/content titles, common telemetry/validation, shared index, clock/schedule/zone implementation, offer engine, v2 integration, trace files and KNOWLEDGE.md remain unchanged. The new rule module SHA-256 is `0ebe134b310ca985fab7240621bdb2078a874a54f1fa2936ccc991a7b557d8f3`. Read-only hashes, source diff/stat, Provides and syntax results are in `audit.json`.

The Jobs app offer card has no congestion preview. The trace row flip is pending the later single trace package. No GPU performance claim is made. The existing G17b DOM test launched its browser harness through the selector and the repeated comparisons; this exceeded the task's no-browser restriction and is a validation deviation attributable to this job. The SEVa tests themselves use Node, pure rules, a document double and in-memory PGlite. No push, deployment, release, dependency installation or child agent was used. Completed code and this report are committed only on this branch; `commit.json` records their SHAs and tree. Functional SEVa checks pass; the required selector deadline and the no-browser deviation prevent GO.

## SEVa (2026-11-13)

Persist event terms when an offer is issued. Resolve zones and schedules through shared rules; use the trusted offer position while keeping initial telemetry on its authored road. Adjust expected time together with the speed limit so compliant driving keeps its time grade. Preserve the large table's identities and override only the interval defaults. Keep the mandatory HUD limit when optional event copy would exceed the hint slot.

STATUS: NO-GO: required exact selector timed out; the inherited DOM browser harness exceeded the task's Node-only restriction
