# LTSTADEXTFU — Lạch Tray exterior follow-up

The follow-up is **NO-GO for photo acceptance**. Geometry, collision census, material and browser changes are committed, but all twenty view/tier photo totals remain below A5. The camera chronology also falls short of the strict requirement: V6 needed correction after an initial render. Numerical tie residuals alone do not certify visible photo features.

Pinned BASE: `61a4a13e2a86259d29fbca98566e9e4ee669c5a2`. Source commit: `a48657228` on `mac/LTSTADEXTFU`. Evidence directory, abbreviated **E** below: `/Users/macstudio/hp-world-work/jobs-out/LTSTADEXTFU`. The report is copied identically to `docs/LTSTADEXT_REPORT.md` and `E/LTSTADEXTFU_REPORT.md`.

## Inputs and scope

Read `CLAUDE.md` and the relevant `KNOWLEDGE.md` instructions. The preconditions hold: `exteriorPlan` and `buildLachTrayExterior` exist, `lachtray_materials.js` exists, the checker retains `svd_lachtray:81`, and the prior report ended NO-GO. The two named original spec files, `phaseD/jobs/LTSTADEXT.md` and `APPROACH_LTSTADEXT.md`, were absent from this checkout and supplied attachment paths; their locations/text were requested without a response. Implementation follows the explicit follow-up requirements and preserves the prior task's contracts/evidence. No missing prerequisite record is invented.

The supplied PHOTOREF README and all ten MAC_ATTACH photos were read/viewed as private references. No photo texture or GLB is committed. Production edits are limited to the three stadium files; tests, survey and QA tools stay in the LTSTADEXT write set except the single authorized fixture seed adjustment documented below. No registry, world, landmark index, NX142 or KNOWLEDGE edit. Activities tabs, Board API v1, and fishing/kite split are untouched. `E/protected-scope.json` records byte equality against the pinned base for the protected files.

No push, deployment, release, server restart, install, external download, sudo, child agent or manual credential/auth-home access was performed. Servers used by our QA allocate ephemeral ports and are closed by their owners. All long commands have explicit limits through `E/run.py`; the selector limit is 7,200 seconds. Timing is not used as an acceptance gate or a performance claim.

## Review tasks

| Task | Result | Evidence and practical limit |
|---|---|---|
| 1. Photo ties, frozen cameras and A5 match | **FAIL** | Same-camera BASE/final captures at both tiers, numeric ties and scores are saved. All 20 totals are 6–12/20, below 16 with every axis at least 3. V6 was corrected after first rendering; several projected anchors remain occluded. See camera/photo sections. |
| 2. Walkability and blocker attribution | **PASS for added-geometry scope; absolute routes FAIL** | Both tiers have identical BASE/final blocked samples and pushes: 39 body /55 clearance overall. Traces attribute them to retained parked-car circles or unchanged fabric, with no gate pier/leaf push. `route-comparison.json`, `retained-fabric-attribution.json`, both live-world audits. |
| 3. Whole-world removal counter | **PASS** | Found five missing records translated by cellsink. Exact alternate coordinates now remove 3 objects /10 colliders live at T1/T3, remaining 0; seeded fixtures remain 3/10. `legacy-removal-proof.json` and live-world census. |
| 4. Exhaustive foot/contact and seat sweep | **FAIL absolute contact; sweep delivered** | All 14,244 slots/tier, 28,488 feet and 28,488 standing/seated pose envelopes/tier checked. Exterior/rib body clips 150→0. T3 mesh foot misses 0; T1 has the identical 2,352 inherited misses as BASE. This is an exhaustive slot/proxy sweep, not rendered-avatar asset certification. `foot-seats-T*.json`, `base-foot-seats-T*.json`. |
| 5. Two real-browser tests on final tree | **PASS** | Real Playwright raster and module-worker/IndexedDB tests pass at T1/T3 in both plain Node and preloaded runs: 24/24 each, zero page errors in isolated tests. TAP saved in `acceptance-plain-final.tap` and `acceptance-preload-final.tap`. |
| 6. Minimal prior oracle change / lesson ownership | **PASS** | Existing predecessor 2→4 /6→10 /8→12 assertions are retained unchanged. This job adjusts only the original ten-record seed, one line. KNOWLEDGE remains byte-identical; NQOE/orchestrator retains ownership of the requested lesson note. |
| 7. Facade palette and storeys | **PASS for local art/geometry gates** | Wall `0xe8e2d8`, recess `0xe0714a`; three physical floor lines per bay in existing buckets. Tests reject dark constants/missing slabs. Raw ledger unchanged. Overall V3 photo match still FAIL. |
| 8. Gate ratio, truss and piers | **PASS for specified local checks** | V1 projected panel/arch ratio 0.577759 T1 /0.577443 T3, required ≥0.4. `checkGateSignRatio` in `tools/qa/ltstadext/run.mjs` throws below the threshold. Truss `0xf4f2eb`, piers `0xb8b4aa`. V1 remains heavily occluded by retained trees. |
| 9. Ten supports, depth and net ordering | **PASS for geometry/material checks** | All ten V supports reach y=16.25 m, with identical normalized physical silhouettes. Opaque support faces write depth; net/atlas does not. The real V3 draw sequence ends with the net/atlas at both tiers. Curved soffit photo fidelity remains incomplete. |
| 10. Night strips | **PASS for local gate** | Underside strips stop before each support. Only the soffit atlas patch emits, fixed intensity 0.55 through global-clock simulation and worker/cache hydration. Eight old vertical posts now use non-emissive flat material. Final V3/V5 night captures inspected at both tiers. |

## Deterministic geometry and material budgets

| Measurement | BASE T1 | Final T1 | BASE T3 | Final T3 |
|---|---:|---:|---:|---:|
| Raw stadium triangles | 3577 | 3577 | 14899 | 14899 |
| Hard triangle cap | 3647 | 3647 | 15535 | 15535 |
| Builder calls | 5 | 5 | 5 | 5 |
| Actual isolated final WebGL calls | — | 5 | — | 5 |
| All-landmark triangles | 128716 | 128716 | 296771 | 296771 |
| All-landmark cap | 130000 | 130000 | 300000 | 300000 |

`lm-final.json`, `lm-base.json`, `lm-all-base.json` and `lm-all-final.json` pass. Margin remains 81 m; measured maximum 79.35 m. No NaNs, bad normals, far vertices, padding or degenerate budget fillers. The original track polygon corners are retained; redundant collinear splits and hidden faces fund the extra floor slabs and sixteen 0.2 m stair risers. T1 and T3 share the physical stair form. The retained terrace, seat, zone and camera-slab descriptors keep their pinned 1e-6 hash; no descriptor hash or NX142 expectation is repinned.

The portico is recessed to a 2.4 m corridor with inner glazing. The lobby gains a floor, ceiling and enclosing faces; the backing wall moves behind glazing. These are visual recesses within frozen collision/terrace contracts, not certification of a newly traversable interior. Exposed roof ribs sit below the opaque soffit and are thicker salmon members. Palette/strips reuse existing Builder materials. No extra frame callback, draw bucket, runtime light or vegetation is introduced.

The full-world main-call count matches BASE in all twenty camera/tier pairs. Visible triangles differ by 0 or −12; memory and program counts differ between settled world captures. These dynamic full-world readings are retained in `deterministic-scene-comparison.json`, without claiming performance or program-count parity. Only the exact stadium ledger and real isolated five-call gate are acceptance claims.

## Camera ties and photo review

`cameras.json`, `camera-freeze.json` and `tests/fixtures/ltstadext/survey.json` retain metre anchors, manually picked normalized photo pixels, eye/target/FOV/roll, fit residuals, seed and correction history. The first and second freezes are preserved separately. V5 is now under the portico, V9 in the lobby recess, V8 puts the gate on the right screen side, and V7 uses a close dugout view. V6 is at `[732.9375650723741, 6.45, 701.8392004167981]`, exactly the production E tread plus 1.65 m.

The first fit was frozen before edits, but V6 initially landed below the W terrace. Its E-stand OSM ties and eye were corrected after a first comparison, before final refinement. `frozenBeforeModel:false` is intentional and truthful. This sequence does **not** meet the strict all-views-before-modelling instruction.

The final renderer independently recomputes residuals from the actual camera matrices. Both tiers have the following numeric results; every listed anchor is within 5% of the 1600×1200 diagonal:

| View | Anchors within 5% /all | Maximum residual, % diagonal |
|---|---:|---:|
| V1 | 5/5 | 3.8416 |
| V2 | 5/5 | 3.8217 |
| V3 | 5/5 | 3.7330 |
| V4 | 4/4 | 0.2492 |
| V5 | 4/4 | 2.0130 |
| V6 | 5/5 | 2.7657 |
| V7 | 4/4 | 0.5899 |
| V8 | 5/5 | 3.7074 |
| V9 | 4/4 | 4.2191 |
| V10 | 4/4 | 1.6736 |


This is projected survey agreement, not proof of four *visible* photo-feature correspondences. Gate/tree occlusion, foreground neighbours and incomplete massing remain visible failures. Canonical raw day PNGs and `capture.json` are in `E/verified/base-T1`, `base-T3`, `final-T1`, `final-T3`; `final-capture-integrity.json` verifies all current production hashes at capture start/end and identical BASE/final camera matrices. Private comparison sheets are in `E/verified/sheets`; canonical raw final images supersede the sheet generation's minor final roof-post material refinement. Final night V3/V5 evidence is in `E/verified-night-retry/night-final-T1` and `night-final-T3`, also hash-verified. Real renderer: `ANGLE Metal Renderer: Apple M5 Ultra`, acquired through the shared gpulock.

Internal candid scores follow the prior review's layout /scale /colour /silhouette axes, each /5. BASE is rescored from the same corrected cameras as final, so totals should not be compared directly with the prior job's different frozen poses. These are not owner acceptance. All final axes are ≥ their same-camera BASE values; every total still FAILS the ≥16/20 plus each-axis ≥3 gate.

| View | Tier | BASE L/S/C/H | Final L/S/C/H | Total B→F | Result |
|---|---:|---|---|---|---|
| V1 | T1 | 1/2/2/1 | 1/2/2/1 | 6→6 | FAIL |
| V2 | T1 | 1/2/2/1 | 1/2/3/1 | 6→7 | FAIL |
| V3 | T1 | 2/2/2/2 | 2/2/3/2 | 8→9 | FAIL |
| V4 | T1 | 3/2/2/2 | 3/2/3/2 | 9→10 | FAIL |
| V5 | T1 | 3/2/2/3 | 3/3/3/3 | 10→12 | FAIL |
| V6 | T1 | 2/3/3/2 | 2/3/3/2 | 10→10 | FAIL |
| V7 | T1 | 3/3/2/2 | 3/4/3/2 | 10→12 | FAIL |
| V8 | T1 | 3/2/2/1 | 3/2/2/1 | 8→8 | FAIL |
| V9 | T1 | 2/2/2/1 | 3/3/3/2 | 7→11 | FAIL |
| V10 | T1 | 2/2/2/1 | 2/2/3/2 | 7→9 | FAIL |
| V1 | T3 | 1/2/2/1 | 1/2/2/1 | 6→6 | FAIL |
| V2 | T3 | 1/2/2/1 | 1/2/3/1 | 6→7 | FAIL |
| V3 | T3 | 2/2/2/2 | 2/2/4/3 | 8→11 | FAIL |
| V4 | T3 | 3/2/2/2 | 3/2/3/3 | 9→11 | FAIL |
| V5 | T3 | 3/2/2/3 | 3/3/3/3 | 10→12 | FAIL |
| V6 | T3 | 2/3/3/2 | 2/3/3/2 | 10→10 | FAIL |
| V7 | T3 | 3/3/2/2 | 3/4/3/2 | 10→12 | FAIL |
| V8 | T3 | 3/2/2/1 | 3/2/2/1 | 8→8 | FAIL |
| V9 | T3 | 2/2/2/1 | 3/3/3/2 | 7→11 | FAIL |
| V10 | T3 | 2/2/2/1 | 2/2/3/3 | 7→10 | FAIL |


- V1: Gate is framed less tightly, but retained trees hide the name and most of the arch; five projected anchors are occluded. Photo framing is not accepted.
- V2: Plaza paving colour is closer; foreground mass, billboard/lamp composition and width still differ.
- V3: Pale wall, salmon recesses and physical storey lines improve the facade. Broad upper mass, open bays, spacing and curved soffit still differ; a retained foreground house hides the right.
- V4: Supports now reach the roof. Net is rendered last with depthWrite=false, but remains across the court rather than the photograph foreground; lane and neighbouring building composition differ.
- V5: Eye is now beneath the portico and glazing closes its inner side. Corridor width, column bulk, high ceiling and missing facade depth still differ.
- V6: Eye stands on the actual E terrace at deck+1.65 m; the foreground parapet/landing and handrail in the photograph are absent and track/pitch proportions differ.
- V7: Dugout now occupies a large foreground area from a calibrated close eye. It remains a simplified translucent shelter with a block bench instead of individual seats, different ribs and roof/stand silhouette.
- V8: Gate is on the correct right screen side. Retained parked vehicles and trees hide it; tower, frontage and road composition differ.
- V9: Eye is in the lobby recess; 16 risers and enclosing floor/ceiling/walls improve the view. Stair framing, white door, side glazing, ceiling fixtures and background still differ.
- V10: Roof ribs are now visibly below the soffit. Flat fascia/roof shape, portal, stair/seat mass and banner composition still differ.

`photo-scores.json` and `photo-scores.md` retain the complete review. No aggregate score waives an individual view.

## Live-world walkability and suppression

Both pinned BASE and final run the same static production-world capsule probe at radius 0.35 m, additional clearance 0.45 m, 0.25 m route spacing, both T1/T3. A clearance query uses radius 0.8 m. There is no synthetic traffic/NPC keyboard simulation claim.

| Route, each tier | Body BASE→final | Clearance BASE→final | Maximum body push | Attribution |
|---|---:|---:|---:|---|
| gate-plaza-portico | 3→3 | 6→6 | 0.214336 m | Two retained parked-car circles, r=0.85, from `js/props.js:1822` |
| portico-around-to-track | 33→33 | 46→46 | 2.108561 m | Unchanged fabric collision stage near x≈624,z≈644; nearby source polygons RB01 30964/30958 |
| SE-aisle-0 | 3→3 | 3→3 | 0.555752 m | Unchanged fabric collision stage; nearby polygons RB01 7093/30983 |
| All other sampled aisles | 0→0 | 0→0 | 0 m | No blocker |

Every blocked sample and push matches BASE, not merely the totals. The two car centres are `(623.3873896344251,740.9584136084802)` and `(625.2986518745083,742.6008132704478)`. Fabric polygon lists are candidates from unchanged source geometry around each traced push, not a claim that every candidate survived claim filtering. No push is attributed to a new gate pier/leaf or stadium solid. The absolute routes remain blocked; unchanged neighbours/props/world files are outside this job's repair scope. Evidence: `base-live-world-audit.json`, `final-live-world-audit.json`, `route-comparison.json`, `retained-fabric-attribution.json`, and `live-audit.mjs`.

The removal instrumentation records all ten legacy colliders at creation, their original coordinates, their state before the hook, and remaining matches. Five records were translated by cellsink before suppression. Add five exact `(x,z,r)` alternatives while retaining the original ten recipe entries; do not broaden to a radius or group purge. The recipe therefore has 15 alternatives for 10 actual records. Final live removal is **3 objects /10 colliders**, remaining 0 at both tiers. The pinned base already contains the predecessor's gate replacement, so it measures **3/5**, rather than the review's older pre-LTSTADEXT 2/5. Independently seeded original and translated fixtures both prove 3/10 and preserve nearby non-matching colliders. See `legacy-removal-proof.json` for each translation and actual counts.

## Exhaustive deterministic contact sweep

For each tier the sweep visits all 14,244 slots: W 5,928; E 4,294; NW 2,020; SE 2,002. Each slot checks two foot samples (0.24 m forward, ±0.07 m lateral), production deck height and real triangle coverage, plus standing/seated torso/head envelopes with radius 0.18 m against every exterior triangle, changed backing/post and exposed roof rib. Counts are 28,488 foot samples and 28,488 poses/tier. It uses no GPU timing and does not certify actual avatar skin/garment assets.

| Result | BASE T1 | Final T1 | BASE T3 | Final T3 |
|---|---:|---:|---:|---:|
| Maximum descriptor/deck foot height error | 0 | 0 | 0 | 0 |
| Triangle foot coverage misses | 2352 | 2352 | 0 | 0 |
| Exterior/rib pose clips | 150 | 0 | 150 | 0 |

The T1 misses lie in inherited low-tier curved terrace chords and retain the exact BASE sample signature `a106aa14`. `sweep.pass` remains **false** in T1 evidence; the regression asserts base parity rather than silently calling absolute contact green. T3's absolute sweep passes. The low-tier terrace mesh is unchanged in this follow-up; its absolute contact failure remains disclosed. Evidence: `foot-seats-T1.json`, `foot-seats-T3.json`, both `base-foot-seats-T*.json`, `sweep-base.mjs`, and `tools/qa/ltstadext/audit.mjs`.

## Final-tree tests

All commands below are bounded with `python3 E/run.py <seconds>`. Existing selected browser tests are run headless as the host rule requires. No full suite is run.

| Gate | Result / evidence |
|---|---|
| Plain Node, owned geometry + integration | 24/24 pass, exit 0; `node --test --test-reporter=tap tests/ltstadext_geometry.test.mjs tests/ltstadext_integration.test.mjs`; `acceptance-plain-final.tap` |
| Same owned tests with preload | 24/24 pass, exit 0; add `--import ./tests/net/register.mjs`; `acceptance-preload-final.tap` |
| CPU old/new stadium, artifacts, camera + untouched NX142 | 34/34 pass, exit 0; `acceptance-cpu-final.tap` |
| New fails-on-base regression | Two expected T1/T3 failures with `LTSTADEXT_ROOT=E/base` and `--test-name-pattern=LTSTADEXTFU`; `fails-on-base-final.tap`. The first assertion fails on the old physical support stopping below y=16.2, not a missing module/helper. |
| Stadium and all-landmark checks | Exit 0; `lm-final.json`, `lm-base.json`, `lm-all-base.json`, `lm-all-final.json` |
| Brand grep | Exit 0, content 0 hits; `brand-final.log` |

The two Playwright cases use a real raster canvas and real module worker/IndexedDB, rather than mocks. They assert eight official letters, red/pink seating, transparent net holes/dugout, five real WebGL calls, final net pass ordering, zero isolated page errors, and matching warm/cold atlas pixels at both tiers. Source and hydrated materials keep `depthWrite:false`, `forceSinglePass:true`, intensity 0.55; the glow mask has no emission outside the soffit patch. The owned tests self-register first and use dynamic repo imports afterward.

Full-world photography is not error-free: day BASE/final console counts are T1 17/19 and T3 11/15; HTTP counts T1 22/24 and T3 16/20. All 23 distinct requested failing asset paths are absent in **both** trees (`asset-error-parity.json`), including avatar, Le Chan, horizon and audio resources. Completed day/night capture commands return exit 1 for those recorded resource errors; their images, camera ties and hash verification are usable evidence, not a passing zero-error gate. These inherited local inputs are recorded as base/env, not attributed to the exterior. The isolated acceptance browsers have zero page errors. No zero-error full-world claim is made.

## Required regression selector

The initial pinned-base diff plan decided FULL because `tests/fixtures/ltstadbfu/hook_probe.mjs` is read by 58 tests (>40). Per the explicit SELECTOR FULL host override, FULL is skipped and the exact per-file dependency/name selections plus the named regressions are used. `select-files.mjs`, `test-select-plan.json`, `per-file-test-selection.json` and `selector-files.txt` retain the derivation. The 679-file manifest expands through test dependencies to 711/1811 selected before native quarantine. Named regressions include `a1_release_guard`, `a10_lm_night`, `a11_lm_budget`, `pages/rel2_release_blockers`, `pages/rg2_release_policy`, stadium tests and NX142.

After writing this report, the final pinned-base diff plan covers 13 changed files. It still decides FULL (LTSTADa fixture, 59 readers), while the exact per-file fallback remains the same 679-file manifest with **no additional tests**. Evidence: `test-select-final-plan.json`, `final-per-file-test-selection.json`, `final-selection-check.log`.

```text
SELECTOR_FULL_SKIPPED tests/fixtures/ltstadbfu/hook_probe.mjs được 58 test dùng (> 40); task forbids full suite; exact per-file dependency/name selections plus named regressions: 679
```

Executed with the 7,200-second limit:

```sh
node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 61a4a13e2a86259d29fbca98566e9e4ee669c5a2 --files-from /Users/macstudio/hp-world-work/jobs-out/LTSTADEXTFU/selector-files.txt --run
```

Final selector line, preserved verbatim (`test-select-run.log`):

```text
TEST_SELECT pass=7997 fail=50 files=710 ms=5921093 skip=30
```

The selector exits nonzero for the recorded files below; owned final-tree gates are independently green.

- `server/test/i1a_economy.test.js`
- `server/test/i1e_internal.test.js`
- `server/test/nx140_gateway_seq_fuzz.test.js`
- `tests/a10_lm_night.test.mjs`
- `tests/gfx_xb2c_health_world_t1.test.mjs`
- `tests/gfx_xb2c_health_world_t3.test.mjs`
- `tests/net/nx77_traffic_fixture_isolation.test.mjs`
- `tests/nx20_hermetic_inputs.test.mjs`
- `tests/nx86_mackit_negative_fixture.test.mjs`
- `tests/pages/build_pages.test.mjs`
- `tests/pages/glb_parts.test.mjs`
- `tests/pages/rg4c_effect_word.test.mjs`
- `tests/pages/txp2b_rewrites.test.mjs`
- `tests/v2/i1e_activation.test.mjs`
- `tests/v2/nx07_migration_scope.test.mjs`
- `tests/v2/nx08_phone_contract.test.mjs`
- `tests/v2/nx75_migration_fixture_lifetime.test.mjs`
- `tests/v2/nx76_phone_fixture_ownership.test.mjs`
- `tests/world1_ridge_dragons.test.mjs`

`TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` is the selector's native /proc detached-fixture quarantine, base/env; Linux CI owns its rerun. Slot waits are accepted, not a NO-GO reason. The required selector still ran existing browser-driven tests headless through the native GPU lease.

The following controls run only the selected failing files/cases on the pinned base (archive or detached `E/base-git`, not local noibo). These do not weaken test assertions.

| Files/cases | Pinned-base control | Classification |
|---|---|---|
| `a10_lm_night`, `gfx_xb2c_health_world_t1`, `gfx_xb2c_health_world_t3` | 5 pass /3 fail; `base-selected-controls.tap` | Same native helper vertex hash /missing-world-asset cache failures: base/env. |
| `net/nx77_traffic_fixture_isolation`, `nx20_hermetic_inputs`, `nx86_mackit_negative_fixture`, `world1_ridge_dragons` | 31 pass /8 fail including nested g5b; `base-native-controls.tap` | Same native process sampling assertion, 2e-16 float result, unavailable Linux prctl fixture and unchanged Chua helper hash: base/env. The NX188 process sampling case is intermittent and failed on both trees. |
| `v2/nx07_migration_scope`, `v2/nx08_phone_contract`, `v2/nx75_migration_fixture_lifetime`, `v2/nx76_phone_fixture_ownership` | 3 pass /18 fail; `base-v2-controls.tap` | Same unsupported darwin /Linux /proc/subreaper paths: base/env. |
| `v2/i1e_activation` timeout cleanup case | 0 pass /1 fail; `base-i1e-control.tap` | Same `ENOENT: scandir /proc`: base/env. |
| `server/test/i1a_economy`, `server/test/i1e_internal`, `server/test/nx140_gateway_seq_fuzz` selected cases | 0 pass /5 fail; corrected `base-server-controls.tap` | Base/env: missing `/work`, missing `/proc`, NX140 minimized-replay verification and `child-rss-ceiling` failures reproduced on pinned base at the same assertions (`server-control-comparison.json`). Initial control setup omitted the evidence parent directory; that separate attempt is preserved as `base-server-controls-setup-error.tap` and is not counted as baseline proof. |
| `pages/build_pages`, `pages/glb_parts` selected failed cases | Three identical failures; `base-pages-controls.tap`, `base-pages-comparison.json` | Same 44 existing release-plan findings in the same order, including the sampler-budget asset omitted from the release plan; dry-run stub exit follows the same refusal. Base/inherited, not exterior source findings. No deployment or real login is attempted. |
| `pages/rg4c_effect_word`, `pages/txp2b_rewrites` | All 14 selected cases pass on base in `base-pages-controls.tap` | Initial final selector clone hit its existing 30s timeout; subsequent cases inherited the partial fixture directory. Full final-tree serial rerun passes 22/22, so this transient is resolved without an edit. |

Final serial rerun: **22 pass /0 fail**, `final-pages-clone-retry.tap`.

All 19 failed files are accounted for: 17 baseline files reproduce the 38 inherited/base-env failed subtests; the other 12 failed subtests belong to the two fixture-clone files whose final serial rerun passes 22/22. The raw selector result is retained rather than rewritten as green. No owned final-tree geometry/integration test fails.

Native quarantine/Linux fixture failures are left for laptop Linux CI as instructed. Release findings already present in both trees remain inherited issues; no text classifier, release builder or unrelated source file is edited to hide them. Raw selector failures remain in the report even when the targeted final rerun passes.


One existing I1e `/proc` test left its own two timer fixtures alive after failing. Cleanup signals were limited to recorded live descendants of this session's selector/control shell, with current PID ancestry, start identity and cwd inside this worktree/E checked immediately before each SIGTERM. No name/port/group kill or other job was signalled. Evidence: `selector-owned-process-tree.json`, `owned-fixture-cleanup.json`, `base-i1e-owned-tree.json`, `base-i1e-owned-cleanup.json`. A redundant night capture was allowed to finish normally once Chrome descendants existed. Interrupted earlier capture attempts and limits remain in command logs, not counted as successful evidence.

## Test oracles updated

Owner decision cited: this task's item 3 requires **keep fixtures at 3/10**, item 6 requires the BFU fixture change remain minimal, and the owner's 2026-11-14 **TEST ORACLES OUTSIDE WRITE_SET** rule permits a minimal test update that otherwise pins the superseded behaviour.

- `tests/fixtures/ltstadbfu/hook_probe.mjs:55`: before `colliders=mod.suppress.circles.map(([x,z,r])=>({x,z,r}))`; after `colliders=mod.suppress.circles.slice(0,10).map(([x,z,r])=>({x,z,r}))`. The fixture continues to seed the original ten actual records, not all fifteen alternative coordinate recipes. No assertion is deleted or weakened; duplicate-fixture objects=4, colliders=10, solids=12 remain unchanged from the pinned base. This is the **only** outside-write-set edit in this job.

The historical predecessor assertions at lines 63, 74 and 78 (gate off/absent retention; 2→4 objects; 6→10 colliders; 8→12 solids) are already in the pinned base and are retained, not edited again. The owned LTSTADa translated fixture separately verifies 3/10 actual records with near misses preserved. KNOWLEDGE remains unchanged because item 6 assigns the lesson note to NQOE/orchestrator.

## Incidental

None. No registry, index, census/count/snapshot fixture, world or NX142 change. The only outside-write-set line is explicitly documented above. No committed photos, GLBs, generated evidence or runtime cache files.

## Remaining acceptance work

A5 still needs visible photo-feature correspondence and facade/foreground massing improvements, particularly the gate/tree composition, V3 curved soffit and upper bay mass, V4 foreground net, V6 terrace landing, V7 individual dugout seats, V9 lobby/door framing and V10 roof/portal silhouette. The V6 post-render camera correction also prevents certification of the strict initial-freeze chronology. The inherited T1 foot-coverage gaps and retained route obstacles are fully measured and remain disclosed. These findings are not waived by passing deterministic or browser tests.

STATUS: NO-GO: A5 photo match and strict pre-model camera freeze remain unmet; inherited T1 contact gaps and route blockers are documented.
