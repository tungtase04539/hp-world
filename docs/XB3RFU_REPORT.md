# XB3RFU — polish and guards after XB3R

Base: the supplied `noibo` one-commit snapshot; preconditions checked by file content, without Git history comparisons. `kit_use.mjs` exports `kitUseIndex`, `material_budget.mjs` exports `selectUsedRows`, and committed residency has `selection: "used"` / `residencyOption: "reduced"`.

This follow-up changes tests and documentation only. The two generated material JSON files and every `js/**` file are outside its edit scope. X0eT2/E3c2 own regeneration of the committed residency. XB3RFU is **not a dependency of X0eT2**.

## Residency drift audit

Completed `--check`: **exit 1 (stale)**. Fresh external `--selection used --residency reduced`: **exit 0, pass:true**, with all ten profile/caps passing. Evidence was written incrementally under `/work/evidence/xb3rfu/`. The initial literal `node tools/gfx/material_budget.mjs --check` was interrupted after 100.195 s to restart with a reusable external index cache (SIGTERM, subprocess exit −15 / shell equivalent 143). It is not a completed drift result. The completed cached check below rebuilt the full index. No generated output was copied into `content/`.

```sh
node tools/gfx/material_budget.mjs --check --index-cache /work/evidence/xb3rfu/index-cache
node tools/gfx/type_buildings.mjs --core --out /work/evidence/xb3rfu/typing
node tools/gfx/material_budget.mjs --selection used --residency reduced --types /work/evidence/xb3rfu/typing/types_core.json.gz --index-cache /work/evidence/xb3rfu/index-cache --out /work/evidence/xb3rfu/fresh --evidence /work/evidence/xb3rfu/fresh
```

The cache started empty and hashes the current catalogue and all builder inputs. The check built the full current index once; the explicit `--selection used` run reused that exact index and recomputed selection/allocation. Both runs retained the recorded `reduced` option. `--jobs 1` remains the supported default.

Four cited repository sources differ from the committed plan. Full SHA-256 values are in `source-drift.json`:

| Source | Recorded SHA prefix | Current SHA prefix |
| --- | --- | --- |
| `js/gfx/kits/lod1.js` | `a20b92466bae` | `27e344869491` |
| `js/gfx/kits/cards.js` | `866dc964dccb` | `9bdbe0f55157` |
| `js/gfx/kits/cards_data.js` | `2a92e9a49273` | `4767bf2de054` |
| `js/gfx/kits/render_consts.js` | `2d5284f7ab34` | `b45413ac90e5` |

`simplifiedRoof` in LOD1 now obtains canonical roof geometry through `assembleBuilding` unless an applicable assembly/colour override is supplied. The far union below was measured through the current LOD1/LOD2 builders, including their non-roof chunks. `XB1/types_core.json.gz` is an external generated typing source, not a missing repository file; the check generates it in its temporary directory, and the explicit run generates it under evidence.

XB3R's recorded far union, at every profile including T0, was:

- `XD2-F10-12/f10_roof_tile_fishscale`
- `XD2-f123/xd2_roof_flat_concrete`
- `XD5/roof_clay_flat_a`
- `XD5/roof_clay_flat_b`

**The far uid set changed in every profile.** All four original uids remain; no uid was removed.

| Profiles | Recorded far uids | Fresh far uids | Added | Removed |
| --- | --- | --- | --- | --- |
| T3 / T2 / T2M / T1 | 4 | 27 | 23 | 0 |
| T0 | 4 | 5 | 1 | 0 |

T0 adds exactly `XD5/wall_terrazzo_wall`. The other profiles also add roof, wall, trim, fabric and equipment rows; `far` is the complete LOD1/LOD2 material union. Full per-profile old/fresh/added/removed inventories are in `drift-summary.json`, backed by the complete compressed index in `index-cache/`. Fresh typing matches the recorded source SHA; the only changed source hashes are the four above.

**All ten allocations still pass.** Bytes below include allocated layers, parameter tables and fallback reserve:

| Profile/caps | Recorded bytes | Fresh bytes | Limit bytes | Fits |
| --- | --- | --- | --- | --- |
| T3/desktop | 175293696 | 178091136 | 402653184 | true |
| T3/phone | 140326496 | 142424832 | 402653184 | true |
| T2/desktop | 110279296 | 110279296 | 268435456 | true |
| T2/phone | 91565312 | 91565312 | 268435456 | true |
| T2M/desktop | 43877632 | 44577920 | 100663296 | true |
| T2M/phone | 35133024 | 35658496 | 100663296 | true |
| T1/desktop | 16158912 | 16859200 | 50331648 | true |
| T1/phone | 12656128 | 13181600 | 50331648 | true |
| T0/desktop | 3992960 | 3992960 | 16777216 | true |
| T0/phone | 2001216 | 2001216 | 16777216 | true |

Every allocation retains headroom 1.25, with no capacity-limited pool; extra mip skip is 1 for T3/T2/T2M/T1 and 0 for T0. The full index covers 43,919 kitted buildings per profile out of 44,056 core records, 118 cells and 202 cell blocks. All 470 view/caps checks across 47 views pass (0 failures). T2/T0 allocated bytes remain unchanged even though pool records differ; the committed plan is still stale.

Raw commands and exit codes: `residency-check.json` (1), `typing.json` (0), `fresh-used.json` (0), plus their logs. The full check took 8130.704 s and the explicit cached fresh generation 7.639 s; these are offline tool durations. `fresh/material_residency.json`, `fresh/residency_views.json.gz` and `fresh/views_vs_capacity.json` retain the fresh plan and spatial proof. `drift-summary.json` was extracted by `analyze-drift.py`, which also rechecks index source hashes and protected JSON hashes.

**X0eT2/E3c2 regenerate the committed residency.** This report records the drift and external proof only. Both protected JSONs are byte-identical to the supplied snapshot; no `js/**` or generator change is committed. The host pixel comparison remains a separate handoff.

## Guards and tests

`tests/gfx_xb3rfu_guards.test.mjs` reads R0 from real `js/gfx/budget.js` and cellM from real `js/gfx/kits/render_consts.js`. With cellM=300 m and the documented tool h=0.08:

| Profile | R0 (m) | R0 × (1+h) (m) | Required bound |
| --- | --- | --- | --- |
| T3 | 90 | 97.2 | <150 m |
| T2 | 70 | 75.6 | <150 m |
| T2M | 40 | 43.2 | <150 m |
| T1 | 25 | 27 | <150 m |
| T0 | null | no LOD0 disc | not applicable |

A source grep under `js/gfx` found the real profile radius table and no runtime hysteresis declaration. The passing tool guard asserts h=0.08, all documented R0 values, and the strict inequality. The separate live guard reports **SKIP: no hysteresis declaration in js/gfx**. It reads numeric declarations if introduced; an unfamiliar expression fails instead of silently retaining the provisional value.

There is no CITYX module path under `js/gfx/kits`, so the CITYX roof subset test reports **SKIP: no cityx path; XB8b2 capacity is outside --check**. When an adapter appears, it requires a complete source-bound builder inventory at `tests/fixtures/gfx_xb3rfu_cityx_roofs.json` and asserts `cityxLod1RoofUids ⊆ far` separately for every profile. The fixture contract is documented in `docs/gfx/XB3_MATERIALS.md`; no adapter API or roof inventory is fabricated here. CITYX capacity remains outside `--check` even if that subset test passes.

```sh
node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-reporter=tap tests/gfx_xb3*.test.mjs
```

Result: exit **0**, **39 tests: 37 pass, 0 fail, 2 skip** on the final test tree. Evidence: `tests-xb3.json`, `tests-xb3.tap`. This includes existing XB3 budget, catalogue, runtime-allocation, pool, program, shader, and XB3R selection tests. No dependency installation or browser run was needed.

## Host real-pixel A/B recipe for Claude

Real-pixel A/B cannot run in this box: Chromium is unavailable for this task. No screenshot, GPU, phone or performance acceptance is claimed. Run the following on the host after X0eT2/E3c2 have regenerated the integrated plan; this is an independent handoff, not a prerequisite for X0eT2.

1. Use one integrated host source/catalogue/texture snapshot for both sides. Record its SHA-256 inputs, asset/texture manifest identity and browser version. Generate two **external** plans with identical `reduced` quality: A is the conservative `family` selection control; B is the current `used` selection candidate. Do not modify the repository's generated JSONs for the experiment:

   ```sh
   XB3RFU_AB=/absolute/external/xb3rfu-ab
   node tools/gfx/type_buildings.mjs --core --out "$XB3RFU_AB/typing"
   node tools/gfx/material_budget.mjs --selection family --residency reduced --types "$XB3RFU_AB/typing/types_core.json.gz" --out "$XB3RFU_AB/A" --evidence "$XB3RFU_AB/A"
   node tools/gfx/material_budget.mjs --selection used --residency reduced --types "$XB3RFU_AB/typing/types_core.json.gz" --index-cache "$XB3RFU_AB/index-cache" --out "$XB3RFU_AB/B" --evidence "$XB3RFU_AB/B"
   ```

2. Serve the same host tree for both sides. Before navigation, override every response for `**/content/gfx/material_residency.json*` with the respective external A/B file (`page.route` + `route.fulfill({path,contentType:'application/json'})` on host Playwright, or the equivalent two-server response override for a physical phone). Keep every other response identical; block service workers, use a fresh browser context for each side and seed 314159 (`openGame({seed:314159,...})` on the host). The host `openGame` helper acquires its GPU lock. Capture A, B, B, A sequentially.

3. Use the following two cases. Phone means a physical phone using its ASTC/ETC2 path; record its native viewport/DPR. A desktop with a mobile viewport is an emulation smoke only.

   | Case | Exact query suffix | Camera from `tools/qa/views_std.json` |
   | --- | --- | --- |
   | T3 desktop | `?gfx2=kits,materials&qa=1&qaTier=3&qaProfile=T3&time=10&timefreeze=1&weather=clear&traffic=off&aq=0&labels=0` | `pano_062_h090`: X=−265.5, Z=−521, heading=90° |
   | T1 phone | `?gfx2=kits,materials&qa=1&qaTier=1&qaProfile=T1&time=10&timefreeze=1&weather=clear&traffic=off&aq=0&labels=0` | `pano_092_h000`: X=−824.6, Z=−107.6, heading=0° |

4. Enter solo play and wait for the world and kits to be ready. Apply the same standard pano camera convention as `tools/qa/gfx/perf_gate.mjs`; the yaw is **negative heading in radians**, pitch=.02, distance=.1. In the page console or `page.evaluate`, run the following with the case's X/Z/heading:

   ```js
   const h=window.__hp;
   h.aerialOff(); h.camOcclusion(false);
   h.weather.force('clear',true); h.setTime(10/24);
   h.traffic?.setEnabled?.(false);
   h.teleport(X,Z,-heading*Math.PI/180,.02,.1);
   h.player.group.visible=false;
   ```

5. Require actual kits/materials to be active and published KTX2 art to be loaded. After cell leases settle, wait until `__hp.gfx.mat.stats().pendingUploads === 0` remains stable, then allow another 60 rendered frames before the settled shot. Record `__hp.tier`, `__hp.gpu`, `__hp.gfx.mat.info()` and `.stats()` for each shot. Keep viewport/DPR, render scale, camera/FOV, time, weather, texture target and mip skip identical within each A/B pair. A missing material diagnostic, software renderer, unpublished-art token fill, failed request, overflow or nonempty `info().fallbackPools` cannot close this real-pixel gate.

6. Save lossless full frames and matching 1:1 wall/roof crops as `T3-pano_062_h090-{A1,B1,B2,A2}.png` and `T1-phone-pano_092_h000-{A1,B1,B2,A2}.png`, with console/page/request logs and a JSON manifest linking plans and screenshots. Compare A/B at native pixels and blink the crops. **Look specifically for flat 4×4 fallback tiles** replacing detailed roofs or walls, including far roofs and newly resident cells. Repeat after moving one cell away and returning to the exact pano pose to exercise acquire/release, recording the same diagnostics and crops. Accept only if B adds no persistent flat fallback tiles, missing roof/wall detail, overflow, failed texture uploads or material errors relative to A; separate repeat-variance/LOD-dither differences from persistent material defects. Store the host verdict and evidence beside this report when available. This visual recipe makes no box performance claim.

STATUS: GO
