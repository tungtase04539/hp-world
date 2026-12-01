# XB5b5: source clutter and surface decals

Inactive producer/factory package; activation belongs to XB5b8. This package does not change the pass-1/2 streams, registry, world, flags, legacy meshes, material catalogue, texture publication or shared-library policy.

```js
import {clutterPass} from '../../js/gfx/street/clutter.js';
import {decalsPass, finishStreetDecalPlan} from '../../js/gfx/street/decals.js';
import {buildStreetDecals} from '../../js/gfx/street/decal_render.js';

// state is the full T3 createDressingState result, after the admitted passes 1–6.
clutterPass.run(state); // id:7, name:'clutter'
decalsPass.run(state);  // id:8, name:'decals'
const plan = finishStreetDecalPlan(state, profile);
const visual = buildStreetDecals(plan, {library, tokens, renderer, texManifest});
await visual.ready;
// Attach visual.meshes, then let the shared XB3 owner warm its existing paths.
// The library is injected; this factory never creates or disposes a library.
visual.update(camera);
const counts = visual.frameStats();
visual.dispose();
```

`finishStreetDecalPlan(state, profile='T3')` is required for parent selection before decal caps. The dispatch `finishDressingPlan` has no parent join. This local finalizer delegates every profile trim and sequence assignment to that existing function, selects parents without child costs, joins children by exact `parentId`, then caps children through the same function. It visits T3→requested profile to preserve nested subsets. It copies canonical T3 `seq` values emitted by `finishDressingPlan`; it does not renumber survivors. Thus a zero decal bucket cannot remove a pole or row. The factory independently rejects orphan children if given a raw plan. No caller arrays, source decisions or private full-T3 blockers are changed.

## Planning inputs and ownership

Both passes consume the XB5b1 normalized input, canonical `state.bays`/`state.choices`, and admitted prior records. They do not import any facade, kerb, seating or parking producer. Optional `state.visitCells` is an array of canonical 300m cell IDs: it selects work, while source and neighbour decisions still read canonical facts. It is intended for deterministic cell sharding, not a profile reroll.

Pass 7 uses unchanged shop `spill`, residential/family item probabilities, and overlay extras. Pass 4 owns `bin_240` and `bollard`; pass 7 records references instead of placing them again. Residential `bin_120` and shop `bin_pedal` remain source-specific and avoid existing bins in the same bay. Other non-clutter spill entries remain references to their owning pass. In particular `bikes_display` resolves existing pass-6 bikes/rows with the same bay; it is never looked up as kit geometry. `state.clutterReferences` contains `{id,bayId,item,producerPass,parentIds}`; an empty `parentIds` reports an unresolved reference. The 14-item coverage proof comprises 12 pass-7 items plus the two pass-4 items supplied in the synthetic prior state.

`trash_bags`: one canonical eligible bay per 50m on P/S/T, exactly `18 <= hour < 21`. `burn_bin`: only `lunar.confirmed === true`, day 1 or 15, exactly `17 <= hour < 20`. Neither a Gregorian date nor the less strict XB5b1 `choice.offering` supplies lunar confirmation. Pagoda family flowers also require the explicit confirmed lunar day and a gate. Missing clock/gate/calendar facts are counted; no calendar or park gate is invented. Closed, vacant, gated and ineligible bays produce no spill.

Pole parents are the dispatch representation `state.items` with `kind:'pole'`, including legacy `{x,y,z,yaw}` poses. `pole_base` uses exactly `rng(side,parent.id+':pole_base',8)() < .7`. Bike oil uses actual `bikeRows` body footprints. If matching admitted `state.bikes` share the row `groupId`, their footprints define contiguous stretches; holes are not filled. Each complete 4m stretch segment supplies one patch. The producer reads standard candidate `body`, `bodyFootprint`, `footprint` or six-component `bounds`; absent row geometry is diagnosed. It never invents a bike row.

Shop probabilities come unchanged from `ground_uses[*].decals`; `SHOP_TYPES.decal` is a reference to that rule. Seating records bind grease/spill to actual parents where available. An eligible tea source receives one trial, including a failed trial; the free-tea path cannot give it a second chance. MARKET uses its authored `.6` litter / `.4` wash probabilities. Existing seating, pole and parking transforms are never rerolled.

## Surface descriptor

Every decal has a stable `id`, `parentId`, `parentCollection`, `parentGroupId`, independent `groupId`, `bayId` when applicable, `side`, `cell`, `source`, `probability`, `materialRow`, `hostId`, `pose`, `normal`, four world-space `quad` vertices, `footprint`, six-component `bounds`, `surface` and a reservation footprint. `materialRow` retains the exact `xd3_d_*` source ID. The surface host defaults to the existing `ground.paver_concrete` roughness token; a parent may supply `surface.materialRow`/`hostId`. This default is not certification of an XB6 material assignment.

The rendered height callback is normalized `input.groundY` (XB5b1 selects supplied `surfaceY` ahead of terrain). `openReal` is the normalized water/open-space exclusion; `featured`, pano, door, wall, carriageway and obstacle callbacks are honored. Pavement rectangles are clipped in the side frame; patches crossing a cell boundary are rejected. Non-shop doors retain their full gap, and explicit shop door anchors are conservatively excluded as well. Surface sampling is at most 0.1m apart, with a 0.0005m planarity tolerance and slope magnitude ≤0.18. Curves/steps outside that tolerance are rejected. There is no quad bridging a step or wall. Canonical same-surface overlap checks bound alpha ordering.

The renderer uses the supported XB3 `createDecalBatch`, one instanced unit quad per compatible pool/cell. Quad winding remains upward on both pavement sides, including rotated road frames. Its matrix follows the sampled plane and adds 0.002m along the surface normal. Existing XB3 polygon offset/depth policy is preserved. Both shadow flags are false. Clutter bounds include absolute taper widths from the actual renderer, rotated parts and full cards; the contract test compares actual kit vertices after placement transforms.

## Visual ABI and diagnostics

`buildStreetDecals(plan, options)` synchronously returns `{meshes,ready,update(camera,view),frameStats(),dispose()}`. `library`, `tokens` and `renderer` are mandatory; catalogue identity and profile must agree. `texManifest` is injected publication metadata. No download, alternate library, generated art, catalogue edit or silent mapping to XD5 art occurs. Known rows must be published ground RGBA decals with both listed tier twins. Unknown/unpublished rows and library token fallback are diagnosed and omitted. The dispatch catalogue has **no six XD3 decal rows**, so those planned sources currently produce missing-art diagnostics, not visible artwork.

T1 reports planned and policy-disabled counts with zero ground rendering, following XB3. T0 planning has zero decals; defensive raw T0 input is also disabled. `frameStats` distinguishes `planned`, `retained`, `rendered`, `policyDisabled`, `missingArt`, `orphaned`, `invalid`, `capDisabled`, per-cell `pools`/calls, `poolSplits`, active/submitted/cached triangles, shadow costs, owned geometry/instance bytes and lease slots. Texture/canvas/material ownership is zero; shared-library allocation is accounted by its owner.

Call/triangle ceilings derive from `budgetFor`, `SHARES`, authored street shares and dispatch `SESSION_LIMITS`, with T0 triangle shares remaining null. Optional `maxCalls`/`maxTriangles` can only tighten the remaining allowance. A conservative window of cells covering the authored cull radius gates the batch costs before publication. Additional source-compatible pool splits are explicit and consume that allowance. `update` applies the authored radius to actual bounds; no category is dropped to repair a budget failure. Large cached sets await the first camera update before visibility. Whole-world composition and the shares of other producers still require the final XB5b8 gate.

The factory owns each batch geometry, instance buffers and one material lease. Dispose, failed builds and stale asynchronous work release them; the shared library/materials survive. Context loss removes batches and releases leases; restoration rebuilds them, restores parent attachments and replaces `ready`. The owner can await the current `ready` after restoration. No new shader family, canvas, warm registration or texture is owned. The existing warm path of the injected library remains the responsibility of the composition owner.

Software Chromium and synthetic compressed texture data prove functional integration only. Published XD3 art, final combined-world budgets, real GPU timing/colour/wire/flag-off matrices and Gate B remain host/composition work.
