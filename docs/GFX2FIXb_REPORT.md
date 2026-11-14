# GFX2FIXb — fog and cloud sampling

GFX2FIXb_FIX: FAIL

The bounded numerical corrections and production-path regressions are complete. Local visual acceptance, exact OFF parity, regional water-height binding and complete temporal stability are not established. This is a reviewable partial implementation with a NO-GO disposition; it does not grant owner Gate B approval.

## Identity and scope

- Branch: `mac/GFX2FIXb`. Pinned BASE: `3ffc31524afddd9e4c6c9794f22722c3879ac5a1`. Never compared with the stale local noibo ref.
- Historical GATEBPREV source: `897334416e5a119990a8d365082e4b02f1c7e7d1`; its five scoped runtime files are byte-identical to pinned BASE. Preview recovery frames remain unsettled diagnostic inputs.
- Assets: `0120be106238e95d8db230ce960061a1defa15ec`. Restored only the pinned local Git asset tree: 2,798 files, 1,648,302,708 bytes; all current blob OIDs match, zero repin/substitution/download. [assets-verified.json](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXb/assets-verified.json)
- Node `v24.22.2`, Darwin arm64; Chrome `157.0.8103.51`; `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`. Real GPU claims use repo gpulock and one Metal Chrome per lane (`HPW_MAC_GPU_SLOTS=1`), never software rendering. HTTP listeners allocate port0. Native Date/performance clocks retained.
- All52 served source-hash readbacks across the four valid capture roles match their pinned BASE/final source snapshots. Browser version/renderer match across roles; Chrome launcher/framework SHA256 and OS identity are recorded after captures (not a retroactive strict binary A/A pin). [provider-pins.json](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXb/provider-pins.json), [input-pins.json](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXb/input-pins.json)
- Read CLAUDE, relevant KNOWLEDGE XB4a/XB4d/X0d notes, the four specified gfx design/QA documents, attached report/overview/all eight contact sheets/warnings/selected+strict manifests. All input paths are through MAC_ATTACH.
- Four runtime files changed: clouds.js, sky2.js, fog2.js and guarded XB4 daynight fog plumbing. tod.js, flags/profile/budget/shares, generated sky/weather/look data, installer/post, design/assets and legacy fog expression remain byte-identical. [contracts.json](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXb/contracts.json)
- Three new test files and five fixture files are in WRITE_SET. No old test/oracle, registry/census, KNOWLEDGE, dependency or release-lane edit. No push, deploy, install, paid API or child agent.

## Corrected causal chains

1. **Fog float cancellation.** BASE float32 quartic subtraction yields tau5.48571444 for the 5→5.00001001m /120m ray; independent integration gives5.05552177. Factoring the divided difference before float32 evaluation yields5.055521965. The 9m grazing ray improves .719999969→.839116752. The density curve and authored endpoints are unchanged.
2. **Fog double counting.** The existing city target subtracts an estimated `.00075*9` distance-fog density, while the actual C4 scene density is `.010746907764331553` after key/near factors. Its reference tau was4.9190658 versus ln50=3.912023005. Guarded daynight now supplies the actual FogExp2 density; retain the existing 2%/120m target and a nonnegative residual if scene fog already exceeds it. T1 vertex and T2+ pass both receive it.
3. **Camera and viewport.** Orthographic pixels now start on their parallel camera-plane rays. The pass reads the current resolved shared UV scale at render time and avoids repeated flooring erosion (139px ×.67:93→92 on BASE; remains93 over20 draws; changing scale to.5 immediately uses69). Actual camera/depth/color/UV dimensions are recorded.
4. **Transitions.** Amount, core, top, inland extent and city weight blend clear/drizzle/fog endpoints using the existing eased/native/server transition clock. No generated parameter or global exposure/fog multiplier was flattened.
5. **Cloud projection.** Layer altitude is world Y; subtract camera world Y before ray intersection. CPU mirror and actual shader agree on the same physical intersection for eyes800m apart along a ray. Ground-camera projection stays unchanged.
6. **Cloud minification.** Preserve the angular/tier LOD floor and add the actual projected pixel footprint outside the divergent horizon branch. The cirrus veil gets its own tile footprint. BASE numeric stripe variance .11219 becomes approximately0 at correct mip average .50735277 (R8 byte128 coverage), while magnified variance .19818(T3)/.19577(T1) remains. Eight continuous .1m camera steps at minification give mean delta0 in both profiles. Real C1 near-horizon footprint30.388texels selectsLOD4.92545 instead of4.04567.

[root-cause.json](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXb/root-cause.json) records causal chains, counterfactuals and exact semantic red assertions. [final-native-numeric.json](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXb/final-native-numeric.json) records native shader outputs, GL errors0, decoded numeric reload, context restore and five-profile census. Injected numeric arrays are explicitly separate from authored art.

## Fog observations and remaining datum error

Actual composer half-float pre/post samples are scene-linear, before final exposure/tone mapping. Exposure is C3=1.92556608, C4=4, C8=1.38121639 and is unchanged by this work. Independent40,000-sample midpoint quadrature uses the written density law, not production fogIntegral. Final maximum integral error is1.41822128e-06, factor error4.61690144e-07, linear RGB error0.000296635803; every sampled output is finite and alpha is preserved. [rays-reference.json](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXb/rays-reference.json)

XB4d_WEATHER.md:107 explicitly specifies four **linear** XD6 fog colours; line103 places this pass before final tone map/grade. The fog material remains toneMapped=false. Applying another sRGB decode would change the authored domain. The reference verifies linear compositing; it does not certify the later full-flag post/exposure look.

| PC ray | Length m | River tau | City tau | GPU factor | Linear R pre → post |
| --- | ---: | ---: | ---: | ---: | ---: |
| C3 near | 3.698 | 0.04370 | 0.00000 | 0.04276 | 0.13843 → 0.16248 |
| C3 mid | 9.267 | 0.10821 | 0.00000 | 0.10256 | 0.30957 → 0.34961 |
| C3 far | 190.213 | 2.52839 | 0.00000 | 0.92021 | 0.74854 → 0.70459 |
| C4 near | 3.698 | 0.19498 | 0.06525 | 0.22913 | 0.01495 → 0.08203 |
| C4 mid | 25.086 | 0.72836 | 0.45951 | 0.69513 | 0.02161 → 0.22046 |
| C4 far | 124.956 | 3.81019 | 2.22200 | 0.99760 | 0.13220 → 0.30713 |
| C8 near | 3.754 | 0.00000 | 0.00000 | 0.00000 | 0.06427 → 0.06427 |
| C8 mid | 7.401 | 0.00000 | 0.00000 | 0.00000 | 0.02786 → 0.02786 |
| C8 far | 7.326 | 0.00000 | 0.00000 | 0.00000 | 0.06247 → 0.06247 |

Decoded shore distances, local water height, fog density/colour, noise/light-grid contribution, linear RGB and actual depth/UV/camera dimensions are in the manifests and reference JSON. Native numerical probes also cover perspective/orthographic/high views, below/inside/above the layer and real139×83 depth targets at scales1/.67/.5. T1 actual Lambert vertex patch compiles/renders; T1 uses no depth pass.

**OPEN:** C3 far endpoint uses `terrain.waterLevelAt=1.1m` while `gfx4d_waterLevel=0m`. `js/terrain.js:412` defines TB_LEVEL1.1; line418 resolves the regional water surface. A spatial datum binding is required. No arbitrary global density reduction or generated-data change was substituted. This unresolved wrong datum is part of this job's NO-GO.

## Clouds and images

The pinned `content/gfx/textures.json` has no `XD6/cloud_*` mask rows. The production bridge supplies no cloud manifest: all nine states use the seeded procedural fallback, seed1 (distinct from game RNG seed314159). Requested/decoded authored UID is absent. Texture source is R8/UnsignedByte/NoColorSpace with9 array layers, complete mip chains and trilinear-min/linear-mag filtering. T3 uses1024px/11mips/2layers/8steps; T1 uses256px/9mips/1layer/0steps. Physical UV altitude/tile, layer indices, derivatives, LOD, weather, sun/night and cloud-light RGB are recorded per affected sky in [cloud-inventory.json](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXb/cloud-inventory.json). No profile downgrade, blur, flat gradient, cloud disable or replacement noise is in runtime code.

Capture pins are exact attached condition/date/hour/weather/wetness and eye/target coordinates. PC1280×720 DPR1 T3; phone390×844 DPR3 with explicit qaProfile=T1, internal585×1266, raw1170×2532. Twenty-five paired coordinates cover C1–C8 main/walk, PC C3/C4/C8 high, and clear-night C1/C2/C6 controls. There are37 raw ON frames per build and56 raw OFF frames per build. [capture-coverage.json](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXb/capture-coverage.json)

Only `world-base-valid-1`, `world-final-valid-1`, `world-off-base-valid-0`, `world-off-final-valid-0` are valid matrix inputs. Earlier attempts omitted CSS MIME, producing a mobile viewport feedback error, or used non-immediate weather forcing; they and their warning/failure records are retained and excluded. The corrected fixture validates viewport bounds before capture. These final images remain diagnostic because street/material warnings and strict visual-clock identity are unsettled.

Fourteen lossless same-coordinate crop pairs cover C1/C2/C3/C4/C6/C7/C8 on both devices, with source/file SHA256 and no resize/filter in [crops.json](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXb/crops.json). All raw paths and input pins are included there and in manifests. C1/C2/C7 speckles and C6 pink resolved fragments remain; C3/C4 washout remains. C8 measured fog-free region has identical pre/post linear RGB and retains materials; historical C8 washout was not reproduced as a height-fog defect on this pinned capture. Clear-night and normal-cloud controls are retained, not declared strict visual passes.

Focused ablations are in [ablations.json](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXb/ablations.json) and `world-final-ablation-1`: normal, no-bloom, no-clouds, no-direct-celestial, no-height-pass at the same12 PC/phone coordinates. These are diagnostic switches only. C1 fragments disappear with cloud suppression and remain with bloom/direct celestial suppression; the current numeric LOD correction does not repair the fallback's resolved morphology. C3 remains washed out with the height pass suppressed. No ablated frame is presented as a final full-flag pass. Authored-asset visual certification remains NOT RUN because the assets are absent; no fallback result is relabeled as authored.

## Temporal stability and OFF gate

Threshold fixed at **0.10 mean absolute RGB byte delta (0–255)**; no masks or tolerance adjustment. Regions: PC sky(0,0,1280,200), bloom/facades(0,200,1280,300); phone sky(0,0,1170,850), bloom/facades(0,850,1170,1350). All3 frame pairs per region are checked. Frames are at least100ms apart, day/hour frozen, providers native; full visual-clock identity remains unproved. All frame paths/timestamps/SHA256 are attached through [temporal.json](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXb/temporal.json).

| Coordinate | BASE max sky / bloom MAD | Final max sky / bloom MAD | Final minimum gap ms | Result |
| --- | ---: | ---: | ---: | --- |
| pc/C1/main/walk | 0.000000 / 0.023340 | 0.000000 / 0.023365 | 932 | PASS |
| pc/C2/main/walk | 0.000000 / 0.000000 | 0.000000 / 0.160405 | 977 | FAIL |
| pc/C6/main/walk | 0.000000 / 0.002046 | 0.012424 / 0.116145 | 894 | FAIL |
| phone/C1/main/walk | 3.740916 / 4.157683 | 0.000000 / 0.000000 | 860 | PASS |
| phone/C2/main/walk | 2.172746 / 2.716793 | 0.000000 / 0.000000 | 1003 | PASS |
| phone/C6/main/walk | 0.435422 / 0.048704 | 0.000000 / 0.000731 | 931 | PASS |

Final PC C2/C6 fail the stated threshold. BASE phone failures do not establish a product-only temporal red because native animations/control identity are incomplete. No threshold change or retry-until-green. The capture-gate command exits1. This is a failed acceptance gate, not a new repository-test waiver.

OFF: **9/25** BASE/final decoded RGBA images are pixel-identical; **40/50** A/A pairs are exact. Shader, CPU geometry and resource digests differ on both devices. PC final requests `/assets/audio/sfx/sfx-gust.ogg` additionally; phone has no additional request path. Source default-OFF guard and legacy density expression are preserved, but strict zero-pixel/resource/no-new-request proof is **FAIL**. A/A nondeterminism is not a waiver. Resource digest coverage is scene CPU geometry/texture buffers and linked GLSL; instance matrices/GPU-only texture texels are not separately hashed, another proof limit. [off-parity.json](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXb/off-parity.json)

## Five-profile allocation and timing

Counts are owned steady sky+fog allocations; no extra sky share. Unchanged shared group is `water_sky_hlod_cityx=.10` for T1–T3; T0 has no separate group share in existing SHARES and uses its existing total cap. Array is R8×9 layers; pair is RGBA8×1, both complete mip chains. T1+ extended shore adds512² RGBA8 single level=1,048,576bytes. Runtime texture count/disposal verified on native renderer. Decoded-array staging RT0 for current fallback; authored decoder footprint is not certified.

| Profile | Textures | Cloud px / mips | Texture bytes | Geometry bytes | Owned RT bytes | Calls / cap | Triangles / cap | Conservative texture cap MiB |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| T0 | 2 | 256 / 9 | 1,135,953 | 23,712 | 0 | 1 / 120 | 960 / 400000 | 16.00 |
| T1 | 3 | 256 / 9 | 2,184,529 | 23,712 | 0 | 1 / 18 | 960 / 100000 | 4.80 |
| T2M | 3 | 512 / 10 | 5,592,401 | 23,772 | 0 | 2 / 26 | 961 / 180000 | 9.60 |
| T2 | 3 | 1024 / 11 | 19,223,889 | 24,296 | 0 | 3 / 50 | 973 / 400000 | 25.60 |
| T3 | 3 | 1024 / 11 | 19,223,889 | 24,680 | 0 | 3 / 65 | 985 / 600000 | 38.40 |

Owned steady allocation fits. Existing environment bake/shared-group totals and render-side CPU allocation remain OPEN, as do other-owner street overruns recorded by GATEBPREV. Only GFX2FIX certifies whole-profile budgets; no inherited-overage waiver. [budgets.json](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXb/budgets.json)

Native90-frame advisory timing at final C8/main (PC high, phone walk;15:30 cloudy), real performance.now: PC p50/p95=48.80/61.20ms, full-composer CPU submission=21.90/25.20ms; phone=41.90/42.80ms, CPU=17.40/17.80ms. GPU timer extension exists but no resolved GPU timing was available (null). These are full application timings under shared-host load, not subsystem deltas or virtual-clock performance. [timing.json](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXb/timing.json)

## Tests and selector

`dl` is E-only seconds deadline wrapper: TERM to verified own descendants inside this worktree/E, KILL after5s if still needed, exit124. All long commands bounded. Selected browser tests are attempted headless as selected; no full suite.

```sh
BASE=3ffc31524afddd9e4c6c9794f22722c3879ac5a1
SELECTOR=/Users/macstudio/hp-world-work/macq/jobs/GFX2FIXb/incoming/inputs/box-attach/primer/test_select.mjs
dl 5400 node "$SELECTOR" --base "$BASE" --json --no-cache
dl 5400 node "$SELECTOR" --base "$BASE" --files-from E/impacted-tests-final.txt --run --no-cache --concurrency 1 --test-timeout 300000
```

SELECTOR_FULL_SKIPPED: fixture inventory reached58 tests (>40). Original graph in selector-final.json selected637 before FULL of1814; all637 were preserved in supported explicit manifest mode, which selected672/1814 (35-test safe superset). The requested minimum90-minute selector deadline supersedes the short sample deadlines. Shared-slot wait1200s is recorded and is never a NO-GO reason. No full run was performed.

Delivery planning includes all13 changed files, including this report. selector-delivery.json still selects637 before escalation; its explicit manifest is byte-identical to impacted-tests-final.txt (`cmp` exit0). No delivery-file regression selection was dropped.

Literal selector result:

```text
TEST_SELECT pass=876 fail=10 files=292 ms=1740390 skip=8
```

The literal summary above is from the **server suffix supplement**, not a fabricated672-file aggregate. The primary672-file attempt reached its5400s deadline after completing root/net, v2, pages and other groups and part of server; it has no final TEST_SELECT summary and exits124. The supplementary command below uses the same supported explicit mode and90-minute deadline, selects293 files (safe closure of232 server suffix entries), and records a base/env `TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs`. That skipped dependent had already been attempted in the primary run. Its slot was acquired immediately. [selector-coverage.json](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXb/selector-coverage.json) records the actual246-file server argument order, completed14-file prefix and inclusive232-file suffix. **The supplement was stopped under the hard180-minute job limit at test/nx101_revocation.test.js (ordinal113/232); 119 later server files remain NOT RUN. Its literal summary reports selected files, not completed files. All637 pre-escalation entries were preserved, but execution coverage is INCOMPLETE. See selector-interruption.json for exact unrun paths and verified own-process cleanup.**

```sh
HPW_MAC_GPU_SLOTS=1 dl 5400 node "$SELECTOR" --base "$BASE" --files-from E/impacted-tests-server-supplement.txt --run --no-cache --concurrency 1 --test-timeout 300000
```

[test-select-final.log](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXb/test-select-final.log), [test-select-server-supplement.log](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXb/test-select-server-supplement.log) and [selector-result.json](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXb/selector-result.json). Earlier487-file attempt timed out at5400s in the existing I1e `/proc` hang and is retained (`test-select.log`); it also contains superseded fixture assertions, not waived failures. Final own fixtures were corrected before final red/green. I1e retained a detached fixture after its BASE-reproduced `/proc` failure in both subsequent runs; only verified own descendants were terminated after its final aggregate test had emitted, with ancestry/cwd/signals in [own-fixture-cleanup.json](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXb/own-fixture-cleanup.json) and [own-fixture-cleanup-supplement.json](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXb/own-fixture-cleanup-supplement.json). I1e is not counted as a pass. Both timed-out primary logs have no remaining open writer at the evidence snapshot.

New test commands (exact expanded paths/exits in [red-green.json](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXb/red-green.json)):

```sh
HPW_MAC_GPU_SLOTS=1 dl 600 node --test --test-concurrency=1 tests/gfx_gfx2fixb_*.test.mjs
HPW_MAC_GPU_SLOTS=1 dl 600 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_gfx2fixb_*.test.mjs
```

On pristine E/base, overlay only the three new tests and five fixture files: each mode exits1 with **4 pass /8 semantic defect assertions red**, zero setup/import/skip/timeout reds. Both final modes exit0: **12/12 pass**, zero skips. GPU wait is native gpulock wait, not measured frame time. Each new test self-loads register as its first statement and dynamically imports repository modules thereafter. No old oracle/pin was edited.

Focused existing regressions (7 files,56/56, exit0):

```sh
dl 600 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_xb4d_fog.test.mjs tests/gfx_xb4d_contract.test.mjs tests/gfx_xb4a_clouds.test.mjs tests/gfx_xb4a_horizon.test.mjs tests/gfx_xb4a_static.test.mjs tests/gfx_xb4a_tod.test.mjs tests/gfx_xb4h_patches.test.mjs
```

The first focused run caught a newly introduced fog→sky import boundary violation. It was fixed by keeping weather transition easing local; final56/56 is green. This was our failure and was not labeled base/env. [focused-existing-final.log](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXb/focused-existing-final.log)

Required diagnostics: `dl 900 node tools/diag.mjs --port 53694 --quality full` and `lite`, each exit0 on our ephemeral local server; `dl 300 node tools/waterbfs.mjs` exit0 (5 routes); `dl 300 node tools/ci_brand_grep.mjs` exit0 (0 hits). [diagnostics.json](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXb/diagnostics.json), [waterbfs.log](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXb/waterbfs.log), [brand.log](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXb/brand.log). The generated water-debug image was moved out of the worktree to E.

BASE/env failures are replayed by exact test name and appropriate runner on pristine BASE, never alone a NO-GO cause: A10 geometry SHA, XB5bSL exact tape SHA, ridge geometry SHA and NX20 g5b strict floating snapshots match BASE; NX86 requires unavailable prctl; I1e `/proc` fails identically and holds a process; NX07/NX75 require a Linux supervisor; NX08/NX76 lack `/opt/box/game-shot.mjs`. Existing pages/build and GLB-parts assertions fail on the same44 build-plan refusals (43 source-text findings and missing sampler_budget.json); these replays use a real detached Git control at pinned BASE. Exact commands, exits and evidence are in [base-env-all.json](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXb/base-env-all.json). Any selector failure without a matching replay stays unclassified in the final ledger. No inherited test is rewritten or silently skipped.

The primary deadline interrupted server emote/erase files, separately classified as harness interruption. A plain BASE control of both complete files passes9/9 (exit0), and both are included in the server supplement; this is not labeled a base/env assertion failure or a passing primary run. [base-interrupted-server-control.log](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXb/base-interrupted-server-control.log)

## Incidental

None. No census/registry line or old test changed. Knowledge remains read-only. Activities/Board v1/fishing-kite code is untouched. No dependency from RGBUILD2 to this family was added.

## GFX2FIXb (2026-11-14)

Append-ready lesson: explicit sky textureLod must combine the original tier/angular floor with the projected pixel footprint, evaluated outside divergent horizon branches; world-layer altitude is relative to camera world Y at intersection. Integrate cubic height fog with a factored divided difference in float32, and subtract the actual scene FogExp2 optical depth, not an independently estimated base. Bind the current resolved depth viewport at draw time and use parallel origins for orthographic pixels. Numerical fixes cannot certify missing authored clouds, a wrong regional water datum, unsettled full-flag captures or a failed A/A OFF control. Keep native clocks for timing, retain failed frames, and separate diagnostic ablations from final certification.

## Rollback and family gates

Rollback this scoped commit with `git revert <implementationCommit>`; the commit SHA is recorded in E/part.json after commit. Keep gfx2 default OFF. No deployment/release action was taken. The attached evidence is local, with SHA256 references in part.json; docs and E report copies are byte-identical.

Outstanding own gates: resolved fallback speckle/pink morphology, C3/C4 visual legibility, regional water datum, full visual-clock temporal proof, exact OFF images/resources/requests and authored-asset pass. Outstanding family gates: settled street integration, post/exposure family fixes, full96-image full-flag matrix, shared/whole-profile budget certification and owner Gate B approval. No local result grants Gate B. Required Provides marker `GFX2FIXb_FIX: PASS` is deliberately not asserted because acceptance failed; E/self_review.md marks it FAIL.

STATUS: NO-GO: named visual defects, regional water datum, temporal stability and exact OFF parity remain unresolved; authored cloud certification and complete allocation proof are open.
