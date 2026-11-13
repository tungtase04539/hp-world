# RHLODAB: RS8 outer-ring QA flag

`?hzs=outer` requests simplification of HLOD rings 2-3 only at `TIER>=2`.
The existing `HORIZON_RING_BOUNDS=[0,800,1600,2400,5200]` places those rings
at 1600-5200 m from the camera. Residency, sector grouping, worker message
fields, source assets and the simplifier remain unchanged.

The value is exactly case-sensitive `outer`. The flag uses the same
`qaAllowed()` gate as `hz`: loopback/local developer hosts are allowed;
private LAN hosts also require `qa=1`; public hosts are never allowed.
Absent, empty or other values, a closed gate, and TIER 0/1 all use the
existing `horizonSimplifyRings(TIER,{hz})` result. This preserves TIER 0
ring 0 and QA-authorized TIER 1 `hz=lite2` rings 1-2. Defaults are unchanged.

The inline selection is in `js/horizon_city.js`. `js/horizon_policy.js`
must stay byte-identical: `tools/gfx/ring_options.mjs` hashes it into
`docs/gfx/ring_options.json` `inputs[].sha256`, and the ring-options JSON
is pinned again in `content/cityx/ring_a/{ne,sw}/sector.json`
`sources.toolShas`. Editing policy would cascade into content owned by
the R2x/RSEAMR chain. No import is added to the city module, preserving
its existing data-URL test harnesses.

Owner question Q3 (RS8 A/B in wave 2 or wave 3) remains OPEN. This is the
inert, QA-only code half; it does not enable a new default. HOLD_MERGE
until after the rel1711 cut (16/11 12:00), never into rel1711; code ships
with wave 2. No browser, screenshot or GPU measurement is part of this box job.
The plan's -250..-577k triangles aerial estimate is UNMEASURED.

Later GPU lane, after 17/11:

- Capture paired flag-off/on C8, compass, aerial and 1.6 km-edge views
  with matched camera, lighting, quality and complete pinned assets.
- Record `__hp.tier` and `__hp.gpu`, plus triangles and MiB before/after.
- Verify silhouette error <= 3 m and inspect ring-boundary transitions.
- Resolve Q3 and review the paired evidence before deciding rollout.

CPU message-identity tests establish the inert code path only; GPU/image
acceptance and any performance benefit remain unmeasured.
