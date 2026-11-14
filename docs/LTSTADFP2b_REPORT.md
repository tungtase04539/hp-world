# LTSTADFP2bF — fix-round report

LTSTADFP2b_DECIDED: REVERTED
MERGE_ADVICE: HOLD

The FP feature is **not delivered**. The candidate fixed the pre-seat drag regression and passed the camera integration tests, native seated-view/ray checks, paired CPU thresholds and warmed disposal checks. It still fails A4 pixel parity and A5 outside-seat draw/resource equality. Per the task's failure decision, its runtime and new camera test were exported and restored to the pinned base. This commit retains three QA scripts and this report only. It must not be merged as a completed FP feature.

## Pins, preconditions and scope

- Job: LTSTADFP2bF, one fix round. Native Darwin/arm64; start 2026-11-14T12:38:49Z; bounded job deadline 2026-11-14T15:33:49Z. W=/Users/macstudio/hp-world-work/macq/wt/LTSTADFP2bF; E=/Users/macstudio/hp-world-work/jobs-out/LTSTADFP2bF.
- BASE=897334416e5a119990a8d365082e4b02f1c7e7d1. Current branch: mac/LTSTADFP2bF. No stale noibo diff, push, deployment, install, network fetch or child agent.
- Read CLAUDE.md, relevant KNOWLEDGE.md and all 16 named attachments before implementation. The explicit task denylist takes precedence over CLAUDE's general request to update KNOWLEDGE; it was not edited.
- Setup ran the attached n1_assets.sh first (exit 0). Four ignored N1 full/lite GLBs came from existing Git objects at asset pin 0120be106238e95d8db230ce960061a1defa15ec; no download. Other pinned assets were served from local Git blobs in memory, with hashes in asset-blobs.jsonl.
- Requested git merge --no-ff fix/LTSTADFP2b ran, exit 0, reporting Already up to date. That local ref was the old base rather than the supplied first-run harness. Recovered only the allowlisted QA/report files from mac/LTSTADFP2b at 154eb7ebc64fba97318c2d88c0ef02d70dbdf0fc; no additional branch merge.
- Attached candidate patch SHA256 verified: d46f1e54a8c0968bcde6ecd20db21d538a4d1838634453c38b0073808cd5f0f2. It applied cleanly. Candidate integration and regression repairs were then measured.
- Preflight: 18/18 REQUIRES/REQUIRES_NOT checks pass; ownership.json audits 25 jobs, disjoint=true; no unresolved overlap. Input hashes, file census (22971), contracts and frozen-source hashes are in preflight.json and source-census.txt.
- Final scope: docs/LTSTADFP2b_REPORT.md plus tools/qa/ltstadfp/{run,browser,static}.mjs. Exactly three QA scripts. final-scope.json: scopePass=true, restoredRuntime=true, testedDeliveryQaEqual=true.
- Roof, geometry, materials, stadium descriptors, main, poseSeat, character/N1, input, gamehooks, i18n, dot1, Activities tabs, Board host API v1, fishing/kite split, traffic and all other runtime remain unchanged. No fade was added. Activities retains “Đời sống phố / Câu cá & diều / Bàn cờ”.

## Gate decision

| Gate | Candidate evidence | Final delivery decision |
| --- | --- | --- |
| A0 | PASS: pinned base, contracts, ownership, stadium/source freeze | PASS: runtime restored; closure unchanged |
| A1 | PASS: intended BASE red; plain 19/19 and preload 36/36 | FAIL Provides: FP runtime/test withdrawn, not delivered |
| A2 | Native eight initial views, look/input/night/smoke checks PASS | Candidate evidence only |
| A3 | Eight views clear/potential=1, centre aim=0°, full grid clear | Candidate evidence only |
| A4 | FAIL: 16/52 calibrated pixel comparisons; state equal 52/52 | Required blocker, no waiver |
| A5 | Paired CPU and 20-cycle checks PASS; 31/44 outside count/resource comparisons FAIL | Required blocker, no waiver |
| Selector | Candidate exit 1; final QA-only exit 1, five reproduced base failures | No full suite run |
| Diagnostics | Full/lite ran, both exit 1; same failure on pinned BASE | Existing base/environment diagnostic failure; not PASS |
| Brand/syntax/scope | PASS | PASS |

Final compare.json contains 128 passing and 47 failing checks, requiredMissing=[]. The nonzero compare exit is retained. These are individual check counts, not a claim that all acceptance gates passed.

## A1 — candidate integration and failing-first proof

Commands were bounded by E/deadline.mjs; their starts, limits, cwd, exit codes and durations are in commands.jsonl.

| Command | Exit | Evidence |
| --- | --- | --- |
| BASE overlay: node --test --test-concurrency=1 --test-name-pattern '^LTSTADFP2b stand sit enters seated-eye view$' tests/ltstadfp_camera.test.mjs | 1 (required red) | base-red.log: LTSTADFP2b eye distance 7.629969 |
| Candidate: node --test --test-concurrency=1 tests/ltstadfp_camera.test.mjs | 0 | final-plain.log: 19 pass, 0 fail, 0 skip |
| Candidate: node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/ltstadfp_camera.test.mjs tests/ltstadb_seat.test.mjs tests/ltstadbfu_cam.test.mjs | 0 | final-preload.log: 36 pass, 0 fail, 0 skip |
| Restored delivery: node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/ltstadb_seat.test.mjs tests/ltstadbfu_cam.test.mjs | 0 | restored-seating.log: 17 pass, 0 fail, 0 skip |

The BASE failure is the named eye-distance assertion, not an import/factory/syntax/timeout/skip failure. The test self-registers the loader as its first statement and imports game modules dynamically. It uses stand_seat.init, accepted real interactions/pose, extracted unchanged production updateCamera and production pointer listeners, the real built stadium and 14,244 supported row/slot cases.

The old candidate's pre-seat-drag probe fails -0.26 !== 0 (pre-seat-before.log). The repair tracks pointer IDs previously handed to chase and dispatches cancellation before an accepted FP session starts. The permanent exported regression presses before sitting, moves 50 px while near=.08 and the local group is hidden, and asserts chase yaw exactly 0; plain and preload both pass. Fresh TP drag still works. Candidate tests also cover pitch, sensitivity/invert, UI/modal/chat/focus/IME/modifiers/remaps, late rows/rigs/LOD, other seats/contexts, hard exits, external camera suspension, near/projection/inverse restoration, pre-hidden visibility, button disposal and twenty lifecycles.

Posed eye implementation uses Head local-to-world with a metric 0.15 m up / 0.08 m forward offset normalized by inherited scale (N1 centimetre skeleton under .01 Armature). Independent anatomical landmarks are derived from Head→head_end height and the authored skull front, not the camera factory's helper. N1 errors (metres): male full 0.0798955582; male lite 0.0809913523; female full 0.0497852424; female lite 0.0483708434. Procedural fallback also passes <=.10 m. Whole LOCAL group hiding is the documented merged-skin accommodation; no bone/shared/remote/world visibility mutation is used.

## A2/A3 — native views, range, input and smoke

Canonical collection: LIFECYCLE=1 node tools/qa/ltstadfp/run.mjs --phase head --repo W --base BASE --out E, exit 0 (head-accepted.log, refined-native-exits.json). Three BASE boots, smoke and comparison exits are recorded in native-final-exits.json, base-third-run.json and refined-native-exits.json. Collection success means evidence was captured; comparison still fails A4/A5.

One gpulock-leased headless Metal browser, Apple M5 Ultra / ANGLE Metal. PC 1920×1080 DPR1; phone 390×844 DPR3 with touch and mobile UA, PNG 1170×2532. All four tier/profile rows report their requested __hp.tier and zero JS errors. Gate teleport (626.5,739.7) followed by actual movement/climbing and accepted sit; no QA seat pose, camera matrix or FOV injection. W-column accepted slot is 2.438161 m from a support. Exact accepted row/slot, positions, matrices, hidden-self cross-checks, ray stacks, stadium buffer/material hashes and PNG hashes are in head/*.json and head.json.

The sampler is the supplied 64×36 NDC cell-centre / 2304-ray classifier, THREE.Raycaster far1000, real stadium meshes plus local avatar, pitch y=2 and way242712123.game_xz. Only production-hidden local self hits are ignored; stadium blockers stay included. No pixel substitute or ablation.

| View | Position | Clear/potential | pitchFrac | Aim error | Look grid | Swept clearance |
| --- | --- | --- | --- | --- | --- | --- |
| T1 pc | W-top-centre | 368/368 | 15.9722% | 0° | 403 | 1.029666 m |
| T1 pc | W-top-column | 212/212 | 9.2014% | 0° | 403 | 1.029666 m |
| T1 phone | W-top-centre | 448/448 | 19.4444% | 0° | 403 | 1.058451 m |
| T1 phone | W-top-column | 342/342 | 14.8438% | 0° | 403 | 1.058451 m |
| T3 pc | W-top-centre | 368/368 | 15.9722% | 0° | 403 | 0.634773 m |
| T3 pc | W-top-column | 212/212 | 9.2014% | 0° | 403 | 0.600288 m |
| T3 phone | W-top-centre | 448/448 | 19.4444% | 0° | 403 | 0.663559 m |
| T3 phone | W-top-column | 342/342 | 14.8438% | 0° | 403 | 0.629074 m |

Every initial clear/potential ratio is 1.0, exceeding .95; pitchFrac is reported and each frame exceeds the 5% initial pitch rule. Centre aim is exactly 0°. FP render near=.08, rendered-hook restored near=.3, FOV/aspect/far remain unchanged. The look grid spans yaw ±75° and pitch ±30° at 5° spacing (403 points); all points clear. The enclosing near-plane sphere is 0.123595 m PC / 0.094810 m phone; triangle-distance swept bounds remain positive over the whole range, minimum 0.600288 m separation.

Production C/touch TP↔FP, stand/re-sit, E, English/Vietnamese destination labels and aria state, 48 CSS px button height, no overlap with Stand/joystick were checked. Day contrast 15.709742:1, 21:00 contrast 14.156459:1. T0/T2 W/NW/SE smoke passes (smoke.json/logs); T1/T3 includes E and W. An initial smoke route encountered a real riser and was replaced with the published stairs route; no geometry change. Look extremes and the 21:00 pitch view were captured.

Four actual candidate owner frames are in E/owner/ with source metadata and SHA256 in owner/index.json: T3 PC centre, T3 phone centre, T3 phone column and T3 PC 21:00. They depict the candidate before withdrawal, not delivered runtime. visual-review.md records the inspection: no local head/body covering the pitch; pitch detail remains visible at night. The existing roof underside band, roof detail and saturated seat colours remain unchanged and are not approved/fixed by this task.

## A4 — deterministic calibration and remaining failures

The original BASE/BASE phone instability had several reproducible harness inputs: asynchronous landmark/horizon/N1 streaming and renderer warmup, wall/simulation/animation timing, and a repeated compositor read of a non-preserved WebGL surface. The QA now freezes RNG, Date/performance simulation time, weather, animation/dt and CSS animation, uses exhaustive production asset warmup, waits for actual pending assets/horizon work plus stable resources, and captures scene pixels synchronously with gl.readPixels in the production rendered hook. First-return PNGs are the first actual production render, not a later evaluation. No roof/material or main runtime source edit was used.

Residual mobile pixels are not fully frozen. The allowed review tolerance is calibrated per control from three independent BASE boots (base, base-repeat, base-third), all three BASE pairs. parity-budget.json froze at 2026-11-14T14:29:47.365Z, before final HEAD started 2026-11-14T14:29:47.722Z. It records maximum raw differing-byte count and per-pixel maximum channel delta; compressed floors and hashes are in parity-budget/. HEAD must stay within BOTH its same-control count budget and each pixel's frozen delta. No HEAD sample contributes. This is calibrated tolerance, **not exact parity**.

Repeated compositor-only repaint samples are excluded from this canonical calibration because they are not independent controlled renders. They remain in repaint-budget-diagnostic/ and before-native-pixels/ with reasons in evidence-map.json. Earlier diagnostics and failed protocols are retained, not relabelled as passing measurements.

All 52 matched serialized player/chase/camera/projection states are identical. Thirty-six pixel comparisons pass; sixteen fail. Every failing row follows (B = maximum BASE/BASE differing bytes; H = BASE/HEAD differing bytes; over = channel bytes beyond the per-pixel BASE floor):

| Control | B bytes | H bytes | Max channel delta | Over floor |
| --- | --- | --- | --- | --- |
| T1-pc-W-stand-first | 0 | 23 | 137 | 23 |
| T1-phone-lmproc-off | 0 | 13944 | 17 | 13944 |
| T1-phone-W-stand-first | 0 | 18 | 146 | 18 |
| T3-pc-W-column-standing | 0 | 620 | 113 | 620 |
| T3-pc-W-mid-standing | 0 | 5915 | 117 | 5915 |
| T3-pc-pitch-to-W | 0 | 5548 | 52 | 5548 |
| T3-pc-bench-standing | 0 | 145031 | 148 | 145031 |
| T3-phone-street | 0 | 1 | 1 | 1 |
| T3-phone-W-column-standing | 0 | 1480 | 72 | 1480 |
| T3-phone-W-mid-standing | 866 | 4244 | 104 | 3378 |
| T3-phone-pitch-to-W | 834 | 28207 | 45 | 28207 |
| T3-phone-RB-boom | 1 | 3 | 1 | 3 |
| T3-phone-bench-seated | 0 | 6 | 1 | 6 |
| T3-phone-motorbike | 11885 | 8 | 1 | 8 |
| T3-phone-drone | 849 | 850 | 4 | 1 |
| T3-phone-lmproc-off | 0 | 1 | 1 | 1 |

The native first standing return fails on T1 PC (23 bytes) and phone (18 bytes) against B=0 despite restored near/projection/avatar. First TP-toggle return state and restoration checks pass, but they do not waive standing pixel failure.

A boundary probe (post-render-world-camera.mjs/log) confirms the candidate leaves the camera at its FP pose and the local group hidden after rendered while the unchanged loop reads world camera state before its next updateCamera. Candidate/chase post-render positions differ by 7.627958 m; near is .3 for both. This demonstrates an integration path worth isolating, not a completed native causal bisect of all A4 pixel failures. Residual streaming/pixel differences and the exact outside-seat write path remain unresolved. The native control labelled drone uses the public teleport API with chase distance 140; actual drone-mode activation was not proven. Its proxy pixels are retained but actual native drone-mode coverage is NOT RUN. A4 stays FAIL.

## A5 — paired CPU pass, outside-count fail

Canonical MEASURE=1 quiet run: final-perf/paired.json (also copied to paired.json), paired-run.json and raw perf-*.json. It ran 13:52:39.208–13:59:26.642 UTC; the selected regression run began 13:59:30.167. quiet-measure-boundary.json proves no own test overlap. One GPU lease; BASE/HEAD contexts advance sequentially. Shared-host load is represented by the frozen BASE noise, not claimed absent.

For each of 12 scenarios: three BASE calibration repeats freeze noise before HEAD samples, then three interleaved B/H pairs, each 120 actual rendered warmup frames plus 600 actual rendered measured frames. Raw frame/camera CPU samples, calls/tris/resources and p50/p95 retained. p95 uses sorted[ceil(.95*N)-1]; B/H are median3 p95. Comparison requires H−B <= frozen noise AND <=max(.2 ms,.05*B), and baseline stability. Integer nanosecond arithmetic avoids binary-float subtraction residue; it does not increase timer precision or relax thresholds. All final scenarios pass on attempt 0.

| Profile | Scenario | B p95 ms | H p95 ms | Noise ms | H−B ms | Limit ms | Result |
| --- | --- | --- | --- | --- | --- | --- | --- |
| T1 pc | street | 3.7 | 3.7 | 0.1 | 0 | 0.2 | PASS |
| T1 pc | W-centre | 3 | 1.7 | 0 | -1.3 | 0.2 | PASS |
| T1 pc | W-column | 2.8 | 2.4 | 0.2 | -0.4 | 0.2 | PASS |
| T1 phone | street | 2.2 | 2.1 | 0.1 | -0.1 | 0.2 | PASS |
| T1 phone | W-centre | 2 | 1.1 | 0.1 | -0.9 | 0.2 | PASS |
| T1 phone | W-column | 1.8 | 1.5 | 0 | -0.3 | 0.2 | PASS |
| T3 pc | street | 4.1 | 4.2 | 0.1 | 0.1 | 0.205 | PASS |
| T3 pc | W-centre | 3.6 | 2.4 | 0.1 | -1.2 | 0.2 | PASS |
| T3 pc | W-column | 3.3 | 3 | 0.1 | -0.3 | 0.2 | PASS |
| T3 phone | street | 3 | 2.7 | 0.1 | -0.3 | 0.2 | PASS |
| T3 phone | W-centre | 1.9 | 1.2 | 0 | -0.7 | 0.2 | PASS |
| T3 phone | W-column | 1.8 | 1.5 | 0.1 | -0.3 | 0.2 | PASS |

Median camera p95=.1 ms on both sides, delta=0 in all scenarios. Main frame/updateCamera timing is an in-memory QA-only MEASURE adapter; main.js bytes are unchanged. These are CPU timings, not GPU elapsed claims. Seated lower work is expected when the local avatar is hidden. No extra render pass was added; counters include main/composer renderer calls.

Twenty native init/dispose cycles per profile invoke the real stand module via the QA-only lifecycle adapter. Matched warmed standing resources plateau:

| Profile | Cycles | Δ geometries | Δ textures | Δ programs |
| --- | --- | --- | --- | --- |
| T1 pc | 20 | 0 | 0 | 0 |
| T1 phone | 20 | 0 | 0 | 0 |
| T3 pc | 20 | 0 | 0 | 0 |
| T3 phone | 20 | 0 | 0 | 0 |

The original phone +1 is not reproduced by the warmed twenty-cycle probe. Cold drift observed in this round includes delayed horizon_* groups, documented by UUID/name censuses and pending horizon work. Warmup now waits that stream before both matched resource snapshots. This establishes a passing warmed disposal probe, not proof that the original +1 had one particular cause or that all outside counts are fixed. Geometry UUID replacements remain recorded in newGeometry; total resource growth is zero.

The broader A4 route still has 31/44 outside count/resource comparisons exceeding +0. This independently fails A5, even though quiet street pairs and cycle plateau pass. Calls do not increase; triangle/resource deltas below are BASE/HEAD at matched states (textures/program deltas are zero):

| Control | Δ calls | Δ tris | Δ geometries |
| --- | --- | --- | --- |
| T1-pc-W-mid-standing | 0 | 344 | 0 |
| T1-pc-RB-boom | 0 | 4 | 0 |
| T1-pc-bench-standing | 0 | 4 | 0 |
| T1-pc-bench-seated | 0 | 4 | 0 |
| T1-pc-chess-table | 0 | 4 | 0 |
| T1-pc-motorbike | 0 | 4 | 0 |
| T1-pc-drone | 0 | 4 | 0 |
| T1-phone-W-mid-standing | 0 | 344 | 0 |
| T1-phone-RB-boom | 0 | 4 | 0 |
| T1-phone-bench-standing | 0 | 4 | 0 |
| T1-phone-bench-seated | 0 | 4 | 0 |
| T1-phone-chess-table | 0 | 4 | 0 |
| T1-phone-motorbike | 0 | 4 | 0 |
| T1-phone-drone | 0 | 4 | 0 |
| T3-pc-W-mid-standing | 0 | 902 | 0 |
| T3-pc-RB-boom | 0 | 4 | 0 |
| T3-pc-bench-standing | 0 | 4 | 1 |
| T3-pc-bench-seated | 0 | 4 | 1 |
| T3-pc-chess-table | 0 | 4 | 1 |
| T3-pc-motorbike | 0 | 4 | 1 |
| T3-pc-drone | 0 | 4 | 1 |
| T3-phone-street | 0 | 8 | 0 |
| T3-phone-W-column-standing | 0 | 8 | 0 |
| T3-phone-W-mid-standing | 0 | 898 | 0 |
| T3-phone-RB-boom | 0 | 4 | 0 |
| T3-phone-bench-standing | 0 | 12 | 0 |
| T3-phone-bench-seated | 0 | 12 | 0 |
| T3-phone-chess-table | 0 | 12 | 0 |
| T3-phone-motorbike | 0 | 4 | 0 |
| T3-phone-drone | 0 | 12 | 0 |
| T3-phone-lmproc-off | 0 | 0 | 184 |

No outside-count tolerance or traffic retune was applied. Causes of these remaining count differences were not resolved in the allowed fix round.

## Regression selection and base/environment audit

Both selector runs used the required absolute primer, --base 897334416e5a119990a8d365082e4b02f1c7e7d1 --run --no-cache, with requested 5400-second wrapper timeouts and the job deadline cap. Neither selected FULL; no full suite or handpicked replacement was run. A separate final QA-only detached tree held the same three script bytes (final-scope.json hashes) while the candidate selection finished without runtime changes underneath it. Only this report text changed afterward.

Candidate, exit 1, test-select.log:

```text
TEST_SELECT_INFO base=897334416e5a119990a8d365082e4b02f1c7e7d1 changed=7 selected=439/1808 full=no graph_ms=1499 parsed=5210 reparsed=5210
TEST_SELECT pass=4407 fail=23 files=438 ms=3369241 skip=21
```

Final QA-only delivery, exit 1, delivery-test-select.log:

```text
TEST_SELECT_INFO base=897334416e5a119990a8d365082e4b02f1c7e7d1 changed=4 selected=72/1807 full=no graph_ms=1441 parsed=5208 reparsed=5208
TEST_SELECT pass=917 fail=5 files=71 ms=947197 skip=7
TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs (tools/qa/gfx/xb10_watchdog.mjs đọc /proc (macOS không có) ⇒ không giết con 'node -e while(true) {}' detached; 6 bản làm load Mac 115 lúc 22:50 13/11 (§8e #111), fixed by WDMAC) — base/env, laptop CI chạy lại trên Linux
```

Candidate failure audit: 19/23 cases reproduced on pinned BASE; one incidental E10 registry failure fixed in a targeted 3/3 rerun and later removed with the withdrawn camera test; two selected native browser cases timed out obtaining a GPU lease, then both passed headless on BASE once admitted (base-env-first.log). One existing NX140 seeded server case hit child-rss-ceiling only in the selected run and passed the isolated BASE replay; this failure remains unclassified and is not waived as an identical base failure. Server runtime/import closure is unchanged. Full per-case sites/reasons and replay logs are in failure-comparison.json.

Base replay groups: NX86 lacks Darwin prctl; NX07/NX75 require Linux /proc/subreaper; I1e uses /proc (and server I1a hard-codes /work). Page builds have the same pre-existing source-text findings/missing sampler-budget publication, compared line-for-line in source-findings-comparison.json. Selector-slot tests reproduce their job-label/null-slot assertions. No source-text scanner or test assertion was weakened. Replay commands/log exits are retained in commands.jsonl and base-env-{first,migrations,i1e-replay,pages-tools,server}.log.

All five final QA-only failures reproduce on BASE (true): I1e /proc, two build_pages assertions, and two tsport assertions. delivery-failure-comparison.json maps each exact test site to its BASE log. DARWIN_SKIP above is base/env and laptop CI reruns Linux. A waiting test slot was never a NO-GO reason.

## Diagnostics, brand, traffic and Provides

- tools/diag.mjs --port <owned-port> --quality full then lite --server <owned-server> ran headless Metal through run.mjs, each bounded 300 s. Both exit 1: traffic near/bikes/cars/walkers counters are all zero although groups contain vehicles. Full/lite replay on pinned BASE reproduces the same diagnostic complaint and group counts (base-diag/diag-*.log). Marked FAIL/base-env, never PASS. All diagnostic servers closed.
- Final node --check on the three QA MJS files: exit 0, final-syntax.log. Final ci_brand_grep: exit 0, 0 hits / 77 allowed / 0 stale; content 0 hits in 36 files (final-brand.log).
- git diff --check BASE: exit 0 (final-diff-check.log); final diff stat/scope and commit checks saved separately.
- TRAFFIC_GATE: UNCHANGED. 1890 frozen closure files hash equal, digest d15fa7a7062b39e53042f14e365901d8224245eaa52e38650d23614d82dcd32f; final-scope.json and traffic-final.json. Includes runtime/data/import closure, tests/net loader/graph fixtures, tools/qa/{trjam,cd10}/**, traffic_cd9_run.py and traffic_cpu_ab.mjs. k/12, traffic oracles, dormancy, swept/body and traffic CPU: NOT RUN, not PASS.
- REQUIRES: final 18/18 unchanged. Provides: present in the measured/exported candidate, intentionally absent in the final tree after withdrawal. No delivered createStandFirstPerson or LTSTADFP2b camera test is claimed.

## Candidate exports and Incidental

candidate.patch applies to the pinned BASE (candidate-apply-check.json, git apply --check exit 0). Hash verification after export: true. Runtime/test copies are under E/candidate/; use the patch only as a rejected candidate, not a merge-ready feature.

| Export | SHA256 |
| --- | --- |
| candidate.patch | 58b371685d8f2a90a6b3f020346f6521fedf630604776e833068d98aa2fd2531 |
| js/ui/stand_seat.js | c3077cdeec1dd027f2b0f62439d2ce97ca5cb69cb3534faee50b791c0627e69b |
| js/ui/stand_first_person.js | dc0ae2b8b022db429ed282f69b4b68f34e497828a1673ae272585fa0c2eae688 |
| tests/ltstadfp_camera.test.mjs | cefb8b57d3b187607ea0a17ff5ff6b4347bc88d6250a3a6a7935ec9edfd4b392 |
| tests/e10_hermetic_census.test.mjs | 03f5953502dd9fd69f1ee1fa624f673a6c0bc21656057457fab1bb82357907fd |

Incidental: candidate tests/e10_hermetic_census.test.mjs:25 added one environment-contract registry row for the new test's pinned local GLBs; no assertion logic changed. The targeted census rerun passed 3/3. The row was restored to BASE when its new test was withdrawn. Final incidental changes: none.

## Test oracles updated

None. No existing behaviour assertion outside WRITE_SET was changed. The candidate census row above was registration only and is absent from the final diff.

## Cleanup and gaps

cleanup.json complete=true: removed both own detached worktrees and all four own dependency symlinks; all recorded command wrappers exited; native browser/server finally blocks and GPU lease release completed. Only owned port-zero listeners were used. Individually signalled processes were proven descendants of this session with matching PID start and cwd inside W/E immediately before each signal; proofs are in the owned-cleanup JSON files and timeout-cleanup.jsonl. No unrelated process was signalled, no global lock/port was freed, no other job's temporary files were deleted. The N1 setup files remain ignored local inputs, not tracked changes.

No code edit followed final measurements. Calibration-only tightening was recaptured before final HEAD; the three retained QA scripts match the final delivery selection. Remaining required gaps: FP not delivered; A4 parity/root-cause incomplete and actual native drone mode unproven; A5 outside +0 counts/resources fail. Diagnostic and selected-test failures are disclosed above. Owner images are candidate evidence only. No approval, release or deployment is claimed.

## LTSTADFP2b (2026-11-14)

Use independent BASE boots and native production-frame readback before setting a parity budget. Asset readiness must include horizon streams and renderer warmup, not only the generic pending-assets counter. Restoring near/projection after render does not prove that every earlier next-frame camera consumer sees chase state. Passing isolated camera tests and seated CPU metrics cannot substitute for first-return pixels or outside-seat draw/resource equality.

The complete acceptance audit is E/self_review.md. The committed branch contains QA/report only, with its commit SHA in E/commit.json. All three report copies have identical bytes.

STATUS: NO-GO: A4 first-return/outside RGBA parity and A5 outside draw/resource counts exceed gates
