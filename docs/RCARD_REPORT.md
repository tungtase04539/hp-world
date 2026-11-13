# RCARD — RS5 ring keys to core cards

Pinned BASE/initial HEAD: 194f5a7b33163f27693f21fbf68795b3a9a66194. Branch: mac/RCARD. Native Apple Silicon, Node v24.22.2, arm64. No push, deployment, installation, download, paid API, game server or child agent. Evidence E: /Users/macstudio/hp-world-work/jobs-out/RCARD.

## Result

All 1,632 A+B checkpoints and 584 owned ring-A payload cells are measured. Verified 137,260 T3 FULL LOD1 patches with zero reconstruction-union mismatches. Retained LOD1 buildings: 972, including six roadside buildings with no card patches. Non-exact keys affect 359 buildings (36.934%); eight buildings (0.823%) change fallback group visibly today. Overflow: zero of 567 card chunks. The full mapping is deterministic; compact JSON is 31014 bytes.

Mapping union: 11109 keys = 4309 exact + 6503 nearest + 297 no-family. Checkpoint population: {"keys":5793,"exact":3908,"nearest":1588,"noFamily":297,"groupChanged":41}. Payload population: {"keys":11081,"exact":4301,"nearest":6483,"noFamily":297,"groupChanged":41}. Payload-only keys: 5316; checkpoint-only keys: 28. Payload/checkpoint key mismatch cells: 540/584. The union table is required; the old checkpoint key list alone is insufficient for these payloads. Every payload byte/hash still matches its pinned sector inventory. A separate audit checked 7,234 used payload layer metadata references with zero group mismatches (payload-metadata-audit.json).

## Inputs / SHA-256

| Input | SHA-256 |
|---|---|
| Whole card plan (raw gzip; matches binding RB1 row) | c06b998fcc0d09d6c1f47643dc38d7edecf1f61badd4e4df51f5c57ce49ada32 |
| Whole card plan (gunzipped) | af263f3a7d0ebe70d63dd008c71376c405ee1ba0d88bf1de7d574901521b5d0b |
| Key extrema raw gzip | 234ddff2d2b9df955467218df99a662065b18c64eae28ca2e755330c6b86c38f |
| Ordered [checkpoint filename, raw SHA] digest | be6f7ea68504e5ba65e2f13bc2a3f47f285e34aae246dc635d043a989adc07b5 |
| Verified payload inventory digest | 920f81774da62ed73c16d04e8e90eb757da2b8e5866e6182cb0499e7c63b052d |
| Core catalogue source | 24f4b3a75662ae972dee57ced1ff3d109c5732001e3aaad529bad3a04329c1aa |
| Full mapping raw gzip | a10613e8f85d83c3100e2871cbf544d9a95de696ea9adb5075b74383f90f9054 |
| Compact JSON | 3089abef5dbd9f8418a65f24cb38ad0b3654253cd6a7d466d61237e648217c68 |
| nw sector (146 owned cells) | b6bf6fe9fef2da02f6238fb0efbd493ac2c189c66879e99e92beaf07f3af8693 |
| ne sector (146 owned cells) | afdbcf4716680371f149bc190826c5a33201d4bd46518cc116952ea978b09abd |
| sw sector (146 owned cells) | 3384818831dfe33311506eb5fd669e3c58e68fa05f5c5996571853ce87ba452f |
| se sector (146 owned cells) | 44dca90fdaec272321bb69907feb1482fc6e49993c846b697c0e81cd850b3140 |

Scale S: /Users/macstudio/hp-world-work/jobs-out/RB1a/run/scale. RB1A_SCALE_DIR fingerprint from the base report: 770ffc9cd1a02bce2c40338ca01585ba5fc47e023db7f3f9f160f31799a4d469. Full per-file bytes/SHAs: inputs.json and run/ring_cards_full.json.gz. Attachment hashes: attachments.json. All 3,489 inventory files verified. Raw input payloads and PNGs are external only.

## Method / histograms

Exact key wins; otherwise same family is mandatory. Frozen weights: wall 8, bayKind 4, window 4, storey 2, closure 2, style 2, age 1. Shop window parses plugin/closure/awning/sign/card/crop/flip, with plugin 2, each other field 1, capped at 4. Tie-breaks: fallback-group mismatch, absolute log aspect ratio rounded to .001, sRGB D65 DeltaE76 rounded to .001, key string. Compare groups by JSON([wallClass,albedo,windowRects,tint]); IDs fallbackN are local namespaces.

Payload compactPlan removes per-record cardKeys and compactFaces removes patch.key. Recover from pinned variant seed/context, collision footprint, layout/heights and cardSurfaces. Match T3 FULL patch rectangle, metric width/height, normal/plane and source fallback group. Semantic keys are never guessed from local bank IDs.

Histogram keys use the union population; wall m² use checkpoints (payload-only keys have zero checkpoint area); building columns use actual ring-A LOD1 patch keys and include no-card buildings as unaffected. Same/different building counts are complementary. Unmapped keys are different with an explicit unmapped count, not a fabricated DeltaE. Full top-ten changed value pairs and DeltaE buckets are in docs/gfx/ring_cards.json.

| Field | Different keys | Wall m² | Affected LOD1 buildings |
|---|---:|---:|---:|
| family | 297 | 16371322.566 | 18 |
| style | 1855 | 17241101.343 | 71 |
| wall | 344 | 16511214.002 | 29 |
| window | 5853 | 18655030.220 | 238 |
| bayKind | 381 | 16590349.019 | 57 |
| storey | 342 | 16584735.229 | 131 |
| closure | 297 | 16371322.566 | 18 |
| age | 300 | 16375290.238 | 18 |
| wallClass | 332 | 16507246.329 | 26 |
| deltaE | 332 | 16507246.329 | 26 |
| windowRects | 303 | 16396986.123 | 18 |
| tint | 298 | 16371731.069 | 18 |
| wet | 332 | 16507246.329 | 26 |
| rough | 332 | 16507246.329 | 26 |
| insetScaleM | 297 | 16371322.566 | 18 |
| aspect | 11108 | 93337865.105 | 966 |

Per-cell non-exact affected LOD1 buildings p50/p95/max = 0/2/3, versus the plan's “~4”. Visible fallback-group changes p50/p95/max = 0/0/1. Every cell's key mapping and area shares are external in run/ring_cards_full.json.gz.

## Memory / K1(c)

Core catalogue: 108 sets, 4,989 layers, published:false; 10 fallback groups already resident (0.3125 MiB). No-family keys are 252 f10_suburban and 45 f11_estate keys; they occur on 18 retained ring-A LOD1 buildings. Preserve their fallback appearance: reuse identical core groups, otherwise share five residual groups globally. Extra = 5 × 64² × 4 × 2 = 163,840 B = 0.15625 MiB, both whole-ring and worst ring-A r315 window. Literal zero derived fallback residency is unsupported.

| Profile | RB1 whole bake MiB | RB1 current-radius selected-window max MiB | Borrowed extra whole MiB |
|---|---:|---:|---:|
| T3 | 1100.260071 | 611.153900 | 0.156250 |
| T2 | 1100.260071 | 555.242798 | 0.156250 |
| T2M | 276.136047 | 127.081329 | 0.156250 |
| T1 | 70.105042 | 29.199890 | 0.156250 |
| T0 | 70.105042 | 23.758972 | 0.156250 |

RB1 T3 r315 selected-window maximum: 507.126740 MiB, whole: 1100.260071 MiB. These are bake plans, not current live fallback residency. Current core/payload catalogues are unpublished; the pair comparison uses fallback pixels.

Enumerate windowPatterns(315) over owned ring-A keys. Geometry-worst window: 7 cells, 32 calls, 68217 tris, 24.034579 MiB geometry + face tables. Independent maxima: calls 34; tris 68217; geometry 24.034579 MiB; cards 0.156250 MiB. The conservative geometry-plus-card bound is 24.190829 MiB. This informs only offline K1(c); V0b supersedes it. K1(a)/(b)/(d) require V0a/V0b and are n/a. No owner approval or K1 decision is claimed.

## Six T3 pairs

FAIL: 5/6 native pairs. GPU: ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version).

1280×720, DPR 1, tier 3; eye 1.7 m, 45 m out from the most-changed building front midpoint, pitch +8° elevation, FOV 60. Include owned ring-A cells intersecting the camera 315 m disc. Original FULL geometry in both modes; card arrays via loadCardCatalog and createFacadeCardMaterial, runtime attribute names/packing; other chunks grey, flat ground, fixed lights, hour 15, wet 0, all retained LOD1 visible. Overflow chunks keep BEFORE in both (none measured).

| Pair | Cell | Selection | Calls B/A | Tris B/A | Changed share (>2 any channel) | Mean absolute RGB diff (byte) | BEFORE control changed pixels |
|---|---|---|---:|---:|---:|---:|---:|
| 1 | 4,5 | largest-visible-changed-area-1 | 13/13 | 29431/29431 | 6.527235% | 0.356204 | 0 |
| 2 | 5,-4 | FAIL: FACE_TABLE_LIMIT (306/279 > 256) | — | — | — | — | — |
| 3 | 4,-3 | largest-visible-changed-area-3 | 11/11 | 28356/28356 | 0.000000% | 0.000000 | 0 |
| 4 | 3,5 | median-nonzero-visible-area | 7/7 | 19130/19130 | 4.103733% | 0.847199 | 0 |
| 5 | -1,8 | lowest-nonzero-visible-area | 7/7 | 11328/11328 | 0.924371% | 0.186105 | 0 |
| 6 | -7,-3 | most-lod1-buildings | 11/11 | 29078/29078 | 0.000000% | 0.000000 | 0 |

Images: /Users/macstudio/hp-world-work/jobs-out/RCARD/shots/before_N.png, after_N.png, pairs.png (6×2). Per-image tier/GPU/calls/tris/card bytes, packed attributes and camera are in shots/shots.json. Card bytes describe logical mode residency including resident core; the harness holds both modes for comparison. Lifecycle: {"nodePrepStarted":"2026-11-13T11:58:57.690Z","nodePrepFinished":"2026-11-13T11:59:00.451Z","serverStarted":"2026-11-13T11:59:00.457Z","httpPreflightFinished":"2026-11-13T11:59:00.662Z","leaseRequested":"2026-11-13T11:59:00.662Z","leaseAcquired":"2026-11-13T11:59:38.589Z","browserOpened":"2026-11-13T11:59:39.011Z","browserClosed":"2026-11-13T11:59:44.248Z","leaseReleased":"2026-11-13T11:59:44.249Z","serverClosed":"2026-11-13T11:59:44.249Z"}.

Attempt 1: 600 s GPU lease timeout, no browser opened, server closed. Attempt 2: queued annotation snapshot superseded before any lease acquisition; only its verified owned process was stopped. Attempt 3 acquired a lease but its first HTTP page request was rejected by a trailing-slash path check; browser/lease/server closed cleanly. The root path is normalized and a Node HTTP preflight now precedes acquisition. Final capture uses the final full-map digest above. GPU claims require actual Apple Metal images. Attempt 4 rendered pair 1, then the unchanged factory rejected pair 2. The final run captured five valid pairs, recorded pair 2 as FACE_TABLE_LIMIT, wrote a 6×2 sheet with red crosses in the unrenderable column, and exited 1. No before_2.png/after_2.png is fabricated. Its five valid pairs have zero control differences and zero console errors; all use Apple Metal. The owner decides visual acceptability only after the required six-pair gate is complete.

## RS6a/b findings and proposal

Proposal: **no ring card bake**, no per-cell ring card catalogue residency; ring keys → core through {key,to}, with the explicit globally shared residual fallback exception above. Apply the table before the fallback loader's exact-only layerOf; catalog.coverage.nearest alone does not reach fallbackPixels.addresses. RS6a must retain/transfer patch keys or resolve semantic addresses before compaction. RS6b borrows core arrays once. Remap cardSets and every bank/layer together, and split or preserve BEFORE at >4 banks; never sample a fifth bank silently. No-family keys must preserve their own group and be counted; never invent a cross-family target. FULL source cell 5,-4, card chunk 1, faces 10/19 contain 306/279 flat-material rectangles, exceeding the factory cap 256; both are front-facing at the prescribed camera. Global census also finds faces 21/22 in cell 1,6 at 297 each (run/face_caps.json). Zero bank overflows do not establish material-table admissibility. RS6 must split or regenerate these faces losslessly under its own authorized scope before pair 2 can render. QA uses constant all-visible LOD1 fade 85 because independently built cells may reuse fadeIndex values.

Ring remains OFF (O0). No runtime, payload, flags, residency policy or budget changed. Gaps: ring B is checkpoint-level only; baked look is not shown because core is unpublished.

## A0–A6

| Gate | Exit / outcome | Evidence |
|---|---|---|
| A0 preconditions | 0; 15/15 REQUIRES, 1632 checkpoints, 3489/3489 inventory files | requires.json, inputs.json, precondition.log |
| A1 base census | git grep exit 1 (empty, expected) | census.txt |
| A2 first base red / final-base red | 1 / 1; first failure RS5 nearestCoreKey missing; no skips/SyntaxError | base-red.log, base-red-final.log |
| A2 final plain / preload | 0 / 0; 10 pass, 0 fail/skip each | final-unit.log, final-unit-preload.log |
| A3 primary / repeat | 0 / 0; byte-identical gzip/JSON/MD; 1632/584 cells; JSON ≤64 KiB | analysis.log, analysis2.log, determinism.json |
| A4 six pairs | 1; 5/6 native pairs; FACE_TABLE_LIMIT blocks pair 2 | shots.log, shots/shots.json |
| A5 named eight-file regression | 0; 69 pass, 0 fail/skip | regression/A5.log |
| A5 brand grep | 0; 0 new hits | regression/brand.log |
| A5 selector JSON | full=false, 59 files, 7 changed | selection.json |
| A5 selector run | 1; inherited/base-env failures listed below | regression/test_select.log |
| A6 write set / protected paths / Provides | PASS; exactly 7 allowed files, protected diff 0, runtime grep empty, no PNG/payload staged, all Provides match | scope.json |

TEST_SELECT pass=811 fail=18 files=59 ms=1822370 skip=10

Existing selected browser tests were run headless as selected. The full suite was never run; SELECTOR_FULL_SKIPPED is not applicable (full=false).

| Inherited group | Failures | Base/env explanation | Detached BASE evidence under regression/ |
|---|---:|---|---|
| FIX2FU watchdog | 3 | Linux /proc unavailable; owned fixture and hung test worker cleaned only after ancestry/cwd verification | base-watchdog.log |
| NX86 fixture supervisor | 4 | Linux supervisor/proc host contract | base-nx86.log |
| NXJc/NXJcc browser fixture | 2 | shared Apple GPU lease timeout; no browser opened | base-nxjc.log |
| I1e smoke child | 1 | Linux process discovery/cleanup unavailable | base-i1e.log |
| NX07 migration scope | 2 | NX75 Linux supervisor host contract | base-nx07.log |
| NX75 fixture lifetime | 4 | Linux /proc/prctl supervisor required | base-nx75.log |
| Pages release guards | 2 | existing release/build refusal; compare actual base log | base-pages.log |

Base dependency directories are read-only symlinks to the native checkout (base-env-links.json), no installs. Linux-only stuck watchdog/I1e fixtures were stopped only after verifying descent from this session's own shell and cwd within RCARD/E; exact PID/cwd/signal evidence is in regression/watchdog-cleanup.json and cleanup-current.json. No other job's process, port, temp directory or lease was changed. All 18 failed test names match detached BASE evidence (regression/inherited.json): 16 base/env and two preexisting source-context release refusals. These do not establish a new RCARD regression. The Pages test uses stub_wrangler and performs no account login or deployment. The detached BASE worktree was removed (base-remove.exit = 0).

Incidental: none. No edits outside WRITE_SET.

## RCARD (2026-11-13)

Compacted render payloads omit semantic patch keys and may differ from the older checkpoint key population. Preserve a verified key/address handoff before compaction, distinguish local fallback IDs from group identity, and count retained buildings with no card geometry. Unpublished fallback comparisons cannot approve future baked art. A shared residual cache is necessary when a family is absent from core.

K1_RCARD {"cardsMiBBorrowedT3r315":0.15625,"rb1CardsMiBT3Whole":1100.260071,"rb1CardsMiBT3WindowMax":507.12674,"r315Window":{"cells":7,"calls":32,"tris":68217,"geometryMiB":24.034579277038574},"k1a":null,"k1b":null,"k1d":null,"branch":"K1(c) not triggered by offline upper bound; V0b supersedes"}
K1 branch supported: only (c), not triggered by this offline ≤+60 MiB / ≤+150k tris r315 bound; V0b supersedes. (a)/(b)/(d) = V0a/V0b, n/a.
STATUS: NO-GO: pair 2 FULL faces contain 306/279 material rectangles > factory cap 256; only five of six required Apple Metal pairs captured
