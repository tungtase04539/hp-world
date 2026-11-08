# NX03 common port material protocol

NX03_PORT_MATERIAL_V1

`js/jobs4/port/material_port.js` exports `PORT_MATERIAL_PORT_VERSION = 1` and
`async createPortMaterialPort({library,profile,materialIds,signal})`. NX18 must gate
on these exact exports, `port.version === 1`, the `createPortProps` materialPort
option and this marker. NX19 uses the same V1 descriptor and lifetime; it must
not infer conversion from possession of a library handle. Neither consumer is
wired by NX03. I1 and the other job constructors remain deferred.

## Preparation and mapping

The caller owns the real XB3 library and provides three explicit source ID to
canonical catalogue UID mappings. All keys are mandatory; numeric layer IDs,
local-name aliases, invented rows, flat pseudo-rows and extra keys are rejected.
No default mapping is installed, no art/token is created, and the adapter does
not fetch, register chunks, warm programs or dispose the library.

```js
const port = await createPortMaterialPort({
  library, profile,
  materialIds: {
    'prop.container_paint': 'XD2-F10-12/f12_kiosk_container_neutral',
    'veh.rubber': 'XD5/road_concrete_slab_a',
    'ground.concrete_yard': 'XD5/road_concrete_slab_a',
  }, signal,
});
const props = createPortProps({profile, materialPort: port});
props.container(); // synchronous; port is already ready
props.quay();
// Remove users from rendering before releasing their bindings.
props.dispose();
port.dispose();
// Other consumers must also be gone before the caller disposes library.
```

These are the **private composition probe's mappings**, not new canonical
rubber/container tokens. The current catalogue has no `veh.rubber` or
`prop.container_paint` row. The caller chooses existing opaque rows with its
budgeted pool capacities. The fixture deliberately uses two different pools
(albedoA for ISO, albedo for quay/fenders) and two source IDs sharing one acquired
row. Its concrete-backed fenders retain D5 grey through a vertex colour residual;
their underlying numeric texture/PBR/wet response is the selected XB3 row. Host
integration may supply a different existing row under this explicit contract.
ISO requires a tint-enabled opaque material row because its per-instance paint
must pass through XB3's `setInstance`. Cut, decal, mask and card rows are rejected.

The adapter waits for `library.ready`, resolves every canonical row, checks
placements, and calls `acquire` once with unique UIDs. It checks live layers and
fixed opaque material states before returning a frozen ready port. Every source
uses `material(placement.poolKey, placement.kind)`; incompatible pools are never
forced into one material. An acquisition rejection is rolled back by XB3. An
abort/rejection after acquisition releases that lease exactly once, including a
late result after cancellation. Acquisition abort cannot cancel XB3's underlying
I/O: its eventual lease is released when it settles. A ready port's signal abort
starts the same deterministic close as `dispose()`.

XB3 acquisition queues uploads rather than draining them. The caller must keep
users hidden until `library.stats().pendingUploads === 0`, calling the existing
`library.tick()` loading/frame barrier. The adapter neither drains uploads for
unrelated consumers nor starts a render loop. Capacities/residency, canonical
texture publication and library readiness remain the library owner's contract.

## Synchronous binding

A supplied port has `{version:1, bind, dispose}`; the adapter also exposes
`profile` and `stats()`. `createPortProps({materialPort})` and all its methods stay
synchronous. `materialPort` and a non-null `materialFactory` are mutually
exclusive. Absent a port, the factory callback, its `owned` flag, public methods,
D5 geometry, colour bytes, atlas commands, budgets and sockets retain legacy
behavior. The factory still receives `{id,profile,token,vertexColors:true,map}`
before a mesh exists, including the legacy null map guard.

`materialPort.bind(mesh, descriptor)` is called with completed geometry, UVs,
instance transforms and bounds, before `mesh` has a parent or its group joins
the constructor root. Quay's internal fenders are also completed and bound before
the quay group joins root. The descriptor and parameter data are immutable:

```js
{
  id, profile, token,             // D5 source ID and original design token
  instances: [
    {paintHex: '#8C3A2E', shelter: 0, mode: 3, offset: [0, 0]},
    // exactly mesh.count rows for InstancedMesh;
    // exactly geometry.attributes.position.count rows for a plain Mesh
  ],
  map: textureOrNull, normalMap: textureOrNull,
}
```

Every parameter row and offset array is frozen. Paint is an authored sRGB
`#rrggbb` string; shelter is finite in [0,1], mode an integer in [0,4], offset two
finite numbers. The textures are borrowed, mutable Three texture handles, not
deep-frozen descriptor data. Only ISO borrows the constructor's original 128px
wear map and, at T2/T2M/T3, its linear normal atlas. Other atlas fields are null.
A missing canvas can produce null ISO maps; the browser uses its real canvas.

The constructor supplies a legacy fallback material on `mesh.material`, with no
`instanceColor` on the port path. A synchronous return must be
`{material,route,release}` with a real Three material, route `'converted'` or
`'local'`, and a synchronous binding-specific idempotent `release()`. `'local'`
means the port deliberately retains the legacy material; the constructor then
restores instanced legacy paint. It never counts as a conversion. An adapter
claiming `'converted'` must actually bind XB3 material/scoped clone and call
`prepare`/`setInstance`. The NX03 XB3 adapter converts ISO, fenders and quay and
has zero local bindings. Constructor `stats().routes` and adapter
`stats().routes` count **live** successful bindings separately by route; adapter
`bound`/`released` are cumulative. Route counts are asserted in the focused test.

Reject thenable ports/results/materials and malformed protocols. The constructor
releases an invalid result if it has a release, and releases an eventual async
result while throwing immediately. An adapter that throws before returning must
clean its own partial binding. The real adapter restores material and changed
attributes and disposes a partial clone on a feed failure. A failed public build
rolls back its new binding releases, geometry, meshes, atlases, fallback materials,
root children and budget counters, preserving earlier completed groups. Cleanup
attempts every resource; cleanup failures are reported with AggregateError.
Build/dispose reentrancy is rejected. Budget cuts, an already-present quay and
empty fenders allocate/bind nothing. A ready port's single lease is independent
of these unused constructor requests.

## Paint, AO and authored atlas hooks

ISO receives the original D5 palette paint directly in `setInstance`, mode 3;
vertex colour stays its existing white/AO. No `setColorAt` or instanceColor is
created. A binding-owned ISO clone chains
`source.onBeforeCompile.call(clone, shader, ...args)` before checked shader
replacements, retains `userData.gfx` and `onBeforeRender`, and captures
`srcKey = source.customProgramCacheKey()`. Its stable key is
`srcKey + '|nx03-iso-v1:atlas[:normal]'` (or `plain` without a canvas). No mesh or
texture UUID enters a feature key. Material.copy's discarded callbacks are
explicitly restored, following the existing kit clone pattern.

The clone consumes XB3 gfxTint and the acquired table/paint base without the
canonical row's unrelated luminance clamp, preserving the entire authored D5
container palette. It samples the constructor's wear map once with the original
UVs, preserves shared wetness, uses D5 ISO roughness/metalness, and applies the
original normal atlas with its normalStrength once, replacing the canonical
array normal hook; T0/T1 retain geometry normals. Library material/uniforms and
chunk registry remain untouched; no global shader edit occurs. CPU compilation
and Chromium program inspection verify that the clone retains gfxLayer/gfxTint,
array/table uniforms and shared gfxWet.

Fenders and merged quay borrow library materials directly, without clones or
hooks. `setInstance` receives the original grey fender paint and one D5 paint row
per quay vertex, including the distinct 24-vertex edge strip. Their existing
`color` is factorized by the selected canonical row's dry base, so the authored
paint/AO is multiplied exactly once. For instanced fenders, white/AO vertices get
`paint / dryBase`; quay's already painted vertices get `paint*AO / dryBase`.
Non-tint rows consume the colour residual; tint-enabled rows consume XB3's tint
and its canonical luminance clamp. Texture variation and wetness of the selected
row stay visible. The vertex residual may exceed 1 and remains Float32 RGB.
No shared material state or canonical token/table is changed. Different fender
instance paints that cannot share this one vertex residual are rejected; current
D5 fenders all share the legacy `port.ctr_grey` paint. Do not substitute historical
`port.fender_black` prose for the actual baseline palette.

## Lifetime and ownership

Each constructor owns its binding releases, local fallback materials, meshes,
geometries and atlases. Its dispose never calls the supplied port's dispose,
releases the adapter lease, or disposes a borrowed library material/library.
Several constructors safely share one ready port and library. ISO clones belong
to individual bindings and borrow only their constructor's textures.

The creator normally disposes a port after every user has released. Disposing
with live bindings **closes** it immediately to new binds, but defers its one
lease release until the last binding release. Existing users/materials remain
usable. Repeated dispose/release is inert. Last release disposes only its own
clone, restores its pre-bind material/attributes for safe later rebinding,
finalizes a pending close, and returns the library lease once. The mesh must be
removed from rendering before release; a constructor may already have disposed
its old fallback material. Concurrent binding of a shared geometry is rejected
to avoid one user's parameter feed mutating another user's geometry. There are
no strong references to released targets in the port. A creator that omits
`port.dispose()` intentionally retains its ready lease for later rebuilds.

No material conversion changes mesh count, draw calls, triangles, 128px atlas
size, door/end UV regions, per-profile normal policy, fender spacing, quay edge,
casting sockets, truckSlot dimensions or existing shared/remainingBudget caps.
The shared library's separately budgeted texture pools are not charged as new
constructor atlases. Private Node/browser probes cover rebuild/lifetime costs;
CPU SwiftShader results make no GPU, FPS or frame-time claim.
