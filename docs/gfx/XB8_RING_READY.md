Schema: `hp.gfx.ring-ready/1`

Readiness: **NO-GO — upstream card baker cannot share/hand over the required Chromium session or accept a selected ring-key subset.** This is a blocker record, not whole-ring scale proof. Base: `962d4e2b8bc0cab158bdf1563744e7c87b3a1164`; run date: 2026-11-08. See `docs/XB8c1_REPORT.md`, `docs/gfx/xb8c1_ledger.json`, and external evidence `/work/evidence/xb8c1/`.

The required API pilot passed `buildCityxGfx({region:CITYX_REGION,rows:[row],buildGeometry:true})` for one existing fixture (real LOD1 T3/T1: 16 triangles each; LOD2: 10 triangles), and `planCards({inputs:[input]})` produced nine keys in two sets. These fixture numbers are not ring measurements.

The guarded call was:

```js
await bakeCards({
  out, families: [kitRaw.family], all: false,
  page: suppliedPage, inputs: [input], keys: [keys[0]], catalog, maxKeys: 1
});
```

`runBake` at `tools/qa/gfx/xb2b_probe.mjs:64` destructures only out/families/ktx2/all, drops the supplied page/inputs/key selection, reconstructs core inputs in `bakeSample:76`, and calls `withPage:83`. `withPage:29` unconditionally launches Chromium and `:30` closes it before returning. The guard rejected that launch: `XB8C1_BAKER_SESSION_NOT_REUSED: bakeCards attempted chromium.launch despite a supplied page; guard prevented an extra browser`. All five supplied-option getter counts were zero. No real browser started during this API pilot. This explicitly triggers task steps 1/5: stop and report the owner's missing API; do not repair it or substitute another baker.

Input verification passed: 21 attachment files; licensed CSV 91,889,960 bytes, SHA-256 `32fb2fbd593a86c1d8a3f146bc033448ea143fa0adb9a966e048061343ab8c11`, 437,119 bbox rows; both Overture source pins; 16 repo-resident R0 manifest files; all 7 required logical objects through `readRing`. The two optional buildings bundles were not required. R0 sectors: 1,632 total, A 532, B 1,100; CITYX is a 104-sector subset; WORLD in/partial/out is 1,251/65/316. These are existing R0 sector classifications, not reclassified exact footprint ownership. Three historical source pins have drifted on dispatch (gen_cityx, XB1 data, signature); exact old/new hashes are in the ledger. Input integrity passing does not certify current typing parity with R0b.

Complete-run coverage is **0 ring cells, 0 ring footprints typed/built, 0 worker threads, 0 timed bake keys, 0 synchronized environment frames, 0/10 legacy and 0/10 ring stream probes**. The selected E9 bundled-font raster regression later opened the only real Chromium session; that is not c1 game/bake/environment evidence. There is no checkpoint population, whole-ring card plan, delta-key count, measured cost distribution, storage measurement, or numerical R0 estimate delta. Only the CSV row count was streamed; no full-world geometry was sampled or extrapolated.

| Profile | Tier map | Share profile | Existing cell ceiling | Existing LOD1 radius (m) | Ring verdict |
| --- | ---: | --- | ---: | ---: | --- |
| T3 | 3 | T3 | 20 | 450 | FAIL: measurements missing |
| T2 | 2 | T2 | 12 | 400 | FAIL: measurements missing |
| T2M | 1 | T2M | 6 | 300 | FAIL: measurements missing |
| T1 | 1 | T1 | 6 | 250 | FAIL: measurements missing |
| T0 | 0 | T1 | 4 | 180 | FAIL: measurements missing |

All five ledger verdicts are `fits:false` for incomplete evidence. No numeric `RING_BUDGET` row is emitted: missing measurements cannot be converted to zero measured costs, Infinity, NaN, or a passing null. `residentCells`, remaining calls/triangles/MiB, stream-in p95 and worst-position `needCells` remain unmeasured. After the owner fixes the API, the intended derivation remains `env = SHARES[shareProfile][metric].water_sky_hlod_cityx * BUDGET[profile][metric]`, subtracting the p95 of synchronized per-frame water+sky+HLOD sums for calls/triangles; memory subtracts measured allocated environment MiB from `0.10*gpuMemMiB`. Admission is bounded by the existing cell ceiling and both measured cost ratios, with shared cards counted once; memory, stream-in ratio <=1.15, coverage and worst-position disc intersections must also pass. No budget, share or runtime radius was changed.

R0b's archived counts are comparison inputs only: A/B 150,502/200,749, eligible 145,076/195,599, with coreOwned 25,478 and outside 60,390. Their ownership rule uses centroid >1,750 m and supplied sectors; it must not be misreported as this task's exact <=10 km/core/band reconciliation. R0b tier totals and hashes are retained in the ledger and `preflight/r0_reference.json`. Current XB1 typing, assignment and geometry cost deltas for every tier remain NOT MEASURED.

XB1R is present on base. Its requested report-only family diagnostic is unavailable because the API gate stopped the run before per-cell typing; the table records missing data, not zero cells or an absent XB1R module. No family cap, predicate, thresholds or assignment policy were reimplemented.

| Ring | Cells >=60 buildings | Over cap | Waived | Not waived | Not-waived keys |
| --- | --- | --- | --- | --- | --- |
| A | Unmeasured | Unmeasured | Unmeasured | Unmeasured | Unmeasured |
| B | Unmeasured | Unmeasured | Unmeasured | Unmeasured | Unmeasured |

The existing catalogue has 4,989 keys / 108 sets and `published:false`; it uses token fallback. This is not the ring key count and is not a measured allocation. The fixture planner's allocated-chain estimates are retained separately in `preflight/api_pilot.json`; they do not establish full-library or resident-ring memory.

HOST upstream handoff: provide a documented `bakeCards` path that accepts caller-selected ring inputs/key tasks, enforces <=40 tasks, and either borrows the existing page/session without closing it or returns its live session for the environment and stream probes. The present supported full-core command is:

```sh
node tools/gfx/bake_kit_cards.mjs --bake --all --out /work/evidence/xb8c1/host-full-core-cards --ktx2 /work/evidence/x0e/ktx2
node tools/gfx/bake_kit_cards.mjs --plan --published --from-bake /work/evidence/xb8c1/host-full-core-cards/catalog.json --out /work/evidence/xb8c1/host-full-core-cards/cards_data.js
```

These are the exact existing core-only bake/verified projection commands, not a ring publication recipe. The current API cannot express a full ring input catalogue. An exact ring bake/publish runbook is blocked on that upstream contract and a complete ring plan. Full family textures belong to HOST after X0e ingestion. Timed keys=0 because the gate failed (not because delta=0); time/key and total-ring-key projection are unavailable. Do not infer them from nine fixture keys or 4,989 current core keys. No catalogue, asset, ASSETS_SHA or publication was edited.

The storage decision remains with R1 after measured total gzip growth: assets-storage above 100 MiB, otherwise content/. No measured storage total exists in this stopped run. If later measurements miss the budget, report measured deficits and consider shorter ring LOD1, more HLOD, or shares after XH0; these options are not applied here. Gate C/XH2 changes to budgets/shares/radii/kit data require a successful recomputation by `node tools/gfx/ring_budget.mjs --check`; that tool is absent in this blocked handoff, so the check cannot pass and c1 must reopen before XH3/R1. Real GPU and physical-phone XH3 timings remain HOST_REQUIRED; CPU timings cannot certify them.
