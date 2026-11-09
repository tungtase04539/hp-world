# XB5b8 — activation API (candidate, not accepted)

`placeStreet(input, {profile, cells})` registers the actual eight pass objects.
`STREET_PASS_IDS` is frozen and checked against that registry. Shared dressing state and
finalizers own session 2; the private adapter association retains dispatch pass 1/2
callbacks and the original item/wire order. `cells` selects owned results while retaining
complete sides and a neighbouring cell ring. A subset has local sequence ranks; full
byte equality of sharded sequence fields is not certified.

`adaptInput(input, ctx)` consumes the shipped `prepareStreetInput` ABI. `surfaceY`
is used for new ground dressing; dispatch pole/wire callbacks keep their original
height policy. `buildStreetDressing` returns `plan`, `meshes`, `ready`, `update`,
`stats`, `frameStats`, `setVisible` and `dispose`. `frameStats` adds pass IDs/counts,
readiness, failure and refresh count. Renderer readiness and the visual module import are deferred until injection
or enabled-path `__hp.renderer`; QA publishes only `__hp.gfx.street`. The exact OFF
boot hook and import are tested with resource constructors counted; both absent
flag and `gfx2=0` allocate zero new street resources. This is not an OFF pixel gate.

The clock is real `dayNight.t`; date comes from `world.trees.getDate()` or an explicit
port; wet/dry and weather state come from the rendered weather. The adapter checks
facts while stationary and replans on relevant changes. It does not sample random time.
Static placement IDs are stable, but the current visual factory is rebuilt on an
actual plan change: static-resource retention across timed changes remains open.

`createStreetCoverage()` holds successful category/side/3m-slot ownership and generic
legacy sign IDs. Readiness failure, context loss and disposal clear coverage.
`registerLegacy(entries)` retains original lists and matching collider references;
`bindLegacy(mesh, rows)` adds a reversible instance mask. A disabled collider uses
the existing detached-coordinate convention and restores its exact coordinates.
Only actual table variants join stall coverage; baskets, sacks, ground heaps, people
and road stalls remain legacy. This adapter still generates legacy placements and
occupancy before readiness, so it does not satisfy the placement-prevention clause.

`createShopSignAtlas(...)` adds `setStreetCoverage(predicateOrNull)`. The predicate
receives the catalogue ID and existing sign descriptor. It changes existing ready
bits only; null is the original path and repeated null is a no-op. Exceptions clear
coverage. Catalogue/anchors/pixels/textures are not replaced.

`checkStreetBudget({profiles, cells})` returns a Promise for `hp.street.budget/1`.
Defaults cover all five profiles and every 300m rectangle cell intersecting `WORLD`,
including empty cells. The canonical Node input comes from actual `rbData/rbGrid`,
core plan and `prepareStreetInput`; cells never truncate canonical neighbour facts.
One worker processes cells sequentially and releases plans. The completed box run
visited 19398 cells/profile (19063 empty); each profile has 151 measured active cells
and 184 active cells without measurements. The audit exits 1 and remains incomplete. Per-cell timeout (30s)
or the 18-minute audit deadline produces explicit missing-measurement errors.
`coverage.evaluated` counts visited cells, including recorded failures; `complete`
requires all measurements, source input, views and correlated world samples.

The audit calls real `dressingCosts`, checks authored caps, 13 kit + 2 bike + 1 decal
batches, session 2 and whole-street submitted triangles/calls, and reports shadows
separately. T0 has no triangle share; its world ceiling remains 400000 triangles.
Golden cameras/conditions use immutable `resolveCamera`/`conditionToHook`, including
phone overrides. Missing live atlas/card/decal cost models and full-pipeline samples
fail. No estimated triangle replacement, limit multiplier or empty-world success is
allowed. Current default world audit cannot be an acceptance certificate.

Explicit fixture/host ports (`input`, `measure`, `worldSamples`, `expectedCells`,
`mutatePlan`, `bounds`, `deadlineMs`, `onProgress`) support negative tests and future
measured handoff; they do not change source limits. CLI `--fixture <module>` loads
a module exporting `budgetFixture()`, used by the actual-counts-times-two mutation.
CLI returns 0 only for complete passing rows; any excess or missing measurement is 1.
