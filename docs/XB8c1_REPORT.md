# XB8c1FF — ring regions, scale and measured budget

Date: 2026-11-08. Actual dispatch root: `2a36a789e735bcf52a2c7429f46a737fd09bcb3a` (message `base`), obtained with `git rev-list --max-parents=0 HEAD`. This snapshot has no `noibo` ref. The exact prior patch was applied with `git apply --3way /work/attach/XB8c1FF-in/1_XB8c1F_tools.patch` and committed as `0c9c5e5` (áp công cụ XB8c1F).

The run measured 1632/1632 cells (100.00%) and 331498/331498 eligible buildings. Geometry complete: true; whole-ring card plan complete: true; probe source pins current: true. All five literal RING_BUDGET rows remain closed (fits:false). This is an offline tooling/measurement handoff; no runtime consumer, radii, assets or content are shipped. The readiness document/token is withheld.

## Inputs, ownership and coverage

CSV: 91,889,960 bytes, SHA-256 `32fb2fbd593a86c1d8a3f146bc033448ea143fa0adb9a966e048061343ab8c11`. Source metadata SHA-256 `65cee6816c4ea0af150d39551a7f5caeff7818bf3e9464589a37bcf3eb97c7c9`. Attachment hashes and R0 logical source pins were verified. R0 ownership and XB1 family typing reconciliation: PASS, 0 differences, in `scale/r0-reconciliation.json`.

| Census | Count |
|---|---:|
| bbox CSV | 437119 |
| within 10 km | 362407 |
| outside 10 km | 74712 |
| core (<1.6 km) | 21602 |
| CSV core-owned band (<=1.75 km) | 3876 |
| annular CSV A | 150502 |
| annular CSV B | 186427 |
| CITYX subset of annular CSV (not added) | 50740 |
| invalid / exact duplicate / repeated UUID | 0 / 0 / 0 |
| OSM water / terrain water / sliver skipped | 273 / 6290 / 3602 |
| eligible annular CSV | 326764 |
| core RB band inserted once | 4734 |
| expected / measured generated records | 331498 / 331498 |

R0's A/B owner is the 450 m sector-centre owner, including the exact 6 km seam. Crossing polygons keep one centroid owner; core-owned CSV and RB band are not added twice. R0's whole-sector estimate includes 14322 B-fringe records outside 10 km; the raw outside-sector counter is 60390. Census counters describing subsets/filters are not additive columns.

Exactly three worker_threads (768 MiB heap ceilings) ran under a 2048 MiB main heap. Every cell reused b1/XB1 assignment and real XB2 LOD buffers; no sampled/extrapolated geometry is claimed. The run started 2026-11-08T05:41:22.811Z; final elapsed 157.90 min. Peak cgroup 4434.44 MiB, tmpfs 1626.41 MiB, partition spill 495.85 MiB. Resource failure: none; generation error: none. Workers joined before Chromium: true. Disposable partition scratch was released only after all 20 stream inputs were reconstructed and SHA checked; the independent checkpoint audit and raw compressed outputs remain. The resource monitor covers the browser/regression phases separately in resource-summary.json. Overall peak 6175.73 MiB; aggregate resource gate FAIL: the decompressed JSON audit was mistakenly overlapped with active T3, and a subsequent probe retry retained generation buffers; both crossed 5.25 GiB. The audit was immediately SIGTERM; the memory-heavy retry was stopped by closing only its page, then resumed from hash-verified payloads in a separate small process. Completed original bake inputs were explicitly released without closing its browser. The audit was rerun serially after browser work; resource-intervention.json and all 33 violation samples are retained. Geometry workers had already joined and their own resource check passed. No GPU performance conclusion is drawn from box timings. Atomic ledger: `/work/evidence/xb8c1ff/ledger.json`; SHA-pinned per-cell checkpoints and costs: `scale/checkpoints/*.json.gz`, `scale/cost-ledger.json.gz`. Resume skips cells only when input/tool/profile/row/context fingerprints match.

Measured main/LITE gzip total: 198.85 MiB; FULL sidecar total: 9.24 MiB; combined FULL download: 208.10 MiB. Largest combined cell: `14,-15`, 0.62 MiB. These are measured transient payload sizes; shipped ring content and asset growth are zero. Tooling/documentation Git growth is recorded separately in final-growth.json. Full costs, timing and memory remain compressed outside the repo. An independent audit re-read all 1,632 checkpoints, verified compressed SHA-256, input/tool/profile pins, complete source-to-output building counts and finite profile costs: exit 0, checkpoint-audit.json. The committed summary is 56106 bytes (limit 65,536).

## Card plan, measured bake and art

Whole-ring keys: 5793; delta from the pinned existing catalogue: 1885; compact extrema representatives: 36525. Whole-plan layer dimensions include every matching surface's extrema and allocations use array layer capacity, formats and mips. The shared library is counted once. Planner gate: FAIL (DESIGN: minimum card density exceeds resident budget; no lower resolution published). Current catalogue published: false; runtime fallback bytes and planned full allocations are kept separate.

One CPU Chromium session performed the upstream caller-owned-page bake, art preview, all profile environments and paired stream probes; session ownership/counts are in `session-state.json` and `session-clients.jsonl`. The initial ungated T3 probe is retained under scale/probe-first. Its verified bake was reused only after selected-key, upstream-source, per-PNG and KTX2 hash checks; environment measurements were rerun with new source pins after the harness gated background rendering. Timed delta sample: 40/1885, at most 40 deterministic keys. Bake pass: true; PNG deterministic: true; KTX2 deterministic: true; wall time 1597.83 s, 39.95 s/key. Linear projection = sample wallMs/cards × 5793 keys = 64.28 h for every key, or 20.92 h for the 1885 delta keys, on this CPU/encoder workload. This is a labelled bake-time projection, not an admission estimate or HOST/GPU claim. Token fallback is used when the ingested X0e texture manifest is absent; the full-texture bake remains HOST_REQUIRED.

Art sample status: true. Canonical facade card using the actual baked PNG maps and existing XB2 material; it is not whole-building appearance acceptance. Art review notes: Three images were inspected: beige/grey canonical stair facade visible near and far, same outline retained at distance; night darkens the wall/background and shows no lit window in this deterministic stair-card state. The flat token fallback is visible. These previews establish baked-map delivery only; full textures, facade detail and night artwork still require HOST art review.

- `/work/evidence/xb8c1ff/card_near_day.png`, SHA-256 `8c3dd55a47c3d828dac80aa0c78fc331856d6366417ba1d48d0dfc00a7174267`, hour 12, distance 6.14 m.
- `/work/evidence/xb8c1ff/card_far_day.png`, SHA-256 `7a5e1f8f2ce72980573b86d621b171c5aebd2dfb06655bb83cc442a41d5a58ac`, hour 12, distance 14.08 m.
- `/work/evidence/xb8c1ff/card_near_night.png`, SHA-256 `23eb3d092588a32a21aa44d0564a6da98649b1bcc774b2729365f1d62e11f28f`, hour 21, distance 6.14 m.

## Synchronized environment and paired stream

Each profile uses the actual GFX2 sky/light/weather/water/lod flags, C8 golden high camera, four compass views at 1.7 km and aerial. HLOD/CITYX queues must settle before four synchronized beginSplit frames per view. The QA harness suppresses renderer.render submissions between captures while game/stream queues continue updating; each measured frame enables actual rendering, including the normal nested subsystem renders. This changes no runtime file and measures no GPU/background frame time. Per-profile renderGate counters are retained. Budgets use p95 of each frame's SUM water + sky + HLOD; they never sum independently selected p95s. All counts include main+shadow for those subsystems. The diagnostic issue lists and page/request/console errors are retained per profile.

| Profile | Tier | Frames | Functional probe | In-page diag issues | Page errors | Console errors | HTTP errors | Aborted/failed requests |
|---|---:|---:|---|---:|---:|---:|---:|---:|
| T3 | 3 | 24 | PASS | 0 | 0 | 0 | 0 | 11 |
| T2 | 2 | 24 | PASS | 0 | 0 | 0 | 0 | 9 |
| T2M | 1 | 24 | PASS | 0 | 0 | 0 | 0 | 11 |
| T1 | 1 | 24 | FAIL | 0 | 0 | 1 | 0 | 9 |
| T0 | 0 | 24 | PASS | 0 | 0 | 0 | 0 | 7 |

T1 emitted a real fragment compile failure for fabric_mat: gfx4h_opaque redefinition. Its 24 synchronized frames and ten paired stream cells were still retained, but the functional gate is FAIL and overall probe completeness stays false. Runtime shader sources are unchanged from the immutable base; this is not a claimed baseline browser rerun. The aborted/failed-request column retains actual requestfailed events, mostly net::ERR_ABORTED during camera moves/navigation; zero HTTP errors is not a claim that every background asset request completed. Full request paths/errors are in probe.json.

All five aerial PNGs were inspected directly. They show the loaded city with HUD/coach overlay; T2M/T1 have conspicuous light core stippling and T0 dark stippling. These functional screenshots do not approve lower-tier appearance or full-asset parity. File hashes and observations are retained in environment-visual-review.json.

Renderer labels are recorded in `scale/probe/probe.json`; SwiftShader is CPU functional/composition evidence. 129 explicit missing-FULL-to-LITE substitutions are recorded and hashed; full-asset visual parity is not certified. Reachable geometry/uniform textures and scene environment are deduplicated by identity. Their allocation is a lower bound: inaccessible PMREM/depth render-target attachments are not certified. The ledger therefore requires allocationComplete:true before admitting cells and these rows remain false.

Ten legacy CITYX and ten real ring cells are deterministic equidistant ranks by positive building count (including min/max). Reconstructed ring payload SHA must equal the scale checkpoint. Pair order alternates in the same page/conditions. The measured CPU interval includes local HTTP gzip/JSON/b1 decode, browser typed-buffer/BufferGeometry/Mesh construction and Scene.add; GPU upload/material compile are excluded. The twenty probe payloads are temporary and removed after the probe; their hashes/selected keys and raw paired intervals remain in `stream-inputs.json`/`probe.json`. PC CPU values are not phone timings.

## RING_BUDGET derivation and deficits

TIERMAP={T3:3,T2:2,T2M:1,T1:1,T0:0}; T0 uses T1 share fractions with T0 totals. Calls/tris remaining = share water_sky_hlod_cityx × BUDGET total − measured synchronized environment p95. Remaining MiB = 10% gpuMemMiB − measured environment MiB. Per-cell values are ring-cell p95; shared cards are added once to resident geometry/face metadata. Admission is capped by cityxBudget and missing/stale/incomplete evidence admits zero cells. needCells sweeps the continuous disc/grid arrangement, including tangent edge/corner maxima. Stream passes only at <=1.15×paired legacy p95.

| Profile | Calls remaining | Triangles remaining | MiB remaining (upper bound) | Admitted/needed cells | Ring/legacy p95 ms | Planned shared card MiB | fits |
|---|---:|---:|---:|---:|---:|---:|---|
| T3 | 43.00 | -793637 | 17.55 | 0/12 | 1799.00 / 1176.70 | 1100.26 | false |
| T2 | 28.00 | -993637 | -33.61 | 0/9 | 1255.50 / 858.20 | 1100.26 | false |
| T2M | 11.00 | -269971 | -12.93 | 0/7 | 1905.40 / 757.50 | 276.14 | false |
| T1 | 3.00 | -349971 | -21.43 | 0/6 | 1129.30 / 854.70 | 70.11 | false |
| T0 | 4.00 | -247662 | -17.88 | 0/4 | 1150.40 / 948.40 | 70.11 | false |

| Profile | Cell p95 calls | Cell p95 triangles | Cell p95 geometry+face MiB | Env sum p95 calls | Env sum p95 triangles | Memory pass | Stream pass |
|---|---:|---:|---:|---:|---:|---|---|
| T3 | 5 | 8055 | 2.85 | 22 | 1393637 | false | false |
| T2 | 5 | 8055 | 2.85 | 22 | 1393637 | false | false |
| T2M | 4 | 7938 | 2.79 | 15 | 449971 | false | false |
| T1 | 4 | 7938 | 2.79 | 15 | 449971 | false | false |
| T0 | 1 | 7883 | 2.73 | 8 | 287662 | false | false |

- T3: cells deficit 12; memory fails; stream fails; environment allocation is a lower bound or unverified; incomplete whole-ring evidence.
- T2: cells deficit 9; memory fails; stream fails; environment allocation is a lower bound or unverified; incomplete whole-ring evidence.
- T2M: cells deficit 7; memory fails; stream fails; environment allocation is a lower bound or unverified; incomplete whole-ring evidence.
- T1: cells deficit 6; memory fails; stream fails; incomplete environment probe; environment allocation is a lower bound or unverified; incomplete whole-ring evidence.
- T0: cells deficit 4; memory fails; stream fails; environment allocation is a lower bound or unverified; incomplete whole-ring evidence.

Do not increase BUDGET/SHARES or silently reduce published card density. Options for the owning HOST/R1 lane: shorter ring LOD1 radius, larger HLOD coverage, or a reviewed share recalibration after XH0/XH2. Each requires fresh needCells/allocation/stream evidence. CPU results remain provisional until XH3; no readiness token is issued.

## Measured versus R0 estimates and family-cap diagnostic

sum of measured costs for all owned annular cells; R0 estimates include the outer fringes. Ratios compare measured annular geometry+face bytes to R0's estimates; textures/shared cards and compressed download bytes are separate.

| Ring | Profile | Measured/R0 triangles | Measured/R0 MiB | Triangle/byte ratio |
|---|---|---:|---:|---:|
| A | T3 | 1825526 / 25598462 | 629.82 / 645.46 | 0.07 / 0.98 |
| A | T2 | 1825526 / 19988976 | 629.82 / 640.19 | 0.09 / 0.98 |
| A | T2M | 1779438 / 14147189 | 620.76 / 635.50 | 0.13 / 0.98 |
| A | T1 | 1779438 / 14147189 | 620.76 / 635.50 | 0.13 / 0.98 |
| A | T0 | 1752473 / 10378137 | 599.28 / 630.77 | 0.17 / 0.95 |
| B | T3 | 2273463 / 43562129 | 806.76 / 1039.27 | 0.05 / 0.78 |
| B | T2 | 2273463 / 33887595 | 806.76 / 1028.99 | 0.07 / 0.78 |
| B | T2M | 2259867 / 23672507 | 800.37 / 1020.42 | 0.10 / 0.78 |
| B | T1 | 2259867 / 23672507 | 800.37 / 1020.42 | 0.10 / 0.78 |
| B | T0 | 2228033 / 17041837 | 777.20 / 1010.51 | 0.13 / 0.77 |

XB1R is present on base. Diagnostic only, using the owner cellMix/waiver functions without changing caps or assignment:

| Ring | Measured sectors | Dense cells >=60 | Over cap | Waived | Over cap, not waived |
|---|---:|---:|---:|---:|---:|
| A | 532 | 388 | 345 | 340 | 5 |
| B | 1100 | 619 | 526 | 0 | 526 |

Every not-waived key/top family/share/small share is retained as compact tuples in the <=64 KiB ledger; full unrounded rows remain in compressed per-cell evidence. W1/W2 rules and the owner waiver are unchanged.

## Validation, base comparison and scope

- Required selector: `PW_PATH=/work/evidence/xb8c1ff/shared_playwright.mjs XB8C1_CDP_ENDPOINT=http://127.0.0.1:9222 node /work/attach/primer/test_select.mjs --base "$(git rev-list --max-parents=0 HEAD)" --run`. TEST_SELECT pass=1472 fail=10 files=221 ms=1497569 skip=35. Exact log/exit: `test-select.log`, `test-select.exit`. The adapter borrows the one real Chromium over CDP and isolates client contexts; it does not mock page execution. Fixed CPU launch options differ from DOM clients' requested flags and both are logged.
- Three XB8c1 files: `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_xb8c1_*.test.mjs`; ℹ tests 13; ℹ pass 13; ℹ fail 0; ℹ cancelled 0; ℹ skipped 0. Exact final log/exit: `xb8c1-final-tests.log`, `xb8c1-final-tests.exit`. New tests fail on clean base due absent implementation (`new-tests-on-base.log`). No test reads a missing committed artifact.
- `node tools/gfx/ring_budget.mjs --check`: see `budget-final-check.json` / `budget-final-check.exit`; nonzero is the truthful incomplete/over-budget gate, not a passing acceptance. Literal rows reproduce the ledger; the original 4,762-byte budget prefix is unchanged (SHA-256 `8d66cddb6c54faa1eef59f1e1d2142c36dd75a846bcdaac2c86a566f5e7035ed`).
- `node tools/waterbfs.mjs`: exit 0, 5/5 (`waterbfs.log`). Full brand scan has two inherited runtime hits, reproduced on immutable base; changed/append-only sources and decompressed evidence scans are in `final-audit.json`. Do not call the whole brand gate green.
- Inherited E10 hermetic census and XB2a static isolation failures reproduce exactly on base/candidate (3 pass/2 fail, `inherited-comparison.json`). E10 lists eleven already ungated environment inputs; XB2a names `js/gfx/kits/cache.js`. Owner files/tests were not changed to hide them. Any additional final selector failure is listed in the final self-review.
- Final selector failure files: `tests/e10_hermetic_census.test.mjs`, `tests/gfx_xb2a_provides.test.mjs`, `tests/v2/g17b_cups_tab_dom.test.mjs`, `tests/v2/g9_phone.test.mjs`. G17b/G9 comparison on 2,490 Git-blob-verified base files versus candidate: identical failed test names and assertion/timeout causes; commands, raw logs and all case names are in selector-failure-review.json and dom-base/dom-candidate logs. The four G17b viewport cases expect pc-btn but receive the existing I1 phone-button class; the other failures are the missing cups-rewards selector, fleet title expectation and Fleet-ready timeout. Earlier extracted-base setup attempts omitted required content/UI/icon files; their import/HTTP failures were invalid comparisons and are preserved under setup-incomplete-* and dom-setup-missing-* evidence. The final manifest verifies every extracted input against the actual root Git blob. These existing owner UI/tests are unchanged. The full selector remains FAIL even when failures are reproduced on base.
- Attached COMMON.md, OWNER_BINDINGS.md and check_contracts.mjs were absent. Exact original REQUIRES/PROVIDES regex checks are recorded by `contracts-final.mjs` / `contracts-final.json`; the attached checker is not claimed to have run. All required source contracts passed; readiness PROVIDES is deliberately absent on NO-GO.
- `final-audit.mjs` verifies allowed paths, append-only budget/KNOWLEDGE prefixes, no symlinks/assets/dependency additions and no shipping. Protected runtime/content/R0 inputs are byte-identical to the real base. `git diff --stat 2a36a789e735bcf52a2c7429f46a737fd09bcb3a` and explicit protected-path diff are retained. No push.

## HOST continuation and review commands

Actual root base `2a36a789e735bcf52a2c7429f46a737fd09bcb3a` (base), no noibo ref in box.

Geometry is complete in this run. Reuse/resume only with matching fingerprints; no sample projection can open readiness:

```sh
node --max-old-space-size=2048 tools/gfx/ring_scale.mjs --csv /path/licensed/overture/ov_ring.csv --ring-data tools/data/ring --profiles T3,T2,T2M,T1,T0 --out /path/evidence/xb8c1ff/scale --scratch /path/scratch/scale --resume
node tools/gfx/ring_budget.mjs --write --evidence /path/evidence/xb8c1ff/scale
node tools/gfx/ring_budget.mjs --check
```

The box released partition scratch after all 20 probe payloads were rebuilt and SHA checked, to stay below the combined RAM/tmpfs ceiling. On HOST, recreate that disposable partition before the resume command if its rows/contexts are absent; keep the existing checkpoints and partition-fingerprint.json unchanged:

```js
import {partitionRing} from './tools/gfx/ring_scale.mjs';
await partitionRing({csv:'/path/licensed/overture/ov_ring.csv',
  ringData:'tools/data/ring',scaleDir:'/path/scratch/scale',
  out:'/path/evidence/xb8c1ff/scale'});
```

Scratch partition rows/contexts have their own input+tool fingerprint. Transferring only cell checkpoints is sufficient to retain expensive outputs, but the partition must be recreated from the exact CSV and matching tool sources before resume. Do not patch checkpoint fingerprints or copy a whole world into each worker. Bound main heap 2048 MiB, exactly 3 workers at 768 MiB ceilings. Join/release generation before browser.

The current full-ring planner memory gate fails. The command below is the exact upstream bake call to rerun only after the owner resolves that gate and X0e full-texture ingestion; it currently stops before baking. This job does not bypass that gate:

```js
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {loadKits} from './tools/gfx/xb1_lib/data.mjs';
import {planInput} from './tools/gfx/ring_lib/cell.mjs';
import {bakeCards} from './tools/gfx/bake_kit_cards.mjs';
import {withPage} from './tools/qa/gfx/xb2b_probe.mjs';
const scale='/path/evidence/xb8c1ff/scale';
const readGz=name=>JSON.parse(gunzipSync(fs.readFileSync(scale+'/'+name)));
const kits=loadKits();
const inputs=readGz('card-representatives.json.gz').map(r=>planInput(r.plan,r.row,kits));
const keys=readGz('card-plan.json.gz').sets.flatMap(s=>s.layers.map(l=>l.key));
const materials=JSON.parse(fs.readFileSync('content/gfx/materials.json'));
const result=await withPage({out:'/path/evidence/xb8c1ff/host-session',bake:true},async page=>{
  const full=await bakeCards({inputs,keys,maxKeys:keys.length,catalog:materials,all:true,
    page,out:'/path/evidence/xb8c1ff/full-cards',ktx2:'/path/ingested-x0e'});
  if(!full.pass)throw Error('full bake or encode verification failed');
  return full;
});
if(!result.pass)throw Error('full bake session or page/request verification failed');
```

Do not publish the above selected/explicit-input output: XB2bK deliberately marks it sample. The existing `--plan --published --from-bake` gate rejects sample catalogs. Ring publication needs an upstream reviewed full-ring publication API and complete `planCards({published:true,baked,...})` verification; do not clear sample or published flags by hand. Until that contract exists, retain planned allocation and procedural fallback separately. No catalogue/assets/ASSETS_SHA edits are authorized by XB8c1. Full runtime ingestion/publication belongs to R1/X0e owners after Gate C, artwork review and all budgets fit.

The measured sample uses token materials if the ingested X0e manifest is absent. Its seconds/key measures this CPU/encoder workload, not full art or GPU speed. Projected host bake duration = measured wallMs/sampleCards * wholePlanKeys; explicitly label the projection and repeat on HOST. Planned allocated bytes come from layer dimensions/capacity/mips/formats, never gzip or KTX2 file lengths. Proposed storage threshold: >100 MiB gzip total => assets-storage, otherwise content/; R1 owns the final decision. The measured full geometry payload is 218,204,357 bytes gzip (208.10 MiB) before any future full-texture card publication, already above that proposed threshold. No data shipped here.

Real GPU checks (one GPU lock at a time; serve the approved private build on 127.0.0.1:8177):

```sh
node tools/qa/gpulock.mjs run --gpu dgpu -- node tools/diag.mjs --port 8177 --quality full
node tools/qa/gpulock.mjs run --gpu dgpu -- node tools/tour.mjs --port 8177 --quality full --out /path/evidence/xb8c1ff/host-tour-full
node tools/qa/gpulock.mjs run --gpu igpu -- node tools/diag.mjs --port 8177 --quality lite
node tools/qa/gpulock.mjs run --gpu igpu -- node tools/tour.mjs --port 8177 --quality lite --out /path/evidence/xb8c1ff/host-tour-lite
```

HOST_REQUIRED: full-assets parity, true GPU allocation including private PMREM/depth attachments, real GPU/phone XH3 timings (no PC-to-phone transfer), physical phone soak, Gate C/XH2 share/radius/kit-data recalibration, complete full-card artwork/texture ingestion/bake and owner-reviewed publish API, R1 content/storage decision. Any source/BUDGET/SHARES/radii/LOD change requires rerunning `ring_budget --check`; a failure reopens c1.


Full final item-by-item self-review: `/work/evidence/xb8c1ff/self_review.md` and original requested `/work/evidence/xb8c1/self_review.md`.

STATUS: NO-GO: incomplete environment allocation and measured profile deficits; resource, T1 shader and regression gates remain open
