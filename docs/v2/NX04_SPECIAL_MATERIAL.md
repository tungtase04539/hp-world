# NX04 special material port

NX04_SPECIAL_MATERIAL_V1

`SPECIAL_MATERIAL_PORT_VERSION = 1` is the consumer protocol in `kit.js`.
`SPECIAL_MATERIAL_PORT_ADAPTER_VERSION = 1` identifies the explicit XB3 adapter.
NX19 owns I1 composition. This change does not wire a live startup hook.

Pass an already ready `materialPort` to `installSpecialPlaces(game, options)`,
`createChosatScene(options)`, `createNhahatScene(options)` or
`createKit(data, tier, {materialPort, cellId})`. `createView` forwards the exact
object as the third `buildCell(id, tier, {materialPort, cellId})` argument on the
first build, cell change and rebuild. All construction/rendering stays synchronous.
No consumer imports an adapter/library/catalogue or discovers a global port. The
installer retains its lightweight import graph and loads scenes only on entry.

The protocol is `{version: 1, bind(mesh, descriptor)}`. `bind` is synchronous and
returns `{material, route, release}`. Meshes have their final geometry, local
transform and instance matrices, and are still unparented. A binding must finish
before insertion into the cell group. `route` is exactly `converted` or `local`.
A converted result is a real XB3 material/scoped clone with `userData.gfx`,
`prepare` and `setInstance` feeds and no `instanceColor`. A local result deliberately
retains the legacy material and never counts as a conversion. Constructors expose
`stats().materialRoutes = {converted, local}` and `liveBindings` when a port is
present; the kit exposes the same counters through `stats()`.

The frozen descriptor contains:

| Field | Meaning |
| --- | --- |
| `cellId`, `materialClass`, `tier` | Current authored cell, class and G23 tier 0–3 |
| `primitive` | `b`, `c`, `p`, `floor`, `stringer`, `curtain` |
| `paint` | Frozen array of authored `#rrggbb` sRGB paint, length one or instance/vertex count |
| `g23Taper`, `g23Uv`, `g23Opacity` | Actual geometry attributes or null, not copied buffers |
| `map`, `normal` | Borrowed local texture identities or null |
| `state` | Frozen original transparent/opacity/depthWrite/side/forceSinglePass/blending/toneMapped/roughness/metalness/alphaTest values |
| `feature` | Stable `batch`, `fade`, `floor`, `stringer`, `curtain`, `cutaway`, `backdrop`, `stage-lamp`, `stage-beam`, `light-pool` |

Wrong version, methods, result material, route or release function fail closed.
Thenables are rejected. If an invalid async bind eventually yields a resource,
the kit releases it. A binding failure releases all earlier cell bindings before
kit resources; scene/view construction failure also cleans actor and ring owners.
If `kit.build` fails after inserting some meshes, it removes those meshes from
the supplied group while preserving children that were already there.
`setCell`/rebuild release the previous cell and leave no stale current cell on a
failed replacement. Installer cancellation epochs reject late lazy-load work and
release a scene created during a reentrant cancellation before adoption.

## Production adapter and NX19 mappings

```js
const port = await createSpecialMaterialPort({library, profile, materialIds, signal});
// Caller ticks/drains library uploads before showing the scene.
const special = installSpecialPlaces(game, {enabled: true, materialPort: port});
// On shutdown, stop/remove scenes first; either order below is safe for bindings.
special.dispose();
port.dispose();
library.dispose();
```

`library` is an existing `createMaterialLibrary` instance, `profile` must equal its
profile (T2M corresponds to G23 tier 2). The adapter waits for `library.ready`,
validates all explicit mapping keys, acquires unique IDs, validates their live
opaque fixed states, then returns ready. It performs no automatic mapping. IDs
must be canonical catalogue UIDs of tint-enabled opaque material rows, or the
canonical XB3 API flat slots. Glass uses `flat:glass`. Cut/decal/mask rows, ambiguous
local IDs, unknown rows, incomplete mappings and incompatible profiles fail.
Opaque classes must all have mappings even if the initial cell does not use one.
Abort/rejection cleans a returned lease; a pending `acquire` is allowed to settle
and its late lease is released. The library retains responsibility for rollback
when acquisition itself rejects. The caller supplies capacity/residency and calls
`tick`/checks `pendingUploads` before making an acquired texture route visible.

| G23 surface | Route | Explicit fixture mapping / NX19 requirement |
| --- | --- | --- |
| Opaque `wood`, `fabric`, `plastic`, `floor` | converted | `XD5/wall_plaster_white_a` neutral tint carrier in QA; caller maps each class |
| `metal`, including green steel/trusses/stringers | converted | `XD2-F10-12/f11_wall_alu_panel` tint carrier in QA |
| T2/T3 standard glass | converted | `flat:glass`; preserve .32 alpha, DoubleSide, no depth write |
| T0/T1 glass | local | Original opaque Lambert tint fallback |
| `matte` shell, goods, NPC primitives and cutaway borders | local | Original Lambert, border alpha .25 |
| `emit`, `emitSeat`, stage lamps/backdrop/beams | local | Original Basic, dynamic dimming/paint and additive blending |
| `decal` text/sign/row letters | local | Original shared cell canvas atlas + g23Uv shader |
| Local light pools | local | Original additive Basic and radial map; stage animation stays local |
| Actor skin/depth/blob, interaction rings | separate owners | Never passed to this port |

The fixture mappings are explicit neutral *carrier* choices, not an artistic
mapping proposal or substitute adapter/library. They preserve G23 authored paint,
local procedural grain/weave/floor maps and class BRDF in per-binding clones.
No token/catalogue row, art, shop name, layout, light, budget or economic rule is
added. NX19 may choose tint-enabled carrier IDs/capacities with the same protocol;
this document makes no live I1 claim.

## Scoped shader features and ownership

The real XB3 `prepare(mesh)` runs after a scoped clone is assigned. Every intended
instance (or vertex on plain meshes) is fed via `setInstance(..., {paintHex,
shelter:0, mode, offset:[0,0]})`. Converted batches never create `instanceColor`.
Local batches install that attribute after their bind. The clone keeps XB3's
layer/normal/AO/wet/environment/lighting hooks and uses checked shader anchors for
G23 taper, UV and per-instance opacity. A local paint/BRDF feature reconstructs
absolute G23 paint from the actual tint feed before wet response, retaining the
hall's floor/seat/carpet contrast and Chợ Sắt's `m.iron_green` paint. It does not
apply the outdoor token luminance clamp to indoor authored paint. Local map
sampling uses the original UV transforms. Roughness/metalness uniforms are scoped
to the binding, and XB3 wet roughness remains active. Glass/fade clones use alpha
without the opaque alpha-test threshold. Original textures and normal maps remain
borrowed identities; no shared map/emissive/opacity callback or global chunk is
mutated.
The clone also preserves G23's `forceSinglePass` value: transparent DoubleSide
glass keeps the original two passes even though the shared XB3 source defaults
to one pass. This is binding-local state and does not change the shared source.

`Material.copy` drops callbacks and serializes userData. The adapter copies from a
read-only source facade with empty userData to avoid serializing pool textures,
then reattaches a fresh `userData.gfx` wrapper. Its shader pattern is:

```js
const srcKey = src.customProgramCacheKey();
clone.onBeforeCompile = (shader, ...args) => {
  src.onBeforeCompile.call(clone, shader, ...args);
  // Install the local feature only at a checked anchor.
};
clone.customProgramCacheKey = () => srcKey + '|' + feature;
```

Feature keys include class, surface feature and taper/UV/fade/map/normal presence,
never cell ID, paint, elapsed time or mutable state. The CPU shader probe asserts
`gfxLayer`/`gfxTint` and the G23 features survive in every converted cloned program.
Each clone owns its callback, metadata, local map/BRDF uniform objects and copied
library uniform wrappers. Library texture identities and caller-owned wet uniform
are intentionally shared. The adapter forwards library `onBeforeRender`.

A kit/cell owns idempotent binding releases, geometry, canvas textures and its
constructor-local materials. It releases bindings first, then those resources.
Adapter clones belong exclusively to binding release and are disposed exactly
once. Borrowed library materials never enter `kit.resources`. The caller owns
port/library; installer/scenes/kit never dispose them. `port.dispose()` closes new
binds and defers lease release until the last existing binding releases, protecting
other live scenes/cells. Two ports have separate leases even on one library.
The caller must retain the library until its live bindings end.

Without a port, materials, shader keys, attribute layouts, maps, labels, light
states, geometry/matrices, calls/triangles and disposal semantics retain G23/D3
behavior. Actor animation, curtain state, stall ownership, stage dimmers and rings
retain their existing owners.
