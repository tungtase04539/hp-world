# TRJAMFIX — staged traffic repair

**NO-GO / NO_CANDIDATE.** A0 does not establish the required source-supported terminal escapes for S1. No production candidate or passing stage was admitted. Traffic remains at BASE: k=0/12, S=19,636.00 s.

Branch `mac/TRJAMFIX`; pinned BASE `4c7460a296cdc080041a2ef8400ea7c9326e6a21`. Started 2026-11-14 10:36:41 UTC. TREE `/Users/macstudio/hp-world-work/macq/wt/TRJAMFIX`; OUT `/Users/macstudio/hp-world-work/jobs-out/TRJAMFIX`. Every base/diff reference uses that SHA.

## A0 decision and boundary

`a0-decision.json` was sealed at 10:47:17 UTC (T+10.60 min), before production edits. The task says “No escape=>A0 residual/falsification” and “unsupported/out-of-scope mechanism falsifies stage.” The source census found zero missing in-play joins on all five terminal continuations. Applying that stop rule leaves S1 unadmitted and prevents later serial stages. No candidate G result is substituted for the missing escape proof.

The census conservatively checks every authoritative drivable source for endpoint projections within 6 m and exact segment intersections along each boundary-blocked continuation. Endpoint neighborhoods are retained separately; proximity alone is never accepted as connectivity. Existing endpoint/source/tag/direction/height evidence is in `graph-census.json`, `graph-index.json` and `escape-census.json`.

| Source at current edge | Existing legal-exit rejection | Missing in-play join candidates |
| --- | --- | ---: |
| e148 / OSM 203717140 | ref 287 wrong-way; ref 288 far radius1966.199 m; ref 298 radius1619.254 m exceeds1618 m; reversal illegal | 0 |
| e150 / OSM 203717140 | forward302 radius1838.010 m and 620 radius3073.749 m; other exits wrong-way/outside | 0 |
| e217 / OSM 240891589 | forward436 radius1827.804 m;841 wrong-way;435 reversal/wrong-way | 0 |
| e218 / OSM 240891589 | forward438 radius1838.010 m and 532 radius1817.283 m; other exits wrong-way | 0 |
| e487 / OSM 1102694187 | forward228 radius1874.766 m;976 cos=-0.836839724 below -0.8;975 reversal/wrong-way | 0 |

The e217 and e487 endpoint neighborhoods already contain all their source junctions at exact coincidence. Extending final storage cannot supply a legal `a.next` at either terminal. The denied alternatives would change source roads, routing/play-boundary law, legal turns, edge lengths or birth eligibility; `traffic.js` is also in DEN’s read-only set. None was attempted.

Fresh b14 has independent residuals: T1 e487 reaches 1782.15 s and e217 reaches 1629.75 s; T3 e217’s t0 source reaches 1799.95 s. The conditional ceiling is 10/12 if these b14 exposures remain while every other cell clears. This is a structural residual bound under that condition, not a universal proof that8/12 is impossible. The current-scope feasible ceiling is unproved; the decision concerns the mandated escape mechanism. No density or reverted TRJAMW/b11 credit is used.

## Inputs, contracts and scope

Read CLAUDE.md, relevant coordinate/traffic/measurement KNOWLEDGE, TRJAM/E/D/W/S/S2/DEN reports, DIAGNOSIS, attached REDO/review decisions, APPROACH_CD12R sections 1–3, REJECTED and all 21 uploaded open/follow-up scopes. Earlier reports and KNOWLEDGE stayed read-only.

| Verified input | SHA-256 |
| --- | --- |
| Repacked TRJAM-in.tar | `ba61c78102fe7d418da11fe668b1ff2412fcbd4d34e86377847bdba2d35e2fea` |
| SHA256SUMS | `78f12145bdb7ed37c4fb1db0f2e497767270bad7d348f2d1594020ed0946a186` |
| cand3-tests.tar | `78a5c295432a018d654a90b3c0bdc20c5a6c8bdd0c05f7e3e82dd258db6100ed` |
| Frozen body/swept oracle suffix | `93f0910dba9ed4ef1bea0d42d2d4731e521694f9c2eceb628811dff1d442242e` |

All 1771 archive members are safe relative regular files; all 1770 payload hashes pass INPUT_REPACK and SHA256SUMS. The bounded verification recheck exits0 under 60 s. No nested evidence archive was unpacked. Only the cand3 test harness’s frozen oracle suffix was consumed; no rejected runtime was applied. `inputs-verified.json` retains the checks.

All four source REQUIRES pass. The literal dispatcher `NOIBO_MERGED TRJAMDEN` receipt is not among MAC_ATTACH and remains UNVERIFIED, not waived. Git independently confirms pinned 4c7460a29 is the DEN report merge; that does not fabricate the required log line (`requires-log.json`).

`scope.json` hashes all 21 attached specifications, direct write sets and conservative envelopes for inherited FU scopes. They are self-disjoint and disjoint from this job, including DEN/SPRT1/LTSTADFP2/RGCLEAN2b. The audit covers uploaded dispatch scopes; no host queues/logs were manually edited or scanned. DEN’s complete write set remains read-only, with file hashes and absent-path checks in `den-hashes.json`. Incidental edits: none. Existing test oracles updated: none.

## Frozen BASE and controls

Native platform is darwin/arm64, Node v24.22.2. The first BASE job began before T+5 (exact start times are retained in concurrency-audit.json). base1 then fills the same label/SHA with missing jobs only; base2 is a fresh full repetition. dt=.05,36,000 harness ticks. Each BASE completes 66 jobs:54 harness cells plus 12 headline jobs/36 rows at 15/30 min,T1/T3,seeds 1–3,three areas. Every job exits0 with raw/sidecar/manifests present.

The OUT launcher preserves port/run_piece behavior and TRJAM_SIDECAR=1; passive imports are injected through argv because the frozen runner replaces NODE_OPTIONS. Closures/50 ms lifecycle/hit ledgers remain outside raw globs. `runner-seal.json` and its recheck preserve runner/observer/stub/oracle/helper hashes.

| Cap s | Command after `python3 OUT/deadline.py` | Exit | Wall s |
| ---: | --- | ---: | ---: |
| 600 | python3 OUT/launch.py run base1 --revision BASE --kind harness --cells P --workers 4 | 0 | 132.25 |
| 900 | python3 OUT/launch.py run base1 --revision BASE --kind full --workers 4 | 0 | 423.08 |
| 900 | python3 OUT/launch.py run base2 --revision BASE --kind full --workers 4 | 0 | 508.32 |

`base-compare`: cap 120 s, exit 0, wall 10.22 s; exact argv/cwd in `post-matrices-commands.json`.

`base-metrics`: cap 120 s, exit 0, wall 22.50 s; exact argv/cwd in `post-matrices-commands.json`.

`observer-off`: cap 900 s, exit 0, wall 123.42 s; exact argv/cwd in `post-matrices-commands.json`.

`brute-check`: cap 900 s, exit 0, wall 143.25 s; exact argv/cwd in `post-matrices-commands.json`.

`observer-verify`: cap 120 s, exit 0, wall 18.71 s; exact argv/cwd in `post-matrices-commands.json`.

The unchanged comparator reports changes=0,gateWorse=0,DMeanFailures=0,oneSeedDProbes=0. All 66 normalized raw payloads match; all 138 envelopes are0. Only wallS/fleet.ms are normalized; source metadata is separate. No cross-base/host noise enters acceptance. Historical retireCap10 min is ignored.

Envelope SHA-256 `0a858bd14f59963f63054dfc82f81bc5ed4b508b0c31ea8ad3df110dff2e26e8`. `baseline-audit.json` reconciles288 lifecycle ledgers: each BASE has 90 sampled fleets,54 zero-update enumeration fleets and 2,916,000 ticks. Observed initial/add/remove/live/open/end membership reconciles. All 54 harness maxima per BASE match the independent ledger; all 144 paired hit streams are byte-identical. This is repetition identity, not a candidate NEW/causal or absolute-zero safety certificate.

Observer on/off identity passes 12 P +2 headline jobs/six rows. Temporary headline traffic_instr closures reconstruct to exact load-time hashes. Broadphase/brute covers the same14 jobs, with brute comparison during the first 100 ticks of each fleet; harness calibration is 100 ticks and headlines complete their full durations. No missed swept pair is observed. `observer-noninterference.json` and control metadata retain coverage.

The final lifecycle-audit writer initially reused a local variable while building JSON after its assertions. The discarded helper/log are retained under `invalid-audit-summary`; the corrected bounded audit repeats only the read-only reconciliation, exits0 in43.32 s, and does not rerun a simulation. Observer/control auditing finishes afterT+30; the structural A0 decision and source census precede that boundary. No feature stage starts afterward.

`concurrency-audit.json` has 160 successful matrix/control intervals and peak 4 simulation processes. Matrix batches and natural regression batches are serial. Static graph/controller censuses construct no traffic fleet and execute no simulation tick. No traffic CPU benchmark ran.

## Twelve-cell causes and stage measurements

Maxima use raw maxStationaryAnywhere/summary.harness.max, including removed/open episodes and first-observed edge/direction/≥1 m progress. The A0 file includes source geometry, initial/max arrival, native birth lineage, chain/cycle ticks, controller boxes and storage census. A dash means unmeasured.

| Cell | BASE max s | >120 s episodes | Native source / birth lineage | Cause / stage | S1 / S2 / S3 max |
| --- | ---: | ---: | --- | --- | --- |
| t1-b1 | 1772.80 | 472 | 202 e142→e549, birth 64 | Tiên Nga duplicate corridors 272/548 and 271/549; independent218/150 terminal census (S1/S2) | — / — / — |
| t1-b10 | 1234.20 | 94 | 492 e317→e631, birth 217 | Ring631 leader/rollback ownership and admission before closure (S2) | — / — / — |
| t1-b14 | 1797.15 | 85 | 199 e411→e411, birth 55 | Both short stores;217/487 independent one-way terminal residuals;spur683/ring 603 ownership (S1/S2) | — / — / — |
| t1-b22 | 1753.40 | 28 | 190 e113→e113, birth 49 | Endpoint node 378 lies on e113 source vertex;quantization/split defect (S1) | — / — / — |
| t1-b25 | 1145.35 | 40 | 765 e510→e645, birth 395 | Duplicate125/278;opposing e645 bend;occupied650/node 135 andnode61 (S1/S2) | — / — / — |
| t3-b1 | 1753.35 | 1021 | 262 e270→e271, birth 10 | Tiên Nga duplicate corridors; internal/leader cycles;218/150 terminal census (S1/S2) | — / — / — |
| t3-b9 | 1788.20 | 329 | 252 e668→e669, birth 0 | Ngõ161 duplicates663/669,664/670,665/671;148 terminal census;ring 672 ownership (S1/S2) | — / — / — |
| t3-b11 | 1361.85 | 35 | 1110 e437→e435, birth 292 | Vehicle/walker mutual wait;TRJAMW reverted,no credit (control) | — / — / — |
| t3-b14 | 1799.95 | 226 | 286 e217→e217, birth 31 | Both short stores; t0 e217 terminal source;217/487 residuals;spur/ring ownership (S1/S2) | — / — / — |
| t3-b22 | 1789.00 | 40 | 252 e413→e413, birth 0; 304 e113→e113, birth 44 | Endpoint node 378 lies on e113 source vertex;quantization/split defect (S1) | — / — / — |
| t3-b25 | 1707.75 | 169 | 444 e59→e278, birth 158 | Duplicate125/278;opposing bend andoccupied650/node 135/node 61 (S1/S2) | — / — / — |
| t3-b26 | 1733.00 | 107 | 461 e61→e123, birth 176 | Uncontrolled122/123/124 internal residents;overlap61/134;vehicle/walker pre-contact admission (S2/S3) | — / — / — |

BASE k=0/12 (T1=0/5,T3=0/7), S=19,636.00 s. The delivered runtime has the identical source closure; those values remain its BASE reference. No candidate k/S or passing prefix exists.

| BASE flow / floor | T1 | T3 |
| --- | ---: | ---: |
| 27-bubble episodes>120 s | 963 | 3676 |
| Mean bubble speed m/s | 4.289989278645445 | 3.808776697862619 |
| Stopped>10 s share | 0.1873169606944732 | 0.2656853582892945 |

All 54 harness and 36 headline rows, including b0/b7/b19 and Centre seed3, remain in OUT. Centre T1 seed3 max is 807.20 s at 15 min and 1707.20 s at 30 min. BASE/repeat D and ĐBP values match. No candidate floor/flow/headline/D/ĐBP acceptance is claimed.

Both short stores reproduce on an independent empty-road controller. Ref 622/OSM 628130921 has L=9.6824674606 m, release=7.7459739685 m, body=3.6 m, need=11.3459739685 m. Ref 1256/OSM 1414688790 has L=7.2801098824 m, release=5.8240879059 m, need=9.4240879059 m. Both have free=L and no tail; both endpoints remain inside other boxes. These are cold-clone structural probes, not natural clearance certificates. exitRoom/guards were unchanged.

For e645, fresh t1293s/tick25860 shows car585 dir0 at s36.7990 and car765 dir1 linked by physical kinematic/rollback blockers. The dir0 stop is 105.924741 m; a distant conflict/yield label alone does not explain a stop at 36.8 m. The opposing bend obstruction and lineage 277/395 are preserved in the fresh chain and `controller-census.json`. No ownership/admission repair was attempted.

## Stage disposition, safety and generation

| Stage | SHA / result | Required certification |
| --- | --- | --- |
| S1 generator/storage | NONE / not admitted after A0 falsification | Graph/storage/translated/bridge/trim/divided/escape and natural b14 ALIVE+tail gates, generation, ALL G unproved |
| S2 resident ownership | NONE / not admitted | Lifecycle ownership/birth/no-control/overlap, atomic reservations, A3 progress/fairness and ALL G unproved |
| S3 vehicle/walker | NONE / not admitted | Legal pre-contact prevention, body=0+swept=0, both progress, reverse/moving/stationary/birth/crossing negatives and ALL G unproved |

The fresh b26 witness reproduces at 38.75 s: bike322/walker496, native birth lineages69/188, dt=.05, body=true and swept=true. The frozen oracle confirms previous body=false at 38.70 s. Previous/current poses, dimensions and lifecycle flags are retained in `b26-base-witness.json` and `b26-precontact-check.json`. DEN does not mask the pair. No S3 resolution is claimed, and inherited contact is disclosed rather than counted as a new S1/S2 event.

No candidate-wide one-to-one NEW/net-caused safety, mutation controls, zero-new observer/geometry/direction, 900 s dormancy/activation/active-repeat, 24 CPU runs per stage, real-asset Metal captures or final full/lite diag ran. These remain required and unproved; no gate was waived. No stage GPU, page-error-zero, performance or visual-approval certificate is claimed.

No consumed production source was edited, so no generation was admitted. `generated-files.json` records the retained compressed SHA `1e941fa813a6d7ae61e009acf8694dd4f6c375355748fa187368109612840a99` and inflated SHA `43a4f057b2e0fdd12323d051321b5c24011d227e65fb35e4e47a5364b533097c`; current gzip equals the BASE Git blob. Candidate regeneration/repeat/validator/core-policy parity is NOT RUN. No hand edit was made to generated data.

## New assertion-red regression and exports

The new natural b14 test self-registers as its first statement, dynamically imports repository modules and preserves production owner policy plus the frozen enumeration sequence. Only that test is overlaid onto actual detached BASE. Four corrected runs, T1/T3 × plain/preload, are AssertionError-red at the strict whole-bubble <900 s assertion, with zero skip/cancel/setup/API/timeout failures. T1=1797.15 s; T3=1799.95 s. No HEAD-green claim exists without a candidate.

Exact commands use a600 s cap, cwd OUT/base, HP_TIER=1/3:

```text
node --test --test-concurrency=1 --test-reporter=tap tests/net/traffic_trjamfix_graph.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-reporter=tap tests/net/traffic_trjamfix_graph.test.mjs
```

The first draft incorrectly expected a t0 e217 birth at T1 as well as T3. Its measured maxima were correct; its T1 cohort assertion was rejected. The corrected test checks natural terminal visitation at both tiers and records initial births separately (T1=0,T3=1). Discarded source/logs remain in `invalid-initial-cohort`; the strict <900 s target is unchanged.

No feature test remains on either owned tree. Exported test source is 2436bytes; fixture payload is 0bytes. The test patch passes git apply --check on detached BASE. Runtime patch is empty.

| Export | Bytes | SHA-256 |
| --- | ---: | --- |
| rejected/traffic_trjamfix_graph.test.mjs | 2436 | `b694b3edd5398870f5db2a6680d7182b97ce4ddab157d693390d566cdd9307b4` |
| rejected/trjamfix-runtime.patch | 0 | `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855` |
| rejected/trjamfix-tests.patch | 2701 | `7c0151789620941f3cea3a3ec19f6866c754cca1c3db05aadfd06f1dcd3f807f` |
| rejected/trjamfix-tests.tar | 10240 | `010eee75977ab5857bebaf0f8dd650e40372e6c07b58c6c1cc5285a667b9b5c4` |

## Delivered-tree regression selector

Host and attached selectors are byte-identical, SHA `b787c706c256b349470c836de819baa09b98d29c7464513dee1170555298c01a`. JSON selects40/1806, full=false, for docs/TRJAMFIX_REPORT.md alone. The original Darwin quarantine removes the unchanged watchdog fixture. Every selector command, including JSON and BASE replays, has a5400 s outer allowance for slot waiting. Original changed-set quarantine, loadSerial, semaphore, fixed-port exclusivity, modes and runTests are preserved.

```text
TMPDIR=OUT/tmp python3 OUT/deadline.py 5400 node --import OUT/process-guard.mjs /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 4c7460a296cdc080041a2ef8400ea7c9326e6a21 --run --no-cache --concurrency 1
TEST_SELECT pass=662 fail=4 files=39 ms=495543 skip=5
```

TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs (tools/qa/gfx/xb10_watchdog.mjs đọc /proc (macOS không có) ⇒ không giết con 'node -e while(true) {}' detached; 6 bản làm load Mac 115 lúc 22:50 13/11 (§8e #111), fixed by WDMAC) — base/env, laptop CI chạy lại trên Linux

The initial guard run was TEST_SELECT pass=660 fail=6 files=39 ms=456061 skip=5; its BASE replay was pass=56 fail=6 files=4 ms=251246. All six complete normalized failure bodies match (selector-comparison-v1.json). Two were caused by the OUT guard: it repopulated an explicitly scrubbed NODE_OPTIONS and treated an exited/zombie group member with no cwd as live. Both guard defects were corrected without repository source/test changes. V2 preserves scrubbed environments via argv imports and rechecks process disappearance before refusing a signal. Its cleanup/environment/race self-test passes; the complete original selected set reruns with v2. Both raw versions remain available; no failed line is rewritten.

SELECTOR_FULL_SKIPPED: not applicable (FULL was not selected). No full repository suite, blanket traffic glob, --files-from or substituted required selector run was used. Existing selected consumers run in their original modes; their functional/headless results do not supply a stage GPU certificate.

BASE failure comparison: Four of four corrected full failure bodies match pinned BASE after metadata normalization; unmatched=0. NX79 and MIG1 fixture-management cases pass on both trees. These base/env failures do not cause the repair NO-GO.

Corrected BASE replay, cwd OUT/base, retains the original first-failure four-file list so both fixed guard cases also run. The OUT selector copy inserts only that recorded selection/changed-set before the original host policies; reversing the insertion reproduces the host bytes exactly (selector-replay-proof.json). It uses the same5400 s allowance and pinned --base, --run --no-cache --concurrency1. Exit1, wall 271.80 s. Raw line:

`TEST_SELECT pass=58 fail=4 files=4 ms=270040`

- `tests/pages/build_pages.test.mjs` lines 175, 449: base/env: identical full normalized failure bodies on exact pinned BASE. Existing source-context build refusal, including its stubbed authorization exit-code case

- `tests/tools/tsport_test_select.test.mjs` lines 136, 157: base/env: identical full normalized failure bodies on exact pinned BASE. Owned TMPDIR resolves job=TRJAMFIX where the fixture expects job=-/inner CRIT1; same metadata mismatch and null.slot on BASE

## Final scope, cleanup and lesson

`runtime-identity.json` proves13 protected source/data files byte-identical to BASE. Complete js/content/tools/server and existing-test diffs are empty. Activities tabs, Board APIv1, fishing/kite, density/budgets/RNG, roadnet/signals and DEN are untouched. Provides: unchanged buildRoadGraph/createJunctionControl APIs and this report; no repair behavior is provided.

Brand grep exits0, including0 content hits. Final diff/scope/commit, report mirror, DEN/runner hash rechecks and clean owned BASE removal are recorded in final-verification.json, scope-final.json and base-worktree-cleanup.json. No push/deploy/release/restart/install/download/spend/sub-agent/sudo or credential/auth-home access occurred.

The OUT signal guard verifies live ancestry, PID start identity when available and owned cwd before each actual signal. Group requests are converted to individually checked descendants. Its positive/gone/group/ancestor-denial self-test passes. Only owned fixtures are eligible; no process is targeted by name, port, command line or base SHA. Cleanup evidence and any denied requests remain in process-audit/.

A route/storage defect and a separate unescapable terminal can coexist in one bubble. Record every independent root before implementing a repair; source-backed geometry and legal routing must support the proposed escape. Local storage feasibility cannot certify the whole-bubble metric or authorize an out-of-scope boundary change. Detailed PASS/FAIL/NOT RUN review: OUT/self_review.md.

TRJAMFIX_DECIDED: NO_CANDIDATE
JAM_GATE_8_12: NOT_MET 0/12
MERGE_ADVICE: HOLD S1-source-supported-escape-unavailable
PASSING_STAGES: NONE

STATUS: NO-GO: A0 S1 required terminal escape proof lacks source support inside the authorized scope
