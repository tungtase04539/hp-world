# X0eS2F — grout gate; stone remains excluded

2026-11-08. Box root/base `b849aa5c66a58418cbf7cef043c279a1a12c5c91`, supplied snapshot of `rv/X0eS2` / `82cfc9e8`. The primer was read first. This is the single final repair round.

The stone candidate restores three grout pitches in each axis but fails the unchanged appearance and encoding gates. Publish only paver + cement; keep stone and market drain under `VISUAL_CHECK_FAIL`. **GO for the paver + cement handoff (2 passing rows)**. The eight-file publication package and full residency regeneration/check are complete. This is not a stone pass or a hardware/storage release claim.

All numerical decisions use unrounded values. Existing thresholds remain seam **<0.0001278568003835704**, exposure≤2, outside-band ΔE mean≤2/p95≤6, Sobel≥.85, albedo L0/L2≥32 dB, NRAO normal mean≤3°/p99≤12° and rough/AO≥36 dB, RGBA readback≥45 dB.

| Row | Seam | Exposure | ΔE mean / p95 | Sobel | New grout gate | Albedo min dB | NRAO / deterministic | RGBA min dB | Publish |
|---|---:|---:|---:|---:|---|---:|---|---:|---|
| Paver | 0 | 1.997727 | 1.962081 / 2.466931 | .972911 | N/A: diagonal herringbone | 33.770249 | PASS / PASS | 52.238069 | PASS |
| Cement | 0 | 1 | .095784 / .621973 | .916153 | N/A: octagon/square motif | 39.051894 | PASS / PASS | 52.555501 | PASS |
| Stone candidate | .0001013461833 | 1 | **3.004558 / 7.902749 FAIL** | .986404 | **FAIL: continuity** | **31.947668 FAIL** | PASS / PASS | Not run: ingest rejected | EXCLUDED |
| Market drain | 0 | 1 | 1.695739 / **12.970274 FAIL** | .865854 | N/A: single drain | 36.424515 | PASS / PASS | 52.846476 | EXCLUDED |

Processed FULL Sobel also passes for paver/cement/stone/drain: .974449 / .874791 / .993870 / .886254 (`processed-sobel.json`).

All four maps per row were encoded twice with identical bytes, including the rejected stone twins. Stone FULL albedo L0/L2 = 34.5635165254 / **31.9476680007** dB; LITE = 34.6317878657 / 35.3310688067 dB. Both NRAO variants passed every L0/L2 metric. The ingest's original early rejection is preserved; the extra four-map audit writes only to `build/ktx2/quarantine/`, never to the publication manifest. No RGBA pass is claimed for stone.

| Stone stage | Max circular pitch error U / V, px | Max traced deviation U / V, px | Grid result |
|---|---:|---:|---|
| Source 2048 (normalized to 1024) | .472327 / .166175 | 6.247029 / 4.037929 | FAIL |
| FULL processed | .438142 / .133600 | 3.885338 / 5.552158 | FAIL |
| FULL decoded KTX2 | .434522 / .120135 | 3.898264 / 5.503246 | FAIL |
| LITE processed | .148367 / .318221 | 3.510158 / 4.480179 | FAIL |
| LITE decoded KTX2 | .158045 / .433445 | 3.465194 / 4.489927 | FAIL |

The corrected 3×3 spacing passes the periodicity half of the new gate. The joint traces exceed N; this does not turn into a pass because an image looks improved. Detailed projections, per-joint measurements and intersections are in `/work/evidence/x0es2f/build/*-grid-*.json` and `final-gate-table.json`.

The new gate uses **N = 2 pixels per 1024-pixel tile** (4 source pixels at 2048, 1 LITE pixel at 512). It measures circular luminance projections, checks every pitch including the wrap, traces every detected joint at every scanline across arbitrary cuts/edges, and checks the intersections separately. Peak centroids avoid selecting a random side of a flat grout trough. Detection requires 12 luma8 levels of projection contrast; local continuity/junction contrast requires 6. The trace uses an 8-pixel tangent radius; gaps/deviation over N fail. No-grid is a rejection for stone. Paver's diagonal herringbone and cement's segmented octagonal motif are explicitly N/A for this straight rectangular-grid gate, measured on source, processed and decoded FULL/LITE images.

`make_seamless.mjs` now snaps stone's measured 682.045893 / 682.193056 source-pixel periods to 2048/3 = 682.666667. Quilt donors move by whole pitches with zero tangent translation, and DP paths must stay at least 12/1024 tile width away from parallel grout in both crops. The original paver/cement recipes are unchanged. The candidate retains the existing stone prefilter; no gate, codec, resolution, reference or quality rule is relaxed.

Current candidate: source ΔE2000 mean **3.0045583845**, p95 **7.9027485847** (limits 2 / 6); Sobel **0.9864035421** (minimum .85); FULL albedo L2 **31.9476680007 dB** (minimum 32). The new grid restores periodic spacing but still fails the 2-pixel continuity limit. It is not publishable.

The unit suite checks regular grids, unequal widths, a doubled row, missing grids, an internal terminating joint, an edge break, falsely green metadata, and constrained quilt paths. On the untouched base code/output with only the new detector and tests copied in, the old quilt and the actual decoded FULL stone KTX2 fail assertions. The base encoded U gaps are 293.727 / 341.392 / 388.881 px; V gaps 341.092 / 682.908 px. This is an actual image failure, not an absent-import failure. Full log: `/work/evidence/x0es2f/fails-on-base.log`.

Stone images below are review evidence, not publication assets. Both are from the same candidate pixels; centre crop is a native 1024×1024 extraction from the 2048 half-offset image. The 2×2 sheet uses 512-pixel tiles.

![Stone candidate, 2×2](X0eS2F_images/stone_candidate_tile2x2.png)

![Stone candidate, half-offset centre](X0eS2F_images/stone_candidate_half_center.png)

The corresponding base images are `X0eS2F_images/stone_base_tile2x2.png` and `stone_base_half_center.png`. All four were visually inspected.

Market drain stays excluded: at **ORIGINAL x=355.5**, its half-offset centre is **1379.5** and ΔE p95 is **12.9702739716**, not 4.86. The previous 4.860301 measurement belongs to ORIGINAL 1379.5 / half-offset 355.5, a different translation. This round preserves the literal required coordinate and does not reinterpret it to pass.

Eight paver/cement KTX2 regenerated byte-identically to the base. Independent source regeneration with the final quilting code reproduces all twelve source/check PNG byte-for-byte. Redundant PNG copies were removed only after recording their hashes and equality evidence; raw base and candidate pixels remain under `/work/evidence/x0es2f/`.

`docs/X0eS2_out/` now contains exactly **2 rows / 8 KTX2**, regenerated `SHA256SUMS`, subset manifest, decisions and storage handoff. `sha256sum -c SHA256SUMS`: **8/8 OK**. Stone's four old KTX2 are deleted; no stone/drain row, alias or provenance remains in the runtime catalogue. Untargeted **165 rows / 470 files** are byte-equivalent as JSON objects. Texture manifest 168/482 → **167/478**. The owner sheet remains **990×2120**, the same four rows and two image columns, with the new grout result in the existing label area.

Probe command `node tools/gfx/x0es2_rebuild.mjs --input /work/attach/X0eSF-in --out /work/evidence/x0es2f/build --phase probe`: **30 map/profile + 2 array cases pass**, zero page/request errors. Original `ktx2_probe_review.mjs` independently replayed the gzip readbacks and hashes. Renderer is Chromium156 / ANGLE Vulkan **SwiftShader**. These are functional decode/upload/readback checks; hardware GPU performance and laptop storage/repin/check_assets/T3+T1 remain outside this handoff, as before.

Source/encode reproduction uses `x0es2_rebuild.mjs` phases `sources`, `ingest`, `rejected`, `probe`, `publish`, with `--input /work/attach/X0eSF-in --out /work/evidence/x0es2f/build --dest docs/X0eS2_out`. The new `rejected` phase preserves failed QC while generating all twins for review. Publication recalculates grout measurements from actual source/reference/decoded pixels and records the detector SHA. It never trusts a cached green flag.

Card metadata was regenerated with `node tools/gfx/bake_kit_cards.mjs --plan`. Its inherited atlas budget/density gate still exits2; all semantics outside `sources` remain identical to the base. No atlas, budget or runtime setting was changed. Evidence: `cards-semantic-equality.json`.

Focused tests after publication: **33 pass / 0 fail / 0 skip / 0 TODO** (`focused-final.log`). A new rejection test also verifies stone cannot publish when all historical gates are green but grout evidence is absent. The exact catalogue pin is tightened to 85 f789 rows and all three exclusions (ACP, stone, drain). Existing paver/cement/seam/publication tests remain enabled.

The initial selector ran before publication completed: `TEST_SELECT pass=173 fail=4 files=23 ms=139232 skip=14`; three publication/count failures are resolved by the new package and the focused run. E10's external-input census failure was verified on the root base. No unrelated test is changed.

Residency **regeneration and --check both finished, exit0**, at 2026-11-08 22:14:48 UTC. The complete index contains **43,919 kitted buildings ×5 profiles**, checked against all 44,056 core records. Each profile used the unchanged `kit_use.mjs --jobs 1`, with a 768 MiB heap. The combination verified every index/ID/family/cell, all UIDs/states and **74 local source hashes**, and matched the canonical all-profile generator cache key. No sampled or unfinished index was used. Evidence: `profile-combination.json`, five `profiles/*.json.gz`, `residency-complete.json` and `residency-summary.json`.

```sh
node --max-old-space-size=1024 tools/gfx/material_budget.mjs --types /work/evidence/x0es2f/typing/types_core.json.gz --index-cache /work/evidence/x0es2f/index-cache --jobs 1 --selection used --residency reduced --out content/gfx --evidence /work/evidence/x0es2f/residency
node --max-old-space-size=1024 tools/gfx/material_budget.mjs --check --types /work/evidence/x0es2f/typing/types_core.json.gz --index-cache /work/evidence/x0es2f/index-cache --jobs 1
```

`residency-final-build.log`: all **10/10 profile/capability combinations fit**. `residency-check.log`: **XB3 residency is current**. Headroom1.25, extraMipSkip1 (T0=0), cap256 and owner budgets are unchanged.

| Profile | Desktop bytes | Phone bytes | Limit bytes | Fits |
|---|---:|---:|---:|---|
| T3 | 178,091,136 | 142,424,832 | 402,653,184 | PASS |
| T2 | 110,279,296 | 91,565,312 | 268,435,456 | PASS |
| T2M | 44,577,920 | 35,658,496 | 100,663,296 | PASS |
| T1 | 16,859,200 | 13,181,600 | 50,331,648 | PASS |
| T0 | 5,943,424 | 3,328,640 | 16,777,216 | PASS |

The full catalogue selector (while residency was still running) returned `TEST_SELECT pass=1413 fail=13 files=213 ms=1377170 skip=32`. Three failed assertions were stale residency pins, now regenerated. The primer's base comparison confirmed E10, G17b DOM and G9 phone fail on the untouched root. The voice host case passed on base and timed out only under the extra 120000ms per-test cap of this first run; an unchanged candidate rerun with default settings passed **23/23**, including the 164.7-second calibration case. Final acceptance uses the selector's default settings without that added cap. Logs and classification JSON are retained; none of these tests was disabled or changed.

Final residency/runtime tests: **29 pass / 0 fail / 1 inherited skip / 0 TODO** (`residency-tests-final.log`). The skip is the existing CITYX LOD1 roof contract outside the core residency checker; all newly added/changed tests remain enabled.

Full acceptance finished on code/data commit **d5bd279**, using the exact root base and the default selector settings:

```sh
node /work/attach/primer/accept_check.mjs --tag X0eS2F --spec /in/task.md --out /work/evidence/x0es2f/accept-full.json
```

```text
TEST_SELECT pass=1443 fail=9 files=216 ms=901222 skip=32
ACCEPT_SUMMARY ok=1 status=GO fails=-
```

**No new failures, no unknown attribution, no timeout.** The checker reran all three failing files on the untouched root and classified all nine failures as preexisting: `tests/e10_hermetic_census.test.mjs`, `tests/v2/g17b_cups_tab_dom.test.mjs`, `tests/v2/g9_phone.test.mjs`. The voice case and all residency pins pass in this final run. The 32 skips belong to existing environment/hardware fixtures, not the added gate tests. Evidence: `accept-full.json` / `accept-full.log`.

Commit `80750db` only recorded those observed results in this report and the knowledge journal. Its documentation/clean-state check used `accept_check --no-tests`; the full run above covered the identical code, tests and generated data. That result was superseded by the box's subsequent failed acceptance below.

The box's round1 returned **tests_failed**: `TEST_SELECT pass=1442 fail=10 files=216 ms=875863 skip=32`, with `tests/net/nametags.test.mjs` the sole newly failing file. E10, G17b and G9 remained base failures and were not changed. The original nametag test, its steady-performance helper, loader and register files are byte-identical to the root base (`accept-fix/unchanged-gate.json`). A separate unchanged run reproduced the failure: **336.333333 B/frame total**, including **304.3 B/frame in remote_avatars.js:markRange** (`accept-fix/nametags-before-02.log`). The preceding passing run is retained too; this was an intermittent allocation defect, not evidence that the box result could be ignored.

Both avatar and nametag `markRange` helpers now update slot zero and retain one queued range instead of clearing the array and pushing the same range again. Clearing then pushing could reallocate its backing storage depending on optimization. The public range still covers the exact active prefix, increments the upload version and is reinserted after Three consumes it. The new `avatar_update_ranges.test.mjs` checks changing instance/vertex counts, all three rotating buffers, skipped uploads and renderer-cleared queues. This does not claim to eliminate Three's allocation after renderer consumption or measure hardware performance.

The original related suites passed **21/21**, including the existing negative allocation control; the new upload-range case passed **1/1**. Thirty independent serial runs of the unchanged nametag test then passed **30/30 runs, 210/210 test cases**, with maximum reported total **32.48 B/frame** and nametag **0.16 B/frame**, below the unchanged **64 / 16** limits. No threshold, workload, sampling window, warm-up, profiler filter, test skip or checker option was loosened. Raw logs and the complete run table are under `/work/evidence/x0es2f/accept-fix/`. Texture packages, catalogue, residency and card data remain identical to `80750db`.

Full default acceptance on fix commit **bd2b755** finished **exit0 / GO** at 23:16 UTC. Command: `node /work/attach/primer/accept_check.mjs --tag X0eS2F --out /work/evidence/x0es2f/accept-fix/accept-code.json`.

```text
TEST_SELECT pass=1450 fail=9 files=219 ms=913121 skip=32
ACCEPT_SUMMARY ok=1 status=GO fails=-
```

The checker confirms **0 new failures, 0 unknown/unattributed failures, 0 timeout, 0 new skip/TODO and 0 uncommitted files**. All nine remaining failures belong to the same three files and were reproduced on root base `b849aa5c66a58418cbf7cef043c279a1a12c5c91`. Nametags and the new renderer-consumption test pass. The final report commit uses the same full checker command again, with its receipt saved as `accept-fix/accept-final.json` and `accept-final.log`; no `--no-tests` is used for this follow-up.

Execution note: the first ingest wrapper returned143 after writing the completed four-row results/manifest. All produced file hashes were checked; rejected stone twins were independently completed and encoded twice in the explicit `rejected` phase (exit0), and the actual-byte probe/review/publication phases exited0. No partial encode or unchecked row was staged.

The final package has **8 KTX2 / 2,932,763 bytes**. Its eight checksums pass, and all six paver/cement source/check PNGs are also byte-identical to the base. Stone's four candidate KTX2 and their SHA list remain only in evidence quarantine. The source 2×2 and half-offset crop above, plus decoded KTX2 2×2 evidence, were inspected. The market-drain row remains excluded for the unchanged 12.970274 p95 failure.

STATUS: GO
