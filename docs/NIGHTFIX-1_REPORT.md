# NIGHTFIX-1 report

Implementation and offline measurements use supplied input snapshot `8196904b7563fc6ae65a03d40c14b25636f96055` and runtime `c68116331e6ca53820e136c902d1941b51ab535d`. The requested `7c8aa637` object is absent from this isolated Git copy, so historical identity with that revision is unverified. No browser, GPU, network fetch, tile regeneration, traffic edit or push was performed.

The numerical atlas gate and the focused CITYX regressions pass. Release acceptance remains blocked by the unavailable default build; the complete suite comparison below retains pre-existing failures. All quantitative values and file locations in this report are generated from saved raw outputs/source by `tools/qa/nightfix_report.mjs`.

## Changes

| Item | Behavior and source |
| --- | --- |
| A1 | D_RAIL/D_DOOR fetch genuine glass membership and use it only for night emission; real glass stays lit, daytime weights/reflection remain exact. `js/citygen.js:537`, `js/citygen.js:860`. CITYX inherits this and uses a new cache key: `js/cityx_materials.js:51`. |
| A2 | The shared core lit gate suppresses closed warehouse/shutter regions while preserving the sign band and open shutter gap. No separate CITYX gate. `js/citygen.js:857`. Text/placement contract: `tests/nightfix.test.mjs:13`. |
| B1 | Own cell first, near-player cells next, then an unclamped resident bonus including pending/building cells. `js/cityx_policy.js:64`. Real-loader regression: `tests/cityx.test.mjs:99`. |
| B2 | Thin props only in the affected cells at the lowest tier, with payload-hash-guarded measured cost overrides. `js/cityx_policy.js:25`, `js/cityx_policy.js:30`. The original manifest stays untouched; budget audits use the effective runtime cost and independently verify actual buffers. |
| B3 | Compressed byte size extends the IO deadline; failures back off exponentially to a cap, reset on successful publication, and preserve stale/cancel/dispose guards. Synchronous builder failures also back off. `js/cityx_loader.js:4`, `tests/cityx_loader_fuzz.test.mjs:87`. |
| B4 | Any resident group with the mall mesh owns the existing landmark label. `js/cityx.js:14`, `js/cityx.js:148`. |
| B5 | Retiring groups keep their residency budget until the fade ends. Reselection reverses the current mask and reuses the group; obsolete retirement callbacks are ignored. Shutdown disposes immediately. `js/cityx_handoff.js:44`, `js/cityx_loader.js:34`, `js/cityx.js:125`. |
| B6 | Runtime lamp geometry matches core pole/arm proportions. Instancing samples decoded walking surfaces and raises the glow above them. `js/cityx_materials.js:84`, `js/cityx_surface.js:4`, `js/cityx.js:99`. |

## Part A offline gate

Procedural atlas; no canvas text or photo overlays. Shipping inset and UNORM box mips; bilinear quarter-pixel phases. A lit seed is forced (worst case). False glass means zero filtered genuine-glass membership but positive night-glass weight. The port evaluates gate and membership predicates extracted from the real compiled shader. Hashes are IEEE float32 day weights, night glass and lit gate for every sample, in raster order. GPU tone mapping, anisotropy and glyph rasterization require Chrome.

Atlas widths: 1,024, 2,048 pixels; subpixel phases: 0.25, 0.75. Evaluated 2,016 module/variant/mip rows and 97,714,176 samples. Atlas RGBA buffers match the input byte for byte at both resolutions. No GPU luminance or screenshot result is inferred from these CPU counts.

The 107 other modules have identical float-buffer hashes before/after at every measured resolution, mip and variant. Changed night outputs are limited to `G_SHUT0`, `G_SHUT1`, `G_WARE`, `D_RAIL`, `D_DOOR`. Day-weight differences across all samples: 0.

| Variant | Normalized shader before / after SHA-256 |
| --- | --- |
| core | `3a3fa224cd8b9663995dc7b1827b71113f92f46543f9dc562a04fb2125498c5c` / `3a3fa224cd8b9663995dc7b1827b71113f92f46543f9dc562a04fb2125498c5c` |
| cityx | `901368f9fe51e16fbd81aaad1faf10bbcec1dede3f9b250c45db5e8738b6f2f7` / `901368f9fe51e16fbd81aaad1faf10bbcec1dede3f9b250c45db5e8738b6f2f7` |

The shader identity check removes only the declared night gate, night-glass expression and its extra membership fetch, then requires the entire remaining shader to match. Detail cells do not enter the daytime reconstruction branch. Their new membership result feeds only `fabGlow`, and the final emissive expression multiplies that term by the night factor `emissive.r`; diffuse colour, sky reflection and `fabDay` are unchanged. The existing seed-selection expression is unchanged; forcing a lit seed measures the worst case, while unit checks also cover unlit seeds.

False-glass candidates per module at atlas width 2,048, mip 0 (% of all sampled texels). A candidate has positive night-glass classification with no real glass support. This column precedes the ground lit gate; candidate edges remaining in a sign band are not closed-door glow. Physical cells are listed; aliases share their underlying cell. All mip counts and per-module before/after hashes are retained in [atlas.json.gz](nightfix-1/atlas.json.gz).

| Module | Core before | Core after | CITYX before | CITYX after |
| --- | --- | --- | --- | --- |
| U_SLIDE0 | 0.0000% | 0.0000% | 0.0000% | 0.0000% |
| U_SLIDE1 | 0.0000% | 0.0000% | 0.0000% | 0.0000% |
| U_BALC0 | 0.0000% | 0.0000% | 0.0000% | 0.0000% |
| U_BALC1 | 0.0000% | 0.0000% | 0.0000% | 0.0000% |
| U_CAGE | 0.0000% | 0.0000% | 0.0000% | 0.0000% |
| U_TILE | 0.0000% | 0.0000% | 0.0000% | 0.0000% |
| U_AC | 0.0000% | 0.0000% | 0.0000% | 0.0000% |
| U_LOG | 0.0000% | 0.0000% | 0.0000% | 0.0000% |
| U_SHUT0 | 0.0000% | 0.0000% | 0.0000% | 0.0000% |
| U_SHUT1 | 0.0000% | 0.0000% | 0.0000% | 0.0000% |
| U_ARCH | 0.0000% | 0.0000% | 0.0000% | 0.0000% |
| U_BALU | 0.0000% | 0.0000% | 0.0000% | 0.0000% |
| U_KTT0 | 0.0000% | 0.0000% | 0.0000% | 0.0000% |
| U_LOUV_RAIL | 0.0000% | 0.0000% | 0.0000% | 0.0000% |
| U_FRENCH | 0.0000% | 0.0000% | 0.0000% | 0.0000% |
| U_LOUV_TUBE | 0.0000% | 0.0000% | 0.0000% | 0.0000% |
| U_RIB | 0.0000% | 0.0000% | 0.0000% | 0.0000% |
| U_VILLA | 0.0000% | 0.0000% | 0.0000% | 0.0000% |
| U_CIVIC | 0.0000% | 0.0000% | 0.0000% | 0.0000% |
| U_SHED | 0.0000% | 0.0000% | 0.0000% | 0.0000% |
| G_SHOP0 | 2.1858% | 2.1858% | 2.1858% | 2.1858% |
| G_SHOP1 | 2.1858% | 2.1858% | 2.1858% | 2.1858% |
| G_SHOP2 | 2.1858% | 2.1858% | 2.1858% | 2.1858% |
| G_SHOP3 | 2.5330% | 2.5330% | 2.5330% | 2.5330% |
| G_SHUT0 | 2.1820% | 2.1820% | 2.1820% | 2.1820% |
| G_SHUT1 | 2.1812% | 2.1812% | 2.1812% | 2.1812% |
| G_GLASS | 2.5322% | 2.5322% | 2.5322% | 2.5322% |
| G_GATE | 2.1858% | 2.1858% | 2.1858% | 2.1858% |
| G_HOME0 | 0.5707% | 0.5707% | 0.5707% | 0.5707% |
| G_HOME1 | 0.4623% | 0.4623% | 0.4623% | 0.4623% |
| G_OLD | 1.6739% | 1.6739% | 1.6739% | 1.6739% |
| G_WARE | 0.7034% | 0.7034% | 0.7034% | 0.7034% |
| G_CIVIC | 0.8514% | 0.8514% | 0.8514% | 0.8514% |
| S_PLAIN0 | 0.0000% | 0.0000% | 0.0000% | 0.0000% |
| S_PLAIN1 | 0.0000% | 0.0000% | 0.0000% | 0.0000% |
| S_PLAIN2 | 0.1801% | 0.1801% | 0.0000% | 0.0000% |
| S_WIN | 0.6073% | 0.6073% | 0.0000% | 0.0000% |
| S_BRICK | 0.3799% | 0.3799% | 0.0000% | 0.0000% |
| S_ADS | 0.2975% | 0.2975% | 0.0000% | 0.0000% |
| S_BACK | 0.8270% | 0.8270% | 0.0000% | 0.0000% |
| P_PLAIN | 0.0000% | 0.0000% | 0.0000% | 0.0000% |
| P_BALU | 0.0000% | 0.0000% | 0.0000% | 0.0000% |
| R_CONC | 0.0000% | 0.0000% | 0.0000% | 0.0000% |
| R_TERR | 0.0000% | 0.0000% | 0.0000% | 0.0000% |
| R_TON | 0.0000% | 0.0000% | 0.0000% | 0.0000% |
| R_TILE | 0.0000% | 0.0000% | 0.0000% | 0.0000% |
| D_PLAIN | 0.0000% | 0.0000% | 0.0000% | 0.0000% |
| D_BALW | 0.0000% | 0.0000% | 0.0000% | 0.0000% |
| D_RAIL | 3.9703% | 0.0000% | 3.9703% | 0.0000% |
| D_AWN | 2.9297% | 2.9297% | 2.9297% | 2.9297% |
| D_TANK | 0.0000% | 0.0000% | 0.0000% | 0.0000% |
| D_SOLAR | 0.0000% | 0.0000% | 0.0000% | 0.0000% |
| D_DOOR | 0.5302% | 0.0000% | 0.5302% | 0.0000% |
| D_SIGNF | 0.0000% | 0.0000% | 0.0000% | 0.0000% |
| SIGN0 | 0.0000% | 0.0000% | 0.0000% | 0.0000% |
| SIGN1 | 0.0000% | 0.0000% | 0.0000% | 0.0000% |
| SIGN2 | 0.0000% | 0.0000% | 0.0000% | 0.0000% |
| SIGN3 | 0.0000% | 0.0000% | 0.0000% | 0.0000% |
| SIGN4 | 0.0000% | 0.0000% | 0.0000% | 0.0000% |
| D_AC | 0.0000% | 0.0000% | 0.0000% | 0.0000% |
| G_MOTO | 2.1858% | 2.1858% | 2.1858% | 2.1858% |
| G_ELEC | 2.5330% | 2.5330% | 2.5330% | 2.5330% |
| G_HARD | 2.1858% | 2.1858% | 2.1858% | 2.1858% |
| U_COL0 | 0.0000% | 0.0000% | 0.0000% | 0.0000% |
| U_COL1 | 0.0000% | 0.0000% | 0.0000% | 0.0000% |
| U_NEO | 0.0000% | 0.0000% | 0.0000% | 0.0000% |
| U_TEN | 0.0000% | 0.0000% | 0.0000% | 0.0000% |
| U_CONS | 0.0000% | 0.0000% | 0.0000% | 0.0000% |
| U_NET | 0.0000% | 0.0000% | 0.0000% | 0.0000% |
| U_CURT2 | 0.0000% | 0.0000% | 0.0000% | 0.0000% |
| U_CURT3 | 0.0000% | 0.0000% | 0.0000% | 0.0000% |
| U_ACP | 0.0000% | 0.0000% | 0.0000% | 0.0000% |
| U_TOWER | 0.0000% | 0.0000% | 0.0000% | 0.0000% |
| U_VINE | 0.0000% | 0.0000% | 0.0000% | 0.0000% |
| G_COL | 0.5417% | 0.5417% | 0.5417% | 0.5417% |
| G_NEO | 0.4807% | 0.4807% | 0.4807% | 0.4807% |
| G_HOARD | 0.0000% | 0.0000% | 0.0000% | 0.0000% |
| G_SHOW | 2.5375% | 2.5375% | 2.5375% | 2.5375% |
| G_OPEN0 | 2.1820% | 2.1820% | 2.1820% | 2.1820% |
| G_OPEN1 | 2.1812% | 2.1812% | 2.1812% | 2.1812% |
| G_OPEN2 | 2.1812% | 2.1812% | 2.1812% | 2.1812% |
| G_FOOD | 2.1820% | 2.1820% | 2.1820% | 2.1820% |
| S_EXP0 | 0.1541% | 0.1541% | 0.0000% | 0.0000% |
| S_EXP1 | 0.0000% | 0.0000% | 0.0000% | 0.0000% |
| S_EXP2 | 0.3159% | 0.3159% | 0.0000% | 0.0000% |
| D_AWN2 | 0.0000% | 0.0000% | 0.0000% | 0.0000% |
| PANEL0 | 0.0000% | 0.0000% | 0.0000% | 0.0000% |
| PANEL1 | 0.0000% | 0.0000% | 0.0000% | 0.0000% |
| PANEL2 | 0.0000% | 0.0000% | 0.0000% | 0.0000% |
| PANEL3 | 0.0000% | 0.0000% | 0.0000% | 0.0000% |
| PANEL4 | 0.0000% | 0.0000% | 0.0000% | 0.0000% |
| BLADE0 | 0.0000% | 0.0000% | 0.0000% | 0.0000% |
| BLADE1 | 0.0000% | 0.0000% | 0.0000% | 0.0000% |
| BILL0 | 0.0000% | 0.0000% | 0.0000% | 0.0000% |
| BILL1 | 0.0000% | 0.0000% | 0.0000% | 0.0000% |
| U_HOTEL | 0.0000% | 0.0000% | 0.0000% | 0.0000% |
| G_LOBBY | 0.5264% | 0.5264% | 0.5264% | 0.5264% |
| G_STORE0 | 2.5375% | 2.5375% | 2.5375% | 2.5375% |
| G_STORE1 | 0.0000% | 0.0000% | 0.0000% | 0.0000% |
| G_STORE2 | 2.5375% | 2.5375% | 2.5375% | 2.5375% |
| U_COL2 | 0.0000% | 0.0000% | 0.0000% | 0.0000% |
| U_VILLA2 | 0.0000% | 0.0000% | 0.0000% | 0.0000% |
| G_VILLA | 0.7828% | 0.7828% | 0.7828% | 0.7828% |
| P_COL | 0.0000% | 0.0000% | 0.0000% | 0.0000% |
| D_CORN | 0.0000% | 0.0000% | 0.0000% | 0.0000% |
| H_SIGN | 0.0000% | 0.0000% | 0.0000% | 0.0000% |
| H_FLUTE | 0.0000% | 0.0000% | 0.0000% | 0.0000% |
| G_HOME2 | 0.5646% | 0.5646% | 0.5646% | 0.5646% |
| D_AWN3 | 0.0000% | 0.0000% | 0.0000% | 0.0000% |
| D_MISC | 0.0000% | 0.0000% | 0.0000% | 0.0000% |
| D_CAGE | 2.1217% | 2.1217% | 2.1217% | 2.1217% |
| U_ARCH_LOUV | 0.0000% | 0.0000% | 0.0000% | 0.0000% |

Closed-door lit coverage (a selected lit bay; the closed-region denominator excludes the preserved sign/open-gap regions). The full-cell column includes the intentionally retained band and gap.

| Module | Full cell lit before → after | Closed region samples | Closed region lit before → after | Unchanged sign samples | Unchanged gap samples |
| --- | --- | --- | --- | --- | --- |
| G_SHUT0 | 95.4819% → 24.3752% | 198,144 | 94.0740% → 0.0000% | 64,000 | 0 |
| G_SHUT1 | 95.5158% → 39.1193% | 157,696 | 93.7500% → 0.0000% | 64,000 | 40,448 |
| G_WARE | 77.3720% → 0.0000% | 262,144 | 77.3720% → 0.0000% | 0 | 0 |

D_RAIL real-glass samples retained as lit: 72,518 / 72,518. Every closed-region sample is dark at all measured mips/resolutions; every sampled sign-band/open-gap emission weight matches the input exactly.

## CITYX runtime evidence

Streaming uses the real loader, current policy, frozen input policy, real manifest costs and the audited runtime thinning costs. Selection runs every 250 ms, pump at 60 fps, IO takes 1,500 ms, builds use 10 steps of 0.25 ms. Warm-up: 15 s. Circle: radius 5 m about the requested cell centre for 285 s, angular speed 0.45 rad/s. Straight walk: x=1,650→3,600, z=2,475, speed 3 m/s. The result also includes the real retirement duration.

| Tier | Circle: maximum loads of any cell before → after | Walk: own-cell-missing frames before → after | Walk: missing selection ticks before → after |
| --- | --- | --- | --- |
| 0 | 21 → 0 | 214 → 0 | 16 → 0 |
| 1 | 21 → 0 | 0 → 0 | 0 → 0 |
| 2 | 21 → 0 | 0 → 0 | 0 → 0 |
| 3 | 0 → 0 | 0 → 0 | 0 → 0 |

Loads are successful publications during the measurement window after warm-up; the full per-cell request/publication counters and peaks are in [streaming.json.gz](nightfix-1/streaming.json.gz). A boundary regression also pins own-cell priority against a resident neighbour at equal distance.

For the heavy cells, retaining the existing 80,000-triangle and 16,777,216-byte caps has lower memory risk than increasing triangle admission to 90,000: deterministic thinning reduces instance buffers for the same required resident pair. Mesh buffers dominate, so these are modest accounted-buffer savings, not a measurement of device heap or GPU residency. Calls and higher-tier geometry stay unchanged.

| Cell | Triangles before → after | Accounted bytes before → after | Saved instance bytes | Trees / lamps / furniture before → after |
| --- | --- | --- | --- | --- |
| 4,2 | 50,528 → 41,324 | 3,135,074 → 3,126,562 | 8,512 | 41 / 38 / 23 → 11 / 10 / 6 |
| 5,5 | 48,716 → 38,636 | 3,055,635 → 3,045,843 | 9,792 | 44 / 48 / 21 → 11 / 12 / 6 |

Cardinal neighbour pairs previously exceeding the cap: 8; now: 0. Across all 16 adjacent pairs including diagonals, the largest triangle sum changes 88,817 → 79,613; the largest accounted byte sum changes 5,842,441 → 5,833,929. Every pair fits all caps. [Raw pair costs](nightfix-1/budget.json.gz).

IO deadline = 20,000 ms startup allowance + compressed bytes / 8,192 bytes/s. Across current payloads the deadline spans 23,386–125,256 ms, versus the original 20,000 ms. Retry delays from raw policy evaluation: 5,000, 10,000, 20,000, 40,000, 80,000, 120,000, 120,000, 120,000 ms; cap 120,000 ms. Manual-timer tests exercise timeout, stale completions, cancellation before deferred IO, build/compile/publish failure, reset after success, and disposal.

Mall footprint owners found in the authored payloads: `-1,6`, `0,6`. The real-controller test loads the western owner alone and verifies the label, lamp instance matrices, fade reversal and exactly-once resource events. Fade duration: 0.45 s, with retiring buffers still included in all loader budgets.

The surface sampler finds support for 6,222 / 6,222 authored lamps. The old glow plane at y=2.14 was below the walking surface at 6,139 sampled poles; the new plane is walking surface + 0.02 m. Core/CITYX pole height and reach are 9.2 m / 2.05 m; measured lens centre height above its instance base changes 6.62 → 9.30 m. Every shared prop geometry retains the same index/attribute allocation and triangle count. [Raw surface/geometry/deadline audit](nightfix-1/runtime.json.gz).

## Tests against the input snapshot

`full` runs every Node test under `tests/` outside the separate net suite. `dom` repeats that set with the repository DOM/device loader; `net` uses the explicitly requested preload and serial concurrency. Focused CITYX/atlas suites use their proper loader mode. Server and tool suites are included too. The unconditional browser test is explicitly excluded because Chrome is forbidden here; existing browser/asset skips remain visible. The native GPU PowerShell harness was not run. Full raw TAP and exact command/file lists are committed alongside this report.

| Suite | Base pass / fail / skip | Result pass / fail / skip | New failing cases | Resolved failing cases |
| --- | --- | --- | --- | --- |
| full | 992 / 70 / 18 | 1,011 / 70 / 18 | 0 | 0 |
| dom | 1,010 / 61 / 18 | 1,029 / 61 / 18 | 0 | 0 |
| net | 521 / 5 / 2 | 521 / 5 / 2 | 0 | 0 |
| cityx | 32 / 0 / 0 | 51 / 0 / 0 | 0 | 0 |
| atlas | 13 / 0 / 0 | 13 / 0 / 0 | 0 | 0 |
| server | 289 / 203 / 4 | 289 / 203 / 4 | 0 | 0 |
| tools | 28 / 0 / 0 | 28 / 0 / 0 | 0 | 0 |


Suites with new failures or worse failure/cancellation counts: 0. The retained failures include absent packages/pinned assets, unsupported host tooling and pre-existing assertions; they were not converted into passes or hidden. The exact failure multiset comparison and new test-file list are in [verification.json](nightfix-1/verification.json).

Reproduction (supply the input checkout and an external evidence directory):

```sh
node tools/qa/nightfix_verify.mjs --root <input-checkout> --label base --out <evidence>
node tools/qa/nightfix_verify.mjs --root . --label result --out <evidence>
node tools/qa/nightfix_atlas.mjs --base <input-checkout> --out <evidence>/atlas.json
node tools/qa/nightfix_streaming.mjs --out <evidence>/streaming.json
node tools/qa/nightfix_budget.mjs --out <evidence>/budget.json
node tools/qa/nightfix_runtime.mjs --base <input-checkout> --out <evidence>/runtime.json
node tools/qa/nightfix_report.mjs --raw <evidence>
```

## Flag-off identity and build gate

`js/mapdata.js` is byte-identical: 605,052 bytes, SHA-256 `d46ee4661d6eda89176df0f5f1d8015a1a04d9375938c6fe9b23c0d9d61d9fe0`. Every `content/cityx` blob and every traffic/roadnet blob matches the input.

Both actual default build attempts exit 1 / 1. Logs: [base](nightfix-1/base-build.log), [result](nightfix-1/result-build.log). The local release compiler is absent; pinned asset commit `6fc748d06e09e28d3bfd5fd3ca66cc2aaec644ae` is absent. No release artifact was produced, so a rendered/minified build file diff is not claimed.

The unchanged release planner's source allowlist selects 900 → 901 files and selects 0 CITYX content files. Source-file-list changes: 1 added, 0 removed; existing selected blobs changed: 6. All are task edits. The pinned asset references and build tool are unchanged; this is a source-plan comparison pending a successful build.

| Change | Selected path |
| --- | --- |
| added | js/cityx_surface.js |
| modified | js/citygen.js |
| modified | js/cityx.js |
| modified | js/cityx_handoff.js |
| modified | js/cityx_loader.js |
| modified | js/cityx_materials.js |
| modified | js/cityx_policy.js |

## Not completed and Part C

- Re-run the default Pages build and compare its actual output after restoring the existing release compiler and pinned asset history. Verify the original requested base in the full repository. The container has neither the package/history nor a permitted installation/fetch path.
- Run the requested Chrome visual checks and live A/B after import: core day/night balconies, plants, real door glass, closed shutters, warehouse doors, unchanged signs and shutter gap; repeat across shader quality modes and viewing distances. CPU classification is not a substitute for GPU linking, tone mapping or filtered screenshots.
- With CITYX enabled, check low-tier prop sparsity, lamp head clearance through tree crowns, glow edges across sloping pavements, mall label ownership, slow-link recovery, and the complementary HLOD/detail fade during rapid reselection. Measure device memory and build slices on the target iOS hardware.
- Other positive false-glass candidates are reported in the module table with unchanged classification; visual review can determine whether any need a separately scoped follow-up.
- No delivered item requires tile regeneration. No Overture fetch or traffic/pedestrian change was made.

STATUS: NO-GO: default Pages build blocked by unavailable local build dependencies/assets; requested historical base is unavailable; comparison uses the supplied input snapshot
