# NHAKEN2 report — 2026-11-14

The code migration is implemented on `mac/NHAKEN2`, but it is **NO-GO for acceptance/merge**. The production module, original floor canvas and focused regressions pass their isolated checks. The real world still blocks the pavilion route, the required photograph/palette scores fail, whole-scene calls increase, some measured timings regress, and the selected regression run did not finish. This is not a GO obscured by macOS-only failures.

Base and initial HEAD: `4c7460a296cdc080041a2ef8400ea7c9326e6a21`. Evidence: `/Users/macstudio/hp-world-work/jobs-out/NHAKEN2`. Dependency proposal `NHAKEN2: []`; post-release-1, not a dependency of RGBUILD2. No push, deploy, release, server restart, dependency installation or child agent.

## Deliverable and scope

`js/lm/nhaken.js` uses the production Builder/material/column/terrace/plant APIs at the original `LM.nhaken = [475, -153]`. It emits eight ochre shafts and cream capitals, a cream entablature and recessed octagonal vent drum, two eight-plane roofs, one finial, an octagonal raised floor and three risers at each opposed approach. Low reddish rails leave both approaches open. Four exact royal palms and two static lamp-post geometries fill the missing local inventory; the existing lawns and paved setting are retained. The existing discovery board moves through the normal module publication metadata; no new sign or UI content is added.

`js/lm/nhaken_floor.js` exports deterministic `drawNhakenFloor(ctx,size,seed)`. Sixteen curved woven sectors, a closed black ring, a red/cream medallion and seeded aggregate are drawn into a cached sRGB CanvasTexture (512² at T0/1, 1024² at T2/3). No image is a game texture. Both roofs, vents and mosaic remain at T0/T2. Three merged mesh/material buckets, no new lights/shadows, no timers or per-frame module work.

Registry/index changes are exactly one module row, one tighter budget row and one TARGETS entry. `world.js` deletes exactly 52 legacy lines, including the old radius-5.4 collider, between the named comments. Nothing is added to world.js. No shared kit, worker/cache, terrain, physics, other world block, asset, pin, content, UI, server, Activity, chess, fishing or kite source is modified. Provides regexes all pass. There are 17 changed/new paths, all in WRITE_SET; photos, rendered images and private evidence stay outside Git. `source-audit.json`, `diff-stat.txt`, `untracked.txt` contain the inventory.

Before edits, `scope.json` expanded the packet's known protected globs, recorded zero intersections, the shared-file carves and empty dependencies. Actual orchestrator queue/FU scope files were not provided, so this is a check against the supplied packet, not a claim to have audited unavailable queues. Queues/deps/logs and KNOWLEDGE remain read-only.

## Survey and privacy

Only the five attached original root JPGs N000/N001/N003/N005/N010 were opened as photo inputs. No people-removed PNG was attached or used, no refs/owner_photos directory was opened, and no external model/image/API/download was used. Private sheets necessarily include their original reference panels; no photo/crop or extracted shop text enters runtime or commits.

`survey.json` was written before building: metres, octagonal bays, orientation, >=4 original tie points per view, estimated dimensions, ratios, uncertainty and frozen tolerances. Local +Z follows the N010 entrance, local +X is right, theta 0.68333582356 rad. Actual native ground is 2.00 m and deck is 2.54 m (0.54 m above ground). Frozen estimates are deck radius 5.20 m, column radius 4.80 m, roof spans 12.60/8.82 m, clear column 3.81 m, visible drum 0.85 m, rail 0.65 m. Upper/lower span = .70; clear-column/lower-span = .302381; visible-drum/lower-span = .067460. Emitted geometry matches these frozen values; tolerances were never loosened.

There is no measured scale marker: absolute scale uncertainty remains 15%, deck estimate uncertainty ±.09 m, rail ±.06 m. The original projected roof-width ratios and declared perspective correction are in survey.json. This is an estimated fit, not a tape survey or a successful photo-fit certificate; span fit alone failed to constrain pitch and visible silhouette.

`cameras.json` freezes the same relative numeric poses/FOV before A/B at 1600×1200, DPR1, daylight 10:00, seed1411, clear weather. FOV55 except the allowed floor FOV65. GroundY was unresolved in that file; native inventory resolved it to 2.00 m, and `cameras-resolved.json` derives full numeric world poses afterward without changing relative cameras. This is another limitation of the requested pre-capture world-pose certificate. The floor view uses eye (0,3.9,6.5) toward (0,.54,0), not the original speculative deckY1.30. Native A/B used identical frozen poses.

## K facts and the full-world blocker

`facts.json` maps every K1–K7 row to actual measurements, original reference, threshold, production test and raw screenshot. All aggregate K rows remain FAIL because their photo/full-world clauses are not fully accepted. The following geometric subchecks pass at all four tiers:

- K1: 8 equal deck sides, approximately 3.97991 m each; .54 m raised deck; three .18 m risers with .35 m tread per approach; width3.20 m; three published support terraces, no duplicate module terrace IDs.
- K2: 8 emitted ochre shaft groups at45° bays, 8 cream caps, continuous cream entablature; every sampled shaft vertex separates from cream by deltaE76>=15. The same test inspects all eight actual BASE cream shafts and rejects their near-zero separation.
- K3/K4: exactly two8-plane roofs, one finial, lower skirt ends at drum with no intersecting hidden cone; one cream octagonal drum,8 recessed vents at T0/1 and24 at T2/3, recess .065 m >= .03 m.
- K5: actual native canvas has16 outer red tips,1 closed black ring,1 medallion and nonzero grain. Independent homography of the rendered floor also finds16 tips. Canvas circularity error T1 1.815% / T3 0.703%; rendered floor T1 1.598% / T3 1.596% (cap3%). Grain variance123.411/129.982. All five floor classes have >=3 native pixel samples. One unbroken world-scale UV field; no image input or eight-point icon.
- K6: actual local royal palms0→4 (world species count180→184), two real lamp stems, no new Light objects; installed vegetation1,376T1/2,664T3 triangles within2,500/5,000. Shared vegetation call delta0. Existing lawns/paving are reused. Oblique setting scores and complete duplicate/clear-path certificate fail.
- K7 isolated module: two opposed openings,14 solid obstacles (8 columns +6 rail bays), two radius-.12 lamp colliders; radius-.35 route samples every.25 m have >=.45 m clearance and continuous .18 m support rises. Legacy5.4 m disc count1→0.

**Actual K7 FAIL:** the untouched post-hook garden block at final `js/world.js:22023` still calls `addCollider(bcx,bcz,5)` for `isKen`. Its centre is (474.2730934,-157.2565078), only4.318 m from LM.nhaken. The actual full-world route displaces the capsule by up to3.479389 m on both tiers (BASE7.385743 m), including1.031869 m at centre. This is a production collision measurement, not an inferred source issue. Geometry support is installed but the entry→steps→centre→opposite exit traversal cannot pass. Removing this separate garden collider would require an extension of the exact world deletion carve while preserving the garden/fabric exclusion. It was left untouched. No successful live traversal is claimed.

## A1 focused regression and mutation evidence

Commands use `D <seconds> ...` through E/deadline.py, whose subprocess has an owned session, deadline clamping and verified descendant/cwd checks before any timeout signal. Exact argv/durations/exits are in commands.jsonl.

`D 240 node --import ./tests/net/register.mjs --test tests/nhaken2_geometry.test.mjs tests/nhaken2_integration.test.mjs` exits0:17 top-level passes (four tier envelopes contain20 geometry cases). Plain `node --test` also exits0:17 passes. Both test files self-load the register as their first statement and dynamically import repo modules afterward.

The same tests with `TEST_TARGET_ROOT=E/base` load pinned BASE production and exit1:17 assertion failures, zero import-error substitutes. They inspect actual legacy8 cream shafts and radius5.4 blocker, and assert the missing migration/mosaic before importing nonexistent modules. `a1-base-red.log`, `a1-final.log`, `a1-plain.log` preserve the red/green proof. BASE also has its separate actual legacy scene cost captured:1,008 triangles/34 meshes,8 cream shafts,1 blocker; a missing lm_check module error is not used as the red proof.

Actual production-source mutations in owned copies are all caught with assertion failures and no import errors: cream shafts; eight-tip mosaic; restored5.4 collider; duplicate pavilion floor; complete restored legacy block while the new module remains. `mutations.json` and five mutation logs record exit1. The mutation driver exits0 only once every mutation is rejected.

Fallback/default/all/only:nhaken publish one new floor/pavilion, three meshes, four palms and three terraces at T1/T3; off/only:other publish zero new pavilion/legacy blocker. Real Metal worker and IndexedDB cache miss/hit runs at each tier confirm1floor/3meshes/14solids/3terraces/4plants,512/1024 maps, fallback=false and bitmapFallbacks=0. The codec test also hydrates/publishes real production geometry and verifies dependency-source invalidation. Actual native capture uses all modules, not lmproc=off as a BASE substitute.

The unit command's green result does **not** certify full A1: its isolated collision route cannot see the retained world garden disc; full-world facts, photo fit and setting remain failed. Emitted buffers have0 NaN, bad index, bad normal, degenerate or opposed face findings. Whole-scene Z-fighting absence is not certified by those local checks.

## A2 budgets

`D 180 node tools/lm_check.mjs nhaken --json E/lm-nhaken.json`, `D 240 node tools/lm_check.mjs --json E/lm-all.json`, and nhaken `--tier 0`/`--tier 2` commands all exit0. Every actual mesh/material bucket, including flat/near, is counted; no hidden budget bypass. HVT remains separate58,326 triangles/5calls. Existing caps unchanged.

| Tier | Pavilion triangles / cap | Calls / cap | BASE all modules | Final all modules / cap |
|---|---:|---:|---:|---:|
| T0 | 1,262 / 2,200 | 3 / 6 | — | — |
| T1 | 1,262 / 2,200 | 3 / 6 | 128,716 | 129,978 / 130,000 |
| T2 | 2,702 / 6,000 | 3 / 6 | — | — |
| T3 | 2,702 / 6,000 | 3 / 6 | 296,771 | 299,473 / 300,000 |

All-module headroom is only22T1/507T3 triangles. lm_check omits installed plants, so the separate production tree build and native whole-scene counts above are required. Native whole-scene triangle deltas pass, but draw-call caps fail (A5).

## A3 selector and regression comparison

The attached selector, pinned BASE and no full suite were used. Both manifests are full=false; SELECTOR_FULL_SKIPPED is not applicable. The final affected manifest selects798/1808 files; the original run manifest selected796 before the final QA files existed. A supplemental two-file selection covers the two additional fixture selections, expanding to58 files (57 after the known Darwin skip).

Main command: `D 5400 node <MAC_ATTACH>/box-attach/primer/test_select.mjs --base 4c7460a296cdc080041a2ef8400ea7c9326e6a21 --run --no-cache`. It waited for a test slot, ran root/net, V2, pages, other groups and part of server, then exits124 at5400.257 s. Slot waits are recorded and are not a NO-GO reason. The main run's exact INFO line is:

`TEST_SELECT_INFO base=4c7460a296cdc080041a2ef8400ea7c9326e6a21 changed=12 selected=796/1808 full=no graph_ms=1706 parsed=5211 reparsed=5211`

**The main run has no final TEST_SELECT summary line and is INCOMPLETE.** The server group was interrupted during nx196; no finished full-selected pass count is invented. Completed group summaries are root/net2309pass15fail18skip, V22706pass60fail2skip, pages517pass6fail, other1181pass20fail12skip (Node subtest/envelope totals are not summed into a fabricated selector line).

Supplemental selector exact final line:

`TEST_SELECT pass=746 fail=66 files=57 ms=640062 skip=15`

It used `--files tests/fixtures/gfx_gbrh/gbrhf_diagnostics.test.mjs tests/fixtures/nx87/nx191_diagnostics.test.mjs --run --no-cache`, full=false, D5400, exit1. Its skipped15 combines Node skips, not15 Darwin files. Both runs report one `TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` for the known /proc cleanup hazard, **base/env** for laptop Linux rerun.

Fresh final-source A11:16/16 pass. The seven explicitly named regressions were rerun on final and pinned BASE with the same preload:82 tests,81pass/1fail on each. The identical failure is A10's existing night-off geometry helper vertex hash on this arm64 Mac. No cap or unrelated assertion was relaxed.

`regression-comparison.json` and `baseline/*results.json` disclose every separately reproduced file and exit. Current evidence separates:

- Confirmed inherited/base-env cases: A10 helper hash; E3b hero disposition; existing world-cache T1/T3 missing-resource health failures; XB5bSL dispatch tape; NX86 missing Linux owner/tool fixture; world1 Chuahang ridge hash. The focused I1e detached-grandchild case reproduces exact ENOENT `/proc` on BASE; owned leaked fixtures were cleaned only after live ancestry/cwd verification. Baseline diagnostic has the same resource404s. These do not alone decide deliverable NO-GO.
- Candidate-only failures with passing BASE: missing `nhaken` graphics-material mapping (XB9), finite-import/source SHA pins (LTSTADaFUFU, offGraph consumers), NX142 ledger/activation expectations, OPSQ source-provenance SHA, M2L5/NX123 immutable registry/index pins, NQ13 and CIFIX76 consumers. These remain real integration failures, not environment exemptions. Pin/mapping/generated files outside scope were not edited. NX142's separate old flame-ledger accounting would exceed its total once a new row is added; its caps were not weakened.
- Registered V2 BASE reproductions supersede earlier plain-mode probes; the main selector actually preloads register for V2. G3a/G3c/G4a/G4b/G4c/G4d/G4e/I1c/I1e-proof/NX21 all pass BASE; the focused I1e offGraph case also passes BASE. Their selected offGraph failures are new. NX07/NX75/NX76 fail BASE too; only matching named cases and diagnostics are inherited, not any additional offGraph failure. The separate I1e cleanup case remains the confirmed /proc base/env failure. See v2-registered-results.json and its logs. Page build's BASE reproduction timed out and remains unresolved; CZP2/GLB-parts also fail BASE but need diagnostic-level comparison before a blanket base/env claim. The server I1a `/work`, I1e `/proc` and NX140 throw/reject failures were observed by the interrupted selector but not separately reproduced; they remain unclassified.

Earlier mistaken-cwd BASE probes are archived under baseline/invalid-cwd and excluded from conclusions. The main selector began before final material/palm/floor adjustments; final-source A1/A11/lm_check and the seven named regressions were rerun. A fully fresh completed selector over all final changes is therefore **not** claimed. No full suite or new test_select command was started when less than the mandatory90-minute timeout remained.

## A4 native visual and palette evidence

One gpulock lease, native headless ANGLE Metal on Apple M5 Ultra; no SwiftShader/D3D11 is used for GPU claims. `__hp.tier` and `__hp.gpu` are recorded every run. Existing selector-selected browser tests were run headless as requested; their own SwiftShader functional settings are not performance evidence.

Raw BASE/final PNGs for all five views and both tiers (20 images), two final night frames, native canvases, independent rectified floors, private original/final sheets and source hashes are in E. No later runtime edit invalidates these hashes. `native-all.json` collection exits0; source-audit.json confirms current runtime equals captured runtime. Driver errors/page/shader exceptions are0, but there are15 identical inherited resource404 console entries per captured root/tier, so zero boot-resource errors is not claimed. `D 240 node tools/diag.mjs --port <owned-port>` runs under gpulock for BASE and final: both exit1, same7 missing-resource console errors, no new shader/page exception, all traffic/entity violation counts0. Their ephemeral servers are stopped.

Scores are proportions/detail/palette/setting-or-floor, each/5; required each>=3 and total>=16. All ten final views FAIL:

| Reference | T1 scores / total | T3 scores / total | Tie points within5% diagonal | Written mismatch |
|---|---|---|---|---|
| N000 | 2/2/3/3 = 10 | 2/3/2/3 = 10 | 2/6 | Shallow roof silhouette; peak hidden by eave; beam gaps and trim mismatch. |
| N010 | 2/2/3/3 = 10 | 2/3/2/3 = 10 | 6/6 projected | Steps exist; roof pitch and paved axis differ from original. |
| N001 | 3/2/3/2 = 10 | 3/3/2/2 = 10 | 5/6 projected | Palms retained/added; plaza/lawn balance and discovery board framing differ. |
| N003 | 2/2/3/2 = 9 | 2/3/2/2 = 10 | 2/6 | Opposite setting and lamp visibility are insufficiently matched. |
| N005 | 3/4/2/4 = 13 | 3/4/2/4 = 13 | 2/5 | Entire ring and sixteen tips exist; colour, medallion/weave and scale in frame differ. |

Tie coordinates/errors are in image-measurements.json (limit100 pixels for the1600×1200 image). These are projections of production geometry against original marks, and some are hidden behind eaves; even the6/6 N010 and5/6 N001 projected counts are not visibility-certified structural ties. No missing feature is waived by scoring.

Three original patches/class, RGB/Lab, final patch coordinates and exposure-normalized values are in palette-measured.json. The initial coarse survey patches are retained; later annotation corrections are explicitly labeled, not silently rewritten. One exposure normalization to cream trim is applied; threshold stays median deltaE76<=15:

| Class | T1 deltaE76 | T3 deltaE76 |
|---|---:|---:|
| shafts | 9.42 | 41.01 |
| cream | 3.24 | 5.37 |
| tiles | 14.60 | 56.96 |
| red | 20.25 | 10.60 |
| grey | 16.91 | 14.62 |
| floorCream | 18.10 | 21.01 |
| black | 7.10 | 5.21 |
| granito | 12.16 | 10.70 |

T3 shaft/tile patches include shadow/possible occlusion, and some floor sample projections hit adjacent cells. Those limitations prevent an unoccluded palette certificate; they are not a justification to count a pass. The mosaic topology, independent16-tip raster and circularity pass, while required floor palette and photo match do not.

## A5 paired GPU measurements

Same GPU/viewport/DPR/scene/seed/time/weather/assets and fixed streaming/player anchor outside collider influence; cameras follow identical entrance/interior/park-control bins. Each tier has3 BASE preliminaries and6 interleaved BASE/final pairs,10 s warm-up and30 s sample (10 s/bin). Thirty full runs plus6 repeat BASE runs are preserved. Frame is RAF interval; render CPU is the sum around renderer.render for the full frame, not an invalid single render pass. Earlier exploratory per-pass and lock-wait attempts are archived/excluded.

Median across six paired-run percentiles, milliseconds:

| Tier / bin | Frame p50 BASE→final | Frame p95 BASE→final | Render CPU p50 BASE→final | Render CPU p95 BASE→final |
|---|---:|---:|---:|---:|
| T1 entrance | 16.55 → 16.40 | 22.70 → 22.20 | 2.75 → 2.80 | 3.35 → 3.25 |
| T1 interior | 16.50 → 16.40 | 22.80 → 22.35 | 2.55 → 2.65 | 3.25 → 3.25 |
| T1 park-control | 16.50 → 16.40 | 22.45 → 22.50 | 2.70 → 2.70 | 3.25 → 3.30 |
| T3 entrance | 16.50 → 16.40 | 22.50 → 22.80 | 2.40 → 2.35 | 3.15 → 3.20 |
| T3 interior | 16.50 → 16.55 | 22.85 → 22.90 | 1.90 → 2.40 | 2.60 → 3.30 |
| T3 park-control | 16.55 → 16.50 | 22.35 → 22.90 | 1.95 → 2.45 | 3.20 → 3.30 |

The allowed regression per metric is min(5% BASE,max(2% BASE,2×preliminary BASE MAD)), computed independently in perf-summary.json. Failed metrics:

- T1 interior renderCPU p50: +3.92% against 2.00% allowed.
- T3 interior renderCPU p50: +26.32% against 5.00% allowed.
- T3 interior renderCPU p95: +26.92% against 5.00% allowed.
- T3 park-control frame p95: +2.46% against 2.00% allowed.
- T3 park-control renderCPU p50: +25.64% against 2.00% allowed.
- T3 park-control renderCPU p95: +3.12% against 2.00% allowed.

One quieter repeat was attempted. Five T3 metrics still have >5% spread after repeat (entrance framep95, entrance CPU p50/p95, interior CPUp50, park CPUp50). Shared-host noise and overlapping selected checks prevent a strict quiet-host claim. No further loop was used to pick a favourable sample. Timing and noise acceptance FAIL.

| Tier | Max call delta entrance/interior/park | Max installed scene triangle delta | Shared vegetation call delta | Texture-byte delta estimate incl. mips |
|---|---:|---:|---:|---:|
| T1 | 0 / 2 / 2 | 1652 | 0 | 1,398,101 |
| T3 | 1 / 3 / 3 | 4368 | 0 | 5,592,405 |

Triangle limits+6,000T1/+12,000T3 pass. Whole-scene calls must be<=BASE: interior/park+2T1 and+3T3 FAIL, T3 entrance+1 also FAIL. Texture-byte values are estimated allocation from texture dimensions/mip chains, not a driver memory readback. The call regression is stable across all six pairs and cannot be dismissed as timing noise.

## Test oracles updated

No assertion outside WRITE_SET was updated. Within the explicitly allowed A11 file, line16 adds `nhaken` to expected membership; line56 changes Ga's second-nearest expected landmark from `svd_lachtray` to `nhaken`. Decision: this task's required registry activation and explicit allowance for nearest-first updates with distance proof. `nearest-distance.json` measures Ga20.102 m, Nhà Kèn318.858 m, stadium501.766 m from the Ga spawn; Bưu điện ordering is unchanged. All cap/validation logic is byte-unchanged.

## Incidental

None. No census/registry fixture outside WRITE_SET was edited.

## A6 review, process cleanup and remaining work

`self_review.md` records every K/A gate, command exit and evidence; commands.jsonl records actual deadlines. `D 180 node tools/ci_brand_grep.mjs` exits0, content0hits; existing encoded-literal warnings are unchanged. World outside-block SHA256 prefix `a1e2eafacb21ac496f485a49e7b1053f99011b82b325c1393cf346d719af6d87`, suffix `4327a9d73e44e51ef31d429d36c3b32aeffdd25fee57e06fae4926f6537666e9` match BASE exactly. LM/mapdata byte identity and registry/index carve proofs pass. All recorded native runtime hashes equal the final files. Scope audit has zero changed paths outside WRITE_SET.

Native and diagnostic servers report stopped. Recorded owned fixture/supervisor PIDs are gone (owned-recorded-pid-status.json). Cleanup details preserve verified live descent from this session and cwd under WT/E; no name/port/base-SHA kill, no other job signal, no foreign temp cleanup. Automatic timeout stopped the owned selector group after90minutes; its partial results remain failures/incomplete. The detached pinned BASE worktree remains in E as private reproducibility evidence; no other checkout is altered.

Required before a GO: extend the world carve to remove the retained garden blocker; refit roof pitch/cameras against originals and re-freeze rather than loosen tolerances; establish valid unoccluded palette patches and pass all view/setting scores; reduce whole-scene material calls and repeat quiet paired measurements; obtain owner-scoped mapping/pin/ledger changes and complete a fresh selected regression run. These are uncompleted deliverable gates. This report does not authorize integration or release.

## NHAKEN2 (2026-11-14)

A late world garden collider can defeat a correct module and published steps; inspect the complete installed collision chain before freezing geometry. Roof-width ratios alone do not constrain pitch or visible silhouette. Verify canvas topology twice: native canvas pixels and independent rectification from the actual game floor. Registry additions also invalidate off-graph/source-provenance consumers outside the immediate module. Freeze runtime before starting coupled selector/visual/performance checks, and record an incomplete selector explicitly instead of converting partial group totals into a pass.

STATUS: NO-GO: retained garden collider blocks K7; A4 photo/palette and A5 calls/timing/noise fail; selected regressions remain unresolved and the main selector timed out.
