NXRd / NX77 — fixture clocks and owned resources

Source facts: noibo `befe55662fe198a2a87de5d15e347495db5896dc`.
Box source and flattened root BASE: `fad6364dbded3f483ccb7d2b01380f14c1c9ae79`.
JOB_STARTED: 2026-11-10 19:01:02 UTC; absolute deadline: 22:01:02 UTC.
Evidence: `/work/evidence/nxrd/`; no browser, world, renderer or production changes.

The attached manifest and every whole-file source anchor match SHA-256. The archived
initial runs used concurrency 16 and reported SIGKILL; the retry used concurrency 4.
Those records establish instability, without identifying OOM or another cause.

The controlled reproduction uses the actual two consumer files and the original
register.mjs loader. A loader intercepts only their node:test declarations, runs
the original callbacks with real TestContexts, and installs one live competing
fixture in the same JavaScript realm. Its clock is 17 seconds; its original-module
LCG starts at 0x5eed1234. It owns 13 meshes and initially 13 bikes, 2 cars and 12
walkers on a self-authored crossing. Readiness precedes the first target callback.
The intrinsic regression schedule takes one competitor update; contended mode takes
four .05-second updates before readiness. The target populations and inputs are
never reduced. A separate process is not claimed to change another process's clock.

Before either existing consumer was edited, the real files exposed a leaked clock
and attached scene objects under asserted fault injection. After the first real
traffic16 assertion throws, its clock remains at 0 and 13 scene objects remain.
An allocation fault after Scene.add leaves one object. Ordinary completion also
replaces the competing clock with wall time and leaves the traffic scene attached.
The Cầu Đất cases leave their scenes attached; their pedestrian case also replaces
the competing clock. Complete subsequent base replays and raw child state are kept.
This proves a fixture ownership/ordering defect under this schedule. It does not
prove the historical SIGKILL cause or cross-process clock contamination.

The NX77 adapter registers restoration before clock replacement, module import,
scene allocation and assertions. Each fleet receives its own module instance with
the unchanged default seed, its own scene, road graph and junction reservations.
Teardown retires its agents, clears its own reservations, detaches its own meshes,
disposes its geometry wrappers and its private shadow material, and restores clock
and shader time. Cached kit materials and shared vertex attributes remain alive.
There is no traffic dispose API to call or add. The read-only shared simulation
fixture is preserved; the NX77 adapter retains its roads, actor pose, selection,
retirement behavior, player position and step arguments.

The regression asserts the exact deliberately injected AssertionError rather than
accepting a failing target. Cleanup assertions and all successor Cầu Đất scenarios
must pass. Both network views exercise the deliberate fault; the separately
repeated original entry runs both complete 12000-frame views. It compares each
successor scene's instance-matrix digest and population
between assertion and allocation failure paths, without a stored pose snapshot.
It verifies shared materials survive and owned geometry/shadow resources are
released exactly once. All regression child processes use TAP, clear NODE_TEST_CONTEXT, have
individual deadlines, record owned PID/start/group identities, await child close,
and have bounded TERM/KILL cleanup. Failed child logs are retained.

Assertion preservation is machine-recorded in `assertion-map-final.json`: all 12
traffic16 assertion call sites and 56 Cầu Đất call sites remain verbatim. Both
actual-network camera views, each 12000 frames at .05 s, retain every sampled
collision/direction/ghost check, redStops >10, moved >1000, all minute flows >100,
zero cumulative >60 s stalls, minute stall checks, recovered <=2, zero overlap
and the 80% late-flow floor. All compound/elevated admission negatives, translated
connectors, route-progress order, lane bend/direction, one-way and overpass
boundaries, and the full 20+650-step pedestrian walk-window scenario remain.
`cases.json` retains the complete original TAP names (2 and 12) plus 4 regressions.


Both qualified repeated batches are complete. Each mode ran twenty fresh-process attempts per entry, one entry at a time, with no retries. Every original case and regression passed. Raw evidence is outside Git; its paths below are relative to `/work/evidence/nxrd/`.

| Mode | Entry | Runs | Passing main cases | Total seconds | Entry seconds min–max | Sampled tree RSS peak (bytes) | Exit / signal |
| --- | --- | --- | --- | --- | --- | --- | --- |
| isolated | traffic16_sim | 20/20 | 40/40 | 1019.294 | 44.669–59.661 | 748683264 | 0 / none |
| isolated | traffic_cd | 20/20 | 240/240 | 168.721 | 6.796–11.289 | 818569216 | 0 / none |
| isolated | nx77_traffic_fixture_isolation | 20/20 | 80/80 | 811.636 | 30.572–69.822 | 1066172416 | 0 / none |
| contended | traffic16_sim | 20/20 | 40/40 | 992.829 | 43.757–55.060 | 767324160 | 0 / none |
| contended | traffic_cd | 20/20 | 240/240 | 153.336 | 6.570–9.523 | 876167168 | 0 / none |
| contended | nx77_traffic_fixture_isolation | 20/20 | 80/80 | 688.068 | 29.248–44.611 | 1058877440 | 0 / none |

The isolated batch took 2000.342 s and the contended batch 1834.829 s. There are 120 qualified entry attempts, 720 main TAP cases, 160 nested regression children and 240 deliberately asserted fault boundaries across both modes. The nested children contain 2,080 real consumer callback cases. Isolated cleanup covers 1040 states; contended cleanup covers 1320, including the ordinary full entries. Deep audits confirm complete names/counts, no masked nested failures, skip/todo/cancelled cases, timeout, signal or live survivor. Every full traffic16 flow/population/check record equals the base record after removing only observational CPU stats.ms.

Commands used for targets and qualification (all from the repository root, each under the bounded supervisor and the original import loader):

```sh
node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/net/nx77_traffic_fixture_isolation.test.mjs
node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/net/traffic16_sim.test.mjs tests/net/traffic_cd.test.mjs
node tests/net/fixtures/nx77/repeat.mjs --mode isolated --runs 20 --out /work/evidence/nxrd/repeat-isolated-02
node tests/net/fixtures/nx77/repeat.mjs --mode contended --runs 20 --out /work/evidence/nxrd/repeat-contended
node tests/net/fixtures/nx77/evidence-check.mjs /work/evidence/nxrd/repeat-isolated-02
node tests/net/fixtures/nx77/evidence-check.mjs /work/evidence/nxrd/repeat-contended
```

The corresponding `summary.json`, `rows.jsonl`, complete `output.tap`, `memory.jsonl` and retained `nx77-*/state.jsonl` child files record every command, unchanged default seed, clock schedule, start/end time, exit/signal, owned PID/start/group identity, scratch owner, awaited child close and cleanup. `isolated-batch-audit.json` and `contended-batch-audit.json` additionally validate nonoverlapping entries, readiness/populations, geometry/material cleanup and every original network result. The competitor never changes another process’s JavaScript clock. The adapter restores only clocks installed through its own nesting protocol plus the runtime wall-clock default; the runtime exposes no getter for an arbitrary external clock. Concurrent arbitrary fixtures outside this adapter are not supported or claimed. Fresh Node entry processes and the sequential current test lifecycle bound the module instances; Node does not unload query-imported modules, so no heap-release API is claimed.

Before edits, `original-inputs.json` recorded the default LCG seed 0x5eed1234, multiplier 1664525, increment 1013904223 and divisor 4294967296; stub tier 3; caps bike/car/walk = 520/90/260; both original cameras/player coordinates and map inputs; and the full pedestrian schedule. The central graph retains 505 nodes and 688 edges. Full base and final simulations both report 117 bikes, 15 cars, 67 walkers, moved=65043 and redStops=9718 in each view. All ten minute flows match: [6622,6496,6613,6363,6404,6476,6639,6368,6629,6433]. Stall, recovery and overlap counts stay zero.

The original assertion map is retained at these current locations; `assertion-map-final.json` contains every complete old/new call, including all 68 verbatim assertions:

| File | Retained current locations and checks |
| --- | --- |
| traffic16_sim.test.mjs | 18: real controls; 21: all 12000 frames; 23: all sampled frames; 27/28/40: direction, ghost and pairwise collision; 51: redStops/movement/each-minute flow; 52/53: cumulative/minute stalls; 54: recovery ceiling; 55: 80% late-flow floor; 56: overlap |
| traffic_cd.test.mjs | 24/28/29 and 41/44: mouth lines; 50/52/53: transitive compound plus independent/elevated negatives; 58/60/61/62/63/64 and 77/78/80/81/82: external/internal admission and translated connectors |
| traffic_cd.test.mjs | 89/93/97: bend continuity/direction; 106/107/108/109: downstream crossing and feasible window; 114/115: one-way boundary; 121/123/124/127/130/131/132: route/storage/query-order boundaries |
| traffic_cd.test.mjs | 142/143: translated median/unrelated widths; 152/153: overpass negative; 165/166/167/168/169/170/171: all 20 wait steps, admission, all 650 walk steps and final physical clearance |
| nx77_traffic_fixture_isolation.test.mjs | 14: cleanup registered before scratch; 17: actual child consumers; 21–35: readiness, exact TAP, injected failures, next actual scenarios, deterministic matrices/populations and restored cleanup |

The source box baseline passed 14/14 original cases in 51.738 s. The final uninterrupted target run passed 14/14 in 66.270 s. The final focused regression passed 4/4 in 66.654 s, while its identical old-consumer replay failed 4/4 in 62.398 s. Both focused runs use four readiness steps and unchanged probe hashes (`focused-red-fixture-hashes.json`, `red-final-comparison.json`). The complete pre-edit red is `base-red-exact-02/`, recorded before the existing-file edit boundary in `edit-boundary.json`. The probe was strengthened during implementation; its initial pre-edit hashes and later hashes are recorded separately. The current focused probe was replayed on the original consumer files and then identically on the repaired consumers, with no probe change between that red/final pair. Later old-consumer replays retain the same lifecycle evidence; bootstrap/parser errors are excluded.

All top-level test and cleanup attempts are retained below. Full supervised-command inventory, including previews, evidence audits, review-tool failures and later acceptance, is in `attempts.json`; nested attempts remain under their parent directories.

| Attempt directory | Exit | Signal | Seconds | Timeout |
| --- | --- | --- | --- | --- |
| base-cycle | 0 | none | 51.738 | no |
| base-red | 1 | none | 79.597 | no |
| base-red-exact | 1 | none | 0.519 | no |
| base-red-exact-02 | 1 | none | 76.540 | no |
| base-red-identical | 1 | none | 82.056 | no |
| base-red-final | 1 | none | 82.991 | no |
| base-red-focused | 1 | none | 62.398 | no |
| final-regression | 0 | none | 90.862 | no |
| final-regression-01 | 1 | none | 76.774 | no |
| final-regression-02 | 0 | none | 72.335 | no |
| final-focused | 0 | none | 66.654 | no |
| targets | 0 | none | 66.270 | no |
| repeat-isolated-command | 1 | none | 90.205 | no |
| repeat-isolated-02-command | 0 | none | 2000.342 | no |
| repeat-contended-command | 0 | none | 1834.829 | no |
| test-select | 1 | none | 813.842 | no |
| acceptance-selected-command | 1 | none | 501.971 | no |
| acceptance-selected-retained-command | 1 | none | 514.934 | no |
| cleanup-probe | null | SIGTERM | 1.060 | yes |
| accept-cli | 0 | none | 0.206 | no |

The first `base-red` pilot accidentally removed its first child scratch log; its outer TAP/summary and the other three child captures survive. This is a retention gap, not a complete pilot record. All later formal red/final child captures are retained. `base-red-exact` is only a missing scratch-parent ENOENT bootstrap. `final-regression-01` is an early TAP-parser false positive on the zero-skip/todo footer; all its actual children passed. The parser was corrected, and actual old/final consumers were replayed. Neither is counted as a behavioral red. The premature `repeat-isolated` batch overlapped the selector, was explicitly cancelled, remains incomplete and excluded, and is replaced by the unique complete `repeat-isolated-02` batch. No qualified failure was hidden or retried. External inspection/review-adapter errors are separately recorded in `diagnostic-limitations.json` and retained supervisor logs.

All three unfiltered selected invocations used the flattened root base and a preceding JSON preview with full=false, selecting all 26 entries. Literal results:

```text
TEST_SELECT pass=231 fail=15 files=26 ms=811408 skip=20
TEST_SELECT pass=231 fail=15 files=26 ms=500218 skip=20
TEST_SELECT pass=231 fail=15 files=26 ms=513045 skip=20
```

The selected invocations all exit nonzero. The four failing files are `tests/e10_hermetic_census.test.mjs`, `tests/v2/g3a_isolation.test.mjs`, `tests/v2/g3c_isolation.test.mjs` and `tests/v2/nx21_port_isolation.test.mjs`. The first reports an ungated host path in unchanged `tests/npc5/nk1b.test.mjs`; the other three report NX21_CRANE_LAYOUT: 390x844 host rectangles predictor clipped outside stage. Complete case failures and the existing 20 selected skips remain visible in all retained outer logs. The selector keeps its native reporters; the .stdout.tap filename does not imply its outer output uses TAP. All standalone target and regression child logs use TAP. These files/runtime inputs are outside this job’s allowlist and have not changed. Their unchanged hashes do not waive the failures or establish an inherited-test classification. The required selected-green acceptance remains FAIL.

The mandatory acceptance tool executes tests only in its GO branch (`accept_check.mjs:424`). An honest PARTIAL report therefore leaves tests:null. To supply the second full selected run, the unchanged exported `runProc` from that tool executed the exact selector command with NODE_TEST_CONTEXT cleared, timeout 1275000 ms, no base rerun, no filtering, full stdout/stderr retained, and its actual nonzero exit propagated. Evidence: `acceptance_selected_retained.mjs`, `acceptance-selected-retained.json`, `acceptance-selected-retained.stdout.tap`, `acceptance-selected-retained.stderr.log`, `acceptance-selected-retained-command/summary.json` and four retained nested captures under `acceptance-selected-retained-nested/`. The earlier acceptance-runner invocation omitted NX77_RETAIN: its full outer stdout/stderr, exits and whole-tree records survive, while successful regression scratch was removed by its existing lifecycle. That invocation stays visible and is not used as the second complete nested evidence set; a further full unfiltered invocation supplies retained evidence. This is an additional retention gap, not a test-failure retry.

```sh
node /work/attach/primer/test_select.mjs --base fad6364dbded3f483ccb7d2b01380f14c1c9ae79 --json
node /work/attach/primer/test_select.mjs --base fad6364dbded3f483ccb7d2b01380f14c1c9ae79 --run
node /work/attach/primer/accept_check.mjs --tag NXRd --base fad6364dbded3f483ccb7d2b01380f14c1c9ae79 --report docs/NX77_REPORT.md --tests-timeout-sec 1500 --no-base-rerun --out /work/evidence/nxrd/accept.json
```

Mandatory acceptance CLI completed with exit 0, no signal and no timeout (accept-cli/summary.json); its outcome is recorded in accept.json: ok=true, report status=PARTIAL, tests=null. Its result validates the PARTIAL handoff metadata; it does not supply a passing selected test result. Independent scope/brand/hash/contracts checks below remain necessary because the same GO-only condition guards those branches.

Memory measurements sum the sampled whole owned process tree every 100 ms, including detached recorded descendants, rather than quoting parent RSS. Whole-batch supervisor tree peaks are 1129259008 bytes isolated and 1122816000 bytes contended. The three selected-invocation tree peaks were 2239549440, 2365509632 and 2256232448 bytes, in invocation order. Linux cgroup memory.current, memory.peak and memory.events are available and recorded before/after every entry. Kernel memory.peak was observed at 3625832448 bytes cumulatively, including the early selector/startup overlap; it is not a simulation-only peak. All observed oom/oom_kill/oom_group_kill/max counters remain zero. Sampling can miss sub-100-ms process peaks; no historical OOM cause or GPU performance is inferred.

Each entry/child deadline is capped at 600 s, each repeated-batch command at 2700 s and each selected command at 1800 s, further bounded by the original 22:01:02 UTC ceiling. Cancellation/timeout sends TERM then KILL within the cleanup bound, awaits owned child close, verifies PID/start identities and retains cleanup errors. The standalone cleanup probe deliberately times out with a detached TERM-resistant descendant; its TERM/KILL behavior is separately recorded and both recorded identities are reaped. All qualified entry and child owners have exited before scratch can be deleted; successful qualification retains scratch as evidence. No owned worker, browser or game server remains.

`budget.json` preserves JOB_STARTED=1794337262 and JOB_END=1794348062. Initial box measurements were 51.738 s for the original-entry pair and 79.597 s for the pilot regression. The early projection exceeded the ceiling by about 11 s before the remaining implementation estimate was refined; the recorded pre-pilot revision fit with a 30-minute review/report reserve. Later measurements replaced the archive’s 34.9-minute estimate, included all forty original-entry cycles plus all forty regression entries, the causal competitor, both required complete selected evidence sets and the same reserve. A further selected invocation was budgeted after the retention mistake, with its existing outcome preserved. Intermediate budget versions are retained. No run count, input, actor population, deadline, threshold or loop was reduced to fit. Final measured totals and remaining-time calculation are in budget.json.

Scope and contracts are independently checked with JS multiline regexes, including the report’s last-line Provides. `contracts.json` passes all five file Requires and the Provides; the historical REQUIRES_LOG ^NOIBO_MERGED E1c\s is unavailable in flattened history and remains a host log gate. `brand.json` calls scanBrandText(file,text) directly on all 13 changed text files, without exemptions, immediately after report edits. Scope checks include both diff and untracked paths, reject symlinks, and confirm zero new skip/todo calls and twelve fixed non-report hashes throughout qualification. Exactly the two permitted existing consumers and eleven permitted additions change; zero production/generated/shared-helper/package/CI edits. Activities tabs, Board host API v1, fishing/kite hold split and owner decisions remain untouched. `git diff --check BASE` passes.

All 1274 recorded production/data/shared-helper hashes match their pre-edit values (`readonly-hashes.before.json`, `readonly-hashes.after.json`). Selected anchors:

| Unchanged file | SHA-256 |
| --- | --- |
| js/traffic.js | ed9f3721d72cc9392c623c6d5ca54a4331a43435fb9df9cd8c4cc9a6e59ffcb0 |
| js/traffic_rules.js | ff14378bbfa3b8bb19ce2a1d0bfdfe6fd5fbdd1fc71e5e201d183d8a872aaaa5 |
| js/roadnet.js | 6e437ab730bab8504da30ff677d349ad49f5ebc20160b85771accfc81d4ec6e0 |
| js/mapdata.js | d46ee4661d6eda89176df0f5f1d8015a1a04d9375938c6fe9b23c0d9d61d9fe0 |
| js/roadmarks.js | 8c6b5cb365a61182784bd6ef88efe03b5edcafedf19c37062576a1d0de0e905d |
| tests/net/traffic_sim_fixture.mjs | 1632bb34254131869880d08e00ea6668919abcd71fe9779a4ffbd0199f81deff |

Code commit: 778cfb4b2f043b834428901b6739b6f6b10ef83f. Later commits only finalize this report. The attached input/source hashes all match (`input-hashes.json`). No CI serial-policy change is proposed; offline measurements do not observe trusted-host admission. No browser/world/render validation is needed for this fixture-only scope, and none is claimed.

Lessons: register restoration before construction; give fixtures their own unchanged default RNG/module and mutable graph state; distinguish shared kit materials/attributes from owned geometry/shadow resources; retain failed child logs before improving a probe; wait for prior owners before declaring an isolated batch; and treat SIGKILL as an observation. Missing selected-green and host log evidence remain explicit follow-up gates.

STATUS: PARTIAL: selected tests fail in four out-of-scope files; log-retention gaps and host E1c log gate remain
