# NX18 port consumers

NX18_PORT_CONSUMERS_V1

The five synchronous `createStevedoreProps`, `createCraneProps`,
`createPilotProps`, `createWelderProps` and `createTruckProps` constructors accept
an optional ready `materialPort: {version:1, bind, dispose}`. A port and a
non-null `materialFactory` are exclusive. Thenable/malformed ports and a present
`port.profile` unequal to the requested profile are rejected before allocation.
Recording ports may omit `profile`. Public roots, update methods and sockets
remain unchanged. Every module exports `PORT_CONSUMER_MATERIAL_VERSION = 1`.

Only common ISO, fenders and quay use the NX03 V1 descriptors. The four common
consumers delegate the supplied port through a synchronous observer that records
route names without replacing binding results or owning the port. Truck has no
compatible V1 route: its Basic lane-paint batch remains local with its original
colour, depth and offset state. Hulls, gantries, guides, cargo, weld surfaces,
signs, emissive surfaces and lines retain their local materials and hooks.

Every `stats()` adds `materialCoverage`:

```js
{ version: 1, bindings, converted,
  local: { bindings, surfaces, routes: ['named-local-route'] },
  unsupported: ['named-local-route'] }
```

`bindings` counts this consumer's live common V1 bindings; `converted` equals
`common.stats().routes.converted`. `local.bindings` equals its successful V1
`'local'` bindings. Thus `bindings === converted + local.bindings`.
`local.surfaces` counts local drawables without V1 bindings, including common
legacy surfaces when no port was supplied. A successful local binding is not
counted again as an unbound surface. Meshes, lines and points each count as one
surface, including currently hidden or empty batches; these are allocation
counts, not renderer draw measurements. Unique `local.routes` and `unsupported`
name every live unconverted route. Bound local routes use the NX03 source ID;
unbound routes use their mesh name, or containing group name for an unnamed
mesh. Several surfaces can share one name. Disposed coverage is zero/empty.
Port `stats()` aggregates all users; never add it to consumer/common counters.

Detach the consumer root from rendering first, release its common bindings
next, then dispose its own meshes/geometries/atlases/materials. Disposal is
idempotent and attempts every resource even if one release throws. Failed
construction rolls back only its own allocations; existing users remain live.
Consumers never dispose the caller's port or library, release a library lease,
or dispose borrowed factory/library materials. Welder clones a borrowed rig
material before adding per-instance compile hooks and uniforms, preserving the
source render hook and user data.

With a port, crane cell guides form a separate local steel batch. Its extra
draw is charged to the existing remaining call ceiling; guides are cut if it
does not fit or the common quay was cut/omitted. The bound quay's geometry,
attributes and descriptor remain untouched. Without a port, the original merge
into the quay remains identical.

No library is created or acquired by these constructors, and no runtime flags
or installer paths are enabled. NX19 owns session/library lifetime, capacities,
approved mapping selection, upload barriers and installer wiring. NX03's
PARTIAL render report is neither a missing API nor Gate B approval.

QA uses only explicit existing catalogue UIDs with finite capacity 4 per pool:

| D5 source ID | QA catalogue UID |
| --- | --- |
| `prop.container_paint` | `XD2-F10-12/f12_kiosk_container_neutral` |
| `veh.rubber` | `XD5/road_concrete_slab_a` |
| `ground.concrete_yard` | `XD5/road_concrete_slab_a` |

These are probe inputs, including deliberately concrete-backed fenders; no
production mapping or new rubber row is approved. Composition tests import the
real library and adapter, author deterministic tasks and synthetic texture
buffers, and drain `library.tick()` until `pendingUploads === 0` before draws.
Possessing a library handle or leaving a local route intact is not conversion.
