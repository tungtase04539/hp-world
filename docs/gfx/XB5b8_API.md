# XB5b8 street activation API

Candidate status is NO-GO; see `docs/XB5b8_REPORT.md`. The default street flag
remains unchanged. Full producer readiness needs the missing upstream XD3 decal
catalogue/art. The Node topology gate now measures every active cell, but
the topology CLI now exits 0 after page batching. Full-world planner slices still fail the 300 ms gate (XB5b8FFU).

`PASSES` contains the actual eight imported pass objects in numeric order:
poles (1), wires (2), facade (3), kerb (4), seating (5), parked (6), clutter (7),
and decals (8). It is frozen and checked against the frozen
`STREET_PASS_IDS=[1,2,3,4,5,6,7,8]`. `placeStreet(input, options)` runs all
producers on shared full-T3 state, then calls the decal finalizer, which invokes
`finishDressingPlan` and joins trimmed children to retained parents. Legacy item
and wire order/seq are restored from the dispatch boundary; new records use
stable IDs and profile subsets.

`placeStreet` accepts prepared `hp.street.input/1` data, raw input, or an adapter
with `preparedStreetInput` and `legacyInput`. The latter separates new surface
queries from the exact pass-1/2 callback stream. Options are `profile`,
`staticPlan` (an in-process earlier plan for scheduled refresh), `cells` (owned
300m cells with full canonical input retained), `stateOnly` (internal budget seam before finalization), `legacyOnly`,
`legacyState` (cached pass-1/2 state), and `onPass` timing observer.
`placeStreetAsync` uses the same generator/finalizer and accepts `yieldTask`;
large runtime inputs defer passes 3–8 until update and yield between passes
and every 16 facade bays. It reports `onSlice` and rejects a step exceeding `maxSliceMs` (default 300). This is an after-step assertion, not preemption: full-world producer/finalizer work still needs slicing or an exact worker adapter. A failed deferred plan replays legacy and is not retried every frame; explicit restore or changed facts may retry. A cell window must include relevant neighbouring
ownership; the current proof compares only two real cell windows with canonical
planning, not every world boundary. `staticPlan` uses weak ownership of full-T3
facade proposals, including those omitted by weak profiles. Mobile faces and
explicit holiday flags are reevaluated, while permanent facade choices remain
fixed.

`adaptInput(input, ctx)` retains legacy `SL` callbacks for passes 1/2 and calls
`prepareStreetInput`/`prepareParkedInput` for real footprints, frontage/bay data,
surfaceY, evidence and density. `buildStreetDressing` preserves `plan`, `meshes`,
`update`, `stats`, `frameStats`, `setVisible`, and `dispose`, and exposes `ready`,
`contextLost`, `restore`, coverage/binding methods and per-pass metrics. It
publishes only `__hp.gfx.street`, preserving sibling QA owners. GPU work is lazy
until the enabled path sees a renderer. Missing boot clock defers scheduled
pieces. `dayNight.t`, current weather and the existing tree date owner drive
hour/date/weather/event/lunar refresh while stationary. Explicit test injection
uses `streetFacts`, `streetVisualsFactory` and `streetVisualOptions`.

Unchanged facts keep the same plan and visual owner. Permanent facade IDs and
transforms remain stable across the tested refreshes. Changed plans retain the owner and replace only a changed static/timed
partition. Static sign eligibility uses the night uniform. `streetVisualParts`
and `combineStreetStats` are shared with the Node cost model; combined admission
retains original limits and unions visibility IDs. Actual geometry/material
identity and zero allocation through stationary day/night are tested. No WebGL restore, warm-program, whole-world
resource or GPU certificate is claimed by Node lifecycle tests.

Coverage maps successful replacement groups to category/3m-slot keys. It binds
legacy cull masks and collider records, restores only its own detached circles,
and leaves supports independently rejected by final legacy emission detached.
Failure/disposal/context loss clear coverage. `deferLegacy(category, side, slot, callback)` journals placement before array/occupancy/collider writes, waits for readiness, and replays uncovered or failed slots once. `onLegacyFlush` lets props emit appended rows through its existing factories. Cafés, carts, A-frames, market and terraces query this path; people remain independent. GS collider circles are merged into the real props obstacle grid after construction. People, market NPCs, cars, moving actors, hydrants, cabinets, lamps
and pools are outside the replacement map. Production sign ownership is used
only where upstream anchors supply explicit matching legacy IDs; an empty join
keeps the legacy sign.

`createShopSignAtlas` returns `setStreetCoverage(predicateOrNull)`. The default
null path allocates no additional coverage array, atlas or canvas. The predicate
uses actual generic sign IDs in the existing ready/visibility path; null restores
those IDs. It changes no catalogue/anchor/XB2/G8 data and never hides the atlas
mesh wholesale.

`checkStreetBudget({profiles, cells})` returns a Promise. Defaults cover all five
profiles and every 300m cell in real `WORLD_BOUNDS`, using `rbData`, `rbGrid`, the
compatible core plan and `prepareStreetInput`. Placement retains the legacy
default radius of 1,600m; cells outside that placement domain remain explicit
empty entries in the whole-world grid. It streams one active cell plan
per worker, at most three workers plus the coordinator. A requested subset
retains canonical callbacks/frontages/neighbour choices; omitted cells remain
explicit failures for whole-world admission. Reports use schema
`hp.street.budget/1` with requested/visited/empty cells, cap/cost/full-pipeline
rows, shadow rows, worst IDs, transformed clearance minima, and explicit
non-applicability reasons for golden/full-pipeline measurements.

```sh
node tools/gfx/street_budget.mjs --profile all --json
```

The gate checks instance caps, batch limits 13 kit + 2 bike + 1 decal,
`DRESSING_LIMITS` session-2/whole-street calls and submitted triangles, and
required `budget.js` calls/triangles/programs/textures/sample rows. T0 has null
street triangle shares and a whole-world 400,000 triangle ceiling. Missing,
nonfinite, omitted and duplicate batch measurements fail closed. The Node model uses actual kit/bike topology, sign atlas packing/face bounds,
and decal quad topology. T1 decals remain policy-disabled. It captures the
actual props pole/span planner using a read-only module load hook, with real
RB/terrain/market facts; no GPU/material readiness is forged. Correlated
full-world/golden rows are explicitly N/A for this topology gate. Real-world
private-occupancy boundary equivalence remains unproven; this is not a golden
camera or GPU certificate.

The optional `source` measurement seam and CLI `--fixture file.json` are for
small deterministic fixtures. Their output is labelled `fixture`, never a
real-world certificate. Fixtures exercise unchanged limits: actual 240 clutter
instances against limit 120 fail; limits are never multiplied.

XB5b8FFU lettering composition keeps each child atlas bounded to four pages, then submits up to 14 resident page textures in one draw. The same packing/batch functions drive Node topology costs. The fixed shader uses 14 fragment sampler units with no shadow/environment map on lettering. Aggregate resident resource admission still applies across children and both visual owners; no plan bytes, caps or budgets change.
