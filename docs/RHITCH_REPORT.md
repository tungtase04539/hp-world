# RHITCH — V0a ring main-thread hitch

**STATUS: NO-GO.** The booted core card/lod2 shaders exceed the Metal fragment texture-unit limit. Four outer ring sample centres are clamped by the game teleport API. The measurements below are complete diagnostic observations; K1 remains invalid.

Apple M5 Ultra Metal, not phone, not laptop.

Pinned base and served HEAD: `194f5a7b33163f27693f21fbf68795b3a9a66194`. Branch: `mac/RHITCH`. Served dirty state: `true`; all served runtime bytes equal the pinned base. Changes are confined to the eight QA/test/report paths.

E = `/Users/macstudio/hp-world-work/jobs-out/RHITCH`. Final capture: `2026-11-13T11:21:20.345Z` → `2026-11-13T11:31:21.117Z`. GPU: `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`.

## Evidence and gates

| Gate | Result | Evidence |
|---|---|---|
| A0 | PASS: 17 contracts; manifest SHA; 30 payload SHAs | E/requires.json, E/inputs.json |
| A1 | PASS: first assertion red on pinned base; final new tests pass plain/preload with no skips | E/a1-base-final-red.log, E/a1-final.log, E/a1-final-preload.log |
| A2 | PASS: 40 ring/profile/variant comparisons; 2,544 arrays byte-identical | E/decode_parity.json, E/a2.log |
| A3 | FAIL: sampler-limit shader failures and clamped ring centres | E/a3-gates.json, E/a3.log, E/run/ring_hitch_full.json |
| A4 | PASS for delivered tests; selector failures reproduced on pinned base | E/a4-focused-delivered.log, E/a4-selector.log, E/base-*.log |
| A5 | PASS: eight allowed paths; runtime/KNOWLEDGE unchanged; no js import of RHITCH; Provides match | E/a5.json |

The final capture uses one gpulock acquisition, one browser and two sequential profile boots. The lease is released and the browser is closed. Both profiles began before T+95. Viewport is 1280×720 at DPR 1, golden boot plus qaTier/qaProfile, gfx2=1, cityx=1 and dynres=off. Start, landmark completion, kit readiness, CITYX idle, C8 walk, 5 s settle, journal mark and 10 s idle baseline precede measurements.

Coverage: 540 measured rows = 480 ring + 60 legacy replicas; 120 drive windows = 60 real legacy + 60 unpublished ring. Every row records tier/GPU/profile and passes the Metal check. All in-page ring buffer hashes equal A2. Every 1×1 render raises renderer.info.memory.geometries. 510 rows carry valid:false; 6 non-asset console errors are retained. There are 46 allowed asset diagnostic records, including duplicates; exact URLs/messages remain in the full JSON. No page exceptions occurred in the final run.

Each ring profile contains 10 cells × 2 native base64 variants × 2 schedules × 2 LODs × 3 reps = 240 rows. Native Uint8Array.fromBase64 is available in Chrome. Node A2 uses the specified injected Buffer decoder for that variant because this Node build lacks the API. The browser uses its native API.

The copies of packGeometry and packedMaterial match both the checkout runtime spans and the served base. Opaque roof UID feeds use the live core library and acquired profile pool. Card banks use the live core when reachable, otherwise one core preload before the journal mark. Missing ring bank IDs use recorded same-layout core substitutions; no ring atlas is loaded. Legacy replicas use the real unchanged worker and the live surface/custom-depth materials. Legacy worker time is labelled a worker round trip.

## Provenance

| Artifact | SHA-256 |
|---|---|
| Input manifest | `a68590c62f155776afbe6b84c62df0d72e717fc6a4d57511c4008d3d39b5fe0e` |
| Full capture | `95ccee8b84d20652674c7919ba5cdb69975e8e54fbe4649b6f67942c0dc9b33f` |
| Compact summary (53825 B; limit 65,536 B) | `931bad81b709cf0d51d551e0bdc5416ec17532304eebe145d3e6fbdd2fe2ca31` |
| A2 byte/hash oracle | `853cb2da9d9e20d9b33773e3c3eab1c4efcc18b03e7ef1d309b89d0955fc75c8` |
| Served js/cityx_worker.js | `1ee53f865def1f51fb62f44fdbe9a8153746e8836a66d1f08fbca5ac3d6731b8` |
| Served js/gfx/kits/runtime.js | `4c5db9b368cf24ee1c33f833d61b1f43d8bad4a3f100c1eda3154248cc22a8fd` |
| Served js/gfx/materials/facade_card.js | `add11ec6210ec1534198ebe9d680872566e3c59f9a76e8e2696ee5a70c93a26e` |
| Served lib/three.module.js | `9052042d676cb0fdc1ddfefe193053f34b7ac0513a616fdac4535d49987812ea` |
| Captured tool ring_hitch.mjs | `da253c3223b14b01ae9d52d7de27043c688a0d766e3aa77a3e54a01e1b105489` |
| Captured tool ring_hitch_page.js | `000491c1ecf1bcec318f17072435e72772fa002665ee6422ae164c14577f22ea` |
| Captured tool ring_hitch_worker.js | `4b11ab21a3373366319df5dbddf0ac95a36d1359104e48c36404fd1c132fb98e` |
| Captured tool ring_hitch_decode.js | `a4f62e994a2d3f1e3f02ce1d25cb52e3d8642be1653b093928ebf189c722467e` |
| Attached selector | `db096e3529f88c4f4648d8a33f431fbc4798327b79d18441263020d5b96d4d43` |

All 30 individual compressed payload hashes and byte counts remain in E/inputs.json and the full capture input inventory. Payloads were read from the retained RB1 files and were not regenerated or copied into the checkout.

## Idle baselines

| Profile | tier | 10 s rAF max ms | rAF p95 ms | intervals |
|---|---:|---:|---:|---:|
| T3 | 3 | 66.80 | 66.70 | 183 |
| T2 | 2 | 100.00 | 66.70 | 176 |

## Per-cell observations

All values are ms unless stated otherwise. Cohort values are medians of three reps; the worst variant/lod cohort is selected per metric. Parentheses retain observed maxima. Paced is excl./incl. compile with the observed incl. maximum in parentheses. Signed rAF Δ is rAF max minus the same-pose idle max. Legacy replicas use burst; their paced columns are n/a. Long-task/LoAF and rAF include the normal game and shared-host scheduling. Failed shader linkage prevents performance/admission conclusions from these timings. Full phase/slice data, LoAF, waits, program cache-key SHA-256 events and in-core flags are retained in the full JSON.

### T3 — 20 cells

| Cell / key / records | burst (max) | paced excl./incl. (max) | compile wait (max) | upload1x1 (max) | longtask (max) | rAF Δ | programs since Start | dominant / removableBy | worker from / native (or legacy RT) |
|---|---:|---:|---:|---:|---:|---:|---:|---|---:|
| ring_0 / -1,-23 / 1 | 11.30 (14.50) | 6.40/6.90 (7.70) | 0.00 (0.10) | 0.20 (0.30) | 51.00 (56.00) | 16.50 | 36 | material / RS6 | 6.80 / 6.55 |
| ring_1 / 10,-5 / 1 | 11.70 (15.60) | 6.90/7.40 (10.80) | 0.00 (0.20) | 0.50 (0.50) | 53.00 (61.00) | 33.10 | 72 | material / RS6 | 7.65 / 6.65 |
| ring_2 / -16,12 / 29 | 12.20 (14.90) | 7.20/7.70 (9.60) | 0.00 (0.10) | 0.30 (1.10) | 52.00 (53.00) | 16.50 | 108 | material / RS6 | 13.60 / 8.80 |
| ring_3 / 8,9 / 60 | 12.10 (14.40) | 9.30/9.80 (10.30) | 0.10 (0.10) | 0.60 (1.10) | 54.00 (57.00) | 16.60 | 144 | material / RS6 | 17.50 / 10.60 |
| ring_4 / -6,-16 / 110 | 12.80 (13.70) | 7.00/7.40 (7.70) | 0.00 (0.10) | 0.30 (0.40) | 50.00 (52.00) | 16.50 | 180 | material / RS6 | 25.55 / 11.40 |
| ring_5 / -10,5 / 232 | 11.40 (13.60) | 6.80/7.20 (9.60) | 0.10 (0.20) | 0.50 (0.80) | 55.00 (58.00) | 33.20 | 216 | material / RS6 | 39.60 / 15.10 |
| ring_6 / -19,3 / 295 | 12.40 (15.90) | 8.60/9.10 (11.00) | 0.00 (0.00) | 0.60 (0.80) | 58.00 (117.00) | 16.60 | 252 | material / RS6 | 54.15 / 18.85 |
| ring_7 / 9,-1 / 481 | 12.20 (12.40) | 7.20/7.60 (7.80) | 0.10 (0.20) | 0.40 (0.60) | 51.00 (55.00) | 16.50 | 288 | material / RS6 | 73.85 / 23.85 |
| ring_8 / -7,-3 / 1028 | 14.60 (16.40) | 7.40/7.80 (8.50) | 0.10 (0.10) | 0.70 (0.80) | 0.00 (61.00) | -0.00 | 325 | material / RS6 | 146.15 / 42.50 |
| ring_9 / 14,-15 / 1061 | 15.20 (18.30) | 7.30/7.80 (12.90) | 0.00 (0.10) | 0.70 (1.60) | 52.00 (59.00) | 16.50 | 361 | material / RS6 | 176.05 / 46.75 |
| legacy_0 / 2,1 / 1 | 4.10 (4.90) | n/a | 0.00 (0.10) | 0.10 (0.30) | 0.00 (0.00) | -33.50 | 369 | firstFrame / three-internal | 129.20 RT |
| legacy_1 / -4,6 / 168 | 3.70 (3.80) | n/a | 0.00 (0.00) | 0.30 (0.30) | 0.00 (0.00) | -33.50 | 380 | firstFrame / three-internal | 122.30 RT |
| legacy_2 / 2,4 / 361 | 4.00 (4.30) | n/a | 0.00 (0.00) | 0.30 (0.30) | 0.00 (0.00) | -33.50 | 389 | firstFrame / three-internal | 124.80 RT |
| legacy_3 / -2,6 / 468 | 3.90 (3.90) | n/a | 0.00 (0.10) | 0.30 (0.30) | 0.00 (0.00) | -33.40 | 400 | firstFrame / three-internal | 124.60 RT |
| legacy_4 / 5,-2 / 513 | 3.30 (3.70) | n/a | 0.00 (0.00) | 0.40 (0.40) | 0.00 (0.00) | -33.50 | 410 | firstFrame / three-internal | 143.30 RT |
| legacy_5 / -5,5 / 603 | 3.70 (3.80) | n/a | 0.00 (0.00) | 0.30 (0.30) | 0.00 (0.00) | -33.50 | 419 | firstFrame / three-internal | 129.20 RT |
| legacy_6 / 6,-1 / 652 | 3.60 (3.60) | n/a | 0.00 (0.10) | 0.30 (0.40) | 0.00 (0.00) | -33.40 | 428 | firstFrame / three-internal | 144.60 RT |
| legacy_7 / 5,0 / 720 | 3.10 (3.70) | n/a | 0.00 (0.00) | 0.30 (0.40) | 0.00 (0.00) | -33.50 | 434 | firstFrame / three-internal | 144.30 RT |
| legacy_8 / 5,6 / 836 | 3.60 (3.70) | n/a | 0.00 (0.10) | 0.30 (0.40) | 0.00 (0.00) | -33.50 | 443 | firstFrame / three-internal | 144.20 RT |
| legacy_9 / -1,4 / 1050 | 3.60 (3.80) | n/a | 0.00 (0.00) | 0.20 (0.30) | 0.00 (0.00) | -33.40 | 452 | firstFrame / three-internal | 152.60 RT |

### T2 — 20 cells

| Cell / key / records | burst (max) | paced excl./incl. (max) | compile wait (max) | upload1x1 (max) | longtask (max) | rAF Δ | programs since Start | dominant / removableBy | worker from / native (or legacy RT) |
|---|---:|---:|---:|---:|---:|---:|---:|---|---:|
| ring_0 / -1,-23 / 1 | 12.60 (17.00) | 7.20/7.70 (9.10) | 0.10 (0.20) | 0.50 (0.50) | 60.00 (60.00) | -16.60 | 36 | material / RS6 | 6.85 / 6.30 |
| ring_1 / 10,-5 / 1 | 10.00 (11.10) | 6.80/7.30 (7.60) | 0.10 (0.10) | 0.60 (0.60) | 54.00 (60.00) | -16.70 | 72 | material / RS6 | 7.40 / 10.60 |
| ring_2 / -16,12 / 29 | 10.90 (12.00) | 6.70/7.10 (9.80) | 0.00 (0.10) | 0.30 (0.50) | 52.00 (53.00) | -16.60 | 108 | material / RS6 | 16.05 / 8.95 |
| ring_3 / 8,9 / 60 | 10.20 (11.90) | 6.90/7.40 (7.50) | 0.10 (0.10) | 0.50 (0.50) | 0.00 (51.00) | -16.60 | 144 | material / RS6 | 16.95 / 10.30 |
| ring_4 / -6,-16 / 110 | 11.50 (13.70) | 9.40/9.90 (10.00) | 0.10 (0.10) | 0.40 (0.40) | 0.00 (52.00) | -16.70 | 180 | material / RS6 | 25.20 / 10.60 |
| ring_5 / -10,5 / 232 | 11.30 (16.00) | 6.90/7.40 (10.90) | 0.10 (0.20) | 0.50 (0.80) | 53.00 (58.00) | -16.60 | 216 | material / RS6 | 41.75 / 15.10 |
| ring_6 / -19,3 / 295 | 11.90 (12.80) | 6.10/6.50 (7.90) | 0.00 (0.10) | 0.60 (0.80) | 53.00 (96.00) | -16.60 | 252 | material / RS6 | 52.35 / 20.90 |
| ring_7 / 9,-1 / 481 | 12.10 (14.70) | 6.20/6.70 (10.10) | 0.00 (0.10) | 0.40 (0.40) | 52.00 (55.00) | -16.60 | 288 | material / RS6 | 80.95 / 24.70 |
| ring_8 / -7,-3 / 1028 | 12.90 (14.60) | 7.40/7.80 (7.90) | 0.00 (0.10) | 0.50 (0.60) | 0.00 (51.00) | -16.60 | 324 | material / RS6 | 147.35 / 38.90 |
| ring_9 / 14,-15 / 1061 | 12.40 (15.50) | 9.50/9.90 (10.30) | 0.10 (0.10) | 0.50 (0.60) | 0.00 (0.00) | -16.60 | 360 | material / RS6 | 167.15 / 44.35 |
| legacy_0 / 2,1 / 1 | 3.00 (3.70) | n/a | 0.00 (0.00) | 0.20 (0.30) | 0.00 (0.00) | -50.00 | 368 | firstFrame / three-internal | 203.90 RT |
| legacy_1 / -4,6 / 168 | 3.50 (3.70) | n/a | 0.00 (0.00) | 0.30 (0.30) | 0.00 (0.00) | -50.00 | 379 | firstFrame / three-internal | 193.80 RT |
| legacy_2 / 2,4 / 361 | 3.50 (3.50) | n/a | 0.00 (0.00) | 0.30 (0.50) | 0.00 (0.00) | -66.60 | 403 | firstFrame / three-internal | 118.20 RT |
| legacy_3 / -2,6 / 468 | 3.50 (3.70) | n/a | 0.00 (0.10) | 0.20 (0.20) | 0.00 (0.00) | -83.40 | 413 | firstFrame / three-internal | 122.90 RT |
| legacy_4 / 5,-2 / 513 | 3.10 (3.30) | n/a | 0.00 (0.10) | 0.30 (0.30) | 0.00 (0.00) | -66.70 | 423 | firstFrame / three-internal | 112.60 RT |
| legacy_5 / -5,5 / 603 | 3.50 (3.60) | n/a | 0.00 (0.00) | 0.30 (0.40) | 0.00 (0.00) | -66.60 | 432 | firstFrame / three-internal | 121.60 RT |
| legacy_6 / 6,-1 / 652 | 3.10 (3.30) | n/a | 0.00 (0.00) | 0.30 (0.30) | 0.00 (0.00) | -66.70 | 441 | firstFrame / three-internal | 114.70 RT |
| legacy_7 / 5,0 / 720 | 3.00 (3.20) | n/a | 0.00 (0.10) | 0.40 (0.40) | 0.00 (0.00) | -66.70 | 447 | firstFrame / three-internal | 129.00 RT |
| legacy_8 / 5,6 / 836 | 3.10 (3.30) | n/a | 0.00 (0.00) | 0.40 (0.40) | 0.00 (0.00) | -66.70 | 456 | firstFrame / three-internal | 141.40 RT |
| legacy_9 / -1,4 / 1050 | 3.30 (3.50) | n/a | 0.00 (0.00) | 0.30 (0.40) | 0.00 (0.00) | -66.70 | 465 | firstFrame / three-internal | 143.00 RT |

## Authoritative legacy drive

All 60 real legacy windows reached the requested cell centre, retired/reloaded the cell, observed cityx_<key> and then 30 frames within 20 s. The comparison limit is the p95 of the 30 per-drive rAF maxima for each profile ×1.15. Per-cell rows below also retain the median and maximum rAF maximum of their three repetitions.

| Profile / cell | status / reps | rAF max median (max) | per-cell p95 of maxima | ×1.15 | within-window rAF p95 median | longtask median |
|---|---|---:|---:|---:|---:|---:|
| T3 / legacy_0 | ok / 3; reloaded | 100.00 (166.60) | 166.60 | 191.59 | 66.60 | 83.00 |
| T3 / legacy_1 | ok / 3; reloaded | 50.10 (100.00) | 100.00 | 115.00 | 49.90 | 0.00 |
| T3 / legacy_2 | ok / 3; reloaded | 99.90 (133.50) | 133.50 | 153.52 | 50.00 | 56.00 |
| T3 / legacy_3 | ok / 3; reloaded | 83.40 (83.40) | 83.40 | 95.91 | 50.00 | 51.00 |
| T3 / legacy_4 | ok / 3; reloaded | 83.40 (133.40) | 133.40 | 153.41 | 33.40 | 0.00 |
| T3 / legacy_5 | ok / 3; reloaded | 100.10 (133.30) | 133.30 | 153.30 | 50.00 | 53.00 |
| T3 / legacy_6 | ok / 3; reloaded | 83.40 (83.40) | 83.40 | 95.91 | 33.50 | 0.00 |
| T3 / legacy_7 | ok / 3; reloaded | 83.30 (83.40) | 83.40 | 95.91 | 33.40 | 0.00 |
| T3 / legacy_8 | ok / 3; reloaded | 83.40 (116.70) | 116.70 | 134.20 | 50.00 | 51.00 |
| T3 / legacy_9 | ok / 3; reloaded | 100.00 (100.00) | 100.00 | 115.00 | 50.00 | 55.00 |
| T2 / legacy_0 | ok / 3; reloaded | 83.30 (83.30) | 83.30 | 95.80 | 66.70 | 0.00 |
| T2 / legacy_1 | ok / 3; reloaded | 100.00 (1216.60) | 1216.60 | 1399.09 | 66.70 | 0.00 |
| T2 / legacy_2 | ok / 3; reloaded | 66.70 (83.30) | 83.30 | 95.80 | 50.10 | 0.00 |
| T2 / legacy_3 | ok / 3; reloaded | 66.70 (83.40) | 83.40 | 95.91 | 50.00 | 0.00 |
| T2 / legacy_4 | ok / 3; reloaded | 66.70 (66.70) | 66.70 | 76.71 | 33.40 | 0.00 |
| T2 / legacy_5 | ok / 3; reloaded | 66.70 (66.70) | 66.70 | 76.71 | 50.00 | 0.00 |
| T2 / legacy_6 | ok / 3; reloaded | 50.00 (66.60) | 66.60 | 76.59 | 33.40 | 0.00 |
| T2 / legacy_7 | ok / 3; reloaded | 50.10 (50.10) | 50.10 | 57.62 | 33.40 | 0.00 |
| T2 / legacy_8 | ok / 3; reloaded | 50.10 (66.70) | 66.70 | 76.70 | 33.40 | 0.00 |
| T2 / legacy_9 | ok / 3; reloaded | 66.70 (83.30) | 83.30 | 95.79 | 50.00 | 0.00 |

T3 global legacy drive: 30 maxima; p95 = 133.50 ms; ×1.15 limit = 153.52 ms.

T2 global legacy drive: 30 maxima; p95 = 100.00 ms; ×1.15 limit = 115.00 ms.

## Gaps and retained failures

1. Core sampler gate: gfx_kit_l2_T3, gfx_kit_card_T3, gfx_kit_l2_T2 and gfx_kit_card_T2 report fragment texture image units exceeding MAX_TEXTURE_IMAGE_UNITS(16). The real kit runtime reports kit program is not runnable at runtime.js:312. Attempt 2 records this before any ring measurement, and all served source hashes equal the pinned base. The final capture retains per-program LINK_STATUS/location checks and valid:false flags. The legacy shaders themselves link.
2. The teleport API clamps four ring sample centres on both profiles. Each was requested three times and is explicitly flagged in final rows. Ring drive status is not-published for all 60 windows, but exact-centre drive is unavailable for those 24 windows. Requested/actual coordinates remain in the rows:

| Ring cell | requested x,z | actual x,z | centre error m |
|---|---|---|---:|
| ring_0 (-1,-23) | -225,-10125 | -225,-6769 | 3356.00 |
| ring_2 (-16,12) | -6975,5625 | -6869,5625 | 106.00 |
| ring_4 (-6,-16) | -2475,-6975 | -2475,-6769 | 206.00 |
| ring_6 (-19,3) | -8325,1575 | -6869,1575 | 1456.00 |

3. The binding WAVE2/RING_OPT_PLAN.md is absent at its named E-adjacent path. The supplied task text provided the V0a/K1 method and thresholds. No phone, laptop, D3D11, RFRAME or owner-approval result is claimed.
4. Shared-host work and the selected regressions overlapped the diagnostic capture. The idle baseline, timing distributions, original failed attempts and all errors retain this scheduling variation; shader/drive preconditions prevent a performance certificate.
5. Early attempts are retained: attempt1 exposed missing opaque roof handling; attempt2 stopped on the pre-existing core kit failure; attempt3 exposed the drive-observer scope bug (covered by a failing-first Node control); attempt4 completed T3 and exposed the T2 residency pool mapping (covered by another red/green Node control); attempt5 completed both profiles and exposed a permitted relative asset 404 classification. The final capture uses the delivered source fingerprints and explicit centre flags.

The tools and runtime sources remain within the stated ownership boundary. Ring remains OFF. No runtime flag, budget, registry, atlas, scanner or KNOWLEDGE edit was made.

## Regression evidence

`TEST_SELECT pass=811 fail=16 files=58 ms=1348655 skip=10`

Selection: pinned base, changed=8, selected=58/1691, full=false; E/selection-final.json confirms the same file set. The selector ran during tooling development and included 11 RHITCH tests; the final delivered 14-test file was subsequently rerun plain and with the preload, and the exact ten-file focused regression command was rerun on the delivered sources. The selected NXJc native origin Start browser test ran headless and passed (155421.61325 ms); NXJcc saving-focus passed. The full suite was not run.

| Existing failing file | Failures | Pinned-base reproduction / classification |
|---|---:|---|
| tests/fix2fu_watchdog.test.mjs | 3 | E/base-watchdog.log; ENOENT /proc; base/env |
| tests/nx86_mackit_negative_fixture.test.mjs | 4 | E/base-nx86.log; Python prctl symbol missing; base/env |
| tests/v2/i1e_activation.test.mjs | 1 | E/base-i1e.log; ENOENT /proc; base/env |
| tests/v2/nx07_migration_scope.test.mjs | 2 | E/base-v2-env.log; Linux-only supervisor; base/env |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | 4 | E/base-v2-env.log; Linux-only supervisor/startup; base/env |
| tests/pages/build_pages.test.mjs | 2 | E/base-pages.log; identical inherited release/source-text refusals; base/env per dispatch rule |

All 16 selected failures reproduce on the pinned base; E/base-env-parity.json records the 14 fixture cases and E/base-pages-parity.json records identical hashes of both complete release-failure messages. One additional detached-base-only NX07 negative-mutation test lacks the ignored @electric-sql/pglite dependency; that test passed in the selected working tree and is outside the 16 selected failures. These inherited selected failures do not determine this job’s NO-GO. The A3 shader and exact-centre failures do. The brand command succeeds with zero findings. E10 and NX225 pass unchanged without allowance rows. Incidental: none.

Failed Linux cleanup fixtures were stopped only after checking current ancestry to this job’s command owner and cwd inside this worktree or E/base. Exact PID/ancestry/cwd evidence is in E/watchdog-cleanup-audit.json and E/i1e-cleanup-audit.json. Two sleeping detached FIX2FU fixture children were already reparented to PID 1 when observed; no signal was sent because the required live ancestry check could not pass. No unrelated process was signalled. The detached base checkout was removed after reproductions.

## Commands and artifacts

Deadline wrapper: E/deadline.mjs; every long command has a finite timeout. A0 uses git show on the pinned base and SHA-256 verification. A1 runs node --test --test-concurrency=1 tests/gfx_rhitch.test.mjs plain and with --import ./tests/net/register.mjs. A2 is E/decode-parity.mjs.

```sh
dl 3600 node tools/qa/gfx/ring_hitch.mjs --inputs /Users/macstudio/hp-world-work/jobs-out/RB1/run/stream/stream-inputs.json --out "$OUT/run" --gpu metal --profiles T3,T2 --drive both
dl 1200 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_rhitch.test.mjs tests/gfx_rb1_table.test.mjs tests/rel1_worker_imports.test.mjs tests/e10_hermetic_census.test.mjs tests/nx225_hermetic_census.test.mjs tests/asset1_brand_grep.test.mjs tests/gfx_patch_audit.test.mjs tests/gfx_xb3_static.test.mjs tests/gfx_xb2c_runtime.test.mjs tests/cityx.test.mjs
dl 300 node tools/ci_brand_grep.mjs
dl 180 node /Users/macstudio/hp-world-work/macq/jobs/RHITCH/incoming/inputs/box-attach/primer/test_select.mjs --base 194f5a7b33163f27693f21fbf68795b3a9a66194 --json --no-cache
dl 2400 node /Users/macstudio/hp-world-work/macq/jobs/RHITCH/incoming/inputs/box-attach/primer/test_select.mjs --base 194f5a7b33163f27693f21fbf68795b3a9a66194 --run --no-cache
```

Method, phase-to-removableBy map and the exact RS9 D3D11 integration-checkout command are in docs/gfx/RING_HITCH.md. E/self_review.md audits TASK 1–6 and A0–A5. E/a3-gates.json independently checks coverage, hashes, source identity, GPU identity, uploads, drive behaviour, errors and cleanup.

## RHITCH (2026-11-13)

Measure post-transfer work separately from worker decode. A fast compileAsync promise is insufficient without checking program linkage. Preserve raw received-buffer hashes and distinguish compile initiation, await, upload, first live render and scheduler slices. Record requested and actual teleports because the game clamps outer coordinates. Keep K1 unavailable when the rendered program or drive precondition fails. This lesson is recorded here because KNOWLEDGE.md is read-only for RHITCH.

## K1 block

T3 Metal ring_9 = 14,-15, 1,061 records. Burst main median = 15.20 ms (observed max 18.30); paced maximum slice = 7.30 ms excluding compile / 7.80 ms including compile. Main dominant phase = material → RS6; slowest paced slice dominant = material → RS6.

Worker from/fromBase64 = 176.05/46.75 ms. rAF max − idle = 16.50 ms; longtask maximum median = 52.00 ms (observed max 59.00); programs created since post-Start mark = 361. Legacy real-drive rAF-max p95 = 133.50 ms; ×1.15 limit = 153.52 ms.

Shader validation prevents an a/b decision; the encoded branch is none with valid:false. Decisions c and d remain RFRAME.

K1_RHITCH {"branch":"none","c":"RFRAME","d":"RFRAME","cell":"ring_9","profile":"T3","burstMainMs":15.199999988079071,"pacedMaxSliceExclCompileMs":7.300000011920929,"pacedMaxSliceInclCompileMs":7.800000011920929,"dominant":{"phase":"material","ms":7.300000011920929,"removableBy":"RS6"},"pacedDominant":{"phase":"material","ms":7.300000011920929,"removableBy":"RS6"},"workerMs":{"from":176.0499999821186,"fromBase64":46.74999997019768,"legacy":null},"rafOverIdleMs":16.500000000021828,"longtaskMaxMs":52,"programsAfterStart":361,"valid":false,"legacyDriveRafP95Ms":133.5,"legacyLimitMs":153.52499999999998}
STATUS: NO-GO: core card/lod2 shaders exceed Metal texture-unit limit; four ring sample centres are clamped
