# NX05_WORLD_MATERIAL_V1

`startWorldMeshes(ctx, gameCtx, {document, materialPort} = {})` remains synchronous.
An absent/null port uses the existing D7 materials. The constructor does not load
the adapter, acquire rows, tick/warm a library or access an implicit session.
NX19 owns forwarding the ready port through I1; this producer does not enable it.

```js
const port = await createWorldMaterialPort({library, profile, materialIds, signal});
// Caller drains library.stats().pendingUploads with library.tick() before showing.
const world = startWorldMeshes(ctx, gameCtx, {document, materialPort: port});
world.update(); // synchronous, including hour updates when the player is stationary
world.dispose();
port.dispose(); // then the session owner may dispose its library
```

## Synchronous protocol

A port has `version: 1`, `bind(mesh, descriptor)` and `dispose()`. `bind` receives
a detached, final, non-indexed Mesh, after positions, normals, UVs, vertex colors,
`aSurface`, bounding box and sphere exist, before root insertion. It returns
`{material, route, update({hour}), release()}`. `material` is a Three material;
`route` is exactly `converted` or `local`. Concrete/metal/soft require converted.
Thenable ports, bindings and update/release results are invalid. Bindings must
release idempotently; the constructor also guards repeated release. A port that
throws inside bind owns cleanup of the resources it has not returned. A broken
async bind is rejected immediately and a late returned binding is released.
Rejected thenable ports are observed to prevent an unhandled rejection; the
constructor still never disposes a caller-owned port returned by that promise.

The frozen descriptor has:

| Field | Meaning |
|---|---|
| `owner` | This renderer's root Group, stable through cell rebuilds. |
| `cell`, `class` | Existing 300 m cell key and six-class D7 grouping. |
| `profile`, `tier` | D7 geometry profile (T0/T1 → T1; T2/T3 → T3), original tier. |
| `paint` | Frozen array, one original authored **sRGB #rrggbb** per vertex. |
| `surface` | Frozen flat array, exactly the Float32 `aSurface` roughness/metalness values. |
| `uv`, `aSurface` | Borrowed final BufferAttributes, read-only to consumers. |
| `atlas.texture` | Renderer-owned original canvas texture, or null without a canvas. |
| `atlas.rects` | Frozen contiguous spans `{start,count,key,rect,sourceId,partId,sourceClass}`; rect is a frozen `[u,v,w,h]`. Spans cover every vertex, including the plain cell. |
| `fixedState` | Frozen snapshot of side/shadowSide, transparency/opacity, depth write/test, alpha test/coverage, premultiplication, polygon offset, forceSinglePass, vertex colors, flatShading, fog and toneMapped. |
| `feature` | `surface`, `glass` or `atlas`, independent of cell/texture identity. |
| `legacyMaterial` | Borrowed original class material; never disposed by the port. |

`update({hour})` uses a finite game hour in `[0,24)`. It runs on every world update,
even without a visibility change. Emissive intensity is one at hour ≥18 or <6,
otherwise zero. Each returned binding scopes its own material/uniform state.

## Adapter routes and mapping

`WORLD_MATERIAL_PORT_VERSION = 1` and
`async createWorldMaterialPort({library,profile,materialIds,signal})` are exported
from `js/v2/world_material_port.js`. `profile` must equal the injected library's
T0/T1/T2/T2M/T3 profile. Its geometry descriptor profile uses the mapping above;
T2M uses the T3 geometry contract. No layer numbers or default material IDs are
embedded in runtime. `materialIds` must contain exactly all six class keys, with
canonical UIDs in the supplied existing catalog; mask/cut/decal rows are rejected.
All mapped rows must resolve to an acquired opaque pool/program. Fixed source
state and pool/program metadata are checked before returning the port.

The private QA fixture uses these existing catalog rows; this is an explicit
example mapping for NX19 to review with its capacity plan:

| D7 class | Example canonical UID | Route |
|---|---|---|
| concrete | `XD5/wall_concrete_smooth_a` | converted, scoped XB3 surface clone |
| metal | `XD5/metal_painted_grey` | converted, scoped XB3 surface clone |
| soft | `XD5/fabric_canvas_blue_a` | converted, scoped XB3 surface clone |
| glass | `XD5/door_glass_alu` | local, scoped original D7 clone |
| sign | `XD5/wall_plaster_white_a` | local, scoped original D7 atlas clone |
| emit | `XD5/wall_plaster_white_a` | local, scoped original D7 atlas/emissive clone |

Local mappings are validated/acquired metadata; they do not count as XB3 conversion.
Sign/emit share a deduplicated acquired row in this example. The adapter acquires
all unique mapped IDs before exposing the ready port; the lease is port-scoped.
The caller must reserve these rows in its library capacity plan. No catalog,
residency, global shader chunk or fixed-state library rule is modified.

For a converted Mesh, `library.prepare(mesh)` and `library.setInstance(mesh,v,id,
{paintHex,shelter:0,mode:3,offset:[0,0]})` execute for every vertex. Material pool
and program come from `library.place(id)`, and setInstance enforces compatibility.
The old linear D7 `color` BufferAttribute is retained as `nx05Paint`; a new white
normalized RGB `color` attribute supplies neutral vertex AO. Passing original
sRGB strings to paintHex avoids a second sRGB conversion of THREE.Color floats.

D7 paint must also survive canonical rows with tint disabled and token luminance
clamps. A checked clone hook replaces the selected dry albedo with `nx05Paint`
after XB3's map/tint selection and before its existing wet albedo/saturation
response. For tint-enabled rows it reconstructs the paint from the real gfxTint
and token typical color, accounting for XB3's manifest noTex=2 vertex correction;
non-tint rows use nx05Paint. Thus gfxTint remains an active program input without
applying the token luminance clamp to D7 paint. Neutral numeric normal/AO preserves authored D7 normals; aSurface
supplies roughness/metalness. XB3 wet roughness remains live on non-T0 programs,
matching XB3's existing T0 policy. Library tint/layer attributes remain real and
complete; no constant layer or global shader replacement substitutes for them.

Material.copy drops hooks and custom defines. Clones restore defines/userData.gfx,
call `source.onBeforeCompile.call(clone, shader, ...args)` and capture the source
key once. Converted keys append `|nx05-world-surface-v1`; local keys append
`|nx05-world-local-<class>-v1`. No cell, texture UUID, hour or rebuild serial is in
a feature key. Source pool/wet uniform objects stay live; clone adaptations do
not mutate those objects. Original material side, alphaTest, polygon offset,
forceSinglePass and depth semantics are retained on the scoped clone. Glass is
opaque in T1 geometry and .35 transparent/depthWrite=false in T3 geometry. Sign
and emit retain original atlas maps and alphaTest=.2; emit retains its atlas
emissiveMap and color modulation hook. Shared library materials stay untouched.

The BASE D7 hook attempts literal roughness/metalness replacements before Three
expands the corresponding includes. The scoped local clone chains that hook and
sets both factors after checked roughnessmap/metalnessmap include anchors, so all
six port classes actually read aSurface on r186. The no-port shader stays byte
equivalent to BASE. XB3/port images therefore need authored material correctness;
only the candidate no-port images require exact BASE pixel identity.

## Ownership, failure and counters

The renderer owns its root, canvas atlas, six legacy materials, primitive cache
and final cell geometries. It removes a cell's meshes, releases that cell's
bindings, then disposes its geometry. Final teardown releases all bindings before
legacy materials/atlas. It never invokes supplied port.dispose/library.dispose.

The adapter owns one acquired lease and one clone per live binding (including
local routes). Binding release restores the borrowed material reference,
disposes only its clone, and is idempotent. Successfully installed attributes stay
on the renderer-owned geometry through geometry.dispose(), so Three can delete
their uploaded GPU buffers. Rejected binds restore original attributes while the
geometry is still detached and unrendered. Caller port disposal rejects new binds;
if bindings remain, lease release is deferred until the last release so existing
owners remain usable. Repeated disposal is safe. Dispose users before disposing
the port, and dispose all ports before disposing a shared library. Abort before
or during acquisition rejects and releases any completed lease; rejected acquire
uses XB3's own atomic reservation rollback. Abort after the ready port is returned
does not dispose active users; normal explicit ownership applies.
XB3 acquire has no cancellation argument: an abort during its in-flight work is
reported after that work settles, when a completed lease can be released safely.

Rebuild stages a complete cell before replacement. A staging failure releases all
new bindings/geometries and keeps that cell's previous complete meshes/signature.
Earlier successfully committed cells remain committed. Commit/removal callback
failure clears staged resources and resets the affected signature. The player
position key commits only after a successful update; retry at the same position
therefore revisits failed cells. Empty selection replaces the cell with no meshes.
Constructor failure releases its earlier successful cells, primitives and atlas.

`world.stats()` retains D7 counters and adds `materialRoutes.{converted,local}`,
`bindingCount`, `ownedAdapterClones`, `adapterAttributeBytes`. No-port meshes count
as local and have zero bindings. `geometryBytes` counts actual retained attributes,
including nx05Paint and XB3 parameters. Adapter bytes count new gfx/color buffers;
the borrowed paint buffer is already counted once in geometryBytes.

`port.stats()` reports current `routes`, lifetime `totalRoutes`, `bindings`,
`clones`, `attributeBytes`, `released`, `leases`, `closing`, `profile`, IDs,
`pendingUploads`, `sharedTexturePoolBytes` and `sharedTexturePoolUsed`. Shared pool
memory remains reported after port release; the adapter does not claim that the
library's allocated/cached storage belongs to it or becomes zero. Local routes
are never added to conversion counts. Stats distinguish one active port lease
from per-cell bindings. I1 must still perform its loading barrier and warm-up.
