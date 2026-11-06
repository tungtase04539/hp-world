# FIX2 — deterministic dirt, sign lightboxes and strict XB10 parity

The supplied baseline is the one-commit snapshot `a9c910464123a679e1e0901a6c6e6a84456d8cf3`. Preconditions were checked by source content, without relying on old history, tags or refs. Work began 2026-11-06 16:18 UTC; the feature cutoff is 19:38 UTC. Evidence lives under `/work/evidence/fix2/`.

## Preconditions and Part A

P1–P4 passed: the original cleared-dirt callback has exactly five `Math.random()` sites; the three original sign calls match; the XB10 investigation/local RNG/bundle contract and exported `runProbe` exist; both existing daynight hooks match. Raw checks, original source hashes and saved sources are in `preconditions.json` and `source/base-*`.

Commit `65135fe` applies the documented seed15021 LCG verbatim inside the `hd_cleared_dirt` callback. Colours, 900 iterations, rectangle sizes, 256² logical canvas and 22×9 sampler remain unchanged. No global reseed. The unrelated 700-speckle pad is untouched.

The extraction test anchors the LAST matching `dirtTex = makeTex(256, 256,` before the unique mesh-name anchor and fails if either painter/closing anchor moves. Overlaid base: 0/2, with five different hashes after prefixes 0/1/31/4500/24513. Final: 2/2, five identical command streams (901 rectangles), hash `52ca928849580132c12319048242fb021a63938a8bd1643575422ab76127c7ad`. Logs: `tests/A-red-base.tap`, `tests/A-green-final.tap`.

## Part C implementation and Node proof

Commit `bc7a545` clones only the three target MeshLambert materials AFTER cell-atlas packing. It retains their exact map and UVs, paints a matching white-text/black-background emissive mask using the original text/font/size/inset, and sets emissive colour to text colour ×2 with initial intensity0. The existing `world.signMats` hook drives `glow * 0.35`; `js/daynight.js` is unchanged. No ATM daytime floor was used.

The three memoised helper definitions and keys remain byte-identical; every other call site keeps the original materials. `facadeMats` and house/landmark assignment are unchanged, avoiding any index/modulo shift. Source proofs are in `source/unchanged-parts.json`: facade assignment SHA256 `ad2395dea1f1ee073016c0cc956b4ea8ce54c6af5e326b1a892949e9a4038446`; unrelated pad SHA256 `ecb055ada2e3daa6c581d57dc8c1b399f5fea2e1dc58c8811b2b0b2ead7a18f4`. Emissive materials remain distinct through `freezeStatic`'s existing `isEmissive` path.

`tests/world_fix2_signs.test.mjs`: base 1/4, final 4/4. It verifies black background/white text and exact original layout, helper/key hashes, only three registrations after atlas packing, and 100 simulated three-sign reload/dispose cycles returning the registry from3 to0. A removed cell is not registered. The material dispose listener unregisters itself and disposes its mask. Browser FINAL registries remain3 before/after all views; BASE remains0. The Node lifecycle test is a simulated disposal test, not a claim that the retained static core cells were unloaded by streaming.

Two additional Node contrast-oracle tests pass: a white/black21:1 reference with 1px erosion of both classes, and exclusion of dark coloured foliage from the black background class. All eight new tests pass. On base with only the new tests overlaid, five intended new-behaviour assertions fail and three invariant/oracle assertions pass; see `tests/base-overlaid-new-tests.tap`, `tests/base-red-exit.json`, `tests/new-final.tap`.

## C2 box contrast gate

Command: `node tools/qa/sign_contrast_probe.mjs --out /work/evidence/fix2/contrast` (original BASE world source: `source/base-js-world.js`; `--base-world` can supply another saved source). Accepted run: 2026-11-06 17:18:40–18:11 UTC, Chromium156.0.8078.73, ONE browser, four sequential BASE/FINAL×T1/T3 contexts, all closed. The GPU string is `ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)`; logged `__hp.tier` is1/3 as requested. Supplied lite assets and full-to-lite fallback are not full-residency evidence.

All 24 cases use1280×720 DPR 1, seed314159, frozen Three Timer/Clock and golden visual phase60200, dry clear weather/wetness0, 12:00/21:00. Each case saves the complete postprocessed normal crop and an override of ONLY that sign to an unlit white-text/black-background mask. T3 mask classes are read from sceneRT BEFORE AO/bloom/tone mapping, normalized by `HP_UNLIT_K=1.18/exposure` and flippedY; its postprocessed mask is also saved. This avoids bloom turning the black classification background grey. Contrast always comes from the complete postprocessed normal image, using mean WCAG relative luminance and 1px erosion of BOTH marker classes. The same fixed chroma/white/black thresholds apply to BASE and FINAL. JSON records luminances, class sample counts, projected corners, pose, seed/clock, tier/GPU, errors and hashes.

| Sign | Tier | Hour | BASE | FINAL |
| --- | --- | --- | ---: | ---: |
| CÔNG TY VẬN TẢI BIỂN | T1 | 12:00 | 4.43916 | 4.43916 |
| CÔNG TY VẬN TẢI BIỂN | T1 | 21:00 | 3.33585 | 12.62448 |
| CÔNG TY VẬN TẢI BIỂN | T3 | 12:00 | 4.69382 | 4.69382 |
| CÔNG TY VẬN TẢI BIỂN | T3 | 21:00 | 3.53171 | 12.97188 |
| ATM | T1 | 12:00 | 3.51929 | 3.51929 |
| ATM | T1 | 21:00 | 2.69793 | 11.51988 |
| ATM | T3 | 12:00 | 3.59750 | 3.59750 |
| ATM | T3 | 21:00 | 1.84291 | 11.38265 |
| BỆNH VIỆN QUỐC TẾ | T1 | 12:00 | 3.43935 | 3.43935 |
| BỆNH VIỆN QUỐC TẾ | T1 | 21:00 | 1.73461 | 11.10167 |
| BỆNH VIỆN QUỐC TẾ | T3 | 12:00 | 3.79809 | 3.79809 |
| BỆNH VIỆN QUỐC TẾ | T3 | 21:00 | 1.85328 | 11.78168 |

The six FINAL night ratios all exceed 4.5:1. All six day crops are pixel-identical (0 differing pixels/max0), including ATM. Some unchanged day ratios on SwiftShader are below4.5:1; no daytime improvement or RTX colour acceptance is claimed. The prescribed C2 day gate is identity; the original host RTX measurements and remeasurement remain separate.

All cameras use fov60, eye/target at sign height and distance12m:

| Sign | Eye (x,y,z) | Target (x,y,z) |
| --- | --- | --- |
| Shipping | (-33.7,3.6,-851) | (-45.7,3.6,-851) |
| ATM | (488.161236,4,-280.972296) | (476.161236,4,-280.972296) |
| Hospital | (-94.499445,14.6,-657.958431) | (-90.204562,14.6,-646.753344) |

Shipping has a clear board; the hospital's central/right text has a clear line of sight while foliage occludes the left part. The non-gray foreground fraction within the eroded projected hospital board is36.59783%/34.36594% at T1 day/night and41.32488%/25.50362% at T3 day/night, identical BASE/FINAL. This is an approximate foliage coverage estimate (lighting affects neutral/coloured classification), backed by inspected normal/mask crops; it is not a segmentation ground truth. No foliage was moved or removed.

| Profile | Programs BASE → FINAL after all sign views | Delta | Registry FINAL before → after |
| --- | --- | ---: | --- |
| T1 | 110 → 110 | 0 | 3 → 3 |
| T3 | 223 → 223 | 0 | 3 → 3 |

T3 FINAL initially warms two Lambert emissive programs sooner at shipping; BASE reaches the same223 by the hospital view. There is no additional program after the complete matched traversal. Zero page errors, zero console errors and zero new errors in all four contexts. C2 `pass:true`; source SHA256 is bound to committed A+C and recorded in `pipeline.json`. Raw evidence: `contrast/summary.json`, crops, `contrast/table.md`, `contrast/crop-review.md` and `contrast-run.log`.

Development attempts are retained separately, never counted as acceptance: attempt1's `toneMapped:false` QA mask still received HP_UNLIT_K compensation; attempt2 hit the first ATM90s settle deadline; attempt3 completedT1 but T3 bloom corrupted mask classification; attempt4 was cancelled during boot to correct readback. The accepted complete run freezes Timer/Clock and retries the same unchanged settle criterion up to three90s attempts, retaining every attempt. No runtime sign intensity or contrast gate was altered during these QA corrections. A separate one-case T3 diagnostic is partial, not acceptance.

## Part B strict parity

One B1 invocation ran18:11:02–19:23:04UTC after the C2 browser closed, on clean committed A+C at `bc7a54522e5f0354bd67e87960ea42dc7748cfee`:

`node tools/qa/gfx/xb10_probe.mjs --mode parity --base . --final . --out /work/evidence/fix2/parity`

ONE Chromium156.0.8078.73, six sequential contexts, all 24 standard views at T1/T3, 320×180 DPR 1/MSAA0. All contexts/browser/servers closed. CLI exit 1, fatal:null. Both roots are the same complete candidate, a reproducibility control. Run count1, ordering, source hash and clean status are in `pipeline.json`.

| Profile | Exact base/final RGBA | Exact final/final RGBA | Exact base/control RGBA | Settled controls | Equal GLSL base/final; final/final |
| --- | --- | --- | --- | --- | --- |
| T1 | 24/24 | 24/24 | 24/24 | 24/24 | 24/24;24/24 |
| T3 | 24/24 | 24/24 | 24/24 | 24/24 | 0/24;0/24 |

`game_8` is RGBA-exact in ALL THREE pairings at BOTH tiers, maxDelta 0. The dirt fix passes its rendered image requirement. T3 `cam_spawn` also has0 different pixels in all three pairings, including the old Opera bbox{x:129,y:50,width:7,height:4}. The previous banner image discrepancy did not reproduce. Every corresponding cell-atlas page matches across all three boots and stays stable throughout its24views (T1 two pages, T3 seven). T3cellAtlas1hash is `8baee100c2471b48d3c4e2e2d70c8150f243a1b343e17472f35cd66e23929dfe` in all three boots. Full atlas tables are in `b2/final-analysis.json`, `analysis-summary.json`. This does not establish a cause for the earlier missing observations; no shared-RNG painter was changed without proof.

Strict `parity.pass=false`, `selfControl.pass=false`; `parity.deterministicPass=true` only under the unchanged supplementary semantics. All24 T3 views are `NONDETERMINISTIC-CONTROL`, with `baseVsFinalStatus:"FAIL"` despite0 RGBA differences. GLSL parity remains open for XB10b. Base/control GLSL sets are equal24/24, while FINAL is a strict superset: four extra source hashes at the first view; one depth layout later appears in all boots, leaving three extra at the final view (unique sets 222/222/225).

The raw linked-source differences identify two MeshDepth skin/morph layouts (`js/n1_character.js:49,119`) and the exact `uLeChanNight` Standard-material fragment from `js/lm/lechan_lights.js:99–111`. None is a Lambert lightbox program. `xb10_probe.mjs:305–313` observes ALL retained renderer programs, including startup history. `js/warmup.js:73,77,146–155,275–282,296–305` compiles batches until its1500 ms deadline and retains already-linked material owners; `js/assets.js:466–477` separately compiles arrivingGLBs. Optional LeChan/N1 abort/fallback paths differ between boots, while T3 consistently records the missing body 404. Settled frames do not canonicalize earlier compilation history.

An evidence-only Node experiment executes the actual extracted `warmupScene` with the SAME ten layouts and simulated compile costs 1/1600: complete/cache 10 versus timeout/cache 8, original1500 ms budget preserved. This proves the partial-cache mechanism. Native browser evidence lacks the exact startup compile owner/timestamp trace, so the precise delivery/deadline crossing remains unverified. `b2/program-diff.json`, `b2/final-analysis.json`, `b2/warmup-budget-experiment.mjs/.json` preserve the proof and its limits.

The append-only `## FIX2 (2026-11-06)` in `docs/gfx/XB10_QA.md` contains all source hashes, file/line evidence and an exact proposed QA-only exhaustive warmup/readiness patch for `js/warmup.js`+`js/main.js` (`git apply --check` passes). Those protected files are unchanged. The proposal is NOT applied or browser-tested; it still needs a fail-closed outer watchdog and a policy for orphaned programs from cancelledGLBcompiles. It is NOT a validated complete fix. No shader-set filtering/reset, threshold/verdict/budget change, B2 runtime patch, or second B1 run occurred. No new bbox draw audit was run because the old image/atlas differences did not reproduce and the feature cutoff had elapsed by the next available state check. The separate read-only audit scripts are retained but were not run.

All six parity sessions have0 page/console errors. Full-to-lite fallback, abortedGLBrequests and one `/assets/n2s/N1_body_male.glb`404per T3 boot are retained limitations. Large native JSON is preserved byte-exact as `parity/summary.json.gz` and `parity/parity/comparison.json.gz`; compression hashes/roundtrip proof are in `compression.json`. No GPU timing/colour or full-residency acceptance is claimed.

## Regression and scope audit

Requested integrated command:

```sh
node --import ./tests/net/register.mjs --test --test-concurrency=1 \
  tests/world_fix2_*.test.mjs tests/gfx_xb10a_*.test.mjs tests/e3b_polish.test.mjs \
  tests/a6_shopsign_atlas.test.mjs tests/wave7_herokit.test.mjs \
  tests/e3b_buildings.test.mjs tests/gfx_diet_hooks.test.mjs \
  tests/cityx.test.mjs tests/j4_water.test.mjs
```

Result 128/129, 1 inherited failure, 0 skip/cancel/TODO (`tests/regression-complete-final.tap`). The sole failing name, `E3b A: toàn bộ hero keep có số phận, không còn mất không giải thích`, fails identically on BASE because `audit/herokit_keep_v1.json` is absent; same-name base proof7/8 is in `tests/e3b-buildings-base.tap`. XB10-only suite52/52; all 8 new tests pass. Existing sign/world text-check suites were selected by grep: `a6_shopsign_atlas`, `wave7_herokit`, `e3b_buildings`, plus `gfx_diet_hooks`, `cityx`, `j4_water`; the complete hit list is `tests/world-source-grep.txt`. Existing test files are unchanged.

`node tools/waterbfs.mjs`: all five destinations reachable (`tests/waterbfs-final.txt`, saved debug PNG). Adapted diag uses the box adapter pattern of `tools/qa/g0b_boot_smoke.mjs:39–59`, with BASE/FINAL in the C2 T1 sessions. Both complete traffic/boat/NPC assertions and fail only with the identical missing-herokit problem (`contrast/diag-base.txt`, `contrast/diag-final.txt`). No unadapted Windows Chrome launcher was run.

`node tools/ci_brand_grep.mjs` is NOT zero-hit: both BASE and FINAL report the identical pre-existing `js/gfx/profile.js:4: iPhone` hit (1hit,77allowed,0stale). Base/final logs are byte-identical (`tests/brand-base.txt`, `tests/brand-final.txt`), and that file is outside the allowlist. This inherited check exception is disclosed; no new brand was introduced.

Final allowed paths: `js/world.js`, the three new `tests/world_fix2_*.test.mjs`, `tools/qa/sign_contrast_probe.mjs`, `docs/gfx/XB10_QA.md`, `KNOWLEDGE.md`, `docs/FIX2_REPORT.md` (eight paths). `world.js` adds 38/deletes 2 lines versus the supplied snapshot, within 80. `git diff --check` is clean; allowlist and preserved-source hashes are in `scope-audit.json`. All original bytes of XB10_QA and KNOWLEDGE remain as prefixes, with exactly one appended FIX2 section in each. Existing tests, daynight, Opera/cellsink/shopsign runtime, XB10probe/bundle and every protected file remain byte-identical. No dependency/asset/generateddata/symlink or configuration changes, installs, downloads, subagents, push or deployment. Activities/chess/fishing/kite source is unchanged. A and C are separate commits; Bdocuments the unresolved strict gate separately.

## Deviations and host-only checks

The QA classification-only mask is read before bloom at T3; normal contrast is always measured after all postprocessing. Hospital occlusion is an approximate colour-based coverage fraction. ATM day floor was omitted; day ratios are reported unchanged and are not presented as meeting 4.5 on CPU. Missing herokit fixture and the inherited brand hit are explicitly retained. The historical Opera/atlas image differences did not reproduce; T3 GLSL history differs instead. No complete browser-validated B2 fix is available, so strict parity is still open and no GO is claimed. No performance, RTX colour, full-residency, push or deployment acceptance is claimed from this box.

1. RTX 4060 under `tools/qa/gpulock.mjs`: night (21:00) and day crops of the three signs at TIER 1 and TIER 3 with the ASSET1-C6 served-response probe → night ≥ 4.5:1, day unchanged; eyeball for halo/bloom blow-out on T3.
2. `tools/diag.mjs` + `tools/waterbfs.mjs` + `tools/tour.mjs` images before push (CLAUDE.md).
3. (Backlog, not this job) E3bFFUFUFU real-GPU frame of the r90–110 sign fade at ~100 m from (690,−245), 21:00.

STATUS: NO-GO: strict T3 GLSL parity remains open; complete warmup/asset-history fix is not validated.
