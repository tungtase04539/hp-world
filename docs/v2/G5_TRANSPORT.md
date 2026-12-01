# G5 transport data, pure helpers and frame

G5a owns one generated transport table, shared telemetry rules and a frame that composes an injected G14 kit. G5c and G5d own job factories and task transitions; G5g proves the real G2/G14 bindings. I1 owns production loading and registration. Importing these modules installs nothing. This document is the contract for those consumers.

## Data and regeneration

```sh
node tools/v2/gen_g5_data.mjs --input /work/attach/G5a-in --out-root /work/repo
node tools/v2/gen_g5_data.mjs --input /work/attach/G5a-in --out-root /work/repo --check
```

Only the generator writes `content/v2/jobs_transport.json`. `--check` compares exact bytes and performs no writes, including directory creation. The envelope is `{version:1,owner:'G5',schema,rowOwners,transportDetails,anchors,roads,defaults,provenance}`. `rowOwners` contains only `xe_om`, `giao_hang`, `taxi`, `xe_tai`, each owned by G5. No G0 job/economy row is changed or copied into this file. The attached running-cost/fare/rental proposals remain configuration for their downstream owners; they grant no money.

`transportDetails[jobId]` holds bilingual names/steps/gauges/controls/rank descriptions, numeric tolerances, rank vehicle/stop configurations, selected D5 props, the per-job budget, cue availability and parsed layout metadata. Layout SVGs are internal references: the output stores their hashes, view boxes and element counts, and does not ship their artwork or load their URLs. Port prop references remain references owned by G3. A cue with `existing:false` must be silent. The four selected camera descriptors live under `defaults.frame.cameras`.

`anchors` has `zones`, `stops` (exactly 23 patched D7 IDs), `fronts` (all 120 D7 lot IDs), and four `pickups`. All anchor rows expose `{id,zone,x,z,source,access,selectable}`. Stops retain source coordinates, halt poses, names and IDs. Fronts retain `door`, `wallA`, `wallB`, `u`, `n`, `yaw`, `span`, `frontLen`, `doorZone`, `doorRects`, building references, street and OSM way. Their position is the source door origin on the wall line. `address:{number,fictional:true,label:{vi,en}}` is a deterministic game address, never a surveyed house number. Numbers are unique within each source street; no real business names are introduced.

The Chợ Sắt, Ga Hải Phòng, Nhà hát lớn and Cảng Hoàng Diệu pickups use the corresponding D7 stop halt pose. `source.stopId`, `source.landmark`, `source.landmarkPosition` and optional `source.placeId` explain the relationship to the existing noibo LM/places data. They introduce no new city sites. Zone membership is independently checked against D7's nearest-seed rule, with zone ID as the deterministic tie-break.

`roads.segments[]` has `{id,roadClass,name,oneway,points,componentIds,selectable}`. IDs, names and direction retain noibo identity; `oneway` is `-1` (reverse point order), `0` (both directions), or `1` (point order). Every source endpoint and shared vertex remains. Ramer–Douglas–Peucker simplification runs between pinned vertices, with a 1 m bound and the first source index winning equal-distance ties. No intersection is invented where grade-separated roads merely cross.

Task selection must use `selectable:true` anchors and road rows in `roads.selectionComponent`, traverse actual polyline edges in the permitted direction, and obtain a directed route before offering a task. The selectable road set is pruned until it is strongly connected using only its own rows. `anchor.access` projects onto its source OSM road and contains `{roadId,segmentIndex,t,x,z,distanceM,componentId}`. Anchors outside that set or the configured access radius remain in the source inventory with `selectable:false`. Neither an LM point nor a door-to-road access offset authorizes a straight driving shortcut through a building or water. G5d owns route planning. There is no bus route simulation or M2 road import.

`provenance` records every manifest input SHA256, manifest and generator hashes, the supplied noibo revision, and both SHA256 and Git blob SHA1 for the actual `js/mapdata.js` bytes. It also records the read-only places/constants sources. No timestamp or machine-specific absolute path participates in output bytes.

## Shared rule API

All five exports in `js/shared/v2/jobs/transport/common.js` are frozen functions. Structured results and nested arrays/objects are frozen. Helpers never change or freeze caller-owned input. They load no configuration and have no ambient clock or randomness.

| Function | Arguments | Return |
| --- | --- | --- |
| `transportRandom(seed=1)` | Finite integer seed, normalized to uint32; invalid seed uses zero | Frozen stateful PRNG function `() => number` in `[0,1)`, same LCG sequence as G0 harness `seededRandom` |
| `telemetryMetrics(events,task,table)` | The envelope below, stored task below, parsed owner G5 table | `{ok:true,metrics}` or `{ok:false,code,index?}` |
| `validateTransportEvents(events,task,context)` | Explicit context below | Same result, additionally enforcing request size, trusted finish and optional trailer replay |
| `routeEta(distanceM,vmax,defaults)` | Straight distance in metres, positive kind maximum in m/s, injected defaults | Real seconds `distanceM*routeDistanceFactor/(etaSpeedFactor*vmax)`; invalid numerical/config input returns zero |
| `qualityFromScore(s)` | Finite normalized score, clamped to `[0,1]` | `.8+.45*s`; invalid input gives `.8` |

Legacy kind `motorbike` reads `SPEED.moto`. `walk`, `bike`, `car` use their same-named keys. New `ba_gac`, `small_truck`, `container_tractor` use the minimum of attached D7 `maxSpeedMs`, the generated cap, and their existing wire class maximum (`motorbike`, `car`, `car`). This requires no unmerged G5b import. Loaded task vehicles additionally use their attached D7 multiplier. The initial caps are 11.1/13.89/13.89 m/s; the last two cap D7's 16.7/15.3 m/s at the existing 50 km/h car limit.

The stored task shape shared by G5c/d is:

```js
{
  jobId: 'xe_om' | 'giao_hang' | 'taxi' | 'xe_tai',
  vehicleKind: 'walk' | 'bike' | 'motorbike' | 'car' |
               'ba_gac' | 'small_truck' | 'container_tractor',
  loaded: false, // optional, boolean
  initialObservation: {atMs:0, x, z, v, h, a?},
  route: {points:[[x,z],...], roadIds:[osmWayId,...], distanceM},
  potholes: [{id, x, z, radiusM}, ...],
  weather: {rain:false}, // host/G1 snapshot, never a second weather clock
  parking: {x,z,h}, // optional target in the stored task
  trailer: { /* G5b initial state/config, required for trailer replay */ }, // optional
  // Job-specific state, windows, parcels, slip answers, IDs, seed-derived
  // challenges and rank data belong to the job factory and stored task.
}
```

`initialObservation` is the real preceding observation from task acceptance/capture, with time relative to task start. Task generation must preserve this evidence. `makeTask` stores route challenges and 0–3 potholes per 100 m using `transportRandom(seed)`; scoring reads those stored values and never resamples a challenge. `distanceM` in the route is its actual planned road distance. A plugin uses `routeEta` to select a 4–8 minute task from the injected G0 job row and `pathM/(1.05*vmax)` for its minimum duration. This helper does not advance a job state machine.

Metrics expose `telCount`, `durationS`, `distanceM`, `maxSpeedMps`, `maxDecelMps2`, `maxLeanDeg`, `hardBrakes`, `hardCorners`, `potholeHits:[{id,atMs,speedMps}]`, `wrongWayS`, `overspeedS`, `bumpCount`, `reportedViolationCount`, `finalPosition:{x,z}`, `beats:[{kind,atMs,position:{x,z},payload}]`, and `park` (null without a target). `park` contains `{offsetM,headingDeg,articulationDeg,speedMps,grade,verified}`. These are evidence-derived components, not pay or a final job quality.

Distance and interval speeds come from positions. Deceleration takes the maximum of displacement-speed change and consistent reported endpoint-speed change. Lean uses wrapped heading changes and displacement-bearing changes with `atan(speed*yawRate/g)`; it cannot be hidden by a reported low speed. Supplied speed must fit segment displacement within the configured measurement tolerance. Heading must agree with signed motion and cannot turn freely while stationary. Teleports are rejected using the existing wire movement slack (1.2× plus 1 m), with any supplied speed checked independently. The 1.15× movement tolerance is accepted; sustained 1.5× movement exceeds the bound at the specified cadence. This is additional transport validation, not a change to the server movement validator.

Potholes use swept segment/circle intersection, deduplicate by stored pothole ID and only count hits above 15 km/h. Wrong-way time uses the nearest permitted task road segment, deterministic distance/ID/index ties and its direction; reverse driving still counts if displacement opposes the road direction. Overspeed time uses the displacement/verified-speed evidence and the configured 40 km/h taxi threshold. Final parking uses the observed pose and stored target, wrapped angle errors, and a stationary speed check; its perfect/good bands are .25 m/3° and .6 m/8°. Trailer parking is unverified until the injected G5b replay supplies the trailer pose.

Discrete grades are `perfect=1.25`, `good=1.0`, `miss=soft_fail=.8`; normalize a component with `(grade-.8)/.45`. Combine normalized components using these arrays in `defaults.qualityWeights`:

| Job | Component order | Weights |
| --- | --- | --- |
| `xe_om` | comfort, time, handovers | .5, .3, .2 |
| `giao_hang` | time, intact, efficiency | .5, .3, .2 |
| `taxi` | want, violations, time | .5, .3, .2 |
| `xe_tai` | slip, park, no-bump | .3, .5, .2 |

Job factories own what constitutes a completed handover, a right door/window, correct slip fields, hitch/tie order and a completed task. Common validation only protects the envelope and shared impossible/duplicate transitions. `bump` and scored `viol` beats can only lower a component. A red-light `viol` is display-only and is excluded from scored violation counts. “Khách cho thêm” is a top-band label; G2/G0 own wages/XP and G11 alone applies real-customer bonuses.

## Event and finish boundary

Every event has exactly `{atMs,reactionMs,kind,payload}`. Times are finite nonnegative milliseconds relative to task start and strictly increase across *all* events. Each event is at most 256 serialized UTF-8 bytes, at most 2,000 events are accepted, and the complete serialized finish request is at most 256 KiB. No truncation, duplicate catch-up sample, invented reaction or manufactured jitter is allowed.

| Kind | Exact payload | Notes |
| --- | --- | --- |
| `tel` | `{x,z,v,h,a?}` | World metres, signed m/s, heading/articulation radians. Required x/z/v/h are finite. Emit on a real frame after at least 1000/3 ms; reactionMs is elapsed since the preceding observation and at least 250 ms. A 1 ms rounding tolerance applies to this equality. |
| `hand` | `{targetId,item,action}` | item is helmet/poncho/passenger; helmet/poncho action is give; passenger action is board/alight. IDs are nonempty strings. |
| `drop` | `{stopId,frontId}` | Chosen stored stop/front identity; repeated delivery of the same stop is rejected. Actual position is interpolated from telemetry. |
| `slip` | `{field,match}` | field is container/seal/plate/size/bay; match is boolean. Job checks it against stored truth and counts corrections. |
| `stamp` | `{}` | One gate stamp; slip completeness/correctness belongs to the plugin. |
| `hitch` | `{action}` | attach/detach; impossible repetition is rejected. |
| `tie` | `{strapId,action}` | tighten/release; per-strap state, no duplicate tightening without release. |
| `meter` | `{on}` | boolean; starts off; repeated same state or stopping before starting is invalid. |
| `viol` | `{rule}` | wrong_way/overspeed/red_light; advisory penalties only; red_light does not affect score. |
| `bump` | `{impactMps}` | finite nonnegative impact speed; advisory penalty only. |

Beat reactions measure the actual visible stimulus-to-action interval (at least 120 ms), independent of telemetry observations. If an action and sample truly receive an identical timestamp, the capture boundary must obtain a fresh real observation/time or reject the log; it cannot add a synthetic epsilon. Payload grades, quality, prices, money, seed and rank are never accepted. G0 `scoreLog` still checks every event interval for jitter. The acceptance fixture models frame sampling and a real handover beat, and separately proves uniform synthetic intervals fail the G0 guard.

`context` is `{table,position:{x,z},finishRequest?,replayTrailer?}`. `position` must come from the authoritative entity at finish. Missing/nonfinite trusted position is `trusted_position_missing`; a final telemetry position more than 30 m away is `pos_mismatch`. Supplying `finishRequest` checks both exact serialized request size and that its `events` equal the log being scored. Without it the helper can measure only the minimal `{events}` request; G2 must pass the real request at its HTTP boundary. G2 still owns request/task IDs, replay/idempotency, stored task identity, transaction, verified duration, pay and XP.

Trailer tasks require `replayTrailer(observations,storedTask)` at this validation boundary. It receives frozen copies of the initial observation followed by telemetry observations and the stored task. Its synchronous result is `{ok:true,samples:[{x,z,h,a},...],parkingPose?:{x,z,h,a}}`, with exactly one sample per observation. Replay sample positions/headings/articulation must be finite and agree with the supplied telemetry within documented tolerances. A failure, throw, missing replay, or mismatch fails closed. `parkingPose`, when supplied, is the solver's trailer reference point for comparison with the stored parking target. G5b owns the solver; G5d/g supply its adapter. G5a includes a unit seam double only.

The required G2/G5g binding is:

```js
const evidence = validateTransportEvents(events, storedTask, {
  table: transportTable,
  position: trustedEntity.position,
  finishRequest: requestBody,
  replayTrailer: replayFromG5b
});
if (!evidence.ok) return reject(evidence.code);
return scoreLog(jobsTable, plugin, events, storedTask);
```

`plugin.score(events,task)` always has the existing two-argument G0 signature. Pure fixture scoring calls `telemetryMetrics`; the trusted finish helper is exercised separately. A helper fixture does not establish the real online binding. G5g must prove trusted context reaches the real finish/re-score path before online transport completion can be enabled.

## Injected frame and G14 port

`createTransportFrame(host,ports)` returns a frozen `{mount,update,resize,slot,setCamera,dispose,element,layout}` API. `host` is an Element; no DOM is created before explicit `mount`. `element` and `layout` are getters. `mount(model?)` is idempotent, `update(patch)` updates existing kit Elements, `resize({width,height,safeArea?})` returns the frozen measured layout, `slot(name)` returns a slot Element and `slot(name,element)` replaces its content. A disposed instance is terminal; repeated dispose/update/resize/mount cannot reacquire resources. Create a new instance for another shift.

The required kit is the attached G14 `createV2Kit` result shape:

```js
{
  render: {
    MiniGameFrame(props) /* -> HTMLElement */,
    QualityMeter(props)  /* -> HTMLElement */,
    ShiftTimer(props)    /* -> HTMLElement */,
    // other G14 renderers may also exist
  },
  update(el,props),
  glyph(id,{size,label}),
  ensureCss()
}
```

Renderers return Elements, never disposable controller objects. The frame calls `ensureCss` and composes one of each renderer. MiniGameFrame receives `{title,headerElement:Element,bodyElement:Element,footerElement:Element}`: G5a owns all three caller nodes; G14 re-appends them from merged props on every paint. Optional header/footer Elements independently replace the kit's default header (title/timer/meter) and abandon footer; non-Elements are ignored and `null` restores the respective default. ShiftTimer receives `{remainingMs}` and QualityMeter receives `{value}`. At this boundary only, finite model `remainingS` becomes `Math.max(0,remainingS)*1000`; other values explicitly become `remainingMs:null` so merged props cannot retain an old timer. Meter `value` comes from model `quality`. Kit language belongs to `createV2Kit({lang})`. The G5a quality slot owns the D5 micro label `Ước tính` / `Estimate` and `data-orientation="horizontal|vertical"` (touch/keys), styled by transport.css; these are not kit props. G5a uses `kit.update` only when the displayed timer second, meter value or frame title changes, keeps keycaps until settings change, and restores its root class/aria-label/hidden state/dataset after a title repaint. Real-kit semantics and caller compatibility are proved by the G5aK tests; the G5a QA stage also uses the real kit.

`ports` contains:

```js
{
  kit, table, jobId, lang:'vi',
  settings:{touch,leftHand,reducedMotion,night,shiftsPlayed,
            alwaysShowKeycaps,cameraId,tier},
  controls:{
    getDriveBounds({width,height,leftHand}) /* -> {steering,throttle} */,
    claimContextActions({C1,C2}) /* optional -> release() */,
    onBoundsChange(listener) /* optional -> unsubscribe() */
  },
  camera:{acquire(jobId) /* -> {apply(descriptor,options),release()} */},
  actions:{C1(),C2()}, onLeave(), isInputBlocked?(),
  rememberCamera?(jobId,cameraId), jobGlyph? // caller-owned Element
}
```

Drive rectangles use host-local CSS pixels `{x,y,width,height}`; the host must provide the actual control bounds, including its left-hand layout. The frame claims only contextual C1/C2 actions. It never owns steering/throttle input or moves those controls. Camera acquisition is an explicit lease whose release restores its predecessor. Controls/camera/listeners are released on cancel, disposal and partial mount failure. Caller-owned slot/glyph Elements are detached, never disposed as shared resources. Load `css/v2/transport.css` with the job's UI; G14 owns its own kit CSS loading.

The public frame model accepts `{title,rank,remainingS,quality,step,hint,actions:{C1:{label,enabled?},C2:{label,enabled?}},focused,chatOpen,modalOpen,reversing,distanceToBayM,settings?}`; `remainingS` stays in seconds and `quality` stays the public estimate, converted to the kit's `remainingMs` / `value` only at the calls above. Text may be `{vi,en}` or already localized text. Keyboard actions are disabled for lost focus, editable focus, chat/modal suppression, repeats and modified shortcuts. Taxi uses contextual **E** for its primary action, resolving D5's T/chat collision. C and job-specific Tab/M map to contextual view/route actions; Tab remains focus navigation when an interactive frame control has focus. Esc cancels only in the active game input context. `onLeave` is the host's cancellation seam.

The D5 slots are `jobChip`, `leave`, `timer`, `quality`, `step`, `gaugeSide`, `hint`, `keycaps`. D5 reference layouts are retained in data. The runtime adjusts rows to give labels room and maintain 8 px gaps. On touch, C1 is 56×56 and C2 44×44, separated by 8 px and placed 12 px above the *actual* throttle rectangle. Gauge/hint positions avoid the reserved driving controls; left-hand mode follows the injected throttle and mirrors the side gauge. Safe-area insets are explicit in `resize`; device hosts must supply them (CSS computed safe-area padding is a fallback). Portrait is supported even for the truck's landscape-preferred design. Keycaps disappear after three shifts unless the injected setting keeps them visible.

G5aKFU keeps the quality slot heights (44 px on touch, 176 px on PC) and uses a 10 px estimate label with 12 px value/band text. For vertical quality, grid reserves the estimate, data and band rows; the kit body is a size container. The rotated track length is its remaining height, `calc(100cqh - var(--micro-line) - var(--g5t-quality-gap))`, with spacing/thickness from UI3 tokens. There is no fixed track length or centering margin. A CSS `::after` tick at the fill endpoint uses `--ink` and `--space-1`, accompanying the real kit's numeric value and band word. No kit props or public API change. The shooter checks meter content bounds/fill and all 14 nominal layouts, then probes the PC meter alone at 80%/120% slot height for both themes and CSS orders; those isolated height probes do not change the frame layout contract.

Camera presets are data for chase/reverse/door/cockpit. `setCamera(id)` forwards the descriptor and `{blendMs,fitDistanceM,aspect,reducedMotion,occluderOpacity}` to the lease; the fit distance uses both horizontal/vertical fit with D5's 1.08 margin. Reduced motion cuts (`blendMs:0`); normal blends are 300–400 ms. Reverse auto-selection is contextual within 30 m of a truck bay and restores the remembered manual choice on exit. Night/reduced-motion/solid-glass tokens are applied to the scoped frame. Camera/keycap memory is injected; G20 owns persistence. The frame has no storage or boot policy.

All HUD elements are DOM. Vehicle D5 budgets describe job-only props; G5a adds no geometry, particles, lights, mirrors or assets. H1 owns real-GPU measurements. CPU Chromium proves functionality and geometry of the controls only.

## Defaults and ownership inventory

The generated `provenance.defaults[]` is the machine-readable inventory: each row gives the exact JSON path, value, source and status. Attached `defaults.json` values are approach proposals; G9's merged running-cost policy wins. D5/COMMON requirements and D7 handling values retain their source status. Additional measurement/layout tolerances are explicitly labelled G5a proposals and need owner/balance review. The report records the generated inventory and its evidence.

<!-- DEFAULT_INVENTORY -->
