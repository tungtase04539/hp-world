# TRJAMFIX2 — S1 corridor coalescing / quantization

**NO-GO / REVERTED.** The S1 candidate repairs the diagnosed corridor groups and node378/e113, but creates a new jam and NEW body/swept observations and increases the T3 episode sum. Production, generated data and new tests are restored to pinned BASE. The delivered diff is this report only.

| Revision | SHA |
| --- | --- |
| Pinned BASE | `897334416e5a119990a8d365082e4b02f1c7e7d1` |
| Rejected candidate | `9ff2676f1a144d8ae13beea6aa4f559fa0e478f3` |
| Own restoration | `2cac210f9346617ecd4459bceb58c0808cfb580e` |

Started 2026-11-14 12:39:50 UTC. Native darwin/arm64, Node v24.22.2. Branch `mac/TRJAMFIX2`; TREE `/Users/macstudio/hp-world-work/macq/wt/TRJAMFIX2`; OUT `/Users/macstudio/hp-world-work/jobs-out/TRJAMFIX2`. Every base/diff reference uses the pinned SHA. The final report commit and hashes are recorded in OUT/final-verification.json.

The owner14/11 decision was applied: five sinks and unchanged b14 never veto S1, and the old all12-lower condition was not used. No storage/routeFor, controller, S2/S3, density, rescue, spawn-filter, RNG, timing or lane-law change was attempted. No RGBUILD2 dependency or TRJAMW/b11 credit.

## Twelve-cell result and causes

The rejected candidate reaches **k=5/12** (T1 3/5, T3 2/7), **S=12,563.20 s**, versus BASE k=0/12 and S=19,636.00 s. k uses raw maxStationaryAnywhere/summary.harness.max strictly below900 s, including removed/open episodes and b11, with the frozen first-observed edge/direction/>=1m progress clock. Native/cycle/survivor maxima are not substituted.

| Cell | BASE max s | Candidate max s | BASE >120 | Candidate >120 | Root / boundary |
| --- | ---: | ---: | ---: | ---: | --- |
| t1-b1 | 1772.80 | 713.60 | 472 | 587 | S1 Tiên Nga duplicates; 218/150 residuals |
| t1-b10 | 1234.20 | 350.95 | 94 | 18 | Ring631 ownership remains out of scope |
| t1-b14 | 1797.15 | 1797.15 | 85 | 85 | Both short stores, 217/487, spur/ring residuals |
| t1-b22 | 1753.40 | 14.55 | 28 | 0 | S1 node378/e113 quantization join |
| t1-b25 | 1145.35 | 1762.55 | 40 | 36 | S1 125/278 overlap; 645/650/node135/61 residuals |
| t3-b1 | 1753.35 | 1614.80 | 1021 | 962 | S1 Tiên Nga duplicates; 218/150 residuals |
| t3-b9 | 1788.20 | 191.35 | 329 | 281 | S1 Ngõ161 ladder; 148/672 residuals |
| t3-b11 | 1361.85 | 1361.85 | 35 | 35 | Walker/vehicle mutual wait; W reverted, no credit |
| t3-b14 | 1799.95 | 1799.95 | 226 | 343 | t0 sink217, both stores/spur/ring remain |
| t3-b22 | 1789.00 | 13.85 | 40 | 0 | S1 node378/e113 quantization join |
| t3-b25 | 1707.75 | 1187.80 | 169 | 278 | S1 125/278; occupied650/node135/61 residuals |
| t3-b26 | 1733.00 | 1754.80 | 107 | 316 | Internal residents/61/134/walkers remain out of scope |

`a0-causes.json` precedes production edits and retains every tied maximum, native observed birth lineage, arrival/blocker chains, source geometry and residual/test boundary. T1 b10 relief is a measured aggregate effect; no ring repair or causal ring-progress certificate is claimed. Only b22's two natural t0 repair cohorts have complete ALIVE/rear-clear tests. No candidate gain is credited to the delivered BASE-identical runtime.

## Decisive retention failures

The candidate completes66/66 jobs:54 harness cells and12 headline jobs/36 rows. The unchanged comparator reports changes=51, gateWorse=11, DMeanFailures=0, oneSeedDProbes=0.

| Gate | Result |
| --- | --- |
| No new jam, all54+36 | **FAIL:** T1 b9 20.95→143.15 s; BASE<120 becomes>=120 |
| Tier27-bubble >120s episode sum | **FAIL:** T3 3676→3913, same-Mac envelope0 |
| Speed/stopped-share floors | PASS at both tiers |
| Headline three-seed mean lock.max<=1.10 BASE | PASS |
| D means and ĐBP T3 seed3 at15/30min | PASS |
|36-headline observer/geometry/direction | PASS |
| Exact NEW body/swept safety | **FAIL:** NEW observations in15/90 sampled fleets |
| Production900s dormancy | **FAIL:** first exact state hash differs at T1/T3 |

T1: mean speed 4.289989→4.548358 m/s; stopped>10s share 0.187317→0.146021; >120s episodes 963→935.

T3: mean speed 3.808777→4.030134 m/s; stopped>10s share 0.265685→0.231562; >120s episodes 3676→3913.

These aggregate improvements do not waive the failed per-cell, episode or safety gates. All54+36 rows include b0/b7/b19 and Centre seed3. `matrix-summary.json`, `P-summary.json`, the unchanged comparator output and `facts-gates.json` retain thresholds, commands, exits and source hashes. Unrun/incomplete facts remain FAIL for certification; uncovered facts are not silently accepted.

## Inputs, contracts and scope

Read CLAUDE.md, relevant coordinate/traffic/measurement KNOWLEDGE, full attached FIX/D/S2/DEN specifications, review/FIX/DEN reports, DIAGNOSIS, APPROACH_CD12R sections1–3 and REJECTED. Existing reports, KNOWLEDGE and all other task scopes remained read-only.

| Input | Verified SHA-256 |
| --- | --- |
| TRJAM-in.tar | `ba61c78102fe7d418da11fe668b1ff2412fcbd4d34e86377847bdba2d35e2fea` |
| SHA256SUMS | `78f12145bdb7ed37c4fb1db0f2e497767270bad7d348f2d1594020ed0946a186` |
| cand3-tests.tar | `78a5c295432a018d654a90b3c0bdc20c5a6c8bdd0c05f7e3e82dd258db6100ed` |
| Frozen body/swept suffix | `93f0910dba9ed4ef1bea0d42d2d4731e521694f9c2eceb628811dff1d442242e` |

All1771 archive members are safe relative regular files and all1770 payload hashes pass INPUT_REPACK/SHA256SUMS. No links/traversal, nested evidence archive or rejected runtime was unpacked. Only the supplied test oracle/harness was reused. The first P attempt failed before simulation because the copied ledger helper retained an old oracle path; `invalid-bootstrap` retains its original failed logs. The corrected admitted P and both full BASEs succeed.

All12 source REQUIRES pass. Host log prechecks are supplied as verified in dispatch; FIX/DEN merge ancestry is independently verified against the pinned base, without reading or fabricating host log receipts. `scope.json` hashes34 attached historical/open/FU specifications, including NPCQFIXFFUF/XB8b2/E3c2. Explicit write sections distinguish read-only mentions and HARD_DENY text; final path/glob intersections are0. The candidate changed12 owned paths and its fixture payload is9668 bytes. Export/final rechecks preserve attachment hashes.

The entire traffic.js file, controller, rules, lanes, roadnet, signals, CAP/DENS/RB/PLAY_R/RNG, Activities, Board APIv1 and fishing/kite split stay byte-identical throughout the candidate. `runtime-identity.json` and the final complete tracked diff verify the restoration. No existing test or QA implementation was changed.

## Frozen BASE and observer controls

Original port/run_piece, plan/seeds/observer/stubs and TRJAM_SIDECAR=1 are preserved. Passive argv imports are used because the runner overwrites NODE_OPTIONS. dt=.05,36000 bubble ticks;50ms lifecycle/hit ledgers stay outside raw globs. The5s sidecar is used for flow, never as safety evidence.

| Invocation after python3 OUT/deadline.py | Cap s | Exit | Wall s |
| --- | ---: | ---: | ---: |
| launch.py run base1 --kind harness --cells P --workers 4 | 600 | 0 | 97.34 |
| launch.py run base1 --kind full --workers 4 | 1200 | 0 | 287.65 |
| launch.py run base2 --kind full --workers 4 | 1200 | 0 | 352.69 |
| launch.py run final --kind harness --cells P --workers 3 | 600 | 0 | 120.85 |
| launch.py run final --kind full --workers 3 | 1200 | 0 | 380.50 |

Each BASE completes66/66 exit0 jobs with raw/sidecars/manifests. Only wallS/fleet.ms are normalized; metadata is separate, no cross-base/host noise or historical retire cap is used. All66 normalized raw payloads and144 paired hit streams match, and all138 envelopes are0. `baseline-audit.json` reconciles288 ledgers: each BASE has90 sampled fleets,54 enumeration fleets and2916000 ticks, with initial/add/remove/live/open/end membership and all54 raw maxima checked.

Observer on/off identity passes12 P +15/T1/s1 and30/T3/s3,14 jobs/six headline rows. Closures and temporary instrumentation reconstruct to exact hashes. Broadphase/brute covers the same14 jobs, with100 calibration ticks per fleet and complete headline durations. The b26 bike322/walker496 body+swept witness at38.75s is freshly retained. Seal recheck confirms all22 pre-candidate helpers unchanged. The timestamped concurrency audit proves at most4 traffic simulation workers; its first version double-counted conservative envelopes of sequential tier probes and is retained with the corrected serial-driver accounting. Simulation matrices use at most4 workers; final matrices use3 while new tests use1. CPU traffic benchmarks never overlap other work because they are not admitted.

## S1 implementation, new tests and generation

The rejected builder normalizes directly evidenced source/tag/level/connectivity pairs, with no transitive merge, global Q/LV_TOL change or proximity-only rule. It retains incident branches, per-source direction/lane declarations and contracted cross-link provenance. The near-interior-vertex percentage cutoff is repaired across the existing quantization boundary. `graph-audit.json` records the intended source groups, duplicate multiplicity1, real junction reachability, off-repair parity and no lost source inventory, lanes, turns or input mutations for the audited graphs/cases. Prepared/direct runtime graphs match; actual signal geometry/timings and validator code remain unchanged. No broader stage certification is inferred.

The three new graph/progress/dormancy tests self-register first and dynamically import repository modules. Committed candidate tests:25/25 pass at T1/T3, both plain and preloaded. Exact detached BASE with tests/fixtures overlay only:12 positive AssertionError failures and13 negative/dormancy passes in each of four runs; zero setup failures, skips, cancellations or timeout-red. `red-green.json` records SHA/argv/exits/assertions and logs.

Natural b22 t0 cohorts:6/6 T1 and5/5 T3 clear alive, last rear-clear times38.30/33.75 s; complete bubble maxima14.55/13.85 s. Red/amber, one-way/divided/turn/lane, occupied-exit, level/bridge/trim, partial overlap, repeat/reverse/translation/Q-boundary and branch/provenance cases run. The synthetic moving repair-negative matches all18000 BASE state/buffer/RNG ticks at both tiers with independent graphs/controllers. The additional full-production-graph negative fails at its first exact hash; its900s certification is not claimed. Active full-state repeat and natural ALIVE/rear proof for every other counted cell are unproved.

All15 J4 inputs are hashed. Unmodified BASE and candidate full process_osm reproduction pass without skip; no --traffic-only is used. Only source-topology metadata is added: road order/ri, widths, centrelines and all other exports are identical. CITYX generates twice, validates with unchanged validator code and matches compressed/inflated hashes:

- Candidate compressed: `be1a7a094ac41b4fdc23d0eb3231b0277e814b2624dae13d48d2c2f965bf27ba`.
- Candidate inflated: `c3938e0bc9258b3f6f9f21fdfa9e873e412828fcf4a2164f45712a8740ef99a2`.

`generated-files.json` retains input/source/command/output hashes. No hand edit was made to mapdata or gzip. Required OUT process_buildings/clearance is NOT RUN: required audit inputs are absent from the checkout/attachments. Static visual-input parity is recorded separately and does not replace that required downstream run. Generation/proof gaps remain unwaived; all generated changes are reverted.

## Exact safety comparison and sinks

The sealed safety comparison maps edge-local references to original source provenance/arclength, then matches one-to-one native observed birth lineage, pair/tick/time/duration, dimensions and previous/current world poses. Changed/unmatched observations are NEW; changed-source matched uncertainty fails closed. No loose pose tolerance, ID borrowing or count subtraction is used. The frozen eight-subdivision oracle remains byte-identical. Mutation controls cover identical input and changed pair/time/pose/duration/dimensions/birth plus net-caused matched contact.

base: body observations=27,046,615, swept observations=27,090,347.

final: body observations=28,021,958, swept observations=28,064,418.

inherited: body observations=20,309,299, swept observations=20,341,575.

resolved: body observations=6,737,316, swept observations=6,748,772.

NEW: body observations=7,712,659, swept observations=7,722,843.

These are50ms oracle observations, not unique collision episodes. NEW appears in15/90 fleets, including829380 vehicle-involving body and830481 swept observations. One concrete t0 NEW event is T1 b1 walkers232/241, body=true/swept=true; BASE has no same-pair/same-tick hit. Full dimensions/poses/birth lineage are retained in `first-new-witness.json` and compressed witnesses. No absolute-zero inherited claim is made. The unchanged b26 witness is retained rather than masked.

The original600s sealed audit caps at89/90 fleets, exit124. Its raw log and partial last witness remain in `audit-cap`. A dispatch-only resume completes the last fleet in30.79s, exit1; inverse reconstruction reproduces the sealed source exactly, with oracle/matching/control logic unchanged. All90 fleets are accounted for in `safety.json`; the original cap miss is explicitly not waived.

| BASE sink row | Source way | BASE max s | Candidate max s | BASE/candidate observed t0 births |
| --- | --- | ---: | ---: | ---: |
| 218 | 240891589 | 145.55 | 145.55 | 46/42 |
| 150 | 203717140 | 145.15 | 145.15 | 13/11 |
| 217 | 240891589 | 1799.95 | 1799.95 | 1/1 |
| 487 | 1102694187 | 1789.90 | 1789.90 | 0/0 |
| 148 | 203717140 | 145.55 | 156.75 | 7/7 |

These sink maxima combine positive frozen54-harness episode witnesses; the birth columns census all agent types in the12 diagnosed P cells at first-observed ledger time0. Per-type bike/car/walker counts are retained in JSON; this is not a whole-city birth-absence claim. `sinks.json` includes BASE/final edge maps, exact source geometry, existing direction/turn/height/PLAY_R+30 rejections, natural/t0 births and witnesses. `sink-source-pin-proof.json` uses actual edgePoint/directionAllowed semantics to independently match all five source/geometry/exit fingerprints. OWNER_SIGNALS:[] indices are a separate diagnostic policy and are not used as a constant index offset. It makes no missing-source-join or visitation absence assertion without a fresh all-source census. No escape, reversal, length, radius, sink exclusion or birth filter is added. Conditional ceiling10/12 applies only if both b14 exposures remain while every other cell clears; it never vetoes S1.

## Delivered-tree selector and base/env failures

Host/attached selectors are byte-identical, SHA-256 `b787c706c256b349470c836de819baa09b98d29c7464513dee1170555298c01a`. Candidate JSON requests FULL:968 selected before expansion, with a fixture attributed to56 tests. **SELECTOR_FULL_SKIPPED:** full suite prohibited; the failed candidate is restored before delivered-tree selection. No candidate consumer-selector certificate is claimed. The final changed set is solely this report, full=false,40/1807 files; unchanged Darwin quarantine leaves39 executed files.

Required actual command, with5400s allowance:

```text
TMPDIR=OUT/tmp python3 OUT/deadline.py 5400 node --import OUT/process-guard.mjs /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 897334416e5a119990a8d365082e4b02f1c7e7d1 --run --no-cache --concurrency 1
TEST_SELECT pass=662 fail=4 files=39 ms=584137 skip=5
```

Real slot wait4ms; active584.137s is within30min. TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs is unchanged base/env (/proc-dependent watchdog leak); Linux CI reruns it. Five reporter skips are separate. Selected tests run in their original/headless modes; no optional browser lane or GPU certificate is invented, and no selected test is refused.

The exact two failing files replay on detached pinned BASE, with the same changed-set policies and5400s allowance. An OUT-only insertion supplies the recorded failure selection; inverse proof reconstructs the original selector bytes. Original Darwin quarantine/loadSerial/semaphore/fixed-port exclusivity/runTests/modes remain unchanged. No --files-from or blanket/full test glob is used.

`TEST_SELECT pass=46 fail=4 files=2 ms=256478`

All four complete normalized failure bodies match BASE, unmatched0:

- tests/pages/build_pages.test.mjs:175,449: existing source-context/build refusal, including its stubbed authorization exit-code assertion.
- tests/tools/tsport_test_select.test.mjs:136,157: owned TMPDIR resolves job=TRJAMFIX2 where the fixture expects job=-/a synthetic slot record.

Only paths, decorative durations, ISO log timestamps, PID and semaphore wait_ms/held_ms metadata are normalized; assertion values, source findings, line numbers and job=TRJAMFIX2 remain. The first comparison missed one ISO timestamp after a literal escaped newline; original output is retained, and the corrected parser yields4/4 matches. No repository test/source changed. These base/env failures do not cause this feature NO-GO.

## Remaining gates, restoration and review

CPU24-run ratios/noise, real-asset Metal Opera/b14/b22/worst-corridor captures and BASE/final full/lite diag are NOT RUN after the mandatory census/dormancy/safety rejection. No performance, GPU, page-error-zero or visual approval is claimed. Complete54-harness independent geometry/activation/zero-inactive-scalar proof, active repeat and downstream buildings proof also remain unproved. The pre-candidate forecast records conservative caps/reserve, not a validated complete certification forecast. There is no full execution-contract PASS or passing S1 prefix.

`OUT/rejected/` retains runtime/tests/full binary patches, test tar and SHA256 manifest. The full patch passes git apply --check on actual detached BASE. Only owned candidate paths are restored; no reset is used. BASE has no live cwd holder and is removed normally. Only this job's verified temporary input copies are removed; original attachments are read-only. No shared file or port is cleaned.

The report mirrors OUT/TRJAMFIX2_REPORT.md. `self_review.md` gives PASS/FAIL/NOT RUN with command/exit/evidence for contracts/Provides, graph, residuals, generation, audits, selector, CPU/GPU, brand, complete diff/untracked/scope/hashes and cleanup. Brand grep exits0 (content hits0), diff --check passes, and final source identity/report/commit checks are in final-verification.json.

## Incidental

None.

## Test oracles updated

None. No existing assertion was edited.

## Lesson

A source-backed corridor repair can clear a natural junction cohort while changed graph topology and births still create other jams or contacts. Preserve native lineage and apply the entire per-cell retention floor; root-positive green tests and lower total jam time do not establish safety or acceptance.

TRJAMFIX2_DECIDED: REVERTED
JAM_GATE_8_12: NOT_MET 5/12 (rejected candidate; delivered BASE runtime0/12)
MERGE_ADVICE: HOLD S1; report only

STATUS: NO-GO: new T1-b9 jam, increased T3 episode sum, NEW body/swept observations and failed production dormancy
