# XB5b5P — street decal CPU measurement

Measured the actual pass-7/pass-8/finalizer and `decal_render.js` build boundary, with unchanged runtime. Full-core planning/rebuild work is expensive; cached updates do not rebuild. A verified task-budget decision remains **NO-GO** because the original per-tier CPU/rebuild/allocation limits were not supplied. No runtime optimization or performance acceptance is claimed.

## Baseline, inputs and reachability

Baseline: `18ca2f0dfa0baa93833009273113cb3ca46054d3`, the box root commit. Candidate changes only this report and the KNOWLEDGE entry. Raw measurements, source hashes and the reproducer are in `/work/evidence/xb5b5p/`.

The primer was read first, followed by local rules, `docs/XB5b5_REPORT.md`, `docs/gfx/XB5b5_API.md`, `docs/XB10b_REPORT.md`, supplied XB5b5 COMMON/XD3 contracts, and the canonical golden camera resolver. Missing inputs are recorded in `baseline.json` and `noibo-reference.json`:

- Neither `phaseD/jobs/XB5b5-FOLLOWUP.md` nor `phaseD/jobs/XB5b5.md` exists. The attached COMMON/XD3 documents specify content, draw/triangle/memory budgets and functional contracts, but no target-specific CPU, rebuild or allocation limits.
- The supplied XB5b5 report contains the FU section only. Its 200-update unchanged-camera median was 0.106868 → 0.089847 ms; small moves were 0.042148 → 0.022141 ms, with unchanged runtime and zero mesh/geometry churn. FUB's timing table is absent. The task supplies FUB's zero-churn finding, but no additional numeric thresholds.
- There is no noibo ref/history. The available XB10b report is a precondition failure; its camera source is the eight-scene `golden_scenes.json`, with 48 combinations, rather than an identified five-pose selection.

`decal_render.js` builds once at factory creation and again on context restoration. Its `update` traverses cached mesh bounds and changes visibility. Passes 7/8 and `finishStreetDecalPlan` sweep planning state. Production `PASSES` still contains only passes 1/2; the source search finds declarations, but no production calls to pass 7/8 or the new factory (`production-callsites.txt`). Thus these are direct Node CPU measurements of the correct callable boundaries, not an integrated game performance or real walking acceptance run.

## Method and coverage

Environment: Node v24.21.0, AMD EPYC 7J13, container CPU quota four cores. Profiles T0/T1/T3 are explicit offline factory arguments. The existing `tests/net/register.mjs` loader maps Three and stubs device/world; `__hp.tier` and `__hp.gpu` are **N/A**, with no browser/GPU involved. `probe.mjs` uses `--expose-gc --max-old-space-size=1536`.

Two separate inputs avoid treating a missing-art/empty renderer as positive mesh evidence:

1. **Real core:** standalone `prepareStreetInput` with actual ROADS_DT/RB/terrain, radius 1,600 m, 11,982 bays, 2,556 sides and 9,098 frontages, at 19:30. No fabricated upstream poles, bikes, seats or legacy/world obstacle facts. The adapter reports essential completeness, but also unavailable park-gate/claim facts; this does not certify final composition. Pass 7 emits 551 clutter records; pass 8 emits 1,042 decals. T0 trims both to zero. T1 retains the descriptors but ground rendering is disabled. All six XD3 art rows are absent; unmodified T3 diagnoses 1,042 missing rows and creates no meshes.
2. **Positive fixture:** the existing eight-cell × 48-bay synthetic prior state, at 18:00, emits 388 pass-7 clutter records and 117 decals. A probe-only copy changes decal material rows to published `XD5/dec_ground_oil1`, using the existing test-style injected material/lease double and real Three/XB3 batch construction. T3 creates eight batches and 117 instances. No production row, ID, artwork, catalogue or source file is changed. This measures CPU construction, excluding real library texture I/O/upload/warm work.

Timing, operation counting and heap sampling run separately. Real planner stages have one warmup plus three timed repeats; synthetic stages have one plus twenty; factory builds have two plus twenty. Real-stage p95 is merely the maximum of three diagnostic samples. Planner/build repetitions and per-pose update windows retain process CPU-use deltas; walk samples retain per-call wall times. State preparation/cloning, hashes and `frameStats` stay outside the timed target. V8 heap sampling uses a 1,024-byte interval, including collected young/old objects; reported MiB estimate **cumulative allocation**, not live/peak heap, GPU memory or an exact VM object count. Constructor and named collection/array calls are counted separately.

The camera sweep uses all 48 canonical C1–C8 × main/variant × walk/bike/high poses at each profile, resolving source phone yaw/FOV overrides for T0/T1. Each pose has 1,024 warm calls and 4,096 measured updates, with an identically timed empty control, plus one independent positive-fixture factory build. Planning input is held constant while sweeping cameras: these are pose measurements, **not** separately rebuilt worlds at every golden hour/weather. Planner/finalizer have no camera argument. `poses-T*.json` and `golden.csv` preserve the complete matrix; the requested exact five-case selection remains unavailable.

Each tier also runs a real-monotonic 60-second paced **Node camera replay** from the canonical C2 main walk pose, at 1.4 m/s. It exercises dynamic camera/frustum inputs, without player physics, game rendering or a claimed browser frame rate. No browser or test process overlapped the main probe; lightweight selector planning/read-only housekeeping did occur during the real-stage measurements. Raw CPU-use deltas and outliers remain available.

## Planner and finalizer costs

Uninstrumented wall milliseconds per direct invocation; allocation and filter visits are from separate instrumented invocations of the complete transitive stage, including unchanged layout/input helpers.

| Real-core stage | Median ms | Diagnostic p95/max ms | Sampled allocation MiB | `filter` callback visits |
|---|---:|---:|---:|---:|
| Pass 7, full T3 state | 10,378.280 | 10,469.492 | 868.54 | 137,152,666 |
| Pass 8, full T3 state | 12,179.475 | 12,421.455 | 1,126.72 | 456,585,147 |
| Finalize T0 | 14,772.328 | 15,339.565 | 10,161.03 | 27,285,299 |
| Finalize T1 | 12,191.385 | 12,250.374 | 8,199.85 | 21,938,946 |
| Finalize T3 | 3,135.582 | 3,184.811 | 2,050.42 | 5,483,955 |

The corresponding Map/Set construction counts are 10,709/255,242 for pass 7; 2,301/188,176 for pass 8; and 32,271/17,377, 21,521/17,328, 2,159/4,329 for T0/T1/T3 finalization. None constructs a mesh or geometry. Lower profiles finalize through the preceding nested profiles, repeatedly copying full input/choices; their output size does not describe their temporary work. These are rebuild costs, not work observed on each frame.

| Eight-cell fixture stage | Median ms | p95 ms | Sampled allocation MiB |
|---|---:|---:|---:|
| Pass 7 | 573.839 | 597.159 | 216.87 |
| Pass 8 | 37.386 | 59.945 | 22.04 |
| Finalize T0 | 770.983 | 884.098 | 476.56 |
| Finalize T1 | 661.010 | 752.759 | 406.42 |
| Finalize T3 | 168.638 | 233.312 | 102.86 |

`summary.json` includes raw repetitions, counts, sampled allocation attribution and exact hashes. Cold diagnostic values remain in `real-target.jsonl`; they are not substituted for the warmed results above. A separate exploratory upstream pass-3 preflight was cancelled before completion (`real-preflight.jsonl`, process exit 143); its incomplete run is excluded from these target costs.

## Factory, cached updates and rebuild counts

Factory measurements include synchronous entry plus awaiting its `ready`, with an already-ready injected library and empty old mesh list. They do not include pass 7/8/finalization.

| Profile | Real-core source build median / p95 ms | Positive fixture build median / p95 ms | Positive build allocation MiB | New mesh / geometry |
|---|---:|---:|---:|---:|
| T0 | 2.572 / 3.429 | 0.061 / 0.117 | 0.064 | 0 / 0 |
| T1 | 2.975 / 3.992 | 0.326 / 0.565 | 0.095 | 0 / 0 |
| T3 | 19.530 / 27.950 | 7.558 / 10.396 | 3.973 | 8 / 8 |

Real-source build allocations are 1.543 / 1.591 / 5.341 MiB for T0/T1/T3, despite no rendered meshes. Each T3 positive build constructs five Maps and 121 Sets, acquires one lease, prepares eight batches and writes 117 instances. Unmodified synthetic-source builds, which diagnose missing art instead, have median/p95 0.092/0.103, 0.209/0.280, 2.045/2.786 ms. All nine repeated build scenarios and 144 pose-specific build records are retained.

| Profile | Largest pose p95 update ms | Largest single update ms | Largest empty-control p95 ms | Cached batches |
|---|---:|---:|---:|---:|
| T0 | 0.000681 | 0.170487 | 0.000269 | 0 |
| T1 | 0.000410 | 0.053370 | 0.000139 | 0 |
| T3 | 0.001423 | 0.201366 | 0.000151 | 8 |

These are timer-inclusive Node call measurements, without subtracting the empty control. The separate 4,096-update counter pass at each tier records **zero** new Object3D/geometry/Map/Set, named array/object-array calls, prepare calls or lease churn. A separate 65,536-update allocation sample attributes 0 / 2,376 / 0 bytes to street stacks for T0/T1/T3. This is not proof of zero VM allocation on every call. All 48 pose snapshots keep mesh order/counts and every geometry/instance byte unchanged; some T3 poses have an actually visible batch.

| Node camera replay | Elapsed ms | Updates | Distance m | Update p95 / max ms | Rebuilds during replay |
|---|---:|---:|---:|---:|---:|
| T0 | 60,016.244 | 3,601 | 84.000 | 0.006401 / 0.096710 | 0 |
| T1 | 60,016.645 | 3,601 | 83.999 | 0.013625 / 0.177370 | 0 |
| T3 | 60,016.114 | 3,601 | 84.000 | 0.037259 / 0.188934 | 0 |

All replays have zero acquire/prepare or mesh/geometry disposal calls during movement. Initial construction occurs once per replay. A separate context-loss/restore control requires exactly one rebuild and restores identical output bytes; loss+restore wall times are 1.158 / 0.563 / 11.004 ms at T0/T1/T3. Those single control observations are not p95 rebuild limits. There is no observed planner call or build triggered by camera movement in this direct API path; absent game composition cannot establish future integrated scheduling.

## Budget decision and identity

The available general `js/gfx/budget.js` values are:

| Profile | Whole-frame CPU ms | Whole-render CPU ms | Provisional whole-street render share ms | XB5b5 rebuild / allocation limit |
|---|---:|---:|---:|---|
| T0 | null | null | null | unavailable |
| T1 | 12 | 5 | 0.75 | unavailable |
| T3 | 9 | 4 | 0.60 | unavailable |

These whole-frame/render values and provisional subsystem shares do not define a per-rebuild/planner or allocation budget. Node factory/planner wall time is also not the render-side A/B delta required by that table. Comparing a multi-second one-off planner invocation with a per-frame allowance would invent a gate. The attached XB5b5 draw/triangle budgets likewise cannot supply the missing CPU limits. The positive fixture's worst visible window is three calls/98 triangles against the existing T3 decal allowance of 29 calls/420,000 triangles; this is fixture-only geometry evidence, not a combined-world CPU/visibility pass.

Accordingly, no exceeded **task** budget is established, and no runtime source was changed. `runtime-identity.json` verifies no changed tracked runtime/content/library/CSS/entry paths against baseline. `test-source-identity.json` also pins the unchanged tests and wires source. Existing flags, IDs, row names, placement bytes and ABI are preserved. There is no new image-parity/GPU claim.

Every repeated planner/finalizer canonical-JSON hash matches; geometry/instance bytes also match across repeated builds and context restore. Worker/order determinism is covered by the existing contract test. Representative canonical real final-plan SHA256: T3 `9a36ace219c08cbd145acc1f47c83dc769bd593803906f2da980d43c8e6ae694`; T1 `ba72b0b8c90a93fb37b9865141508cbc4013b64b8ca1852adef531a796d7acc8`; T0 `70c505ce3b809c4c99f35166d9cda91b089abc801afbac5e66d05b47890f9ce0`.

## Validation and handoff

Reproduction from the unchanged-source checkout:

```sh
node --expose-gc --max-old-space-size=1536 /work/evidence/xb5b5p/probe.mjs
node /work/evidence/xb5b5p/aggregate.mjs
node /work/attach/primer/test_select.mjs --base 18ca2f0dfa0baa93833009273113cb3ca46054d3 --run
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_xb5b5_contract.test.mjs tests/gfx_street_flag.test.mjs
node /work/attach/primer/accept_check.mjs --tag XB5b5P
```

`test_select` exits 0 with **`TEST_SELECT pass=123 fail=0 files=11 ms=125625 skip=5`**, `full=no`. The three v2 files run through the registered loader. The five existing ENV skips concern R0_OV and absent pinned asset/audio Git objects; none is counted as a pass. `selector.log` retains their exact reasons.

The explicit street contract/flag command exits 1 with **29 pass / 1 fail / 0 skip / 0 TODO**. Its only failure is the known authored-provenance assertion: `wires.js` expects `95aa1c4525d85b35102cc42763d0baa6e462835c7f5b8366da150e12bc0e081c`, while baseline and candidate both hash to `010f8a84528734201248aed80ec94fda1ff0b03cce8651bb0ec523c7c963477b`. The test source is also identical to baseline. No pin was weakened or repinned. Main/shuffled/1/2/4-worker canonical hashes match; the steady-update and context/lease tests pass. No tests were added/changed, and the whole suite was not run.

`git diff --check` passes. Post-commit acceptance output is retained in `accept.log`/`accept.json`; acceptance of this NO-GO report checks the handoff and does not certify the missing task-budget decision.

Evidence: `summary.json`, `aggregate.json`, `golden.csv`, `poses-T*.json`, compressed raw update/walk samples, compressed real/synthetic plans, `heap-*.json.gz`, source/availability proofs, command/test/acceptance logs and `inventory.json`. The evidence contains no assets, dependency copies or secrets. No browser, package installation, subagent or push was used.

To decide the conditional optimization, supply the original tier-specific CPU/rebuild/allocation budgets and exact five-pose matrix. A genuine integrated walk also needs the actual pass-7/8 consumer and source/art/parent facts. The measured full-state joins/copies identify substantial rebuild work, while the existing steady update already avoids plan sweeps and rebuilds for unchanged inputs. This report does not close those missing gates by substituting a different budget or replay.

STATUS: NO-GO: original per-tier CPU/rebuild/allocation budgets and exact five-pose matrix are absent, preventing a verified threshold decision.
