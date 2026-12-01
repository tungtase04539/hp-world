# RB1 — Metal ring budget evidence

Complete truthful option evidence is the GO criterion; a profile need not fit. All values apply to **Apple M5 Ultra Metal, not phone, not laptop**.

Pinned comparison base: `b7f925934f9b4da9f634fa4f67edb824efaefef8`. Branch: `mac/RB1`. admission markers checked upstream (DEPS_OK); final_gate.log was not read.

The delivered table evaluates every one of 2400 optionGrid entries for all five profiles (12000 rows). The recommendation is a proposal for Claude; no RING_BUDGET_CHOICE decision or owner approval is recorded.

## Provenance

| Input / artifact | SHA-256 |
|---|---|
| Licensed tar | 90a15616b8f4d1167b47008a950e5480a8adc09ccf6cdee317a6ecd28ce56a90 |
| Licensed CSV | 32fb2fbd593a86c1d8a3f146bc033448ea143fa0adb9a966e048061343ab8c11 |
| RB1a whole-ring cost ledger | f88704045f3e6cdc219bca2849df5ee1ce5d1170ab376d468d0571146a2923c7 |
| RB1a partition fingerprint | 770ffc9cd1a02bce2c40338ca01585ba5fc47e023db7f3f9f160f31799a4d469 |
| docs/gfx/rb1_cpu.json | ad2c6dc6e84034e9bf63b9ec9b572faa26d6a57dbabc1d09e3b004138c305e07 |
| tools/qa/mac/rb1_gpu.mjs | fcfb2fabcc1208abba15de5048b7471be4924777fc743eeabf326d272194167c |
| tools/gfx/rb1_table.mjs | 2889a63c9685a86872bf532df9b6889edbe55d76ac9f2f469f2ac3f6558e1542 |
| docs/gfx/rb1_gpu.json | c7ac630e1cb1ad1b78b5a1c485071e9d49b278d251f860af941b0aaf11b8a09b |
| docs/gfx/rb1_options.json | 4b7f443b44acaa259ee0648eb9d948cddfae65b9461ded73efb33f02a1842ac0 |
| docs/gfx/RB1_RING_OPTIONS.md | 44905509f99c61ae1540f1a9118055defb17248c7463e2a4d1acaded62d7cd58 |
| docs/gfx/ring_env_mac.json | 4fa86f554f79a14aad9c550920a39c0f5627192b7c2f57a41f19b4aa03738825 |
| docs/gfx/ring_options.json | f031eae0458e3c7689cdc98c4b66456bfe608ca5d31a279a42d4bb7ec7a9363a |
| js/mapdata.js | d46ee4661d6eda89176df0f5f1d8015a1a04d9375938c6fe9b23c0d9d61d9fe0 |
| E/run/rb1_gpu_full.json | 363becd9531d81eeac6dee850f1d909751e8a71592fd6e7ad8e64ac734d93808 |
| E/run/env/ring_env_mac.json | 4fa86f554f79a14aad9c550920a39c0f5627192b7c2f57a41f19b4aa03738825 |
| E/run/stream/stream-inputs.json | a68590c62f155776afbe6b84c62df0d72e717fc6a4d57511c4008d3d39b5fe0e |

E = `/Users/macstudio/hp-world-work/jobs-out/RB1`. Licensed inputs were safely extracted only into `E/in`; no licensed input or payload was copied into the checkout. RB1a evidence remained read-only at `/Users/macstudio/hp-world-work/jobs-out/RB1a/run/scale`.

All 18 RB1a source anchors match the current checkout. The CLI verifies the retained cost-ledger SHA and recomputes its 1,632-cell, 331,498-building p95 calls/triangles/geometry-and-face bytes; those values equal the inherited ledger. The inherited ledger and runtime budget remain unchanged.

## Capture and controls

Queried GPU string: `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`.

ENV calls runRingEnvProbe unchanged with all five profiles and sampleCells=10. It records six views × four synchronized frames per profile, complete unique allocation inventories including PMREM/private depth, and ten paired ring/legacy streams per profile.

SPLIT uses 512×384 at DPR 1, matching the ring/CPU frustum footprint, and captures C1–C8 walk cameras plus C8 high, compass_0–3 and aerial: 14 poses × five profiles × four frames = 280 synchronized frames. It uses the golden boot parameters, seeded randomness, each profile tier/key, default traffic/NPC, idle HLOD/CITYX queues and at least three stable update frames. Each full frame records __hp.tier and __hp.gpu. The seven group sums include main and shadow draws; unclassified/post-only renderer deltas are conservatively reserved in post_ui.

Scene allocation uses stats.js geometryBytes/textureBytes/targetBytes with unique scan identities. The non-environment scan excludes water/sky/HLOD objects and their exclusive cube/PMREM targets; shared post/shadow resources remain reserved. Sized logical bytes exclude driver overhead. Unsized reachable textures are recorded explicitly; O3 memory proposals with any unsized texture are closed as lower bounds. The unchanged ENV inventory is complete and also conservatively includes shared targets.

STREAM reuses the exact SHA-checked 10 ring and 10 legacy cells from ENV in one owned page, for all five profiles. It measures decode, build, publish and maximum build+publish slice at k=1,2,4,8. k=1 preserves the original paired-stream loop. Slices retain source building-entry order and legacy source material/triangle order; index buffers establish triangle counts, including legacy chunks without tris metadata. Every k preserves triangle and allocated-buffer counts and publishes all geometry. These timings exclude GPU upload/material compilation and scheduler waits.

| Profile | ENV ring p95 ms | ENV legacy p95 ms | Slice k=1 p95 ms | Ratio to ENV | Calibration within 15% |
|---|---:|---:|---:|---:|---|
| T3 | 199.9 | 88.2 | 239 | 1.1956 | False |
| T2 | 202.8 | 89.4 | 211.1 | 1.0409 | True |
| T2M | 188 | 87.6 | 193.9 | 1.0314 | True |
| T1 | 190.1 | 89.1 | 195.7 | 1.0295 | True |
| T0 | 188 | 87.1 | 224.9 | 1.1963 | False |

The decision table uses the unchanged ENV p95 for k=1 to preserve O0/deriveRows equivalence. A calibration mismatch stays flagged and blocks sliced admission; it never becomes a phone or GPU upload timing claim.

Browser sessions run sequentially with gpulock and Metal-only arguments. Raw evidence records lease ownership during capture, released leases and closed browsers. Page/console diagnostics were checked after cleanup; permitted failed /assets*/ loads, if any, are listed in `E/run/diagnostics.json` and the raw ENV probe files.

The first owned probe attempt was stopped while childless and waiting for its GPU lease, before any browser launch, after a new hermetic control exposed the legacy chunk-count bug. `E/attempt1-stop-audit.json` records the verified own-shell ancestry/cwd and exact owned PID; no unrelated process was signalled. Its evidence remains under `E/run-attempt1-pre-gpu`. Two later lease waits timed out with three busy slots. The enclosing-lease optimization was then found to block the unchanged helper without an explicit child-lease context; that owned childless attempt was stopped and the final tool uses sequential independent leases. Attempt logs and own-PID cleanup audits are retained under E. The next run completed ENV but exposed the opaque-origin first-navigation error before SPLIT; the first-navigation guard and its hermetic regression were added, then ENV was repeated fresh. A Node HTTP control then reproduced the trailing-slash static-root refusal; root normalization fixed it before the final fresh run.

## Decision table and recommendation

Apple M5 Ultra Metal, not phone, not laptop. Evidence only; phones, XH3 and Gate C remain open.

Every optionGrid entry is evaluated: 2400 entries × 5 profiles = 12000 rows in rb1_options.json.

| Profile | Category / option id | Calls left | Tris left | MiB left | Need / resident | Cards MiB | k / p95 ms / legacy limit | Fits | Binding | Visible impact | Owner needed |
|---|---|---:|---:|---:|---|---:|---|---|---|---|---|
| T3 | O0: O0/current/current/whole | 43 | -1173459 | -241.348 | 12 / 0 | 1100.26 (whole) | 1 / 199.9 / 101.43 | false | calls, tris, memory, stream | none | false |
| T3 | best O1: O1/T3-315/current/whole | 43 | -1173459 | -241.348 | 7 / 0 | 1100.26 (whole) | 1 / 199.9 / 101.43 | false | tris, memory, stream | radius 315 m vs 450 m | true |
| T3 | best O2: O2/current/10000-current/whole | 43 | -1173459 | -241.348 | 12 / 0 | 1100.26 (whole) | 1 / 199.9 / 101.43 | false | calls, tris, memory, stream | HLOD error ≤0 m; requested 10000 m, tile capped | false |
| T3 | O3: O3/current/current/whole | 43 | -1173459 | -241.348 | 12 / 0 | 1100.26 (whole) | 1 / 199.9 / 101.43 | false | calls, tris, memory, stream, evidence | none | false |
| T3 | best combination: O1+O2/T3-315/10000-current/whole | 43 | -1173459 | -241.348 | 7 / 0 | 1100.26 (whole) | 1 / 199.9 / 101.43 | false | tris, memory, stream | radius 315 m vs 450 m; HLOD error ≤0 m; requested 10000 m, tile capped | true |
| T2 | O0: O0/current/current/whole | 28 | -1373459 | -187.478 | 9 / 0 | 1100.26 (whole) | 1 / 202.8 / 102.81 | false | calls, tris, memory, stream | none | false |
| T2 | best O1: O1/T2-220/current/whole | 28 | -1373459 | -187.478 | 4 / 0 | 1100.26 (whole) | 1 / 202.8 / 102.81 | false | tris, memory, stream | radius 220 m vs 400 m | true |
| T2 | best O2: O2/current/10000-current/whole | 28 | -1373459 | -187.478 | 9 / 0 | 1100.26 (whole) | 1 / 202.8 / 102.81 | false | calls, tris, memory, stream | HLOD error ≤0 m; requested 10000 m, tile capped | false |
| T2 | O3: O3/current/current/whole | 28 | -1373459 | -187.478 | 9 / 0 | 1100.26 (whole) | 1 / 202.8 / 102.81 | false | calls, tris, memory, stream, evidence | none | false |
| T2 | best combination: O1+O2/T2-220/10000-current/whole | 28 | -1373459 | -187.478 | 4 / 0 | 1100.26 (whole) | 1 / 202.8 / 102.81 | false | tris, memory, stream | radius 220 m vs 400 m; HLOD error ≤0 m; requested 10000 m, tile capped | true |
| T2M | O0: O0/current/current/whole | 11 | -269971 | -33.968 | 7 / 0 | 276.136 (whole) | 1 / 188 / 100.74 | false | calls, tris, memory, cityxCap, stream | none | false |
| T2M | best O1: O1/T2M-280/current/whole | 11 | -269971 | -33.968 | 6 / 0 | 276.136 (whole) | 1 / 188 / 100.74 | false | calls, tris, memory, stream | radius 280 m vs 300 m | true |
| T2M | best O2: O2/current/10000-current/whole | 6 | -470534 | -49.461 | 7 / 0 | 276.136 (whole) | 1 / 188 / 100.74 | false | calls, tris, memory, cityxCap, stream | HLOD error ≤0 m; requested 10000 m, tile capped | false |
| T2M | O3: O3/current/current/whole | 11 | -269971 | -33.968 | 7 / 0 | 276.136 (whole) | 1 / 188 / 100.74 | false | calls, tris, memory, cityxCap, stream, evidence | none | false |
| T2M | best combination: O1+O2/T2M-280/10000-current/whole | 6 | -470534 | -49.461 | 6 / 0 | 276.136 (whole) | 1 / 188 / 100.74 | false | calls, tris, memory, stream | radius 280 m vs 300 m; HLOD error ≤0 m; requested 10000 m, tile capped | true |
| T1 | O0: O0/current/current/whole | 3 | -349971 | -33.218 | 6 / 0 | 70.105 (whole) | 1 / 190.1 / 102.465 | false | calls, tris, memory, stream | none | false |
| T1 | best O1: O1/T0-100/current/whole | 3 | -349971 | -33.218 | 6 / 0 | 70.105 (whole) | 1 / 190.1 / 102.465 | false | calls, tris, memory, stream | none | false |
| T1 | best O2: O2/current/10000-current/whole | -2 | -550534 | -48.711 | 6 / 0 | 70.105 (whole) | 1 / 190.1 / 102.465 | false | calls, tris, memory, stream | HLOD error ≤0 m; requested 10000 m, tile capped | false |
| T1 | O3: O3/current/current/whole | 3 | -349971 | -33.218 | 6 / 0 | 70.105 (whole) | 1 / 190.1 / 102.465 | false | calls, tris, memory, stream, evidence | none | false |
| T1 | best combination: O1+O2/T0-100/10000-current/whole | -2 | -550534 | -48.711 | 6 / 0 | 70.105 (whole) | 1 / 190.1 / 102.465 | false | calls, tris, memory, stream | HLOD error ≤0 m; requested 10000 m, tile capped | false |
| T0 | O0: O0/current/current/whole | 4 | -247662 | -28.671 | 4 / 0 | 70.105 (whole) | 1 / 188 / 100.165 | false | tris, memory, stream | none | false |
| T0 | best O1: O1/T1-10/current/whole | 4 | -247662 | -28.671 | 4 / 0 | 70.105 (whole) | 1 / 188 / 100.165 | false | tris, memory, stream | none | false |
| T0 | best O2: O2/current/10000-current/whole | -8 | -610534 | -59.349 | 4 / 0 | 70.105 (whole) | 1 / 188 / 100.165 | false | calls, tris, memory, stream | HLOD error ≤2.228 m; requested 10000 m, tile capped | false |
| T0 | O3: O3/current/current/whole | 4 | -247662 | -28.671 | 4 / 0 | 70.105 (whole) | 1 / 188 / 100.165 | false | tris, memory, stream, evidence | none | false |
| T0 | best combination: O1+O3/T1-10/current/whole | 4 | -247662 | -28.671 | 4 / 0 | 70.105 (whole) | 1 / 188 / 100.165 | false | tris, memory, stream, evidence | none | false |

O0 equivalence uses whole cards and k=1; the summary may show window cards or a calibrated slice when those reduce a binding constraint.
Each category summary prefers fitting rows, fewer binding constraints, then the recommendation ordering. A nonfitting summary row is diagnostic.
A no-gain O3 retains current shares/reservation in its remaining-budget columns and carries blocking errors; its raw candidate shares appear below.
Window card maxima cover the RB1a geometry-worst and top 20 building-count windows. HLOD covered radius is a request under the existing tile cap; complete annular coverage is unproven.

## Proposed shares

| Profile (share source) | Calls ring share | Triangles ring share | Ring memory reservation MiB | No gain / errors |
|---|---:|---:|---:|---|
| T3 (T3) | -0.61 | 0.36 | 316.008 | true: callsTotal: no gain (ring share <= 0.10); T3: memory lower bound; unsized reachable textures in C1_walk, C2_walk, C3_walk, C4_walk, C5_walk, C6_walk, C7_walk, C8_walk, C8, compass_0, compass_1, compass_2, compass_3, aerial |
| T2 (T2) | -1.025 | 0.06 | -58.976 | true: callsTotal: no gain (ring share <= 0.10); trisTotal: no gain (ring share <= 0.10); T2: memory lower bound; unsized reachable textures in C1_walk, C2_walk, C3_walk, C4_walk, C5_walk, C6_walk, C7_walk, C8_walk, C8, compass_0, compass_1, compass_2, compass_3, aerial; memory: no gain (reservation <= current 10% rule) |
| T2M (T2M) | -3.725 | -0.345 | 45.833 | true: callsTotal: no gain (ring share <= 0.10); trisTotal: no gain (ring share <= 0.10); T2M: memory lower bound; unsized reachable textures in C1_walk, C2_walk, C3_walk, C4_walk, C5_walk, C6_walk, C7_walk, C8_walk, C8, compass_0, compass_1, compass_2, compass_3, aerial |
| T1 (T1) | -5.81 | -1.395 | -88.64 | true: callsTotal: no gain (ring share <= 0.10); trisTotal: no gain (ring share <= 0.10); T1: memory lower bound; unsized reachable textures in C1_walk, C2_walk, C3_walk, C4_walk, C5_walk, C6_walk, C7_walk, C8_walk, C8, compass_0, compass_1, compass_2, compass_3, aerial; memory: no gain (reservation <= current 10% rule) |
| T0 (T1) | -5.81 | -1.395 | -170.612 | true: callsTotal: no gain (ring share <= 0.10); trisTotal: no gain (ring share <= 0.10); T0: memory lower bound; unsized reachable textures in C1_walk, C2_walk, C3_walk, C4_walk, C5_walk, C6_walk, C7_walk, C8_walk, C8, compass_0, compass_1, compass_2, compass_3, aerial; memory: no gain (reservation <= current 10% rule) |

Raw proposed shares below retain no-gain values for review; they are never emitted as an invalid choice.
For each metric, six non-ring groups use max(0.02, ceil(1.15 × maximum scene/view p95 ÷ profile budget ÷ 0.005) × 0.005). The ring receives the remainder. T0 uses T1 shares.

| Profile | Metric | Kits | Street | Veg | Landmarks | Traffic / NPC / actors | Water / sky / HLOD / cityx | Post / UI |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| T3 | callsTotal | 0.44 | 0.215 | 0.05 | 0.185 | 0.235 | -0.61 | 0.485 |
| T3 | trisTotal | 0.265 | 0.155 | 0.08 | 0.055 | 0.025 | 0.36 | 0.06 |
| T2 | callsTotal | 0.57 | 0.28 | 0.065 | 0.235 | 0.27 | -1.025 | 0.605 |
| T2 | trisTotal | 0.39 | 0.235 | 0.12 | 0.075 | 0.035 | 0.06 | 0.085 |
| T2M | callsTotal | 2.005 | 0.54 | 0.12 | 0.46 | 0.45 | -3.725 | 1.15 |
| T2M | trisTotal | 0.83 | 0.295 | 0.07 | 0.075 | 0.055 | -0.345 | 0.02 |
| T1 | callsTotal | 2.895 | 0.775 | 0.175 | 0.665 | 0.65 | -5.81 | 1.65 |
| T1 | trisTotal | 1.49 | 0.53 | 0.125 | 0.135 | 0.095 | -1.395 | 0.02 |
| T0 | callsTotal | 2.895 | 0.775 | 0.175 | 0.665 | 0.65 | -5.81 | 1.65 |
| T0 | trisTotal | 1.49 | 0.53 | 0.125 | 0.135 | 0.095 | -1.395 | 0.02 |

Measured needs and full precision are recorded in rb1_options.json.

RB1_RECOMMEND {"schema":"hp.gfx.ring-choice/1","option":"O0","decidedBy":"claude","profiles":{"T3":{"on":false,"ringLod1RadiusM":null,"hlod":null,"cards":"whole","streamSlices":1,"shares":null,"ringMemMiB":null},"T2":{"on":false,"ringLod1RadiusM":null,"hlod":null,"cards":"whole","streamSlices":1,"shares":null,"ringMemMiB":null},"T2M":{"on":false,"ringLod1RadiusM":null,"hlod":null,"cards":"whole","streamSlices":1,"shares":null,"ringMemMiB":null},"T1":{"on":false,"ringLod1RadiusM":null,"hlod":null,"cards":"whole","streamSlices":1,"shares":null,"ringMemMiB":null},"T0":{"on":false,"ringLod1RadiusM":null,"hlod":null,"cards":"whole","streamSlices":1,"shares":null,"ringMemMiB":null}}}

Selected option ids: {"T3":null,"T2":null,"T2M":null,"T1":null,"T0":null}
Owner review needed by profile (including OFF): {"T3":true,"T2":true,"T2M":true,"T1":true,"T0":true}

This is a validateRingChoice-valid recommendation for review. It does not record a RING_BUDGET_CHOICE decision, owner approval, runtime enablement, phone fit, XH3 or Gate C.

O2 replaces only CPU-counted HLOD building groups, retaining the measured GPU terrain/other remainder. It adjusts allocation by the worst resident geometry delta across matched views. The requested 6/10 km radius retains runtime tile caps and altitude behavior; complete annular coverage is unproven. No-gain O3 rows retain current arithmetic for diagnostics and carry blocking errors; raw proposed shares remain visible above.

## Validation

| Gate | Result | Command / evidence |
|---|---|---|
| TASK 1 | PASS | dl 5400 node --max-old-space-size=4096 tools/qa/mac/rb1_gpu.mjs --input E/in/R0-ov --out E/run; gpu-run.log / exit0; gpu-table-audit.json nine checks PASS |
| TASK 2 | PASS | dl 300 node tools/gfx/rb1_table.mjs --cpu docs/gfx/rb1_cpu.json --gpu docs/gfx/rb1_gpu.json --out docs/gfx/rb1_options.json --md docs/gfx/RB1_RING_OPTIONS.md; table-runs.log, determinism.json, actual O0 deriveRows equivalence |
| TASK 3 | PASS | tests/gfx_rb1_table.test.mjs: inline hermetic fixtures; share math/no gain/T0 mapping/ordering/O0/determinism; invalid choice and stream publication controls; final.tap13/0/0 |
| A0 | PASS | git show b7f925934f9b4da9f634fa4f67edb824efaefef8:<required path>: requires.json16/16; input-checks.json tar+CSV verified; cpu-source-check.json18/18; cpu-cost-verification.json1632 cells/331498 records |
| A1 | PASS | dl 600 node --test --test-concurrency=1 tests/gfx_rb1_table.test.mjs; base-red.tap expected RB1 evaluateOption missing and four other assertion reds; final.tap13/0/0; preload final-preload.tap13/0/0 |
| A2 | PASS | E/run: ENV5/5 allocationComplete and10 paired streams/profile; SPLIT14x5x4=280; STREAM20x5 cells with4k; stream-inputs SHA and triangle/buffer/publication invariants; Metal identity every frame/cell; diagnostics0; released leases/closed browsers; gpu-table-audit.json |
| A3 | PASS | E/determinism.mjs invokes the table CLI twice; byte-identical JSON/MD SHA in determinism.json; all2400 optionGrid entries x5 profiles; audit validates RB1_RECOMMEND; no fitting option truthfully means all profiles OFF |
| A4 | PASS | dl 1200 node --import ./tests/net/register.mjs --test --test-concurrency=1 [named six regression files plus xb8c1 scale/regions]: regression-final.tap63/0/0; dl 300 node tools/ci_brand_grep.mjs exit0; ring_budget --check exit1 equals BASE; dl 1600 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base b7f925934f9b4da9f634fa4f67edb824efaefef8 --run --no-cache: selection-run.log; base-failure-comparison-final.json matches all failures; full=false |
| A5 | PASS | dl 45 python3 E/final_fence.py; write-fence-final.json: exact nine WRITE_SET files, all five Provides, no STREET_PLAN_SOURCE_PATHS changes, protected paths byte-identical; git diff --check exit0; reports identical |

TEST_SELECT pass=841 fail=16 files=58 ms=898753 skip=14

Selected files: 58/1664; full=False. The selected native browser harness ran headless on Metal; the final NXJ rendered/origin/focus checks passed. Earlier GPU-lease timeouts are retained as prior-attempt evidence. No full suite ran.

Base/env: ring_budget --check exits 1 with byte-equivalent JSON on the detached pinned base and final tree. Its inherited stale fingerprints/allocation/coverage diagnostics remain untouched. Additional selected base/env findings, if any: 16 selector failures on 6 unchanged files match pinned-base signatures: tests/fix2fu_watchdog.test.mjs (3), tests/nx86_mackit_negative_fixture.test.mjs (4), tests/pages/build_pages.test.mjs (2), tests/v2/i1e_activation.test.mjs (1), tests/v2/nx07_migration_scope.test.mjs (2), tests/v2/nx75_migration_fixture_lifetime.test.mjs (4). Linux /proc/prctl/supervisor requirements and inherited source-context build refusals; base-only missing pglite is recorded separately. Final native NXJ headless checks passed.

Incidental: `docs/gfx/ring_env_mac.json` is fresh same-schema output from the unchanged environment runner. `docs/gfx/ring_options.json` was regenerated only with `node tools/gfx/ring_options.mjs --out docs/gfx/ring_options.json`. No edits outside WRITE_SET.

The write-fence audit confirms all changed/untracked paths belong to WRITE_SET, no STREET_PLAN_SOURCE_PATHS entry changed, and js/**, content/**, tools/data/**, KNOWLEDGE.md and docs/gfx/xb8c1_ledger.json are byte-identical to the pinned base. Flags, mapdata, payloads, budgets, shares, radii and asset pins remain unchanged.

## Gaps and handoff

Phones, laptop GPUs, XH3 and Gate C remain open. No phone fit or visual/device acceptance follows from these Mac count, logical allocation and CPU/local-stream rows. A recommendation with a reduced radius, T2/T3 HLOD simplification or a profile OFF requires the owner decision specified by the plan. Claude can review the proposed per-profile option ids and produce the separately authorized choice log.

## RB1 (2026-11-13)

Verify retained whole-ring cost bytes and recompute the exact p95 fields, rather than trusting stale provenance or substituting maxima. Legacy stream chunks have no tris metadata: derive triangle ranges from indices and prove every slice preserves coverage and buffer counts. HLOD replacement must preserve the measured non-building terrain remainder, and shared targets must remain accounted for. A failed k=1 control is a visible calibration flag, never permission to admit a sliced result. A helper that owns its own gpulock lease must finish and release it before its caller acquires another; importing the same provider does not establish an implicit nested lease.

STATUS: GO
