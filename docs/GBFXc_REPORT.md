# GBFXc — capture-to-capture determinism at gfx2=0

Date: 2026-11-11. Dispatch/root BASE: `2b95b43e276bc91caea6b6649618a326665b7870`. RNG candidate: `04587b42fa9f0a5cbf76419343f0f213c2d18163`. Evidence: `/work/evidence/gbfxc/`. Node v24.21.0; Chromium 156.0.8078.73; SwiftShader; supplied lite assets, full URLs use the unchanged box fallback. Environment/preflight: `preflight.json` (all 15 dispatch contracts pass; cgroup memory 6979321856 bytes; versions/free/df recorded). Updated: 2026-11-11T13:52:25.673274+00:00.

The source fix isolates procedural texture painters from shared Math.random interleaving, and isolates audio timer/default consumers. Strict RGBA, linked-GLSL and count rules stay unchanged. The result is PARTIAL: shared-stream painters are isolated, while C4 pixel ownership and a separate asynchronous sign-count history remain unresolved. Incomplete captures are not acceptance passes.

## Sources

The complete per-key classification is in `sources.md`, including all 17 divergent keys and every observed failing pixel bbox. Dispatch line numbers are used below. Observed capture causes and source-proven latent/default cases are distinguished.

| Key / pixel | Class | File:line | Fix / remaining ownership | Test | Evidence |
|---|---|---|---|---|---|
| speckle alpha/x/y (3 keys,1870 calls each) | VISUAL | world.js:353–354 | Explicit owned sampler at every internal caller | speckle + parent-prefix replay | base-T1-completed-comparison.json; base-red.tap; targeted.tap |
| Tile jitter/sidewalk selection | VISUAL, latent under atlas override | world.js:362,395 | Stable type-index seed 0x53570000+index | jitter + four real sidewalk callbacks | base-red.tap; targeted.tap |
| Facade dirt | VISUAL, latent under atlas override | world.js:418–419 | Caller seed 0x46435350 | fcSpeckle replay | same |
| Square colour/x/y (3 keys,240 calls each) | VISUAL | world.js:1327 | Painter seed 0x53515541 | Real square callback | same |
| Warehouse weathering | VISUAL, latent under atlas override | world.js:8061 | Painter seed 0x4b484f54 | Real warehouse callback | same |
| Eroded wall x/y/w/h (4 keys,26 calls each) | VISUAL | world.js:8105 | Painter seed 0x45524f44 | Real eroded-wall callback | same |
| Ferry gravel | VISUAL, latent under atlas override | world.js:8145–8147 | Painter seed 0x42494e48 | Real 700-patch callback; old dirt anchors retained | same; targeted.tap |
| S1 alpha/x/y (3 keys,1760 calls each) | VISUAL | world.js:16200 | Caller seed 0x53315350 | s1Speck replay | same |
| UUID (4 keys,61523/61497 calls each in T1) | NONVISUAL-SHIFTER | lib/three.core.js:2321–2324 | Vendor denied; downstream painters isolated | Runtime ordinal trace | base-audit/*/trace.json.gz |
| Greeting scheduling | NONVISUAL-SHIFTER, source-proven, unobserved in capture | npcs.js:246 | Private timer stream 0x4e504341; same delay distribution | Source review | candidate diff; sources.md |
| Audio fallback defaults | NONVISUAL-SHIFTER, source-proven, unobserved in capture | ambience_layers.js:71,147 | Private constructor defaults 0x414d424c/0x414d4253; explicit injections retained | Real-constructor replay: shared 5→0; injected 4→4 | nonvisual-proof.json |
| No-arg Date,8 calls/boot, equal ordinals | DATE, UI only | ui3/theme.js:24 | No proven canvas render-state path; unchanged | Trace/source review; main gameHour replaces pregame clock | raw traces; sources.md |
| T1 pano055/spawn/high/game3 differing bboxes | VISUAL inputs differ; exact draw owner not isolated | world painters above | Private streams applied; all three candidate T1 pairings are 24/24 exact | Strict RGBA comparison | base-T1-completed-comparison.json; crops/ |
| C4 (91,107),(88,105) | UNRESOLVED; paired draw/uniform/texture proof incomplete | Owner unresolved | Required bbox audit completed only boot1; boot2 entry timeout | Strict native pairs; incomplete bbox audit | c4-base-summary.json; c4-base-audit/ |
| C4 real_shop_signs_streamed count/history | VISUAL async-history mechanism; per-boot reset branch unobserved | gfx/golden_hook.js:32–36; shopsign_atlas.js:302 | Reset owner denied; no geometry/count-policy workaround | Real reset VM; native draw multiset delta | sign-reset-proof.json; c4-base-count-draw-diffs.json |

All 13 observed world keys have equal counts but different ordinals. UUID keys shift the shared prefix. Some real painters execute inside the unchanged cellsink override, so missing outer-recorder calls do not prove they are dormant. No ORDER tie and no identical-input RENDERER failure has been established; no renderOrder/polygonOffset change is made. Existing cleared-dirt and deterministic audio fixes were verified and retained.

## Baseline audit

Command: `timeout 4200s node tools/qa/gfx/xb10_rng_audit.mjs --profiles T1,T3 --boots 2 --out /work/evidence/gbfxc/base-audit` with NODE_OPTIONS=--max-old-space-size=2048. Native exit 124 at its supplied deadline. Native audit.json is untouched; `base-audit-recovered-comparisons.json` only reconstructs comparisons from actually saved observations.

| Profile | Boot1 views | Boot2 views | Divergent keys | Exact RGBA | Equal GLSL | Equal settled counts |
|---|---:|---:|---:|---:|---:|---:|
| T1 |24|24|17 (13 VISUAL+4 UUID)|20/24|24/24|24/24|
| T3 |24|2|Same 17 on retained prefix; aggregate counts incomplete|2/2 common;22 unmeasured|2/2 common|2/2 common|

T1 failures: pano_055_h000 124 pixels bbox(0,92,94,24); cam_spawn 1047 bbox(0,80,319,26); cam_high_center 68 bbox(300,72,20,40); game_3 114 bbox(162,88,25,28). Maximum channel delta 1 in each. No filtering/tolerance. T3 baseline is not presented as a completed 24-view pair. Counts per view/boot are in `base-settled-counts.json`; T3's parity snapshot is the final postpass 1 call/1 triangle, not the world-pass count.

Required C4 diagnostic: `timeout 2400s node tools/qa/gfx/xb10_rng_audit.mjs --profiles T3 --boots 2 --views C4night --out /work/evidence/gbfxc/c4-base-audit` exited 1. Boot1 retained 123 bbox draws/39 textures/106 geometries, observerErrors=[], settled=true; boot2 hit unchanged enterSolo's 900000 ms wait at 11:05:41 UTC. Both contexts/browser closed; no retry. The required parity/C1 preparation differs from native C4-only protocol, so diagnostic pixels do not replace native results. Array-leaf/depth/unuploaded-target read gaps and the absent paired capture prevent complete input-equality or exact pixel-owner attribution.

Baseline tool provenance: standard BASE audit ran committed `7a203f8`, preserved byte-for-byte in `base-audit-tool.mjs.gz`. It used one ordered init script invoking imported parity seeding, recorder, then program recorder. The final tool registers those same functions as separate init scripts, checks that the recorder is active, persists completed comparisons incrementally and compares exact ordinal arrays in addition to FNV. C4 diagnostic used the later tool while runtime was still dispatch. No earlier capture is replaced. Details: `baseline-tool-provenance.json`.

## C4 night strict repeats

Each capture uses `NODE_OPTIONS=--max-old-space-size=2048 timeout 900s node tools/qa/gfx/xb2ch_probe.mjs --tier 3 --atomic-camera --settled --stable-frames 6 --frames 8 --draw-samples --scenes C4 --conditions night --out /work/evidence/gbfxc/c4-{base|final}-r<i>`. All pairings use unchanged `xb2ch_compare.mjs identity A B OUT.json`, without the noise option. The native comparator also requires 16 views: its exit 1/completeness failure remains authoritative even if a single C4 row is exact. Row equality is reported separately.

| Stage/pair | Native exit | Strict RGBA | Diff pixels / max delta | Counts | Camera/environment |
|---|---:|---|---|---|---|
| base 1-2 | 1 | FAIL | 1 / 1 | FAIL | PASS/PASS |
| base 1-3 | 1 | FAIL | 2 / 10 | FAIL | PASS/PASS |
| base 2-3 | 1 | FAIL | 2 / 10 | FAIL | PASS/PASS |
| final 1-2 | 1 | FAIL | 1 / 5 | PASS | PASS/PASS |
| final 1-3 | 1 | FAIL | 1 / 5 | PASS | PASS/PASS |
| final 2-3 | 1 | PASS | 0 / 0 | PASS | PASS/PASS |

| Capture | Exit | Native pass | Stable call/triangle samples |
|---|---:|---|---|
| base r1 | 0 | PASS | 8 samples: 654 / 3089848 |
| base r2 | 0 | PASS | 8 samples: 654 / 3090040 |
| base r3 | 0 | PASS | 8 samples: 654 / 3090058 |
| final r1 | 0 | PASS | 8 samples: 654 / 3089848 |
| final r2 | 0 | PASS | 8 samples: 654 / 3089848 |
| final r3 | 0 | PASS | 8 samples: 654 / 3089848 |

Baseline pairs differ at (91,107), and for pairs involving r3 also at (88,105): 1-2 has one pixel/max delta 1; 1-3 and 2-3 have two pixels/max delta 10, bbox (88,105,4,3). Pixel (91,107) is [232,202,130,255] / [233,202,131,255] / [233,203,132,255]; (88,105) is [47,45,42,255] / [47,45,42,255] / [57,53,43,255]. Calls remain 654. The sole draw-description multiset difference is `real_shop_signs_streamed`, with 17/113/122 instances of six vertices. Two triangles per additional instance account for every baseline triangle delta. Six required signs are resident and pending=0 at capture. Real reset-function replay shows pending 0 vs 1 can preserve 17 vs 113 submitted slots after the same 17 low-slot installs; native captures do not log the reset boolean at apply. This proves a count/history mechanism, without proving the owner of either differing pixel. Evidence: `c4-base-count-draw-diffs.json`, `sign-reset-proof.json`, native pair JSON and `sources.md`.

Final C4 pixel (91,107): r1 [231, 199, 126, 255]; r2 [233, 202, 131, 255]; r3 [233, 202, 131, 255]. All three ordered draw-description hashes match, with 659 descriptions and 17 sign instances. Equal descriptions/counts do not establish equal uniforms/textures/GL state; the required paired bbox audit is incomplete. The pixel remains UNRESOLVED, without a RENDERER claim. Evidence: `c4-final-review.json`.

## B1 unchanged parity acceptance

Command: `HPW_QA_SOURCE_ONLY=1 NODE_OPTIONS=--max-old-space-size=2048 timeout 7500s node tools/qa/gfx/xb10_watchdog.mjs --mode parity --base . --final . --out /work/evidence/gbfxc/b1`. Started 11:07:17 UTC (T+122, before T+165). Both roots are the same frozen candidate `04587b4`; base/control/final below name independent boot roles. The unchanged watchdog has a 7,200,000 ms total limit inside the requested 7,500 s shell limit.

Every pairing requires 24 views. A fraction below gives exact observations / 24 required, not a reduced acceptance denominator. Linked-GLSL sets are compared separately from pixels.

| Profile / pair | Exact RGBA | Equal GLSL | Both settled | Observed views |
|---|---:|---:|---:|---:|
| T1 base/final | 24/24 | 24/24 | 24/24 | 24 |
| T1 control/final | 24/24 | 24/24 | 24/24 | 24 |
| T1 base/control | 24/24 | 24/24 | 24/24 | 24 |
| T3 base/final | 11/24 | 11/24 | 11/24 | 11 |
| T3 control/final | 11/24 | 11/24 | 11/24 | 11 |
| T3 base/control | 24/24 | 24/24 | 24/24 | 24 |

| Profile | Boot roles: base/control/final | Counts equal BASE audit | Required count observations |
|---|---|---:|---:|
| T1 | 24/24/24 | 72/72 observed | 72 |
| T3 | 24/24/11 | 59/59 observed | 72 |

Native exit: **124**. Flags: parity.pass=`false`; selfControl.pass=`false`; deterministicPass=`false`; nondeterministicViews=`[]`. Watchdog status=`timeout`, timedOut=`true`, reason=`total real-clock deadline`, survivors=`[]`. Native fatal=`"External watchdog timeout: total real-clock deadline"`.

Retained request failures: 164; error reasons are preserved in `b1-request-summary.json` and raw sessions (observed `net::ERR_ABORTED`, including active streaming). They are not filtered or relabelled as successful loads. Page/console/HTTP errors are retained separately.

T1 completes all three fresh boots, with 24/24 exact RGBA and equal GLSL in every pairing. All four formerly differing baseline T1 views are exact in all candidate pairings. T1 has 72/72 view/role count observations equal to BASE. Counts compare the identical `settle.atlasStream.snapshot.render` field; T3's measured field is the final postpass (one call/one triangle), not a world-pass geometry claim. T3 and native aggregate status are limited by the table above. Native outputs are retained unchanged; `b1-observed-review.json` supplements them with saved role metadata, including base/control pairs before a final role completes. Missing views and incomplete flags never count as PASS.

## Red/green, preservation and other checks

Audit tool and its initial four tests alone were committed as `7a203f8`. The recorder is installed after imported parity seeding, keeps count/firstOrdinal/FNV-1a/exact ordinal arrays and no-arg Date callsites, marks view-start ordinals, and hashes exact decoded RGBA and sorted eligible linked-GLSL sets. Fresh contexts are sequential in one Chromium. Existing probe/helper files are byte-identical.

`GBFXC_WORLD_SOURCE` defaults to production world.js. Base replay uses the file from `git show BASE:js/world.js`, whose SHA256 matches dispatch. All 12 real painter cases fail on unequal drawing-command hashes, not missing import/anchor. Candidate seeds use the prescribed uint32 dirt LCG (imul1664525+1013904223, >>>0, /4294967296), fixed painter constants or stable type index. Five prefixes:0,1,31,4500,24513. The 12 same-input fixture hashes additionally check preservation of all extracted commands: colour/alpha, rectangle dimensions/counts and loops. Old cleared-dirt callback/anchors remain unchanged. No density, LUT, geometry, renderOrder, polygonOffset or capture rule changes.

| Check | Exit | Result / evidence |
|---|---:|---|
| New tests on dispatch | 1 | tests=22, pass=8, fail=14, skipped=0, todo=0; base-red.tap |
| New tests on candidate | 0 | tests=22, pass=22, fail=0, skipped=0, todo=0; planned-painters.tap |
| Required targeted acceptance | 0 | tests=107, pass=107, fail=0, skipped=0, todo=0; targeted.tap |
| Native software diagnostic | 1 | diag.log |
| Native brand grep | 0 | brands.log |
| git diff --check | 0 | diff-check.log |
| Required selector | NOT COMPLETED | test-select.log |

Diagnostic command: unchanged `tools/diag.mjs --software --quality lite --port 18279`, `CHROME_PATH=/usr/bin/chromium`, 900 s cap. Evidence-only launch adapter adds container arguments, blocks service workers and uses 640×360; its server imports the existing box fallback. No diagnostic assertion or error is filtered. Dispatch lacks `audit/herokit_keep_v1.json` even as a Git blob (cat-file exit 128); actual diagnostic log/exit remains authoritative.

Selector failure-name comparison is incomplete; inherited/new status is UNKNOWN until matching BASE executions are retained. No out-of-scope source/test edit is made.

TEST_SELECT: INCOMPLETE; native totals unavailable. No native summary was emitted before the retained stopping point. Native group progress and failures below are diagnostic only.

Observed failing names without completed BASE classification:

- E10 every pinned Git, host or box input declares its environment contract (53.255912ms)
- E3b A: toàn bộ hero keep có số phận, không còn mất không giải thích (153.451061ms)
- XB2a static isolation: only admitted kit clients, pure workers, brands and allowlist (70.075795ms)

Changed-file scan (native JS scanner; native raw brand matcher for Markdown/JSON): new hits=0; raw per-file rows in `changed-brands.json`.

Stop-and-report: the T+280 deadline guard fired at 13:45:20 UTC and retained owned process identities in `deadline-stop.json`; all runs were stopped. No unfinished run is eligible for GO.

## Scope, self-review and follow-ons

World change: 70 added+removed RNG-source lines (limit 80); NPC 4 (limit 10); ambience 5 (limit 10); new sampler/tool/test and 1,144-byte fixture. KNOWLEDGE.md is EOF-append-only. No additional js file, denied QA/runtime/vendor/asset/generated/package/pin/budget/threshold file is edited. Exact bounds and protected hashes: scope-review.json. Mandatory GO1–6 and contract/provides checks: self_review.md; import/grep proof: provides.json.

| Changed file | Added / removed | Bound |
|---|---:|---|
| `KNOWLEDGE.md` | 6 / 0 | EOF append only |
| `docs/GBFXc_REPORT.md` | 154 / 0 | allowlisted new file |
| `js/ambience_layers.js` | 3 / 2 | 10 total |
| `js/npcs.js` | 3 / 1 | 10 total |
| `js/rng_local.js` | 8 / 0 | allowlisted new file |
| `js/world.js` | 38 / 32 | 80 total; RNG sources only |
| `tests/fixtures/gfx_gbfxc/command_hashes.json` | 14 / 0 | allowlisted new file |
| `tests/gfx_gbfxc_rng.test.mjs` | 129 / 0 | allowlisted new file |
| `tools/qa/gfx/xb10_rng_audit.mjs` | 222 / 0 | allowlisted new file |

The native diagnostic reached tier 1 on SwiftShader with zero gameplay/traffic invariant violations; its failure is the missing committed herokit keep input, confirmed absent in both BASE and HEAD (`diag-inherited-input.json`). Selector was terminated at T+280 while the root/net group was still running; no complete totals or named BASE replay exist (`selector-partial.json`). Its three observed failing names therefore remain UNKNOWN.

Unresolved ownership: C4 pixel attribution and async sign reset/history in denied js/gfx/golden_hook.js; incomplete T3 baseline pair and C4 two-boot diagnostic. Continue under the corresponding owner with strict measurements; no renderer claim without identical draw/uniform/texture inputs. Any linked-GLSL-only B1 failure belongs to the denied main/warmup program-history lane; preserve hashes and report PARTIAL.

Large raw JSON and source snapshots are preserved by lossless gzip; `evidence-compression.json` maps original paths to `.gz` files and hashes the uncompressed bytes. References above name the original logical files. Only failing-pixel crops are added beyond native probe screenshots.

software renderer evidence only; no GPU timing, colour or Gate B claim

STATUS: PARTIAL: C4 pixel (91,107) still differs; B1 timed out with 13 final T3 views unmeasured; incomplete source ownership; diagnostic fails on missing inherited herokit input; selector/name comparison incomplete at deadline
