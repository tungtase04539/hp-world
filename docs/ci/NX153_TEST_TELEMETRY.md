NX153_TELEMETRY_EVIDENCE: /Users/macstudio/hp-world-work/jobs-out/NYGa; acceptance stopped at the mandatory single-test selection guard.

NYGa delivers a draft artifact reader, reservation ledger and injected-exec launcher. This is NO-GO for merge: the selector chose 39 tests, and the packet guard requires exactly tests/qa/nx153_telemetry.test.mjs. The instruction “If selection includes another test, preserve JSON and stop/report” was followed. No candidate test, historical reader CLI, or rerun was executed after that rejection.

Pinned base and initial HEAD: 650d82970c16fa174c973dec3b5bd1255a3d68ce. Branch: mac/NYGa. The stale local noibo ref was never a diff target. Dependency commit 19ba163d55de391c8137a6b63b4727f2b98e83f7 is present. The packet supplies the exact dependency text NOIBO_MERGED NXUaF 19ba163d5 19:26; a matching runtime merge-log line was not available in the admitted checkout and is not claimed as verified.

reruns executed: 0. No SSH, container runtime, transport, browser, install, download, GPU work, child agent, push, deployment, daemon restart, credentials, account-home read or other test suite was used. No base/env failures are claimed: no selected tests were executed.

The candidate exports CI_TEST_TELEMETRY_VERSION, readCiTestTelemetry, validateTargetedReruns and launchTargetedRerun. It contains bounded artifact IO, identity validation, distinct measurement sources, a lazy tracked-helper import guarded against ambient runner argv, exact pinned-file/command validation and atomic durable reservations before the injected exec port. These are implementation descriptions, not accepted behavioral proofs. The unchanged synthetic regression covers the requested negative controls, but its final green result is missing.

Evidence and command outcomes (all commands used the verified native run-deadline.mjs after setup; no GNU timeout):

| Command / evidence | Exit | Result |
|---|---:|---|
| TAR SHA/path/type inspection, tar-listing.json, setup.json | 0 | 3,148 members; 70,267,684 member bytes; only NYGa-in root, plain files/directories |
| Initial extraction call using system Python filter argument | 1 | Unsupported keyword; no member extracted; validated extraction without that argument succeeded under 60 s |
| acceptance --mode inputs / inputs.json | 0 | Exact packet hash and membership checks passed |
| acceptance --mode requires / requires.json | 0 | All five pinned source exports present |
| node --test --test-concurrency=1 tests/qa/nx153_telemetry.test.mjs / base-red.tap | 1 | At pinned base before implementation: 14 explicit missing-behavior assertion failures, zero loader errors |
| primer/test_select.mjs --base PIN --json --no-cache / selection.json | 0 | full=false; 39 selected out of 1,388 |
| acceptance --mode selection --selection selection.json / selection-guard.json | 1 | only-new-telemetry-test=false; all other selection checks passed |
| acceptance --mode final / contracts-pre-report.json | 0 | REQUIRES, Provides, all three changed paths and brand scan passed |
| Required selected --run, focused final-green and reader CLI over 34 mirrors | — | Withheld after the binding stop/report gate; not PASS |

The selector emitted this literal planning line (not a test-execution result):

```text
TEST_SELECT_INFO base=650d82970c16fa174c973dec3b5bd1255a3d68ce changed=3 selected=39/1388 full=no graph_ms=1008 parsed=4316 reparsed=4316
```

TEST_SELECT execution line: NOT PRODUCED. Neither attached nor host primer was invoked with --run after the guard failed. A pass/fail TEST_SELECT line cannot truthfully be reported. selection.json retains every selected file and dependency reason. Examples include tests/pages/build_pages.test.mjs depending on the report and tests/ai/ds_bestof.test.mjs reaching the new test through tools/ai/ds_lib.mjs. The selected set was not widened, filtered or overridden.

Regression SHA-256, identical before/after implementation: 248e9a05c289fa5829de5575c9064daa0f840ced9a054ea8667718440b9a9e17. The base-red assertion is “missing behavior: bounded CI telemetry reader and persisted fake-exec launcher must exist”. The code was absent when that test ran. Final-green evidence remains absent.

Verified inputs and report artifacts:

| Artifact | SHA-256 |
|---|---|
| NYGa-in.tar | e08c02a2ac473e2c6b96d3061a343af604d5e7cd11ad4c3547196d0f46ebf8b3 |
| NYGa-in.tar.sha256 | ca7a4fbdcb57b4c3df663898b83ac5596019498684d52caed0f36e96ea0af7c3 |
| input/source-manifest.json | 226571de56e037030f4d243f187a51970c89992f152cdf2aa5150dab09e93e3f |
| input/runs-manifest.json | c4b8e9009e7e7e973f01b17c917176f5a5502fd98b4478c194fccc8d9e8f95af |
| input/contention.json | ff9d177d4bb3384e456835dc91a986663fd97111e1f79e0a3cce18e1abbfade9 |
| input/contention-facts.md | 49907ecbdfe0997873e90562e6c5607c30a425180a493b4293fdf89c92883557 |
| input/facts.md | 815d3984f93bf2d53215ad7b689e07b12068a4b7a47d9035ea78d29e60fde619 |
| input/SHA256SUMS | fe9c96522206fab8a32787c0adbb6b528f8359b0c1cc9e3698f47801e010b6a9 |
| candidate tools/qa/ci_test_telemetry.mjs | 4e1f6f92d2054b611125342983c27dc1dfb956becda2f8845d0920dda760162c |
| selection.json | f47ceb50b5f42c590cfdbfc050526fc7b5ad1b773d53ad7bf7d320d6d2b61509 |
| reference-history.json | c29dbeb342c0baab028db7bc65b177f25d91179a3c40b1837c326e22e92762ac |

The following tables are read-only report calculations from the already SHA-verified packet summaries. They are not output from the unaccepted candidate reader. reference-history.json retains the calculation results. Each summary row is kept in its source run/file/group; missing samples stay UNMEASURED. No test timing was measured on this host. Candidate failure-category counts, per-row telemetry digests and validated unknown counts are unavailable because the 34 required reader commands were not run.

Reference inventory: 34 completed mirrors; 43,942 summary rows; status counts pass=42614, fail=1322, skip=6. Historical per-file memory is UNMEASURED. Exact per-run CPU and memory limits are not inferred from concurrency, image or live configuration.

Raw coverage: 13742471394ffe6f8130098fed66e3e2156ffd38 has 1,395 JUnit files and 67 retained failed logs; 8f55e83e5a660867787931c04e04d47b28c4c721 has 1,372 JUnit files and 60 retained failed logs. Thus 2,767/43,942 rows have a corresponding raw JUnit file in the packet (some killed reporters are partial). The other 32 mirrors have summary/results only for per-file evidence; their container.log and DONE are present. A failed-log absence for a passing row is expected. No raw.log.gz, rerun*, bisect* or duplicate ci/ inputs were used.

Correlation: concurrency 8 ends at 433f29fb3 (2026-11-10T05:37:30.411Z), and concurrency 16 starts at f849c84a7 (2026-11-10T14:53:01.685Z). Image changed at the same boundary. Failures and durations subsequently drift within concurrency 16. These observations do not isolate concurrency as the cause.

Image A (all concurrency-8 samples): sha256:c14a93495d99d0fc0d82b30247f977865ac938e9b8dbd6abf83766b2359f3585. Image B (all concurrency-16 samples): sha256:18762ad2691907cd28adbc993dca9328f127725a582a723341dca550949058b3.

Three NYG files, durations grouped by concurrency and the exact image above (all units ms):

| File (group) | n at 8/A | median ms at 8/A | n at 16/B | median ms at 16/B | overall median ms | max ms |
|---|---:|---:|---:|---:|---:|---:|
| tests/nx38_generator_output.test.mjs (net) | 0 | UNMEASURED | 19 | 367576 | 367576 | 900052 |
| tests/v2/g11_property.test.mjs (v2) | 14 | 9508 | 20 | 23628.5 | 20493.5 | 118558 |
| tests/voice_qa/host.test.mjs (extra) | 14 | 106292 | 20 | 270167 | 202531.5 | 900116 |

NX38 has no concurrency-8 sample because it was added after the switch. The packet records G11 internal runtime 91,991 ms in 1374247 and 115,891 ms in 8f55e83 against its unchanged 90,000 ms assertion. The 900 s outer deadline and 780 s headroom target are historical budgets, not new host-dependent thresholds.

Twenty slowest file/group pairs ranked by median observed duration across available mirrors; samples can differ because files were added later:

| File (group) | n at 8/A | median ms at 8/A | n at 16/B | median ms at 16/B | overall median ms | max ms |
|---|---:|---:|---:|---:|---:|---:|
| tests/gfx_xb2c_health.test.mjs (net) | 13 | 2907 | 20 | 900009.5 | 899944 | 900035 |
| server/test/v2_migrate.test.js (server) | 14 | 265509 | 20 | 582261.5 | 529060 | 900140 |
| tests/pages/nx83_release_fixture_lifetime.test.mjs (pages) | 0 | UNMEASURED | 7 | 369427 | 369427 | 742589 |
| tests/nx38_generator_output.test.mjs (net) | 0 | UNMEASURED | 19 | 367576 | 367576 | 900052 |
| tests/v2/nx08_phone_contract.test.mjs (v2) | 11 | 80303 | 20 | 292264 | 283211 | 404705 |
| server/test/nx144_gift.test.js (server) | 0 | UNMEASURED | 1 | 249633 | 249633 | 249633 |
| tests/voice_qa/host.test.mjs (extra) | 14 | 106292 | 20 | 270167 | 202531.5 | 900116 |
| server/test/nx91_eat.test.js (server) | 0 | UNMEASURED | 1 | 186153 | 186153 | 186153 |
| server/test/so_v2.test.js (server) | 14 | 63294.5 | 20 | 150479.5 | 138668.5 | 376997 |
| server/test/nx112_u18_cohort.test.js (server) | 0 | UNMEASURED | 2 | 135883.5 | 135883.5 | 149706 |
| tests/pages/rel1_headers.test.mjs (pages) | 14 | 160530 | 20 | 54811.5 | 124969.5 | 278777 |
| tests/pages/rel2_release_blockers.test.mjs (pages) | 14 | 194540 | 20 | 57216 | 121135 | 279784 |
| tests/pages/build_pages.test.mjs (pages) | 14 | 493806.5 | 20 | 52934.5 | 117197.5 | 712413 |
| tests/pages/glb_parts.test.mjs (pages) | 14 | 202459 | 20 | 50844 | 114370.5 | 249767 |
| server/test/nx102_route_census.test.js (server) | 0 | UNMEASURED | 3 | 109929 | 109929 | 391147 |
| server/test/jobs4_port_service.test.js (server) | 14 | 52473.5 | 20 | 119925.5 | 109589.5 | 279582 |
| server/test/nx100_shop_notices.test.js (server) | 0 | UNMEASURED | 1 | 106898 | 106898 | 106898 |
| server/test/nx140_gateway_seq_fuzz.test.js (server) | 0 | UNMEASURED | 3 | 101824 | 101824 | 148579 |
| tests/v2/nx104_bot_log_census.test.mjs (v2) | 0 | UNMEASURED | 1 | 94491 | 94491 | 94491 |
| tests/v2/nx113_b1_report.test.mjs (v2) | 0 | UNMEASURED | 2 | 84576 | 84576 | 97422 |

reference-durations.csv preserves every observed per-run duration for these file/group pairs, with full source SHA, run time, concurrency, full image ID, plan n/id and status. SHA-256: 62daca9108e2ff1264401515469156faddcb04d13c212b8fb9918d5d3a9d0f0a.

Fails/run trend (reference summary status counts, not candidate failure categories; runAt is summary metadata, not an invented start time):

| Run | runAt UTC | conc/image | seconds | rows | fail | skip | fail % |
|---|---|---|---:|---:|---:|---:|---:|
| cb226077e | 2026-11-08T16:04:53.703Z | 8/A | 1799 | 1205 | 28 | 0 | 2.32 |
| b8973a229 | 2026-11-08T19:10:47.960Z | 8/A | 1228 | 1215 | 28 | 0 | 2.30 |
| ee5b399bd | 2026-11-08T19:53:16.575Z | 8/A | 1235 | 1216 | 31 | 1 | 2.55 |
| d9038e807 | 2026-11-09T00:16:53.685Z | 8/A | 1188 | 1226 | 20 | 1 | 1.63 |
| b479650e2 | 2026-11-09T00:47:12.336Z | 8/A | 1175 | 1226 | 21 | 1 | 1.71 |
| fd8c77cfd | 2026-11-09T01:12:43.292Z | 8/A | 1210 | 1227 | 22 | 1 | 1.79 |
| 0959827c9 | 2026-11-09T01:34:09.778Z | 8/A | 1013 | 1238 | 28 | 1 | 2.26 |
| a15639243 | 2026-11-09T02:08:23.515Z | 8/A | 1022 | 1238 | 25 | 1 | 2.02 |
| 0f1503866 | 2026-11-09T02:50:44.324Z | 8/A | 1971 | 1238 | 27 | 0 | 2.18 |
| 0941afee4 | 2026-11-09T03:32:34.105Z | 8/A | 1909 | 1238 | 24 | 0 | 1.94 |
| 6f1db5556 | 2026-11-09T04:15:52.029Z | 8/A | 1915 | 1238 | 27 | 0 | 2.18 |
| 9dfadac0d | 2026-11-09T08:03:37.288Z | 8/A | 2240 | 1239 | 24 | 0 | 1.94 |
| 30fba188d | 2026-11-09T09:42:42.735Z | 8/A | 2221 | 1239 | 24 | 0 | 1.94 |
| 433f29fb3 | 2026-11-10T05:37:30.411Z | 8/A | 1965 | 1251 | 20 | 0 | 1.60 |
| f849c84a7 | 2026-11-10T14:53:01.685Z | 16/B | 2373 | 1296 | 38 | 0 | 2.93 |
| 544dd32b9 | 2026-11-10T16:24:36.641Z | 16/B | 2475 | 1300 | 39 | 0 | 3.00 |
| 0ed513bc2 | 2026-11-10T17:44:52.630Z | 16/B | 2111 | 1301 | 41 | 0 | 3.15 |
| befe55662 | 2026-11-10T18:54:14.693Z | 16/B | 2434 | 1309 | 46 | 0 | 3.51 |
| a71c292b2 | 2026-11-10T20:07:59.953Z | 16/B | 3653 | 1312 | 46 | 0 | 3.51 |
| 28ab55681 | 2026-11-10T21:08:37.225Z | 16/B | 2050 | 1317 | 41 | 0 | 3.11 |
| 268c2603c | 2026-11-10T22:01:57.231Z | 16/B | 2408 | 1320 | 47 | 0 | 3.56 |
| 2dc68dfef | 2026-11-10T23:06:16.802Z | 16/B | 2400 | 1324 | 42 | 0 | 3.17 |
| 2f84726de | 2026-11-10T23:57:00.062Z | 16/B | 2444 | 1327 | 44 | 0 | 3.32 |
| 4086f6d16 | 2026-11-11T00:49:30.727Z | 16/B | 2427 | 1328 | 47 | 0 | 3.54 |
| 319c0818d | 2026-11-11T01:42:30.493Z | 16/B | 2521 | 1332 | 49 | 0 | 3.68 |
| ecdbef7d3 | 2026-11-11T02:34:53.419Z | 16/B | 2503 | 1334 | 48 | 0 | 3.60 |
| f3c69c0a2 | 2026-11-11T04:27:30.530Z | 16/B | 2587 | 1339 | 45 | 0 | 3.36 |
| 8899bf788 | 2026-11-11T05:41:44.306Z | 16/B | 2218 | 1342 | 50 | 0 | 3.73 |
| 924a4b97b | 2026-11-11T07:56:33.794Z | 16/B | 2184 | 1343 | 53 | 0 | 3.95 |
| f3e0d216d | 2026-11-11T08:48:33.101Z | 16/B | 2300 | 1345 | 45 | 0 | 3.35 |
| ad37da55e | 2026-11-11T11:11:09.418Z | 16/B | 3854 | 1354 | 53 | 0 | 3.91 |
| 8f55e83e5 | 2026-11-11T13:34:08.457Z | 16/B | 5538 | 1372 | 60 | 0 | 4.37 |
| 137424713 | 2026-11-11T15:25:19.076Z | 16/B | 4243 | 1395 | 67 | 0 | 4.80 |
| 4085b610b | 2026-11-11T16:46:10.152Z | 16/B | 3380 | 1418 | 72 | 0 | 5.08 |

Confounders and limits: concurrency and image changed together; test populations and source revisions changed; later drift occurs within one concurrency/image pair; hardware/load observations and historical per-file peak memory are missing; deadline-censored durations and incomplete raw reporters limit causal interpretation. Passing local tests would not prove a CI repair, and no final local tests passed in this job.

Proposed CI actions belong to the orchestrator: evaluate CI_CONCURRENCY, serialOnly, and host scheduling using headroom and bounded lifetimes; isolate image and concurrency when comparing conditions; if later authorized, use at most 20 total measured file executions in a single persistent reservation ledger, with exact SHA/image/CPU/memory and deadlines. Post-merge CI is the proof of a CI fix. No configuration, runner, state, serial.json, NXUb.md or .job.hold edit is proposed here. The retired files were not present as tracked paths in this checkout; the exact three-file allowlist establishes no edits elsewhere. The historical laptop fallback expired at 2026-11-12 15:23 UTC+7; no planned laptop fallback or cx lane.

Candidate limits pending behavioral verification: 64 MiB/run, 8 MiB/file, 10,000 directory entries, 20,000 JSON/plan/summary records, 2 MiB/line, depth 4; overrides can only reduce bounds. Missing optional raw evidence is recorded, partial reporters cannot establish pass, and JSON/NDJSON truncation or identity conflicts are rejected. peakSource values distinguish GNU-time KiB child maximum, fresh-container cgroup bytes and sampled process-tree totals. The launcher has no execute CLI or default transport; a durable reservation precedes injected exec, and attempted execution credit is never returned. Stale lock recovery intentionally fails closed. These behaviors require the unchanged regression to pass before acceptance.

Required work remaining: resolve the selection-gate/spec mismatch with the owner/orchestrator without changing this task’s allowed scope or weakening assertions; obtain the required single-test selection guard; then run the required host and packet selector commands and unchanged focused regression; execute only the artifact reader sequentially over all 34 mirrors; inspect category/provenance/unknown counts and preserve per-mirror hashes; obtain missing runtime REQUIRES_LOG evidence or an explicit resolution. No rerun or alternative lane is a fallback for this gate.

Append-ready lessons (KNOWLEDGE.md remains unchanged):

- A dependency selector can conservatively select repository-wide consumers of new docs/tests even when the implementation imports only builtins and a lazy helper. A strict single-test guard must be reconciled before execution, not bypassed by editing selection JSON.
- Preserve a pre-implementation behavioral red result and the exact regression hash; source/Provides/brand markers alone cannot establish the reader or reservation ledger works.
- Historical missing raw memory/evidence stays unknown. Concurrency/image correlation and later drift must be reported separately from proof, which requires post-merge CI.
- A reservation must be durably consumed before an execution port is called; failures and crashes cannot refund a limited measurement budget.

The final exact command ledger is acceptance-commands.json; contracts-scope-brands.json, diff-stat.txt, scope.json, commit.json and self_review.md contain the closing checks. The native NYGa_REPORT.md is a byte-identical copy of this repository report.

STATUS: NO-GO: selection guard rejected 39 tests; final-green regression and 34 reader runs remain unverified
