# NX204R — T2M shadow-pass attribution and noise-aware census

Base before edits: `a807a291feef7ab7ad8fcaeb5617678f0f9531a1`. Tested QA code/data commit: `906c1e04038f780fdcb8102bdacbc879d856859c` on `mac/NX204R`. The subsequent report commit changes this document only. Runtime `js/**`, `lib/**`, assets, golden files and production caster policies have no diff from the pinned base.

Three complete std24 runs at 1280×720 produced 72 reconciled rows, with unchanged mesh state fingerprints and zero fatal, page, console, request or missing-asset errors. All measurements below are **SwiftShader draw/triangle counts per forced shadow refresh**. They establish no FPS or native GPU timing improvement.

The evidence does not justify a production small-caster, radius or texel package. Only `R_rim` meets the proposed materiality threshold; it would discard substantial drawn shadow geometry and carries visual risk. Any further rim experiment first needs a stable shadow-core owner or a restore-on-travel policy, followed by an isolated experiment and visual validation. No production rule is added here.

## Provenance and capture

Chromium: `157.0.8103.51`. Each census records `__hp.tier=2` and the full `__hp.gpu` value `ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (LLVM 10.0.0) (0x0000C0DE)), SwiftShader driver)`. Asset pin `0120be106238e95d8db230ce960061a1defa15ec` exists locally and is an ancestor of `assets-storage`; the two storage checks exited 0. One local `git archive` of `assets/` and `assets_lite/` supplies `DIET_ASSET_ROOT`. No asset fallback was used.

| Input | SHA-256 of the complete census file |
|---|---|
| A | `a54d8b6a81c8e23ca5f69380a8f8d0131d75da7833e76b1022ef2d26a65cfa96` |
| A2 | `de1e4820dc24b0111e37055e9e03d162210f7495bd59716f3b8ef12be53d11f7` |
| D | `7eba134e90273bdbfd7d0b81e84283a6813da303cbd29fe3f0b7f885b8f55b3b` |

The raw files are [A](/Users/macstudio/hp-world-work/jobs-out/NX204R/a.json), [A2](/Users/macstudio/hp-world-work/jobs-out/NX204R/a2.json), and [D](/Users/macstudio/hp-world-work/jobs-out/NX204R/d.json). Their URL suffixes are exactly `seed=314159&qaProfile=T2M` for A/A2 and `seed=314159&gfx2=diet&qaProfile=T2M` for D. All 24 view IDs in each run equal `views_std.json`, in order. Each run used a fresh browser and its own GPU-lock section. All recorded harness/runtime source hashes match the frozen files in the tested code commit.

The valid final runs exited 0: A 10:06:04–10:13:09 UTC, A2 10:13:09–10:18:04, D 10:18:04–10:21:40. These are operational run boundaries, not renderer timings. All captures completed before the T+140 census deadline (11:05:56 UTC).

Earlier lock-admission failures and incomplete attempts remain separately under OUT. The Mac GPU CLI has a documented default 300-second command deadline: it closed an early A attempt after 8/24 valid views. The final commands use its `--timeout-sec 5400` option, matching the census watchdog; shared-lease admission remains bounded at 180 seconds. The 8-row run and an interrupted restart are excluded entirely. No runs were stitched. Delivery source/test files were finalized before T+60; later changes are captured data and this report.

## Where the shadow triangles come from

A, A2 and D each have a median of **72 shadow calls / 756,843 shadow triangles per refresh**. A's subsystem medians are:

| Subsystem | Median shadow triangles |
|---|---:|
| veg | 290,807 |
| buildings | 216,063 |
| street | 177,328 |
| actors | 17,004 |
| traffic | 2,500 |
| other | 1,836 |
| landmarks | 305 |
| ground | 1 |

Medians are computed separately per group and need not add to the median total. The largest 15 `subsystem|prefix` groups, ranked by median A shadow triangles, are:

| Subsystem | Prefix | Median shadow triangles | / median A shadow triangles |
|---|---|---:|---:|
| buildings | `fab_main` | 91,611.5 | 12.10% |
| street | `props_clutter` | 59,450 | 7.85% |
| veg | `trees_xacu0` | 42,180 | 5.57% |
| veg | `trees_xacu1` | 40,740 | 5.38% |
| veg | `trees_bang3` | 39,975 | 5.28% |
| buildings | `mrg10` | 38,371 | 5.07% |
| street | `props_furniture` | 37,500 | 4.95% |
| veg | `trees_bang2` | 35,139 | 4.64% |
| street | `props_market_over` | 22,984 | 3.04% |
| actors | `ride_cars` | 16,608 | 2.19% |
| veg | `trees_sau6` | 13,968 | 1.85% |
| buildings | `mrgm1` | 11,402.5 | 1.51% |
| veg | `trees_non12` | 10,584 | 1.40% |
| buildings | `parcel_walls` | 10,308 | 1.36% |
| veg | `trees_non18` | 9,324 | 1.23% |

The attribution counts actual depth-pass draws, including instancing and material-group draws. Non-casters and objects culled by Three's shadow-camera frustum do not enter the buckets. World radius is the geometry sphere radius multiplied by the maximum world-matrix scale. Instanced geometry bounds and centres are explicitly local proxies; they do not describe individual instances or their complete cluster extent. The recorded texel sizes are 0.13671875 and 0.35327529922055007 metres, taken from the light matching the hook's shadow camera rather than a fixed tier assumption.

## Repeat envelope and rule projections

A and A2 match in shadow calls and triangles in **24/24 views**. All **1,759 per-view bucket-triangle envelope entries are zero**. Main-pass noise is nonzero: absolute repeat deltas have median/max **2/12 calls** and **104,818/758,213 triangles**. Thus a main/full counter or program gate cannot substitute for the shadow-pass gate.

`gateView` uses the same view and metric: a decrease/increase is better/worse only when its absolute size is strictly greater than the observed A/A2 delta; equality is noise. The API accepts `shadow.calls`, `shadow.triangles`, `main.calls`, and `main.triangles`.

Materiality is a **PROPOSAL for reporting**, requiring a saving above the same-view total shadow-triangle envelope in at least 20/24 views and median removed triangles ≥5% of median A shadow triangles. All projections are hypothetical per-refresh upper bounds, not measured package wins. Percentages in the table are the ratio of the two medians used by that threshold; the JSON also retains each view's share and its median/p90. P90 uses nearest rank.

| Rule | Median removed calls | Median removed tris | P90 removed tris | Median removed / median A tris | Above envelope | Verdict |
|---|---:|---:|---:|---:|---:|---|
| R_small | 0 | 0 | 324 | 0.0000% | 9/24 | not material |
| R_tex1 | 0 | 0 | 324 | 0.0000% | 4/24 | not material |
| R_tex2 | 0 | 0 | 436 | 0.0000% | 9/24 | not material |
| R_tex4 | 1 | 24 | 42,129 | 0.0032% | 20/24 | not material |
| R_rim | 64 | 628,280.5 | 852,031 | 83.0133% | 24/24 | material |
| R_inst | 0 | 0 | 0 | 0.0000% | 0/24 | not material |

`R_small` selects non-instanced radius <0.5 m and does not model the live rule's exclusions. `R_tex1/2/4` select radius below 1/2/4 shadow texels. `R_inst` uses the labelled local proxy radius <0.5 m. `R_rim` selects sphere-centre NDC ≥0.75: **visual risk at the box rim**. Its median per-view share is 99.9024%, while its ratio of median removed triangles to median A triangles is 83.0133%; these are different statistics.

Three already culls wholly non-intersecting caster bounds against the shadow camera. A centre at the rim can still belong to geometry intersecting the core, especially an instanced local proxy or a large merged mesh. The rim projection therefore does not demonstrate harmless off-map work. The player-following box in `fitShadow` moves with travel, so a permanent outside-core casting toggle needs explicit ownership and restoration semantics before any production proposal.

## Measured D against the small-caster upper bound

D contains the existing QA class-A merges **and the live smallCasterRule**. Every D row reports `dietShadow={on:true,casters:3,triangles:240}`; 240 is build-time source geometry, not measured shadow saving. D is not an isolated caster-rule experiment.

Both shadow metrics classify D versus A as **1 better / 2 worse / 21 noise**, with median delta **0 calls / 0 triangles**. The first two views add one `other|mesh` draw and 58,000 triangles each. `game_6` loses two `other|(unnamed)` draws and 160 triangles. These are measured bucket differences; they do not establish the cause of the extra generic mesh. R_small's median projected saving is 0, and its largest/p90 triangle upper bounds remain tiny relative to the pass. There is no material measured small-caster result.

A2 shadow totals equal A in every row below. Gates are calls/triangles; Δ is D−A. R_small is the hypothetical triangle removal from A before live exclusions.

| View | A calls / tris | D calls / tris | Δ calls / tris | D gate | R_small tris |
|---|---:|---:|---:|---|---:|
| `pano_001_h270` | 81 / 808,577 | 82 / 866,577 | +1 / +58000 | worse / worse | 72 |
| `pano_001_h090` | 86 / 912,542 | 87 / 970,542 | +1 / +58000 | worse / worse | 72 |
| `pano_007_h090` | 73 / 783,496 | 73 / 783,496 | +0 / +0 | noise / noise | 92 |
| `pano_014_h180` | 78 / 422,708 | 78 / 422,708 | +0 / +0 | noise / noise | 0 |
| `pano_021_h270` | 72 / 790,301 | 72 / 790,301 | +0 / +0 | noise / noise | 0 |
| `pano_055_h000` | 87 / 749,728 | 87 / 749,728 | +0 / +0 | noise / noise | 0 |
| `pano_062_h090` | 66 / 820,974 | 66 / 820,974 | +0 / +0 | noise / noise | 0 |
| `pano_085_h180` | 49 / 416,708 | 49 / 416,708 | +0 / +0 | noise / noise | 0 |
| `pano_089_h270` | 55 / 362,123 | 55 / 362,123 | +0 / +0 | noise / noise | 0 |
| `pano_092_h000` | 64 / 616,186 | 64 / 616,186 | +0 / +0 | noise / noise | 0 |
| `pano_102_h090` | 62 / 614,055 | 62 / 614,055 | +0 / +0 | noise / noise | 0 |
| `pano_141_h000` | 50 / 522,360 | 50 / 522,360 | +0 / +0 | noise / noise | 0 |
| `pano_150_h090` | 56 / 560,370 | 56 / 560,370 | +0 / +0 | noise / noise | 0 |
| `pano_190_h180` | 39 / 350,955 | 39 / 350,955 | +0 / +0 | noise / noise | 0 |
| `pano_457_h270` | 49 / 592,305 | 49 / 592,305 | +0 / +0 | noise / noise | 0 |
| `pano_071_h180` | 52 / 624,043 | 52 / 624,043 | +0 / +0 | noise / noise | 0 |
| `cam_spawn` | 96 / 799,551 | 96 / 799,551 | +0 / +0 | noise / noise | 0 |
| `cam_high_center` | 79 / 763,958 | 79 / 763,958 | +0 / +0 | noise / noise | 72 |
| `cam_high_lake` | 57 / 633,564 | 57 / 633,564 | +0 / +0 | noise / noise | 92 |
| `cam_street_low` | 72 / 852,089 | 72 / 852,089 | +0 / +0 | noise / noise | 0 |
| `game_1` | 340 / 1,679,046 | 340 / 1,679,046 | +0 / +0 | noise / noise | 348 |
| `game_3` | 440 / 2,056,933 | 440 / 2,056,933 | +0 / +0 | noise / noise | 348 |
| `game_6` | 420 / 1,879,700 | 418 / 1,879,540 | -2 / -160 | better / better | 324 |
| `game_8` | 289 / 1,064,980 | 289 / 1,064,980 | +0 / +0 | noise / noise | 72 |

## Commands, checks and exits

`OUT=/Users/macstudio/hp-world-work/jobs-out/NX204R`, `DIET_ASSET_ROOT=$OUT/assets_root`, and `SHADOW_BASE_SHA=a807a291feef7ab7ad8fcaeb5617678f0f9531a1`. Census defaults supply 1280×720.

```sh
"$CHROME_PATH" --version
node -e 'import(process.env.PW_PATH).then(m=>console.log(!!m.chromium))'
node tools/qa/gpulock.mjs run --timeout-sec 5400 -- node tools/qa/gfx/shadow_census.mjs --root "$PWD" --tier 2 --views std --extra "&qaProfile=T2M" --out "$OUT/a.json"
node tools/qa/gpulock.mjs run --timeout-sec 5400 -- node tools/qa/gfx/shadow_census.mjs --root "$PWD" --tier 2 --views std --extra "&qaProfile=T2M" --out "$OUT/a2.json"
node tools/qa/gpulock.mjs run --timeout-sec 5400 -- node tools/qa/gfx/shadow_census.mjs --root "$PWD" --tier 2 --views std --extra "&gfx2=diet&qaProfile=T2M" --out "$OUT/d.json"
node tools/qa/gfx/shadow_options.mjs --a "$OUT/a.json" --a2 "$OUT/a2.json" --d "$OUT/d.json" --out docs/gfx/shadow_attrib_t2m.json
node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=600000 --test-reporter=tap tests/gfx_nx204r_shadow_*.test.mjs tests/gfx_diet_hooks.test.mjs tests/gfx_diet_flag.test.mjs
node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base a807a291feef7ab7ad8fcaeb5617678f0f9531a1 --json --no-cache
node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base a807a291feef7ab7ad8fcaeb5617678f0f9531a1 --run --no-cache --test-timeout 600000
node tools/diag.mjs
node tools/waterbfs.mjs
```

A0 Chromium/Playwright checks exited 0. A1 records 13/13 source contracts on the pinned base in `contracts.txt` (portable equivalent word-boundary expressions for BSD git grep). Dependency log markers were checked upstream; this job did not inspect or synthesize them.

The failing-first test was written before the modules. On the clean pinned base it exits 1 solely with `ERR_MODULE_NOT_FOUND`; the 14 existing hook/flag cases pass (`base-red.tap`). The final A2 command exits 0 with **22 pass / 0 fail / 0 skip** (`final.tap`). It covers exact radius/texel/NDC edges, real hook signatures, material-group aggregation, line/point and instanced cases, non-casters/frustum culling, descriptor/hasOwn restoration, exceptions, empty/disabled shadow passes, monotonic renderer frames, noise gates, exact projections, threshold boundaries, deterministic summary and all 72 committed row sums.

Both summarize executions exited 0 and produced identical SHA-256 `be07965910ff9b322978f99c331f612b7edf1cf84658c24a0e40f7aecce4ffc1`. The committed summary is **53,355 bytes**, schema `hp.gfx.shadow-attrib/1`, with no timestamps. Its lossless `envelope.bucketTris` field is deflate-raw/base64 JSON containing all bucket deltas, including zeros. Human-readable run rows retain top-15 contributions plus an explicit remainder so each row still sums exactly. Raw provenance, validation and comparison logs are in OUT.

The final selector uses `full=false`; the selected file set remains 46/1461 after adding the committed JSON. The required CLI runs under a bounded process watcher. Assertions are unchanged; an I1e worker ignoring normal termination is stopped after its known `/proc` failure. Timeouts and owned-PID cleanup are recorded in `selector-final-timeouts.log`. Earlier selector attempts that exceeded bounds are retained separately. The pre-census complete run printed `TEST_SELECT pass=582 fail=17 files=46 ms=1204755 skip=10`; one failure was the then-missing artifact and is resolved by final A2.

Final literal selector result:

```text
TEST_SELECT pass=585 fail=14 files=46 ms=845347 skip=10
```

The final selector has 585 passes, 14 base/env failures and 10 inherited skips. All new/changed tests pass. Both native browser cases pass in this final run; their earlier GPU admission failures remain in the historical table for traceability. The following inherited failures have bounded same-test replays on the pinned base; they are **base/env**, not new regressions. The Pages comparison has 1,544 identical normalized source-context findings. Its authentication case uses the committed stub runner, never a real account or publication.

| Cases | Count in pre-census selector | Matching baseline cause | Evidence under OUT |
|---|---:|---|---|
| E10 | 1 | Existing `tests/npc5/nk1b.test.mjs` host-path finding | `e10-base.tap` |
| NX86 | 4 | Darwin lacks the fixture supervisor `prctl` symbol | `nx86-base.tap` |
| NXJc/NXJcc | 2 | Shared GPU lease timeout, same error in both native cases | `nxjc-base.tap` |
| I1e | 1 | `ENOENT: scandir /proc`; worker remains alive after failure | `i1e-base.tap` |
| NX07 | 2 | Fixture supervisor explicitly requires Linux | `nx07-base-selected.tap` |
| NX75 | 4 | Linux supervisor/startup/lifetime requirements | `nx75-base.tap` |
| Pages | 2 | Existing source-context findings; stubbed dry-run refusal | `pages-base-selected.tap` |

A5 diagnostics ran unchanged on both final and pinned-base source checkouts with one shared lease and an owned local asset server: each `node tools/diag.mjs` exited **0**, reported TIER 3 / ANGLE Metal, identical boat placements and 132 vehicles / 18 walkers, zero traffic invariant findings and zero JS errors. Native timings are not a performance result. `node tools/waterbfs.mjs` exited **0** on both checkouts with byte-identical logs. Evidence: `diag-final.log`, `diag-base.log`, their `.exit` files, and `waterbfs-{final,base}.log`.

All changed code/data passed `scanBrandText` with zero hits; the final document is scanned as quoted text. All Provides patterns match. The diff is confined to the six allowed QA/test/document files. No runtime, asset, golden, queue or dependency file is changed. There was no push, deployment, release or child-agent delegation. The final mandatory item-by-item audit is `$OUT/self_review.md`.

## NX204R (2026-11-12)

Use depth-pass draw hooks and reconciled counters before proposing caster rules; source triangles and scene inventory are not shadow-map savings. Calibrate each view's metric against a repeat, preserve renderer frame progression because Three caches geometry/UBO updates by frame, and restore instrumentation descriptors in finally. A moving player-centred box requires a stable shadow-core owner or restoration on travel. The only material projection here is a risky removal of drawn geometry; small/texel/instanced-radius rules do not meet the proposed threshold. These findings support evidence tooling, not a production caster change.

STATUS: GO
