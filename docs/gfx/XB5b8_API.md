# XB5b8 — activation API (BF follow-up)

`placeStreet(input, {profile, cells, sequence})` runs the actual eight pass objects.
`STREET_PASS_IDS` is frozen and checked against that registry. Pass 1/2 retain the
original callbacks, IDs, coordinates and wire stream. `streetSequence(fullT3Plan)`
returns canonical global ranks; shards accept this table or compute it once from
the full input. Missing ranks fail. Complete sides retain canonical choices; a
16 m reservation halo bounds producer work. Immutable legacy streams and trimmed
wire profiles are cached; `createStreetState`/`finishStreetState` reuse one state
across the five profiles.

`adaptInput(input, ctx)` uses `prepareStreetInput`, real frontages and `surfaceY`.
`buildStreetDressing` preserves `plan`, `meshes`, `ready`, `update`, `stats`,
`frameStats`, `setVisible` and `dispose`; `visualOwner` exposes lifecycle identity.
The visual import/readiness remain deferred to an injected renderer or enabled
runtime. Absent gfx2 / gfx2=0 allocates no new street rendering resources.

The owner separates static pass 1–3 / bins / bollards from scheduled pieces.
Content signatures retain unchanged leases and geometry across hour, weather and
date updates. Sign lighting uses the real night uniform. Combined costs, cell
batch limits and shared resource use are still checked. This retains static
resources; it does not certify full-world renderer readiness.

`createStreetCoverage()` owns category/side/3 m slot and generic sign IDs.
`beginLegacyPlacement({SL,ctx,makeGrid})` snapshots prospective slot coverage
before the original generators. Their occupancy, obstacle and collider writes
are private proposals, preserving deterministic actor/car decisions. Commit
skips covered live rows and reservations; shared claims keep surviving owners.
Fallback instance buffers retain the proposals. `registerLegacy` and `bindLegacy`
synchronize lists and masks; failure, context loss, plan withdrawal or disposal
restore exact rows/claims/colliders. Road stalls, non-table market variants,
people, hydrants and cars remain independent. The disabled branch keeps the
pinned legacy source and does not construct a transaction.

`createShopSignAtlas().setStreetCoverage(predicateOrNull)` still changes only
matched ready bits; null restores the original catalogue and buffers.

`checkStreetBudget({profiles, cells})` returns `hp.street.budget/2`. Four workers
cover every active 300 m cell in WORLD; all empty cells have explicit zero-cost
references. Each worker executes the original props prefix for legacy poles and
spans, with RB footprints, the core plan and terrain. It reuses one producer state
per cell for all profiles. Missing rows/timeouts fail closed. The Node model
combines `dressingCosts` with actual parked topology, authored sign atlas packing,
and the STREET_KIT RGBA decal quad topology. T0/T1 ground decals remain disabled.
Live decal art publication and glyph raster quality are outside this Node model.

All required atlas pages are counted even if they exceed the unchanged renderer
four-page maximum; excess is an explicit failure, never an omitted measurement.
The sweep records transformed awning cloth, pole feet and wire centreline minima
with IDs/points. Any clearance or budget violation returns exit 1. Submitted and
shadow triangles remain separate; T0 has no invented street triangle share.
Golden/full-world renderer rows are explicitly `not-applicable` with reasons in
real Node runs. Fixture ports still require their evidence so omissions fail.

CLI: `timeout 1200s node tools/gfx/street_budget.mjs --profile all --json`.
Fixture/host ports: `input`, `measure`, `worldSamples`, `expectedCells`,
`mutatePlan`, `bounds`, `deadlineMs`, `onProgress`; `--fixture` imports an explicit
`budgetFixture()` module. No port changes authored caps or converts an excess
into a pass. Actual atlas and T2M wire failures remain acceptance blockers.
