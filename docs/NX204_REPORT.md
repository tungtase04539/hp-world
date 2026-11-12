# NX204 — PFT-4 T2M/T1 shadow-caster experiment

**NO-GO.** All four fresh primary censuses completed **24/24**; both matched pairs fail the required A4 program/counter/image gates. Shadow-pass calls and triangles are identical **view by view in all 24 views of each tier**. The new cull removes **0 casters / 0 triangles** in the actual moving-sun scene. Default OFF remains intact.

Pinned base: `031b47a93a98ea51a901e9619f490f73e3914605`. Final runtime/test SHA: **`3ab7a58c1cf3a4a9d6e47de9dde576fb4978d836`**. Branch: `mac/NX204`. Report commit is recorded in `$OUT/self_review.md`. `OUT=/Users/macstudio/hp-world-work/jobs-out/NX204`; evidence filenames below are relative to OUT. This report and `$OUT/NX204_REPORT.md` have identical bytes.

Native `darwin/arm64`, Node `v24.22.2`, Chromium **157.0.8103.51**. A0 executable-version and preinstalled `PW_PATH` import checks both exit 0. No attachments. Asset SHA **`0120be106238e95d8db230ce960061a1defa15ec`** exists locally and is an ancestor of `assets-storage`; `assets/` and `assets_lite/` were exported once into `$OUT/assets_root`, with no fetch/install/download. Both trees use that same `DIET_ASSET_ROOT`. The pristine control uses the same preinstalled dependency directories through OUT-only symlinks, without changing tracked source.

Runtime and focused tests were frozen at **2026-11-12T04:15:17.944963+00:00**, before T+60 (04:49:25 UTC). Primary and noise censuses ran in the required T+60..T+150 window, with the last repeat finished at **2026-11-12T05:04:56.874Z**. Source hashes match the final frozen bytes; `measurement_audit.json` validates all four primary runs, 96 shots, seed/URLs, tiers, software renderer, completed builds, statistics and unchanged harness bytes.

## Implementation and its limit

`smallCasterRule` keeps its complete original function body and QA behavior. Both T2M arms still report the original **3 casters / 240 source triangles**; this is not a new saving. Geometry already baked into large legacy meshes cannot be recovered by this hook.

`casterCull(ctx)` requires the diet flag, then T1 or local QA T2M. It uses the scene's directional-light orthographic camera bounds, zoom, world light position and target. The core is extruded along the light direction: depth near/far clipping alone never proves a caster harmless. A sphere intersecting any shadow-light core or touching its boundary is retained. The existing strict **0.5 m** world-radius limit is the only distance threshold. A conservative matrix-norm bound also handles shear from nonuniform ancestors; no new distance constant or PROPOSAL distance was introduced.

A permanent decision requires a fixed rig. Missing, movable, invalid or unsupported shadow rigs retain their casters. In this scene the sun is created **after** `freezeStatic`, follows the player and expands for aerial views (`main.js`, `daynight.js`); permanently dropping casters against one current frustum would lose later contact shadows. The culler therefore protects the actual following sun. Useful production removal for that moving core remains **uncertified**, rather than freezing its owner or adding frame work.

The original mesh/material/morph/activity/dynamic/GFX exclusions remain. Ownership is captured before flattening and retained through deferred class A publication. The new build runs **after NX178's class A steps**, once the post-freeze sun exists; NX178's order, class statistics and source-buffer ownership are retained. Results cache per scene; a second apply adds no work. `receiveShadow` is never written. `dietTick` has no new work, callback or traversal. The new statistics are `shadowCull:{on,casters,triangles,buildMs}` while enabled; OFF retains the exact base statistics shape.

Flag-OFF identity is proved by the A2 complete scene serialization/cast-set/statistics test on base and final, and the unchanged guarded world hook. No OFF census is inferred from an ON control. No program/material operations are added when the flag is OFF; no world/renderer/profile/shadow-map-size/Gate B file is changed.

## Regression and focused validation

The fixture was written first. `base-red.log` preserves the initial red run before implementation. The final fixture on pristine pinned source produces **28 tests: 16 pass / 12 fail**, expected exit 1, no skips or cancellations; failure reaches **NX204 casterCull export must exist**. The legacy T2M and complete OFF-statistics cases already pass there. `base-red.tap` contains the final red replay.

The exact A2/A3 command passes **28/28**, exit 0 (`final-unit-native.log`, `final.tap`). It covers small far/near/boundary/upstream casters, receivers, transformed/asymmetric/zoomed/multiple cores, existing exclusions, invalid/moving rigs, scaled/offset/sheared geometry, QA/public flag gates, post-freeze readiness, deferred A ordering, pre-flatten ownership, entropy restoration and idempotence. The added shear regression was red before its fix (`shear-red.log`). All existing diet/NX178 tests plus the new fixture pass **71/71**, no skips/cancellations (`final-diet.log`). This full focused rerun uses the final frozen source.

```sh
node --test --test-concurrency=1 --test-timeout=600000 tests/gfx_nx204_shadow_*.test.mjs tests/gfx_diet_flag.test.mjs tests/gfx_diet_hooks.test.mjs
node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 --test-timeout=600000 tests/gfx_nx204_shadow_*.test.mjs tests/gfx_nx178_diet_t1_*.test.mjs tests/gfx_diet_flag.test.mjs tests/gfx_diet_hooks.test.mjs tests/gfx_diet_instances.test.mjs tests/gfx_diet_merge.test.mjs
```

## Complete matched census

Each primary run has its own single GPU-lock section and fresh browser. They use the unchanged SwiftShader census method, **1280x720**, seed **314159**, std24 and leading `&` extras. Raw `__hp.tier` and `__hp.gpu` are recorded in every JSON, summarized in `census_summary.json`. These are software-raster counts and images; build milliseconds are main-thread JS CPU, with no GPU-time or FPS claim. Native Metal is used separately for the flag-OFF functional diagnostics.

| Primary evidence | Actual tier | Std views | completed | Page errors | Missing paths | Exit |
|---|---:|---:|---|---:|---:|---:|
| `t2m_base.json` | 2 | 24/24 | true | 0 | 0 | 0 |
| `t2m_exp.json` | 2 | 24/24 | true | 0 | 0 | 0 |
| `t1_base.json` | 1 | 24/24 | true | 0 | 0 | 0 |
| `t1_exp.json` | 1 | 24/24 | true | 0 | 0 | 0 |

The following are the actual command shapes; each uses the OUT Python watchdog at 1,200 s and the Mac adapter's `run --timeout-sec 1195` before `--`. The stock harness's 90-minute watchdog remains unchanged.

```sh
node tools/qa/gpulock.mjs run --timeout-sec 1195 -- node tools/qa/gfx/diet_census.mjs --root "$OUT/base" --tier 2 --views std --extra "&gfx2=diet&qaProfile=T2M" --shots "$OUT/shots/t2m_base" --out "$OUT/t2m_base.json"
node tools/qa/gpulock.mjs run --timeout-sec 1195 -- node tools/qa/gfx/diet_census.mjs --root "$PWD" --tier 2 --views std --extra "&gfx2=diet&qaProfile=T2M" --shots "$OUT/shots/t2m_exp" --out "$OUT/t2m_exp.json"
node tools/qa/gpulock.mjs run --timeout-sec 1195 -- node tools/qa/gfx/diet_census.mjs --root "$OUT/base" --tier 1 --views std --extra "&gfx2=diet" --shots "$OUT/shots/t1_base" --out "$OUT/t1_base.json"
node tools/qa/gpulock.mjs run --timeout-sec 1195 -- node tools/qa/gfx/diet_census.mjs --root "$PWD" --tier 1 --views std --extra "&gfx2=diet" --shots "$OUT/shots/t1_exp" --out "$OUT/t1_exp.json"
node tools/qa/gfx/diet_compare.mjs --a "$OUT/t2m_base.json" --b "$OUT/t2m_exp.json" --out "$OUT/cmp_t2m.json"
node tools/qa/gfx/diet_compare.mjs --a "$OUT/t1_base.json" --b "$OUT/t1_exp.json" --out "$OUT/cmp_t1.json"
```

OUT-only `shadow_probe.mjs` observes counters around `renderer.shadowMap.render` and appends `shadowPass` to measured rows. It changes no source, render settings or launch flags. This measures actual shadow draws, avoiding post-processing draws in full-minus-main. The observer smoke records **1 shadow call / 12 triangles**, full **3/26**; shadows OFF gives **0/0**, full **2/14** (`shadow_probe_smoke.json`). Observer hashes and unmodified launch flags are sealed in `measurement_frozen.json`, `census_launches.jsonl`; the observer is identical in both arms.

| Tier | Tree | Rows | Shadow calls median | p90 | Shadow triangles median | p90 |
|---|---|---:|---:|---:|---:|---:|
| T2M | base | 24 | 72 | 340 | 763958 | 1679046 |
| T2M | exp | 24 | 72 | 340 | 763958 | 1679046 |
| T1 | base | 24 | 0 | 0 | 0 | 0 |
| T1 | exp | 24 | 0 | 0 | 0 | 0 |


Medians/p90 use the unchanged comparator quantile convention. All 24 paired shadow tuples are exact in each tier. T1 naturally disables renderer shadows. New-cull source counts are zero in both experimental boots.

| Single boot / JS CPU ms | Base total diet | Experiment total diet | New shadowCull | New casters / source triangles |
|---|---:|---:|---:|---:|
| T2M | 17.600 | 18.800 | 1.000 | 0 / 0 |
| T1 | 0.100 | 1.600 | 1.100 | 0 / 0 |

`shadowCull.buildMs` includes the pre-flatten ownership capture and cull body; total diet clocks also retain the freeze/idle-slice accounting. Cached statistics repeated in 24 views are one boot measurement, not 24 independent timing samples.

## A4 identity decision

`diet_compare.mjs` is byte unchanged. Identity remains **exactEqualShare >= .999 AND max CIEDE2000 <= 3**. Every view separately requires equal program-key sets and no increase in **any main/full call or triangle count**; the comparator's separate 1-percent summary is not used to relax this gate.

| Tier | Program sets equal | All four counters non-increasing | Direct identityGate | Additional proven noise | Pixels accepted after noise | All gates | Result |
|---|---:|---:|---:|---:|---:|---:|---|
| T2M | 0/24 | 10/24 | 12/24 | 7 | 19/24 | 0/24 | FAIL |
| T1 | 23/24 | 12/24 | 13/24 | 4 | 17/24 | 8/24 | FAIL |

One additional base census per tier repeats **only the failed image views**, under the lock: **12/12 T2M**, **11/11 T1**, both completed, no fatal or page error. `noise_views_*.json`, `*_repeat.json`, `cmp_noise_*.json` preserve them. A failed experiment image is accepted as noise only when the same-view base repeat also fails the unchanged identityGate and its cluster boxes overlap every experiment cluster box. `identity.json` retains every view's overlap coverage and verdict. No repeat row was stitched into any primary run.

Only **7 T2M** and **4 T1** views meet that noise proof. **5 T2M** and **7 T1** images remain unexcused. Program/counter failures are never waived as pixel noise. With zero new caster removals, main/program/population differences cannot be credited as culling savings or assigned a cause from these cross-boot observations. The required A4 identity remains **FAIL**, independently of inherited test failures.

## Selected tests and base/env audit

The requested selector plan/run use only the pinned base and `--no-cache`. Plan: **full=false, 429/1440 files** (`selection.json`); the full suite was never invoked. The exact CLI completed, exit **1**, with its unmodified literal summary:

```text
TEST_SELECT pass=4880 fail=107 files=429 ms=3727753 skip=17
```

```sh
node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 031b47a93a98ea51a901e9619f490f73e3914605 --json --no-cache > "$OUT/selection.json"
node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 031b47a93a98ea51a901e9619f490f73e3914605 --run --no-cache
```

All **107 failures in 20 unchanged files** reproduce on the pinned Mac base: **base/env; 0 final-only failures**. `selected_audit.json` joins every failed file/count to its proof. These inherited failures are not the reason for NO-GO.

| Failed selected file | Failures | Classification | Evidence |
|---|---:|---|---|
| `tests/e10_hermetic_census.test.mjs` | 1 | base/env | `env_e10_parity.json` |
| `tests/gfx_xb2c_health.test.mjs` | 1 | base/env | `health_parity.json` |
| `tests/nx86_mackit_negative_fixture.test.mjs` | 4 | base/env | `env_controls_parity_normalized.json` |
| `tests/v2/g17b_cups_tab_dom.test.mjs` | 3 | base/env | `g17_selected_parity.json` |
| `tests/v2/i1e_activation.test.mjs` | 1 | base/env | `parity_i1e.json` |
| `tests/v2/nx07_migration_scope.test.mjs` | 2 | base/env | `env_controls_parity_normalized.json` |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 4 | base/env | `env_controls_parity_normalized.json` |
| `tests/v2/nx76_phone_fixture_ownership.test.mjs` | 8 | base/env | `env_controls_parity_normalized.json` |
| `tests/pages/build_pages.test.mjs` | 2 | base/env | `pages_other_parity.json` |
| `tests/pages/glb_parts.test.mjs` | 1 | base/env | `pages_other_parity.json` |
| `tests/pages/nx83_release_fixture_lifetime.test.mjs` | 3 | base/env | `env_controls_parity_normalized.json` |
| `tests/i18n/nx131_js_scan.test.mjs` | 1 | base/env | `parity_inventory.json` |
| `server/test/anticheat_review.test.js` | 1 | base/env | `server_parity.json` |
| `server/test/i1a_economy.test.js` | 1 | base/env | `server_parity.json` |
| `server/test/i1e_internal.test.js` | 1 | base/env | `server_parity.json` |
| `server/test/nx140_gateway_seq_fuzz.test.js` | 3 | base/env | `server_parity.json` |
| `server/test/nx143_event_relationship.test.js` | 7 | base/env | `server_parity.json` |
| `server/test/nx144_gift.test.js` | 47 | base/env | `server_parity.json` |
| `server/test/nx145_world_buy_relationship.test.js` | 12 | base/env | `server_parity.json` |
| `server/test/nx90_claim_relationship.test.js` | 4 | base/env | `server_parity.json` |

The eight failed server files run with the primer's **unmodified exported `runTests`**, original grouping/concurrency and preloads, restricted to the original selection. Base emits `TEST_SELECT pass=25 fail=76 files=8 ms=125721`; all **76 complete normalized failure diagnostics** match the final selector (`server_parity.json`). The initial unnecessary 212-file baseline was stopped once the exact failed-file set was available; its partial output is retained and is not counted as passing coverage.

For DOM variability, a fixed **nine complete pairs per tree** retain every original assertion and every run. Both selected leaf failures have identical complete base spec blocks; their parent failure is derived (`g17_selected_parity.json`). Full HTML/CSS assertion diagnostics remain intact. The software-renderer health control reproduces the same **900000 ms T3 kits-ready wait at tool line 136**, T1 successes, zero LOD/queued T3 state and worker/cache/upload/page-error categories (`health_parity.json`). Raw timing/population-rich reports are retained.

Normalization removes only repository/loopback paths, elapsed timing, owned scratch nonces/process IDs and Node built-in stack scheduling frames; application assertion frames and actual/expected data remain. NX83 child-TAP hashes are verified against copied raw TAP and recomputed after the same timing/path normalization. One extra **base-only NX106** failure in the Pages control is retained; it is not a final failure. No assertion, production fixture or test timeout was weakened.

The Linux-only I1e failure left two interval descendants. Only those ancestry/command-verified fixture processes were reaped **after the original failure was reported and beyond its unchanged 20 s test bound**; all original failures remain. `selector_i1e_cleanup.json`, `base_i1e_cleanup.json`, `final_i1e_cleanup.json` record this. No force-exit option or synthetic selector/admission summary was used.

## Remaining checks, scope and evidence

| Check | Exit / result | Evidence |
|---|---|---|
| A0 Chromium version / PW import | 0 / 0 | `a0-chromium.log`, `a0-playwright.log`, `platform.json` |
| A1 source REQUIRES | 10/10 match | `contracts.txt` |
| A2 red on pinned source | 1 expected; 12 new failures | `base-red.tap` |
| A3 final focus / all diet | 0 / 0; 28/28 and 71/71 | `final.tap`, `final-diet.log` |
| A4 primary + repeat censuses | all 0; coverage complete | `census_commands.json`, `census_summary.json` |
| A4 comparisons / gate | comparison commands 0; gate FAIL | `cmp_*.json`, `identity.json` |
| A5 selector / base controls | 1 inherited; all 107 matched | `selector.log`, `selected_audit.json` |
| A6 native diag, base/final | 0 / 0, zero JS/gameplay problems | `diag_pair.json`, `diag_base.log`, `diag_final.log` |
| A6 waterbfs, base/final | 0 / 0, all five reachable, byte-identical output | `water-base.log`, `water-final.log` |
| A6 diagnostic parity | all values exact except recorded timing fields | `diagnostics_identity.json` |
| Measurements / frozen bytes | valid; no missing asset paths | `measurement_audit.json`, `source_frozen.json` |
| Provides / scope / brands / read-only bytes | PASS | `static_gates.json` |

The supplied local `final_gate.log` has no matching NX178 merge marker. Trusted admission is upstream; this local copy does not independently prove that external log requirement. No marker was created. Source REQUIRES/Provides are present; the missing local proof remains recorded in `contracts.txt`, rather than synthesized.

Initial environment-preparation attempts and controls are preserved, including the older-shim/assigned-slot mismatch and the unlinked base dependencies. Final runs use the inherited installed Mac preload and correctly re-enter the assigned lease. OUT-only watchdogs bound long commands; `commands.jsonl` records commands/exits. These preparation artifacts do not replace the final complete census or selector.

Delivered scope is exactly `js/gfx/diet/shadow.js`, `js/gfx/diet/index.js`, `tests/gfx_nx204_shadow_rule.test.mjs`, and this report. All other tracked bytes, including NX178 classes/merge/flag, world/renderer, street, generated data, assets, profiles, golden/Gate B files and read-only KNOWLEDGE, remain unchanged. Runtime/report brand scans have zero hits. Evidence and helper scripts stay under OUT. No child agents, installs/downloads, push, deploy or release.

The mandatory final item-by-item review, final commit SHA, report-copy verification and pristine-base-worktree removal are recorded in `$OUT/self_review.md`.

## NX204 (2026-11-12)

A permanent caster cut needs ownership of a stable shadow core. A following sun and aerial expansion invalidate a one-time boot-frustum proof; retain those casters until a stable-core or restoration owner exists. Preserve legacy QA behavior and pre-flatten ownership, append new work after deferred A, and distinguish source triangles from submitted shadow triangles. Observe the shadow pass directly: full-minus-main includes post-processing. Complete fresh std24 pairs, keep noise proof view/cluster-specific, and do not waive program/counter failures because another run is noisy. Here all shadow tuples are exact with zero new removals, but both required identity gates fail; keep default OFF and make no production-saving claim.

STATUS: NO-GO: required A4 program, counter and image identity gates fail in both complete matched pairs; moving-core production culling is not certified.
