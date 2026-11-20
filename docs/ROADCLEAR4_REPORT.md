# ROADCLEAR4

Base: `551997fa375747491624562f3cd618d8e1c985d8`. Branch: `mac/ROADCLEAR4`.
Pre-part-3 timing reference: `ff5fc93b148387af7e0b5af52a9be27516d7a7b7`.
This delivery completes A only. B and C are NOT DONE; the city is not certified clear of lane obstructions.

## A - startup cost

The largest regression was scheduling, not clipping arithmetic. The two stadium service kerbs asked 6,120 road questions. The landmark metadata scheduler yielded after every 64 answers: at least 96 idle slices for about 0.65 ms of geometric CPU work. The profile also measured 153 ms for ribbon-seam closure, 39.6/31.7 ms for the two clipper indexes, 898 ms for roadnet paving clipping, and 235 ms self-time in the old seam lookup in the browser sample. Profiled boots are excluded from timing tables.

The fix stores the exact accepted integer stations of those two fixed kerbs, verified by replaying all current production road queries at tiers 1 and 3. Bounds rejection avoids copying attributes of meshes outside every carriageway; shared vertices are decoded once per clipping call. The seam query uses numeric grid columns instead of allocating coordinate strings for every query. Road geometry, collision, markings, trees, and the accepted kerb runs are preserved.

The worker creates a `roadNet` proxy even for standalone scenes with no roads. A regression run caught the first revision applying the city bake to that preview. The final predicate also requires the existing serialized `lmFit` city context. Standalone road proxies retain their live queries, including the fully road-covered negative case. The real browser worker/cache test is repaired without changing its expected geometry.

Runtime commits:

- `4a17e3e39c7228bd125ae4035ee5e92cd0012e9c` - bounds/vertex/query optimization and the checked kerb bake. Superseded as a shippable tip by the preview correction.
- `995a91c45b2d3c672fb9eed1ddfd75864151f483` - preserve standalone worker/preview geometry, with a new regression and updated exact undo hunk.

### Packaged hpReady

Fresh browser per run, 1280 x 720, tier explicitly pinned, seed 719, `perfstatic=1`, network restricted to the local package, GPU leased through `gpulock`, actual Apple M5 Ultra ANGLE Metal. `readyMs` records publication of `window.__hp` from navigation; it does not include the launch helper's 500 ms polling error. The package order alternates and reverses on run 2. CPU load from other Mac jobs cannot be reserved.

The first timing table was delivered at 05:08:43 UTC, about 17 minutes after work began, inside the 45-minute requirement. These are the complete initial measurements, including their spread:

| Batch | Tier | Package | hpReady runs (ms) | Median | Min-max | Delta to paired pre3 median |
| --- | ---: | --- | --- | ---: | --- | ---: |
| Before | 1 | pre3 | 7775.1, 7388.9, 7483.3 | 7483.3 | 7388.9-7775.1 | 0 |
| Before | 1 | part3/base | 9663.3, 9420.7, 9590.0 | 9590.0 | 9420.7-9663.3 | +2106.7 |
| Before | 3 | pre3 | 8122.5, 8023.0, 8086.0 | 8086.0 | 8023.0-8122.5 | 0 |
| Before | 3 | part3/base | 10270.5, 10159.2, 10287.2 | 10270.5 | 10159.2-10287.2 | +2184.5 |
| Initial A | 1 | paired pre3 | 8075.7, 8234.0, 8011.5 | 8075.7 | 8011.5-8234.0 | 0 |
| Initial A | 1 | 4a17e3e39 | 8362.1, 8178.8, 8159.6 | 8178.8 | 8159.6-8362.1 | +103.1 |
| Initial A | 3 | paired pre3 | 8775.7, 8744.9, 8852.8 | 8775.7 | 8744.9-8852.8 | 0 |
| Initial A | 3 | 4a17e3e39 | 8530.6, 8691.4, 8765.9 | 8691.4 | 8530.6-8765.9 | -84.3 |

All 24 initial unprofiled boots had zero page/console errors. There was no concurrent ROADCLEAR4 CPU task during those initial measurements. Host drift is visible between batches, so comparisons use the pre3 control from the same batch. The initial tier-1 first individual pair was +286.4 ms; the median gate must not be represented as an every-run guarantee.

Final runtime `995a91c45` was measured after the selector and all ROADCLEAR4 CPU tests ended. This single final batch includes all three packages, three fresh browsers per tier/package (18 boots), with the same alternating order and frozen traffic. Both median deltas meet +150 ms; every individual pair in this final batch also meets it. Zero page/console errors; both `__hp.gpu` and the WebGL renderer identify Apple M5 Ultra / ANGLE Metal.

| Tier | Package | hpReady runs (ms) | Median | Min-max | Delta to paired pre3 median |
| ---: | --- | --- | ---: | --- | ---: |
| 1 | pre3 | 7952.3, 8029.1, 7953.9 | 7953.9 | 7952.3-8029.1 | +0.0 |
| 1 | part3/base | 10165.7, 10115.8, 10004.4 | 10115.8 | 10004.4-10165.7 | +2161.9 |
| 1 | A / 995a91c45 | 7981.4, 7986.8, 7897.5 | 7981.4 | 7897.5-7986.8 | +27.5 |
| 3 | pre3 | 8564.8, 8517.2, 8500.8 | 8517.2 | 8500.8-8564.8 | +0.0 |
| 3 | part3/base | 10415.0, 10618.0, 10631.5 | 10618.0 | 10415.0-10631.5 | +2100.8 |
| 3 | A / 995a91c45 | 8340.0, 8356.9, 8488.3 | 8356.9 | 8340.0-8488.3 | -160.3 |

Individual A-minus-pre3 pairs: T1: +29.1, -42.3, -56.4 ms; T3: -224.8, -160.3, -12.5 ms. All 42 unprofiled boots across the initial and final batches have zero page/console errors. Complete raw runs remain in `ROAD_SHARED/ROADCLEAR4-startup-final/timings.json`; no run is discarded.

### Geometry and image proof for A

Paving-on-carriageway remains zero for the registered paving producers at both tiers. The part-3 seam, apron, tree, and quantized geometry pins pass. The new clipping test compares all emitted typed attributes and indices with the exact undone base implementation, including kerbs and disjoint meshes. Full production movement traces before and after A are identical, not just their counters.

The packaged build uses the required command with `HPW_NO_DEPLOY=1`, `HPW_WRANGLER=/usr/bin/false`, `--dry-run`, and `--out E/dist`. It emits 4,661 files / 1,374.5 MB from commit `995a91c45`; the expected exit 2 follows the deliberately false authentication command. No real Wrangler, authentication home, deployment, or production service is used.

Both changed runtime modules in that package equal the committed source after the build tool's exact esbuild release transformation. `package-provenance.json` retains source/package SHA-256 receipts; these are artifact checks, not new geometry pins.

A images cover a09, a12, the service-road crossing, and the service-road aerial view, day/night at tiers 1 and 3: 16 before/after pairs, with original Metal receipts and zero page/console errors. Final captures use `995a91c45`; the images retain the reviewed paving and kerb cuts. All capture groups have maximum frame median 16.7 ms / p95 16.8 ms, unchanged at the capped static capture cadence. `tools/diag.mjs` passes on the final package with zero JS errors and actual Metal; `tools/waterbfs.mjs` reaches all five destinations.

## B - measured, NOT DONE

The production sweep uses the original denominator: 286,457 samples per vehicle/tier, 2 m stations and 0.4 m movement steps, every graph lane centre and +/- half-lane offset within 1,750 m. Both directions remain present, with illegal one-way directions labelled separately. There is no surface filter hiding misclassified lane stations. This is the same static-obstacle, NQ/v2-OFF fixture as part 3; it is not a traffic simulation or a real-input ride.

| Tier | Vehicle | Blocked/deflected before -> after | Lane-centre before -> after | Half-lane before -> after |
| ---: | --- | --- | --- | --- |
| 1 | Motorbike | 17984 -> 17984 | 1146 -> 1146 | 16838 -> 16838 |
| 1 | Car | 27178 -> 27178 | 2717 -> 2717 | 24461 -> 24461 |
| 3 | Motorbike | 19090 -> 19090 | 1306 -> 1306 | 17784 -> 17784 |
| 3 | Car | 28721 -> 28721 | 3280 -> 3280 | 25441 -> 25441 |

| Tier / vehicle | Circle | Building footprint | Landmark ring | Water | Parcel edge |
| --- | ---: | ---: | ---: | ---: | ---: |
| 1 / motorbike | 17804 | 90 | 136 | 56 | 0 |
| 1 / car | 25794 | 1560 | 147 | 56 | 6 |
| 3 / motorbike | 18910 | 98 | 136 | 56 | 0 |
| 3 / car | 27336 | 1606 | 147 | 56 | 6 |

Every cause count is unchanged. Causes can overlap within a step; they must not be added as unique blocked steps. Untraced branches remain zero. Walk traces are also identical: 12,056 blocked steps at tier 1 and 12,030 at tier 3.

Parked cars dominate lane-centre hits. Tier-3 centre collider hits include 3,254 car / 1,201 bike hits from `props.js:1946`, 143 / 89 from compound walls, 88 car hits from 81 street trees, and 21 / 11 from central-strip office walls. These are hit counts, not unique blocked-step totals. Two compound landmark rings (`general_I059`, `general_I036`) account for the centre ring hits.

The added lane audit keeps the original sweep untouched. At both tiers, 7,179 car offset samples and 923 bike offset samples reach exact street-tree origins on sidewalk even if the tree collider radius were reduced to zero. For these witnesses, the entire existing tree collider is more than 1 cm clear of every nearby rendered roadnet carriageway triangle. They involve 4,994 / 664 distinct trees respectively. A vehicle disc centred at the kerb extends onto the sidewalk. This conflicts with treating every raw offset hit as a removable object standing in the lane. It does not certify complete trunk mesh clearance, excuse any lane-centre hit, or silently replace the requested 90% raw-count gate. Clarification of that denominator remains unanswered.

No B runtime change is delivered: moved = 0, removed = 0 for every kind; no trunk-collider rule change; no footprint trimming; no collider removed merely because attribution is missing. The 15 open building-base/plinth/bed patches from part 3 remain open (65.5425 square metres in its census). Their existing geometry pin remains unchanged.

The repeated tier-3 attribution still has 346 unresolved owners. Largest groups: 150 compound wall colliders, 129 cellsink supports, 23 central-strip office-wall colliders, 7 landmark rings, 6 central-strip supports, and 5 pumps. A missing exact mesh association is not proof of an invisible object. The remaining per-producer inventory is retained in `owners-t3/unresolved.json`.

Finishing B safely requires owner-specific mesh/collider edits, sidewalk-slot validation, footprint/plinth trimming, and agreement on how legitimate kerb-side trunks enter the offset target. A partial collider-only purge would not satisfy this task. The 20-busiest-junction traffic comparison and >=1.2 m walking-width checks are NOT DONE.

## C - NOT DONE

No continuous real-input motorcycle proof ride is delivered. No 12-worst-place B correction pairs are claimed. The A screenshots are static camera evidence for preserved paving; their capped frame cadence is not a moving frame-time benchmark.

## Pins and exact undo

`tools/qa/roadclear/roadclear4_provenance.mjs` exports `beforeROADCLEAR4(source,file)`. It reverses exact hunks with missing/duplicate-anchor guards and LF/CRLF normalization. `beforeRoadclear3` composes it before the part-3 undo, preserving the older source-oracle chain. No world/props/trees/citygen/kit source pin is replaced.

Recovered base source SHA-256 values:

| File | Base SHA-256 |
| --- | --- |
| `js/road_clearance.js` | `1425f8d60de6a2c662adfbbe29ad483a65f0c24cf7f5b99e0e3434bcbcb425e8` |
| `js/lm/lachtray_exterior.js` | `97e8e9ee4e958ce698cf9d1ee1e267fbdb829e6ca414ca188c8487989cefe802` |

There are no new geometry/record hash values to re-pin. Existing part-3 hashes retain 1e-5 quantization. Bake endpoints are rounded to 1e-5; accepted runs use integer stations out of 509: first kerb `[24,203]` and `[218,509]`, second `[0,84]`. The bake command regenerates them from the current full-world query rather than trusting a historical snapshot.

## Test oracles updated

`tests/roadclear3_provenance.test.mjs:7` adds the ROADCLEAR4 undo import. At line 19, `source = readFileSync(...)` becomes `source = beforeROADCLEAR4(readFileSync(...), row.file)`. The base hash and every missing/duplicate mutation assertion are unchanged. Authority: this task's explicit requirement to compose the exact-hunk undo into sibling provenance tests. This lets the old mutation checks operate on their exact original hunks after the authorized optimization; it does not weaken them.

## Tests

The new startup regression is red on pinned base in both modes and tiers: 6,120 road queries instead of zero. It is green on the final branch, along with all new clipping/provenance/standalone-preview assertions. The base lacks the new bake-contract export as an additional expected failure; the query-count assertion is the independent behavioural negative control.

The final startup/undo gate has 12 green branch runs and 4 expected-red base runs; its longest individual file takes 11.53 seconds. The 36-file related set is run serially in plain and preload modes. Required HVT, STAIRCAM1, ROADCLEAR1/2/3, THCSNQ1, NQFENCE1 and stadium checks are retained. `gfx_patch_audit` and `e10_hermetic_census` pass in both modes. Existing browser tests selected by the selector are run headless, including the stadium worker/cache/raster and native-Metal gate tests; software-raster checks are not used as real-GPU evidence.

One initial ROADCLEAR3 undo failure during hunk regeneration was superseded by the final green source gates. The initial real-worker preview failure was a ROADCLEAR4 regression, fixed in `995a91c45`; it is not classified as base/env. Final direct whole-file and targeted worker results supersede that earlier red in the long selector log.

Mandatory selector result (exit 1):

```text
TEST_SELECT pass=8478 fail=53 files=788 ms=6188757 skip=30
```

Command: `TMPDIR=/Users/macstudio/hp-world-work/tmp/ROADCLEAR4-tests HPW_TEST_CONC=1 HPW_NO_DEPLOY=1 timeout 14400 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 551997fa375747491624562f3cd618d8e1c985d8 --run --concurrency 1 --test-timeout 900000`. It selected 789/2,254 files, `full=no`, and executed 788 after the explicit Darwin file exclusion. The final graph includes all 19 changed files and selects exactly the same 789 files, with no additions or removals. The 53 failing subtests are fully classified: 51 reproduce on the pinned base, one worker regression is fixed by `995a91c45`, and one transient timeout passes complete head/base reruns in both modes. No failure remains unclassified. The original selector log retains its earlier worker red; final direct worker/source gates validate the correction.

The following reds reproduce on the pinned base in both plain and preload modes. Full assertion blocks are retained; the normalized comparisons exclude durations and checkout prefixes, not expected/actual values.

| Test file | Failing subtests per mode | Identical base cause |
| --- | ---: | --- |
| `tests/centralstrip_integration.test.mjs` | 2 | Installed updater count is 19, expected 18, at both tiers. Child-output timings differ; the count assertion is identical. |
| `tests/cvhflag1_runtime.test.mjs` | 5 | Existing source-undo oracle and four installed-world triangle ledgers. Complete normalized failure blocks match. |
| `tests/gfx_xb5bsl_slices.test.mjs` | 1 | Existing callback dispatch-tape pin. Complete normalized failure block matches. |
| `tests/gfx_xb9_mapping.test.mjs` | 1 | Existing `thptnq:thptnq:stucco` mapping failure. Complete normalized failure block matches. |
| `tests/nx86_mackit_negative_fixture.test.mjs` | 4 | Python supervisor cannot resolve Linux `prctl` on macOS. Actual OS error and labels match; asynchronous stack scheduling differs. |
| `tests/ring_a_ne.test.mjs`, `tests/ring_a_sw.test.mjs` | 1 each | Expected inventory hash `ef8c5d11...`, actual `564b636d...`, identical on base. Complete normalized failure blocks match. |
| `tests/v2/i1e_activation.test.mjs` | 1 | `ENOENT` reading `/proc` in `i1_boot_smoke.mjs:285`. Complete normalized failure block matches. |
| `tests/v2/nx07_migration_scope.test.mjs` | 2 | NX75 supervisor explicitly requires Linux `/proc` and `prctl`; platform is Darwin. Complete normalized failure blocks match. |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 4 | The same unsupported Linux supervisor prevents held migration startup and three ownership cases. All error labels and values match. |
| `tests/v2/nx76_phone_fixture_ownership.test.mjs` | 8 | Shared browser setup cannot find the Linux fixture `/opt/box/game-shot.mjs`; all eight cases fail in the same setup hook on base. |
| `tests/pages/build_pages.test.mjs` | 1 | Existing portrait image size pin: `assets/art/cde/D_portrait_man_ga.webp`, expected 42,648 bytes, actual 10,650, identical on base. The failed subtest is replayed in both modes. |
| `tests/pages/cifix112_registered_school_oracles.test.mjs` | 2 | Nested historical manifest guard expects one exact reviewed sign include, finds zero. Both original controls fail identically on base. |
| `tests/pages/cifix116_cultural_sign_manifest.test.mjs` | 6 | The same pre-existing sign-include guard (`0 !== 1`), in acceptance and mutation cases for both historical slices. |
| `tests/pages/nx83_release_fixture_lifetime.test.mjs` | 1 | The owned interruption fixture throws `kill EPERM` in `proc_tree.mjs:116` on this Mac, identically on base. The failed subtest is replayed in both modes. |
| `tests/pages/rgclean3b_slice.test.mjs`, `tests/pages/rgclean3d_slice.test.mjs` | 1 each | Historical manifest guard expects one exact reviewed sign include, finds zero, identical on base. The failed protected-file callbacks are replayed in both modes. |
| `tests/pages/rgclean3dfu_oracles.test.mjs` | 2 | The same sign-include guard fails the historical acceptance and manifest mutation checks on base. Both failed subtests are replayed in both modes. |
| `tests/lm/m2l2_baodai.test.mjs` | 1 | The disposable checker overlay omits required landmark/UI content JSON (including `thptnq_signs.json` and `post_office_labels.json`). The failed subtest has the same missing-file inventory on base in both modes. |
| `tests/i18n/nx131_js_scan.test.mjs` | 1 | Existing repository inventory does not match its reviewed baseline on base either. Both changed runtime files independently have zero literal findings before and after A. |
| `tests/nq/nqoe_cert.test.mjs` | 1 | Existing female school GLB hash pin: expected `15d0c407...`, actual `93a262d0...`, identical on base. |
| `tests/nqo/nqoc_build.test.mjs` | 1 | Existing CPU-skinning extraction throws `remoteSoleMatrices is not defined`, identically on base. |
| `server/test/i1a_economy.test.js` | 1 | Restart fixture hard-codes `/work/i1a-restart-XXXXXX`; `mkdtemp` raises `ENOENT` on this Mac, identically on base. |
| `server/test/i1e_internal.test.js` | 1 | Reads Linux `/proc/self/task/<PID>/children`; `ENOENT` on both trees. The strict runner remains red because literal PIDs differ; full assertions match after normalizing only that PID and the checkout prefix. |
| `server/test/m4_settle.test.js` | 1 | Existing reward-cap assertion expects 10,000, receives 12,000 on both trees. |
| `server/test/nx140_gateway_seq_fuzz.test.js` | 1 | `child-rss-ceiling` in `resource-baseline` on this Mac, with zero handler/rejection/logger faults, identical on base in both modes. Only the generated evidence directory differs. |
| `server/test/srvimg_image.test.js` | 1 | Existing image manifest omits `content/traffic/hvt_turnaround.json`, `js/hvt_turnaround.js`, and `js/lm/cau_hoang_van_thu_turnaround.js`. Expected zero omissions, actual three, identical on base in both modes. This test reads source/manifest files and does not run Docker. |

The I1e Linux cleanup test leaves its own detached fixtures alive on macOS. Only ROADCLEAR4 descendants were stopped, with each literal PID's ancestry to this session's task shell and worktree cwd verified immediately before signaling. `i1e-owned-cleanup.json` retains that proof. No other job process was signaled.

`tests/fix2fu_watchdog.test.mjs` is a `TEST_SELECT_DARWIN_SKIP` from the supplied selector, classified base/env. These inherited failures do not explain the overall NO-GO; the unmet B/C deliverables do.

Separately, `tests/qa/nx265_d13_evidence.test.mjs` had one nested Node `spawnSync` timeout at its fixed 20-second deadline in the selector. The targeted case then passed in both modes, and the entire file passed on both branch and pinned base in both modes (3.06-3.18 seconds per file), without any source change. This is recorded as a transient, non-reproduced timeout, not as an identical base red. See `nx265-final-reruns/results.json`.

`selector-classification.json` links every selector failure to its plain/preload evidence. The table also includes the supplemental RGCLEAN3dfu helper checks. `selector-base-assertion-comparison.json` retains the complete-assertion comparisons and their specific normalization rules.

`js/main.js` remains exactly 1,798 lines and unchanged. Changed JS/MJS files pass `node --input-type=module --check`; `git diff --check` is clean. No full suite is run. Incidental edits: none.

## Evidence and handoff

Results root: `/Users/macstudio/hp-world-work/jobs-out/ROADCLEAR4`.
Shared screenshots/timings: `/Users/macstudio/hp-world-work/jobs-out/ROAD_SHARED/ROADCLEAR4-*`.

- `ROADCLEAR4_A_TIMING.md`, `timing-summary.json`, `profile-before.json`, and the raw before/after timing receipts.
- `a-worker-fix/results.json`, `a-final-source/results.json`, `a-contracts/results.json`, `final-census/results.json`, and `related-gates/results.json`.
- `test-select.log`, `test-select.stderr`, and the per-file base-comparison logs.
- `final-movement-comparison.json`, full compressed movement traces, `centre-causes-t3.json`, `owners-t3/`, and `lane-audit-t1.json` / `lane-audit-t3.json`.
- Original before/final Metal image receipts and four labelled day/night comparison sheets.

SHIPPABLE `995a91c45b2d3c672fb9eed1ddfd75864151f483` - A ONLY. Apply `4a17e3e39c7228bd125ae4035ee5e92cd0012e9c` followed by `995a91c45b2d3c672fb9eed1ddfd75864151f483`; the first commit alone is not shippable because it lacks the standalone-worker correction. The report and additional QA tools are committed separately on this job branch. The overall ROADCLEAR4 lane-clearance acceptance remains unmet. No push, deployment, release, production access, child agent, shared-process kill, or unrelated cleanup was performed.

STATUS: NO-GO: only A is complete; B lane-centre defects remain and C is NOT DONE.
