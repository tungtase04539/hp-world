# TRJAMR — narrow gridlock resolver

The A2 candidate failed and was reverted. The delivered traffic runtime is byte-identical
to pinned BASE; the remaining traffic jams are not fixed. Only read-only QA measurement,
a failing-first QA regression and this report are retained.

Started: 2026-11-13 20:26:10 UTC / 2026-11-14 03:26:10 ICT.
Branch: `mac/TRJAMR`. BASE captured before edits: `370a0e7dafae78ea84b3f230ee15e2dc500afc2e`.
Evidence root: `/Users/macstudio/hp-world-work/jobs-out/TRJAMR`.
Initial report committed before T+20: `11af3d9a8`.
Rejected A2 runtime snapshot: `9260d138bda99be2b9d137b9c132699684d00064`.
Runtime restoration: `6ee36e872`; feature-test removal: `b2d366a71`.
Retained QA tool/test commits: `282cdb4d8`, `f798df3cd`.
Feature work stopped at about T+27, before T+110/T+165. No retune was recorded.
No A3/A4 candidate matrix was launched, and no completed matrix cell was rerun.

## A0 — inputs and contracts

Read CLAUDE.md, relevant traffic and §8e KNOWLEDGE.md, docs/TRJAM_REPORT.md,
attached ref/APPROACH_CD12R.md §1–3 and ref/REJECTED.md. KNOWLEDGE.md and the
previous report are read-only. All 18 pinned-BASE REQUIRES/REQUIRES_NOT pass
(`requires.json`). No stale local noibo ref was used.

Archive SHA-256:
`91a010d1bd8ca2c486007ee82de7faf485a89cc9c03864b2b960c71a68e7cad2`.
All 1,870 members are safe relative regular files/directories; all 1,770 SHA256SUMS
entries pass. Extraction completed within 60 s. Python 3.9 lacks the tar `filter`
argument, so extraction used the already validated regular-only members.
Evidence: `TRJAM-in.tar.listing.json`, `attachment-verify.json`.

Attached cand1 runtime patch/test tar match the previous report:
`6b74a8e2c4fc03384a8e685cfe5c84d8ac29a65199f9003e8c06af185376d2fd` /
`3d44687c2cf7ddabf6d8d33287987087ed404823cf69ddc2bec504d10448bef3`.
The prior tests and pinned BASE copies were reused, then exported on rejection.

## A1 / A3a — measured BASE envelope and cap

The attached BASE manifest matches traffic hashes but contains no runner hashes;
it was not admitted as rep1. Both repetitions were run fresh from pinned BASE,
sidecar on: `base1` (one worker) and `base2` (two workers), combined concurrency
three. base2 began before T+5. Each completed 54 harness cells plus 36 headline
areas (66 Node jobs); both completed before T+25 with zero runner failures.

Commands, with OUT/INPUT set to this job and <=1800 s deadlines:
`python3 tools/qa/trjam/run_piece.py run base1 --revision 370a0e7dafae78ea84b3f230ee15e2dc500afc2e --kind full --workers 1`
and the same command for base2 with `--workers 2`.
Source manifests are sealed in `ev/base1/` and `ev/base2/`; runner hashes were
recorded before launch in `base-runner-manifest.json` and remained unchanged.
The first analysis observed a still-partial matrix; it was refreshed after the
remaining cells completed, without rerunning simulations.

The unchanged `port.py analyze compare base1 base2` reports 54 harness / 36 headline,
zero changes, zero gateWorse and zero DMeanFailures. All 66 normalized raw payloads
match (source-path metadata excluded; only wallS and fleet.ms timing fields excluded
inside simulation payloads). All **138 metric-unit envelopes are zero**.
Exact rows, per-bin churn and input SHA-256s: `base-envelope.json`.

Churn counts road-agent spawn+despawn in three fixed 600 s bins per bubble,
including initial fill in bin 0. There are 162 measured bins per repetition.
Median BASE churn = **673.5**; `clamp(floor(0.02×673.5),1,2)` = **2**.
`RETIRE_CAP_10MIN = 2`. The analyzer ignores the initial enumeration fleet,
which has no samples; it does not omit any sampled bubble.

Chronology deviation: A2 development diagnostics ran before this completed
cap/envelope freeze. No A3/A4 candidate number preceded it, but the literal
"before any candidate number" requirement is not claimed passed.

## Frozen A4 gates

Before A3/A4, the report fixed: >=8/12 P bubbles <900 s; no BASE max <120 s newly
>=120 s; EVERY harness-tier (27 summed) and EVERY minutes×tier×seed headline
unit (three areas summed) episodes >120 s <=BASE+envelope. No floor exception.
Tier mean road speed >=BASE-envelope and stationary >10 s share <=BASE+envelope;
headline area×tier×duration three-seed mean lock max <=1.10×BASE; unchanged D
comparator passes and ĐBP T3 seed3 not worse. Every cell must respect the rolling
600 s in-view retire cap, with zero headline retires; dormant cells must be
raw-scalar identical; zero new frozen-observer events and zero walker overlaps.
CPU: six interleaved T1 seed1 pairs, median update ms <=BASE+5%.
These gates were not relaxed after A2 failed.

## BASE floor / envelope table

The candidate matrix column is unmeasured throughout: A2 blocked admission.
Envelope is |rep1−rep2|, without a tolerance added to a deterministic result.

| Unit | BASE rep1 | BASE rep2 | Envelope | A4 candidate |
| --- | ---: | ---: | ---: | --- |
| harness/T1/episodes | 963 | 963 | 0 | Not run |
| harness/T3/episodes | 3676 | 3676 | 0 | Not run |
| headline/15/T1/s1/episodes | 0 | 0 | 0 | Not run |
| headline/15/T1/s2/episodes | 0 | 0 | 0 | Not run |
| headline/15/T1/s3/episodes | 55 | 55 | 0 | Not run |
| headline/15/T3/s1/episodes | 0 | 0 | 0 | Not run |
| headline/15/T3/s2/episodes | 0 | 0 | 0 | Not run |
| headline/15/T3/s3/episodes | 0 | 0 | 0 | Not run |
| headline/30/T1/s1/episodes | 0 | 0 | 0 | Not run |
| headline/30/T1/s2/episodes | 0 | 0 | 0 | Not run |
| headline/30/T1/s3/episodes | 63 | 63 | 0 | Not run |
| headline/30/T3/s1/episodes | 0 | 0 | 0 | Not run |
| headline/30/T3/s2/episodes | 0 | 0 | 0 | Not run |
| headline/30/T3/s3/episodes | 0 | 0 | 0 | Not run |

## BASE city flow

Mean of bubble means over each bubble's 5 s sidecar samples; stopped share means
stationary >10 s. The full candidate flow/ĐBP/D gates were not run.

| Tier | Road speed m/s rep1 / rep2 | Stopped share rep1 / rep2 | Envelope |
| --- | ---: | ---: | ---: |
| T1 | 4.289989 / 4.289989 | 18.731696% / 18.731696% | 0 |
| T3 | 3.808777 / 3.808777 | 26.568536% / 26.568536% | 0 |

## BASE harness — all 54 cells

Both measured repetitions agree in every row. Candidate max/episodes, activation
counts by walk/exit/cycle, pass/replan and in/out-of-view retires are **not measured
for these matrix cells**; no A2 local replay is substituted for an A3/A4 cell.
The rejected cand1 comparison (40 T1 /124 T3 total probe retires) remains historical.
Its in/out-of-view split was not measured in the attached report.

| Tier | Bubble | BASE max s (both reps) | BASE >120 s episodes (both reps) | Max / episode envelope |
| --- | ---: | ---: | ---: | ---: |
| T1 | 0 | 1717.50 | 242 | 0 / 0 |
| T1 | 1 | 1772.80 | 472 | 0 / 0 |
| T1 | 2 | 9.95 | 0 | 0 / 0 |
| T1 | 3 | 10.95 | 0 | 0 / 0 |
| T1 | 4 | 49.45 | 0 | 0 / 0 |
| T1 | 5 | 6.75 | 0 | 0 / 0 |
| T1 | 6 | 49.15 | 0 | 0 / 0 |
| T1 | 7 | 46.35 | 0 | 0 / 0 |
| T1 | 8 | 64.35 | 0 | 0 / 0 |
| T1 | 9 | 20.95 | 0 | 0 / 0 |
| T1 | 10 | 1234.20 | 94 | 0 / 0 |
| T1 | 11 | 9.05 | 0 | 0 / 0 |
| T1 | 12 | 18.90 | 0 | 0 / 0 |
| T1 | 13 | 49.35 | 0 | 0 / 0 |
| T1 | 14 | 1797.15 | 85 | 0 / 0 |
| T1 | 15 | 22.25 | 0 | 0 / 0 |
| T1 | 16 | 4.95 | 0 | 0 / 0 |
| T1 | 17 | 77.65 | 0 | 0 / 0 |
| T1 | 18 | 14.00 | 0 | 0 / 0 |
| T1 | 19 | 10.65 | 0 | 0 / 0 |
| T1 | 20 | 42.65 | 0 | 0 / 0 |
| T1 | 21 | 90.85 | 0 | 0 / 0 |
| T1 | 22 | 1753.40 | 28 | 0 / 0 |
| T1 | 23 | 145.05 | 2 | 0 / 0 |
| T1 | 24 | 52.65 | 0 | 0 / 0 |
| T1 | 25 | 1145.35 | 40 | 0 / 0 |
| T1 | 26 | 50.15 | 0 | 0 / 0 |
| T3 | 0 | 1266.80 | 580 | 0 / 0 |
| T3 | 1 | 1753.35 | 1021 | 0 / 0 |
| T3 | 2 | 44.75 | 0 | 0 / 0 |
| T3 | 3 | 20.65 | 0 | 0 / 0 |
| T3 | 4 | 145.85 | 416 | 0 / 0 |
| T3 | 5 | 6.35 | 0 | 0 / 0 |
| T3 | 6 | 120.25 | 1 | 0 / 0 |
| T3 | 7 | 1096.05 | 143 | 0 / 0 |
| T3 | 8 | 59.85 | 0 | 0 / 0 |
| T3 | 9 | 1788.20 | 329 | 0 / 0 |
| T3 | 10 | 237.55 | 27 | 0 / 0 |
| T3 | 11 | 1361.85 | 35 | 0 / 0 |
| T3 | 12 | 51.55 | 0 | 0 / 0 |
| T3 | 13 | 83.55 | 0 | 0 / 0 |
| T3 | 14 | 1799.95 | 226 | 0 / 0 |
| T3 | 15 | 45.75 | 0 | 0 / 0 |
| T3 | 16 | 6.15 | 0 | 0 / 0 |
| T3 | 17 | 80.45 | 0 | 0 / 0 |
| T3 | 18 | 12.50 | 0 | 0 / 0 |
| T3 | 19 | 1087.35 | 560 | 0 / 0 |
| T3 | 20 | 45.75 | 0 | 0 / 0 |
| T3 | 21 | 91.60 | 0 | 0 / 0 |
| T3 | 22 | 1789.00 | 40 | 0 / 0 |
| T3 | 23 | 145.05 | 4 | 0 / 0 |
| T3 | 24 | 145.15 | 18 | 0 / 0 |
| T3 | 25 | 1707.75 | 169 | 0 / 0 |
| T3 | 26 | 1733.00 | 107 | 0 / 0 |

## BASE headline — all 36 areas

All BASE repetitions agree; the candidate headline matrix, its retire total and
three-seed D/lock comparisons were not run. Area names follow the frozen runner.

| Minutes | Tier | Seed | Area | BASE lock max s (both) | BASE >120 s episodes (both) |
| ---: | --- | ---: | --- | ---: | ---: |
| 15 | T1 | 1 | Centre | 52.65 | 0 |
| 15 | T1 | 1 | ĐBP | 60.05 | 0 |
| 15 | T1 | 1 | Cầu Đất | 60.45 | 0 |
| 15 | T1 | 2 | Centre | 54.60 | 0 |
| 15 | T1 | 2 | ĐBP | 64.10 | 0 |
| 15 | T1 | 2 | Cầu Đất | 58.90 | 0 |
| 15 | T1 | 3 | Centre | 807.20 | 55 |
| 15 | T1 | 3 | ĐBP | 62.50 | 0 |
| 15 | T1 | 3 | Cầu Đất | 59.70 | 0 |
| 15 | T3 | 1 | Centre | 58.20 | 0 |
| 15 | T3 | 1 | ĐBP | 61.30 | 0 |
| 15 | T3 | 1 | Cầu Đất | 70.50 | 0 |
| 15 | T3 | 2 | Centre | 61.95 | 0 |
| 15 | T3 | 2 | ĐBP | 65.40 | 0 |
| 15 | T3 | 2 | Cầu Đất | 71.15 | 0 |
| 15 | T3 | 3 | Centre | 56.85 | 0 |
| 15 | T3 | 3 | ĐBP | 64.10 | 0 |
| 15 | T3 | 3 | Cầu Đất | 96.15 | 0 |
| 30 | T1 | 1 | Centre | 52.65 | 0 |
| 30 | T1 | 1 | ĐBP | 61.40 | 0 |
| 30 | T1 | 1 | Cầu Đất | 64.25 | 0 |
| 30 | T1 | 2 | Centre | 56.20 | 0 |
| 30 | T1 | 2 | ĐBP | 64.10 | 0 |
| 30 | T1 | 2 | Cầu Đất | 58.90 | 0 |
| 30 | T1 | 3 | Centre | 1707.20 | 63 |
| 30 | T1 | 3 | ĐBP | 62.50 | 0 |
| 30 | T1 | 3 | Cầu Đất | 64.60 | 0 |
| 30 | T3 | 1 | Centre | 59.70 | 0 |
| 30 | T3 | 1 | ĐBP | 61.30 | 0 |
| 30 | T3 | 1 | Cầu Đất | 115.60 | 0 |
| 30 | T3 | 2 | Centre | 61.95 | 0 |
| 30 | T3 | 2 | ĐBP | 65.40 | 0 |
| 30 | T3 | 2 | Cầu Đất | 71.15 | 0 |
| 30 | T3 | 3 | Centre | 58.60 | 0 |
| 30 | T3 | 3 | ĐBP | 65.85 | 0 |
| 30 | T3 | 3 | Cầu Đất | 96.15 | 0 |

## A2 — failing-first results and rejection

New feature tests self-register first and dynamically import repo modules. On
exact BASE, all three feature regressions fail by AssertionError, with no skip
or timeout (`a2-red-base.log`, `a2-red-t3-walk.log`). The 900 s dormancy test passes.
Candidate plain and preload runs each finish **5 tests: 4 pass, 1 fail, 0 skips**
(`a2-candidate-plain.log`, `a2-candidate-preload.log`). The fifth case is the
retained QA churn regression; it is distinct from the three feature regressions.

| Case | BASE | A2 candidate | Result |
| --- | --- | --- | --- |
| TRJAMR walker mutual wait clears, T3 b11 car1110 / walker776 | 301.7 s | 90.75 s, zero swept pair overlaps | Pass |
| TRJAMR impossible exit replans, T1 b14 stop-line bikes | still on e411 after 300 s | target bodies leave | Exit assertion passes; does not prove a legal replan |
| TRJAMR committed cycle clears, real CD10 graph | 507.6 s | **302.7 s** | **FAIL: requires <300 s** |
| 900 s dormancy | Pass | Pass | 18,000 per-tick state hashes and RNG counts equal |
| QA road churn / bin boundary / no simulation write | AssertionError with BASE sidecar | Pass | Kept regression |

T1 b1's initially chosen pair already has body overlap on BASE (5,440 sampled
steps vs 3,022 in the early candidate diagnostic). It cannot certify an absolute
zero-overlap gate. The permitted T3 b11 pair was therefore used. Its independent
oracle uses the actual SUV half-length 2.25 m (2.9 m only for van/truck), and checks
8 interpolated centre/yaw samples between each 50 ms observation. An initial
worst-case 2.9 m SUV proxy was corrected before the final safety assertion.
This correction changes fixture geometry, not the assertion or traffic runtime.

The committed pair is car444 / car468. At t=213.25 it forms the aged cycle at
(-541,-470). 444 has exitRoom ok and receives a 20 s G3 pass, but its physical
kinematic blocker 468 still prevents movement. 468 has an occupied exit
(free 0.85 m, need 13.6 m, tail311). The pass does not clear this pair. The
candidate eventually relies on retirement after stationary >=300 s, so it
cannot satisfy the unchanged <300 assertion in this replay. No body guard,
retirement minimum, assertion or floor was weakened. No constants retune was made.
Trace: `cycle-trace.json`; this local 600 s diagnostic records four retires,
two in view and two out of view, across its separate sets. It is not a tier matrix.

The full requested M1 negative cases, all three complete walker/vehicle/parked-prop
oracles, G4 once/cap/RETIRE_IN_VIEW=false policy matrix and full safety gate were
not completed after A2 rejection. They are unresolved required checks, not passes.
The rejected tests were removed from delivered HEAD and retained in the archive.

## R2 — actual e411→660 cause on pinned BASE

T1 b14 bike199 is at s=71.886107, e411 L=120.276093, rb=6.659294,
unsignalised stop=73.636107, !controlPassed. At t=23 s its exitRoom is
`{need:11.34597396850586, free:9.682467460632324, ref:622, routeNull:false}`,
with no tail/pending body on that impossible storage branch. The final exit
length is 9.682467460632324 m. Route failure is not the only impossible-exit case.

This sampled bike is already inside the existing replan cutoff
(71.886107 <120.276093−6.659294−1). The unchanged capacityReplan chooseNext returns
`{e:411,dir:0,cos:1,blocked:true}`. The static outgoing geometry/legal-direction
facts are retained in `r2-geometry.log`, with the dynamic BASE attempt in
`exit-alternate-t1.log`. Therefore bypassing the stop-line cutoff alone cannot
fix this sampled root. The A2 exit assertion can pass through the approved
no-alternate retirement fallback; it is not evidence that a route was found.

`candidate-source-review.json` proves chooseNext, walkerLimit and spawnAllowed
were byte-identical function bodies in the candidate. No spawn/fill/density,
signal, map, Opera placement or live change was made.

## A3 / A4 / A6 — not admitted

A3's sealed 12-bubble + headline probe was not run because A2 remained red.
No >=8/12 claim, matched-tier episode claim or candidate headline comparison is
made. A4's full candidate matrix was not run. The report/cap freeze did precede
any A3/A4 numbers, but the stricter chronology deviation is disclosed above.

A6 is conditional on A3 passing and was not run: no GPU lease, browser launch,
screenshot, tier/GPU sample, 90 s dwell or diag claim. No functional or visual GPU
approval is inferred from Node tests. A5 CPU pairs were not run for the rejected
candidate. Restored runtime identity is not presented as a CPU measurement.

## A5 — delivered-tree regression checks

Traffic suite on detached pinned BASE: 138 tests, 115 pass, 6 fail, 11 skipped,
6 TODO. Final: 139 tests, 116 pass, the same 6 fail, 11 skipped, 6 TODO.
`test-comparison.json` compares failure names: **zero new failures**.
The six inherited cases are listed in that JSON and both traffic logs; they cover
CD12Rc/E3 geometry expectations, compound approach326 and a short turning court.
The new churn test passes both plain Node and the register preload. Its negative
control uses the exact BASE worktree sidecar and fails by AssertionError, without
skipping, timing out or modifying BASE. No existing assertions were edited.

Commands: <=1500 s per scoped traffic suite,
`node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/net/traffic_*.test.mjs`.
The full repository test suite was never run.

The supplied global and attached selectors have identical SHA-256:
`b787c706c256b349470c836de819baa09b98d29c7464513dee1170555298c01a`.
JSON selection and --run each have a 5400 s outer deadline. Selection is scoped,
not FULL: 86/1739 files before the supplied Darwin quarantine. The one Darwin
skip is base/env and is left to Linux CI. Existing browser-driven consumers are
allowed headless as selected; no new browser test was added.

```text
TEST_SELECT_INFO base=370a0e7dafae78ea84b3f230ee15e2dc500afc2e changed=5 selected=86/1739 full=no graph_ms=1869 parsed=5069 reparsed=5069
TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs (tools/qa/gfx/xb10_watchdog.mjs đọc /proc (macOS không có) ⇒ không giết con 'node -e while(true) {}' detached; 6 bản làm load Mac 115 lúc 22:50 13/11 (§8e #111), fixed by WDMAC) — base/env, laptop CI chạy lại trên Linux
TEST_SELECT_FAILED tests/e10_hermetic_census.test.mjs
TEST_SELECT_FAILED tests/gfx_ao1a_bake.test.mjs
TEST_SELECT_FAILED tests/net/nx79_road_scope_lifetime.test.mjs
TEST_SELECT_FAILED tests/nx86_mackit_negative_fixture.test.mjs
TEST_SELECT_FAILED tests/pages/build_pages.test.mjs
TEST_SELECT_FAILED tests/pages/rg4e_ui_text.test.mjs
TEST_SELECT_FAILED tests/v2/g3a_isolation.test.mjs
TEST_SELECT_FAILED tests/v2/g3c_isolation.test.mjs
TEST_SELECT_FAILED tests/v2/g4d_isolation.test.mjs
TEST_SELECT_FAILED tests/v2/i1e_activation.test.mjs
TEST_SELECT_FAILED tests/v2/nx07_migration_scope.test.mjs
TEST_SELECT_FAILED tests/v2/nx21_port_isolation.test.mjs
TEST_SELECT_FAILED tests/v2/nx75_migration_fixture_lifetime.test.mjs
TEST_SELECT pass=1153 fail=56 files=85 ms=1330267 skip=13
```

Selector baseline comparison: `selector-failure-comparison.json`.

53 final failure names reproduced on BASE; 53 have identical normalized assertion/error signatures. Zero new selector failures among the reproduced groups.

## Mac regression fixture cleanup

The original selected I1e fixture fails on missing Linux /proc, then leaves its
owned detached interval process and grandchild holding the test worker open.
The same failure/handle leak was reproduced on pinned BASE. Only those fixture
PIDs were stopped, deepest first, after recording live parent chains to this
job's launcher, PID start times, own log descriptors and cwd inside this
worktree or this job's BASE worktree. The selector then continued to its
remaining groups; no selected file was silently omitted and no shared process
was signalled. Evidence: `selector-owned-process-audit.json`,
`selector-owned-fixture-stop.json`, `base-v2-owned-process-audit.json`,
`base-v2-owned-fixture-stop.json`. This is base/env, not the feature rejection.

## A7 — scope, exports and restoration

Final intended files: docs/TRJAMR_REPORT.md, tools/qa/trjam/{port.py,sidecar.mjs,metrics.py}
and tests/net/traffic_trjamr_sidecar.test.mjs. All fit WRITE_SET. Incidental: none.
`runtime-restoration.json` records exact final BASE identity:
traffic.js `ed9f3721d72cc9392c623c6d5ca54a4331a43435fb9df9cd8c4cc9a6e59ffcb0`;
traffic_control.js `5c62820f7faa0741327e415c8e445edd7271ecf813e9e52b4d14b0b6d4247f0e`.
createJunctionControl and its original return keys remain unchanged. The rejected
GRIDLOCK Provides is deliberately absent in final runtime; this is not a GO.

Rejected export `cand2-a2-runtime.patch`: 30280 bytes,
SHA-256 `6df430b0eb51eab16c4680539726b9db73136e20401ddc69558cbe8dfc6c8d0d`.
`cand2-a2-tests.tar`: 163840 bytes,
SHA-256 `7c8ea3213d7e43b36bc84f769b3d41b4593acdc3f17a05031c681cbd49ebd2fe`; all seven regular fixture/test
files total <2 MB. `candidate-export.json` binds the rejected revision and members.
Test/runtime/tool/report commits are separate and use Vietnamese subjects with
the requested Co-Authored-By trailer. No push, deploy, release, package install,
download, paid API or sub-agent was used. No unrelated process was signalled.
The report is byte-identical in docs/ and OUT. Final self-review: `self_review.md`.

## TRJAMR (2026-11-14)

A 20 s walker-yield trigger can clear the permitted T3 b11 mutual wait while the
vehicle continues to respect walkerLimit. An impossible exit needs an actual
legal-alternate check: the sampled e411 root is already inside the old cutoff,
and capacityReplan still cannot choose a route. A controller pass can also be
ineffective when the physical kinematic blocker remains. Rare retirement with
a fixed >=300 s minimum cannot be used to claim a strict <300 s cycle test passed.
Keep both the physical guard and the failing gate, and reject the candidate.

TRJAMR_DECIDED: REVERTED

STATUS: NO-GO: A2 committed-cycle regression remains 302.7 s (requires <300 s); runtime reverted
