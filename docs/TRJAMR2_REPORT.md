# TRJAMR2 — physical deadlock recovery

The experimental resolver reduces the pinned cycle peak from 507.6 to 213.5 s.
It is rejected because e411 still fails under the unchanged visible-retire cap
and the literal zero-overlap oracle is nonzero. Traffic runtime was restored
to exact pinned BASE. Delivered changes are a read-only QA sidecar, two
failing-first QA tests, and this report. The traffic jams are not fixed in HEAD.

Started: 2026-11-13 21:45:40 UTC / 2026-11-14 04:45:40 ICT.
Branch: `mac/TRJAMR2`. Pinned BASE: `c2d31cf8834ab5a4968418cea567ad20e76c239b`.
Evidence: `/Users/macstudio/hp-world-work/jobs-out/TRJAMR2`.

## A0 / A1 — verified inputs and BASE reuse

All 19 BASE contract checks pass (`requires.json`). Read CLAUDE.md, relevant
KNOWLEDGE traffic/§8e/TRJAM lessons, docs/TRJAM{,R}_REPORT.md, attached
APPROACH_CD12R §1–3 and REJECTED.md. KNOWLEDGE and prior reports remain read-only.
Archive members were listed and checked as regular files/directories with no
links or traversal, then extracted locally. Python 3.9 extraction uses the
validated members (no unsupported filter argument).

Verified SHA-256:
- TRJAM-in.tar: `91a010d1bd8ca2c486007ee82de7faf485a89cc9c03864b2b960c71a68e7cad2`.
- cand2-a2-runtime.patch: `6df430b0eb51eab16c4680539726b9db73136e20401ddc69558cbe8dfc6c8d0d`.
- cand2-a2-tests.tar: `7c8ea3213d7e43b36bc84f769b3d41b4593acdc3f17a05031c681cbd49ebd2fe`.

`git apply --check` passed before applying cand2. Both BASE traffic SHA-256s
and every runner in base-runner-manifest.json match (`base-reuse-check.json`);
attached X/ev/base1 is admitted as BASE rep1. Attached base1==base2, all 138
metric-unit envelopes are zero; no fresh BASE matrix is necessary.

## A3a — frozen envelope, cap and A4 gates

This freeze precedes every A3/A4 candidate bubble number. Full exact envelope
copied to `base-envelope.json`. Median road spawn+despawn churn = 673.5;
RETIRE_CAP_10MIN = clamp(floor(0.02×673.5),1,2) = **2**.

Binding gates: >=8/12 P bubbles <900 s; no BASE max <120 s newly >=120 s;
every harness tier (27 summed) and every minutes×tier×seed headline unit
(three areas summed) episodes >120 s <=BASE+envelope. Every floor unit must pass.
Mean road speed per tier >=BASE−env and stationary >10 s share <=BASE+env.
Headline three-seed mean lock max <=1.10×BASE per area×tier×duration;
unchanged analyze.py D comparator passes; ĐBP T3 seed3 no worse.
Every cell <=2 in-view retires per rolling 600 s; zero headline retires;
report in/out-of-view and normal/deadlock totals against cand1 40/124.
Zero-activation cells must be raw-scalar identical. Frozen observer: zero new
safety events per cell; walker overlap zero. CPU six interleaved T1 seed1 pairs:
median update ms <=+5%. Traffic suite and scoped selector: no new failure.
A6 is functional GPU evidence only, serial gpulock, BASE/final T1+T3, Opera and
three worst P bubbles, 90 s dwell, actual tier/GPU, final diag.
No test limits, body guards, density, signals, graph or spawning may be weakened.

## Frozen floor and flow

| Unit | BASE | Envelope |
| --- | ---: | ---: |
| harness/T1/episodes | 963 | 0 |
| harness/T1/meanSpeed | 4.289989278645445 | 0.0 |
| harness/T1/stoppedShare | 0.1873169606944732 | 0.0 |
| harness/T3/episodes | 3676 | 0 |
| harness/T3/meanSpeed | 3.808776697862619 | 0.0 |
| harness/T3/stoppedShare | 0.2656853582892945 | 0.0 |
| headline/15/T1/s1/episodes | 0 | 0 |
| headline/15/T1/s2/episodes | 0 | 0 |
| headline/15/T1/s3/episodes | 55 | 0 |
| headline/15/T3/s1/episodes | 0 | 0 |
| headline/15/T3/s2/episodes | 0 | 0 |
| headline/15/T3/s3/episodes | 0 | 0 |
| headline/30/T1/s1/episodes | 0 | 0 |
| headline/30/T1/s2/episodes | 0 | 0 |
| headline/30/T1/s3/episodes | 63 | 0 |
| headline/30/T3/s1/episodes | 0 | 0 |
| headline/30/T3/s2/episodes | 0 | 0 |
| headline/30/T3/s3/episodes | 0 | 0 |

## A2 — first gate

The three unmodified feature assertions fail on exact BASE (0/3 pass, no skips
or timeouts): cycle 507.6 s, walker 301.7 s, e411 bikes remain stuck.
Evidence: `a2-red-base.log`. Conforming attempt 1 adds only G3a/G4d to cand2.
The committed cycle retains player pose, tick-4000 pin, 12000 ticks and <300 s.
The e411 case is no-alternate retirement; it is not evidence of a found route.
Remaining policy/oracle/dormancy checks and candidate gates are in progress.


## A2 decision — candidate rejected, runtime restored

Runtime snapshot `7298bba77`, feature tests `0ee516d73`; restore `1d2380be0`,
feature-test removal `9467c769c`. Two attempts, no constants retune. Attempt 2
restricts the repeated retirement-floor check to G4d, preserving ordinary G4.

| Pinned member | BASE peak stationary s | Candidate peak s |
| --- | ---: | ---: |
| car444 | 507.3 | 210.9 |
| car468 | 507.6 | 213.5 |

Set forms t=213.25. No pass, ineffective pass or replan for this pair. Deadlock
selection t=303.55 chooses car444; 1.5 s monotonic fade starts t=303.60 and kills
at t=305.10. One retire clears the pair. Evidence: pinned-candidate.json and
cycle-trace-cand3.json. The original <300 assertion passes unchanged.

A2 is still **FAIL**: T1 b14's earlier physical pair 187/214 retires 187 at 244.20,
using one visible slot; bike199 retires 305.10 using the second. Bike191 remains
on e411 at 500 s. The cap is 2 and was not bypassed. This is still a no-alternate
retirement case, not a found route. The literal zero swept-body-overlap gate
also fails for the committed pair: 2101 positive 50 ms intervals, already
present at pin200.05 (BASE has7999 positive intervals). BASE inheritance does
not make the required absolute-zero gate pass.

Attempt 2 preload: 12 tests, 10 pass, 2 fail; plain: 14 tests, 12 pass, 2 fail (the two
additional passes are the subsequently added read-only QA tests). No skips or
timeouts. Seven policy cases pass: frozen constants; both G3a blocker links;
0.5 m pass effectiveness; G4d complete live cycle/90 s persistence/200 s floor;
M2/partial/replan/pass exclusions with ordinary 300 floor; moving/non-walker M1
negatives and yielder retirement exclusion; once/cap/in-view=false policy.
900 s dormancy passes all 18000 per-tick state hashes and RNG counts.
Walker regression passes; its swept pair oracle is zero. Exit assertion fails
before its final zero-overlap assertion, so that complete oracle is not claimed.
Complete safety/fade certification is unresolved after the failing cycle oracle.

`cand3-runtime.patch`: SHA-256
`b901dc161d3dc349c85efdc58da1864e1b9df02b43c52df60640931e27bdc9cd` (32036 bytes).
`cand3-tests.tar`: SHA-256
`78a5c295432a018d654a90b3c0bdc20c5a6c8bdd0c05f7e3e82dd258db6100ed` (174080 bytes).
Runtime restoration hashes match exact pinned BASE. Feature tests leave HEAD
with the rejected runtime and are preserved in that archive.

A3/A4 were not admitted; no candidate bubble matrix number, CPU pair, GPU
capture or acceptance claim follows. A6 requires A3 pass and was not run.
Full repository suite was never run. Delivered-tree A5 regression checks and
final scope/self-review are in progress. Retained read-only sidecar tests fail
by AssertionError on BASE and pass both plain and preload; no skip or timeout.

## A3 / A4 — frozen BASE rows, candidate not admitted

All candidate max/episode/activation/pass/ineffective/replan/deadlock/retire
fields below are unmeasured. A2 local traces are not matrix results.
Each listed BASE max and episode envelope is zero. The full 138-unit table,
including every flow and headline mean, is in base-envelope.json.

| Tier | Bubble | BASE max s | BASE >120 s episodes | Candidate A3/A4 |
| --- | ---: | ---: | ---: | --- |
| T1 | 0 | 1717.50 | 242 | Not run |
| T1 | 1 | 1772.80 | 472 | Not run |
| T1 | 10 | 1234.20 | 94 | Not run |
| T1 | 11 | 9.05 | 0 | Not run |
| T1 | 12 | 18.90 | 0 | Not run |
| T1 | 13 | 49.35 | 0 | Not run |
| T1 | 14 | 1797.15 | 85 | Not run |
| T1 | 15 | 22.25 | 0 | Not run |
| T1 | 16 | 4.95 | 0 | Not run |
| T1 | 17 | 77.65 | 0 | Not run |
| T1 | 18 | 14.00 | 0 | Not run |
| T1 | 19 | 10.65 | 0 | Not run |
| T1 | 2 | 9.95 | 0 | Not run |
| T1 | 20 | 42.65 | 0 | Not run |
| T1 | 21 | 90.85 | 0 | Not run |
| T1 | 22 | 1753.40 | 28 | Not run |
| T1 | 23 | 145.05 | 2 | Not run |
| T1 | 24 | 52.65 | 0 | Not run |
| T1 | 25 | 1145.35 | 40 | Not run |
| T1 | 26 | 50.15 | 0 | Not run |
| T1 | 3 | 10.95 | 0 | Not run |
| T1 | 4 | 49.45 | 0 | Not run |
| T1 | 5 | 6.75 | 0 | Not run |
| T1 | 6 | 49.15 | 0 | Not run |
| T1 | 7 | 46.35 | 0 | Not run |
| T1 | 8 | 64.35 | 0 | Not run |
| T1 | 9 | 20.95 | 0 | Not run |
| T3 | 0 | 1266.80 | 580 | Not run |
| T3 | 1 | 1753.35 | 1021 | Not run |
| T3 | 10 | 237.55 | 27 | Not run |
| T3 | 11 | 1361.85 | 35 | Not run |
| T3 | 12 | 51.55 | 0 | Not run |
| T3 | 13 | 83.55 | 0 | Not run |
| T3 | 14 | 1799.95 | 226 | Not run |
| T3 | 15 | 45.75 | 0 | Not run |
| T3 | 16 | 6.15 | 0 | Not run |
| T3 | 17 | 80.45 | 0 | Not run |
| T3 | 18 | 12.50 | 0 | Not run |
| T3 | 19 | 1087.35 | 560 | Not run |
| T3 | 2 | 44.75 | 0 | Not run |
| T3 | 20 | 45.75 | 0 | Not run |
| T3 | 21 | 91.60 | 0 | Not run |
| T3 | 22 | 1789.00 | 40 | Not run |
| T3 | 23 | 145.05 | 4 | Not run |
| T3 | 24 | 145.15 | 18 | Not run |
| T3 | 25 | 1707.75 | 169 | Not run |
| T3 | 26 | 1733.00 | 107 | Not run |
| T3 | 3 | 20.65 | 0 | Not run |
| T3 | 4 | 145.85 | 416 | Not run |
| T3 | 5 | 6.35 | 0 | Not run |
| T3 | 6 | 120.25 | 1 | Not run |
| T3 | 7 | 1096.05 | 143 | Not run |
| T3 | 8 | 59.85 | 0 | Not run |
| T3 | 9 | 1788.20 | 329 | Not run |

| Minutes | Tier | Seed | Area | BASE max s | BASE >120 s episodes | Candidate A3/A4 |
| ---: | --- | ---: | --- | ---: | ---: | --- |
| 15 | T1 | 1 | Centre | 52.65 | 0 | Not run |
| 15 | T1 | 1 | ĐBP | 60.05 | 0 | Not run |
| 15 | T1 | 1 | Cầu Đất | 60.45 | 0 | Not run |
| 15 | T1 | 2 | Centre | 54.60 | 0 | Not run |
| 15 | T1 | 2 | ĐBP | 64.10 | 0 | Not run |
| 15 | T1 | 2 | Cầu Đất | 58.90 | 0 | Not run |
| 15 | T1 | 3 | Centre | 807.20 | 55 | Not run |
| 15 | T1 | 3 | ĐBP | 62.50 | 0 | Not run |
| 15 | T1 | 3 | Cầu Đất | 59.70 | 0 | Not run |
| 15 | T3 | 1 | Centre | 58.20 | 0 | Not run |
| 15 | T3 | 1 | ĐBP | 61.30 | 0 | Not run |
| 15 | T3 | 1 | Cầu Đất | 70.50 | 0 | Not run |
| 15 | T3 | 2 | Centre | 61.95 | 0 | Not run |
| 15 | T3 | 2 | ĐBP | 65.40 | 0 | Not run |
| 15 | T3 | 2 | Cầu Đất | 71.15 | 0 | Not run |
| 15 | T3 | 3 | Centre | 56.85 | 0 | Not run |
| 15 | T3 | 3 | ĐBP | 64.10 | 0 | Not run |
| 15 | T3 | 3 | Cầu Đất | 96.15 | 0 | Not run |
| 30 | T1 | 1 | Centre | 52.65 | 0 | Not run |
| 30 | T1 | 1 | ĐBP | 61.40 | 0 | Not run |
| 30 | T1 | 1 | Cầu Đất | 64.25 | 0 | Not run |
| 30 | T1 | 2 | Centre | 56.20 | 0 | Not run |
| 30 | T1 | 2 | ĐBP | 64.10 | 0 | Not run |
| 30 | T1 | 2 | Cầu Đất | 58.90 | 0 | Not run |
| 30 | T1 | 3 | Centre | 1707.20 | 63 | Not run |
| 30 | T1 | 3 | ĐBP | 62.50 | 0 | Not run |
| 30 | T1 | 3 | Cầu Đất | 64.60 | 0 | Not run |
| 30 | T3 | 1 | Centre | 59.70 | 0 | Not run |
| 30 | T3 | 1 | ĐBP | 61.30 | 0 | Not run |
| 30 | T3 | 1 | Cầu Đất | 115.60 | 0 | Not run |
| 30 | T3 | 2 | Centre | 61.95 | 0 | Not run |
| 30 | T3 | 2 | ĐBP | 65.40 | 0 | Not run |
| 30 | T3 | 2 | Cầu Đất | 71.15 | 0 | Not run |
| 30 | T3 | 3 | Centre | 58.60 | 0 | Not run |
| 30 | T3 | 3 | ĐBP | 65.85 | 0 | Not run |
| 30 | T3 | 3 | Cầu Đất | 96.15 | 0 | Not run |

No >=8/12, per-seed floor, flow, D, ĐBP, matrix retire-total or dormant-cell
identity claim is made for the rejected candidate. Historical cand1 totals 40/124
are not a cand3 comparison: no cand3 matrix was admitted. Candidate CPU and
paired GPU evidence are unmeasured. This is rejection before A3, not a relaxed gate.

## A5 — delivered-tree regression results

The complete scoped traffic suite on pinned BASE has 139 tests: 116 pass, 6 fail,
11 skip, 6 TODO. Final has 141 tests: 118 pass, the same 6 fail, 11 skip, 6 TODO.
Every failure payload matches after root-path normalization; zero new failures
(`traffic-comparison.json`). New QA cases pass plain and register preload;
both fail by AssertionError on exact BASE sidecar. The prior road-churn test
also remains green. No existing assertion or fixture was edited.

Traffic command, 1500 s deadline per tree:
`node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/net/traffic_*.test.mjs`.

Global and attached selector SHA-256 both equal
`b787c706c256b349470c836de819baa09b98d29c7464513dee1170555298c01a`.
JSON and --run each have a 5400 s outer deadline, satisfying the 90 minute Mac
slot rule. Actual slot wait 78.222 s is not a rejection reason. The global
primer command used the pinned base and --run --no-cache. Selection is 64/1749,
full=false; one supplied Darwin quarantine leaves 63 files executed. The full
repository suite was never run; SELECTOR_FULL_SKIPPED is not applicable.

```text
TEST_SELECT_INFO base=c2d31cf8834ab5a4968418cea567ad20e76c239b changed=3 selected=64/1749 full=no graph_ms=1696 parsed=5083 reparsed=5083
TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs — base/env, laptop CI reruns on Linux
TEST_SELECT pass=861 fail=17 files=63 ms=913823 skip=10
```

The complete Darwin-skip explanation and every raw result are retained in
`test-select-final.log`. All 17 unique raw failure payloads reproduce on pinned
BASE (`selector-failure-comparison.json`); no unmatched delivered-code failure.

| Selected file | Raw failures | BASE comparison / reason |
| --- | ---: | --- |
| tests/gfx_ao1a_bake.test.mjs | 1 | Identical; stale AO kitGeometry input |
| tests/net/nx79_road_scope_lifetime.test.mjs | 1 | Identical; inherited original named-test inventory |
| tests/nx86_mackit_negative_fixture.test.mjs | 4 | base/env; Darwin lacks Linux prctl |
| tests/pages/build_pages.test.mjs | 2 | Identical build/release-gate assertion payloads |
| tests/pages/rg4e_ui_text.test.mjs | 1 | Identical frozen residual-text snapshot |
| tests/qa/nx153_telemetry.test.mjs | 1 | Job cleanup-preload side effect; corrected reruns17/17 on BASE and final |
| tests/v2/i1e_activation.test.mjs | 1 | base/env; /proc missing on Darwin |
| tests/v2/nx07_migration_scope.test.mjs | 2 | base/env; Linux subreaper supervisor required |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | 4 | Identical Linux process-lifetime supervisor failures |

One raw failure was introduced by the job-local cleanup preload: it ran an exit
process census even in a CLI that correctly spawned no child, tripping NX153's
sentinel. The helper was narrowed to live PROCESSWRAP handles. The raw failure
was reproduced with the original helper on BASE; all 17 NX153 cases then passed
on both BASE and final with the corrected helper. No repository test or tool
was changed to mask this result; the raw selector line above is unchanged.
Evidence: selector-base-nx153.log, nx153-{base,final}-corrected-guard.log.

Existing selected NXJc/NXJcc native headless browser fixtures passed as selected,
using the repository launcher/gpulock path. They are regression evidence, with
no A6 paired traffic-GPU/site/dwell/diag claim. No new browser test was added.

## Mac fixture ownership and cleanup

The existing I1e /proc failure leaves its interval process and detached child
alive. On BASE and final, these exact fixture PIDs were identified through their
owned log handles. Each signal had an immediate PID-start-time, live-ancestry
and cwd check against the originating command and this worktree/own BASE tree.
No signal targeted a name, command line, port, base SHA or unrelated process.
`i1e-owned-fixture-stop.json` records all four direct fixture stops. The job-local
exit cleanup has separate process-audits; every signalled row has owned=true.

All temporary BASE replays completed before removal. The BASE worktree was
clean and had no process cwd inside it. Only the two dependency links created
by this job were unlinked, then git worktree remove removed the own detached
tree (`base-worktree-cleanup.json`). No shared dependency was removed.

## A7 — scope, decision and evidence

Final diff contains only docs/TRJAMR2_REPORT.md,
tests/net/traffic_trjamr_recovery_sidecar.test.mjs and tools/qa/trjam/sidecar.mjs.
Changed+untracked is a subset of WRITE_SET. Incidental: none.
Both traffic files match BASE hashes; createJunctionControl and its return keys
are preserved. GRIDLOCK is intentionally absent after rejection, so the feature
Provides is not claimed. Rejected runtime and feature tests remain available in
the exported patch/tar and candidate commits, with SHA-256 recorded above.

Runtime 7298bba77 / feature tests 0ee516d73; QA tool 5d75a7369 / QA tests d1ed0045e;
runtime restore 1d2380be0 / feature-test removal 9467c769c. Separate Vietnamese
commits carry the required Co-Authored-By trailer. Initial report 77cd6b395 was
committed at about T+3; runtime was reverted at about T+13. No constants retune,
A3/A4 admission, repeated completed runner cell, push/deploy/release, install,
download, paid API, sub-agent or credential-home access occurred.

Final self-review is in self_review.md. A2 exit and absolute-zero safety remain
required FAILs. A3/A4/candidate CPU/A6 certification is unverified because A2
never admitted it. Those unresolved gates prohibit GO.

## TRJAMR2 (2026-11-14)

Check the live physical blocker before granting priority, then measure actual
progress during the pass. The pinned pair now clears with one deadlock retire
and keeps its original timing assertion. Earlier recovery elsewhere in the same
bubble also consumes the shared visible-retire budget: e411's two no-alternate
bikes can lose a needed slot to an earlier physical cycle. Re-run every local
root gate before admitting the matrix. Keep the cap and the zero-overlap gate;
record inherited oracle positives explicitly and reject when the frozen gates
remain red. The retained sidecar copies live-set blockers, pass outcomes and
pending retirement state without invoking simulation decisions.

TRJAMR2_DECIDED: REVERTED

STATUS: NO-GO: A2 e411 remains stuck under cap2 and strict cycle swept oracle is nonzero; runtime reverted
