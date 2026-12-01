G6_SERVICE_CONTRACT_V1

G6a publishes this foundation for G6c/d/e/f/g and I1. It creates no default-path import, job engine, payment, wallet, Sổ store or phone integration. G14, G2 and G16 are upstream owners; the G14 interface below is the published promise, exercised with a structural double here. G6f must run the real-kit and real-authority checks. No later service job needs to edit `frame.js` or the generic shooter.

## Mount and runner

Each `js/jobs4/service/<name>.js` exports `mount<Job>` and `mount` (the same function). Call synchronously:

```js
const mounted = mount({
  root, task, runner, kit, clock,
  input, camera, scene, assets, sfx, prose, bowEye,
  tier: 1,
  settings: { leftHanded: false, tapToHold: false, reducedMotion: false },
});
mounted.update();              // host frame loop, uses clock.now()
mounted.setSettings?.({ leftHanded: true });
mounted.dispose();             // safe to repeat, also after cancel
```

| Argument | Shape and ownership |
|---|---|
| `root` | Caller-owned empty HTMLElement. Owned children are removed on disposal; the caller's root survives. |
| `task` | Stored, authoritative ordinary job task. Frozen in production; mounts read it without mutation. Version 1 service tasks identify `kind:'service_task'`, `jobId`, rank/role, `stimuli`, `tolerances`, `minimumDurationMs`, `durationMs`, `maxDurationMs`. Other job modules document their ordinary task fields. A mixed tour envelope is refused by ordinary scoring. |
| `runner` | `{record(event), finish(), cancel({reason:'user'})}`. `record` synchronously accepts one envelope, or throws; `finish` submits the accumulated log and may return a Promise; the owner handles settlement/errors. `cancel` cancels once. Mounts never calculate pay or trust a client quality. |
| `clock` | `{now():number, captureToElapsedMs(epochMs):number}`; the second method is required by photo consumers, optional for musician. Invalid conversions return NaN and the consumer rejects the capture. |
| `kit` | G14 kit instance, as specified below. A task-scoped double is explicitly allowed for G6a/c/d/e QA. |
| `tier` | Quality policy supplied by host, independent of touch. T2M uses tier 2 plus the host profile. |
| `settings` | Boolean settings. Mirroring changes layout only. Tap-to-hold changes input ergonomics while preserving the same press/release action chain. Reduced motion removes shake/rise/transition, never timing information. |

Return `{update():void, dispose():{ok,errors}|void}`; musician also returns `setSettings`, `inspect()` and `qaPlan`. The caller drives updates. A mount creates no private wall clock or animation loop. Cancel removes listeners, temporary camera changes, scene objects, task-scoped asset handles and sounds. Dispose is idempotent and emits no fabricated release/completion event. The generic stage separately verifies that input after disposal cannot append a log.

Every event has exactly `{atMs,reactionMs,kind,payload}`; atMs and reactionMs are finite, nonnegative milliseconds. atMs is strictly increasing, relative to task start. No epoch values, client stimulus timestamp, reward, quality or payment fields are accepted. Serialize the whole envelope, including payload, in at most 256 UTF-8 bytes (G2.md:35 promise). The musician local upper bounds are exactly its scheduled beat count plus one completion event, with a corresponding conservative byte bound. G2 total body/event limits are a future-authority gate for G6f, not a claim established by this fake runner.

`clock.now()` is a monotonic elapsed clock. I1 binds it using the task start and the same trusted clock relation as G2. `captureToElapsedMs(epochMs)` maps the photo producer's **capturedAtMs**, taken before asynchronous encoding, onto that task-relative timeline. Use the mapping captured for the task; do not timestamp a photo when toBlob resolves. Do not mix performance-clock values and epoch milliseconds. The producer's blob/photoId remains owned by photo4; a consumer neither revokes it nor retains full-resolution blobs after disposal.

## Scene and input ports

| Port | Stable argument/return shape |
|---|---|
| `input.target` | EventTarget with `addEventListener/removeEventListener`. Defaults to the mount root. Host may provide a scoped document target; dispose removes every subscription. DOM buttons remain the touch controls. |
| `camera.enter({root,task,preset,reducedMotion})` | Optional handle `{update(elapsedMs)?,dispose()}` or disposer function. Dispose restores the prior camera. |
| `camera.read()` | Optional snapshot `{position:{x,y,z},camera:{x,y,z,qx,qy,qz,qw,fov},landmarkId:string|null,tags:string[]}`. The stage exposes this shape for photo/guide controls. |
| `camera.setPose(patch)` | Optional partial update of that snapshot; position/camera fields merge, tags replace. Finite values, a nonzero quaternion and `0<fov<180` are required. The stage normalizes the quaternion and updates its visible scene immediately. Changes are task-scoped and restored by the enter handle. |
| `camera.capture()` | Optional async snapshot producer for a QA scene/host capture UI. Returns `{version:1,capturedAtMs,width,height,photoId,position,camera,landmarkId,tags,blob}` or null when closed. It snapshots time/pose before encoding, publishes `hp-photo-shot` only while active, and supplies unique photo IDs. A photo consumer subscribes to the existing producer only while active. The QA producer labels its geometry as placeholders. |
| `scene.mount({root,task,tier,assets,bowEye,settings})` | Optional handle `{update(elapsedMs,settings)?,dispose()}`. It attaches a visible playable scene to the body slot. Per-job DOM controls and actor/prop interactions must also work with the stage's labelled box models. The scene owns its temporary graphics resources, not the world renderer. |
| `scene.set({origin,actors})` | Optional stage model update: origin is `{x,y,z}`; each actor is `{id,kind,position:{x,y,z},size:{x,y,z}}`. Kinds are player/npc/prop/boat/bowEye. Up to 64 unique IDs, finite positions and positive sizes; coordinates use the project metre convention. Actors replace the previous list. A partial patch can retain either prior field once both are supplied. The visible instanced meshes are rebuilt; bowEye remains a plain plane. |
| `scene.inspect()` | Optional QA snapshot `{origin,actors:[{id,kind,position}],camera}` read from actual mesh matrices/camera. This proves port updates reach rendered objects, not a future job's scoring or world wiring. |
| `assets.resolve(id)` | Descriptor `{id,status:'ready'|'placeholder',url?,shape?,sourceOwner?}`. External D3/D4/N1/D7 assets may be supplied as grey boxes, never downloaded on a missing reference. |
| `assets.acquire(id)` | Optional task-scoped `{...descriptor,dispose()}` handle. Register each handle with `frame.own`. |
| `sfx.play(id,{grade,atMs})`, `sfx.stopAll()` | Optional task-scoped audio port. The stage records a silent placeholder; no claimed authored audio. |
| `prose.get(soId)` | Injected original Sổ record, including localized `title/body/guideFact`. Runtime design tables contain IDs/zone/landmark only. Host loads original JSON; rules never fetch prose. |
| `bowEye` | Opaque shared D7 bow-eye texture/decal. I1 binds G5f `loadBowEyeTexture`. A plain plane in the QA stage is explicitly a placeholder; G6 owns no replacement decal. |

`createServiceFrame(options)` validates the required mount ports and composes the G14 components. It returns `element/body/header/footer`, `listen(target,type,fn,options?)`, `own(handleOrDisposer)`, `bindHold(button,{onPress,onRelease,keyCodes?,target?})`, `setSettings`, `setStep(text)`, `setQuality(value)`, `feedback(grade,values?)`, `update(elapsedMs?)`, `cancel`, `dispose`, and read-only `disposed/settings` getters. Feedback word, shape, palette token and SFX come from task.frame; optional `{step,n}` string/finite-number values fill the authored word templates as plain text. Hold callbacks receive actual clock.now() at press/release; scoring derives duration from those verified actions. Normal pointer capture, pointer cancel and keyboard repeat are handled. Toggle mode uses two presses for the same start/end chain.

## G14 composition

Published `createV2Kit({doc,tables,lang:'vi',tier})` returns frozen `{render,update,glyph,ensureCss}`. The three render methods return HTMLElements. This adapter passes these models on render/update:

| Component | Props passed by G6 |
|---|---|
| `MiniGameFrame` | `{title,header,body,footer,provisional:true}`; slots are caller Elements. If the renderer already attaches them, they are reused; otherwise the adapter attaches them. |
| `ShiftTimer` | `{remainingS,secondsLeft,remainingMs,elapsedMs,durationMs,provisional:true}`; secondsLeft is an equivalent compatibility name. All values derive from task duration and injected elapsed time. |
| `QualityMeter` | `{quality,value,min,max,estimate:true,provisional:true}`; value is equivalent to quality; min/max are task grade endpoints. No retyped payment/quality clamp. |
| `glyph` | `glyph('d1-app-viec-lam',{size:20,label:title})`; this is the published D1 fallback, not an unmerged D2 sprite request. |
| `ensureCss()` | Called at composition. G14 owns idempotent kit CSS installation. Service CSS has its own idempotent link and scoped classes. |

The excerpt publishes the function/slot behavior, not an implementation on this base. `tests/v2/g6a_client.test.mjs` exports `assertServiceKitContract(createV2Kit,{doc,tables})`: G6f can use this unchanged with the real implementation and DOM. The stage exports `createKitDouble`, `makePorts`, and `mountWithKit` for its real-kit smoke. A structural double is not evidence of a merged G14 renderer.

## Pure rules and scheduling

`serviceRandom(uint32|string)` returns a frozen RNG function. Numeric uint32 seeds exactly match G0 `seededRandom`. Opaque text uses FNV-1a on UTF-8 bytes, initial `0x811c9dc5`, xor each byte then imul by `0x01000193`, modulo 2^32; malformed surrogates use standard UTF-8 replacement. Feed that state to the G0 LCG (1664525,1013904223,2^32). Empty text and invalid numeric seeds fail. Text is never numerically coerced, trimmed or interpreted as a UUID number.

`gradeBeat(metrics,tolerances)` checks perfect/good/ok in that order; a missing or failed band is miss. Each band contains `predicates:[{op,metric,value?,min?,max?,order?}]`. Operations: truthy (strict true), eq, lte, gte, abs_lte, between (inclusive), enum_gte (declared enum ordering). An ok band exists only when authored. `beatQuality([{grade,weight,authoredOk?}],grades?)` calculates the weighted mean using the design grade data; an empty set is miss, invalid grade/weight is a structured failure. Pass all scheduled beats, with missing/timeouts as miss/soft_fail; remove optional or unavailable story beats at construction, never based on input performance.

`checkStimulus(event,{scheduledMs},toleranceMs)` returns frozen `{ok:true}` or `{ok:false,code:'stimulus_mismatch'}`. Reaction must agree with atMs minus the **advance visible cue** to within the stored tolerance. Target timing is `atMs-targetAtMs`; it is independent of reaction. For interactive cues derive scheduledMs from the preceding verified action plus a task-defined delay, never a claimed timestamp in an event. Torque release measures reaction from the visible hold cue, separately from hold duration/angle.

`makeBeatMap(seed,{count,startAtMs,endAtMs,cueLeadMs,lanes,guardMs?,spacingRange?})` returns frozen `{id,scheduledMs,targetAtMs,lane}[]`. Seeded varied spacing is part of the task; no log jitter is inserted. Overdense/invalid maps throw. `gradeTap(timingErrorMs,tolerances)` applies those same task predicates.

`musicianPlugin`: id nghe_si, group service, role nhac_cong. Học việc/Thợ only; Thợ cả/Chủ and unknown roles/ranks fail. makeTask copies source pull ±150/±300 ms tolerances and editable look choices into the task. Each tap is `{kind:'tap',payload:{beatId,lane},...envelope}`; a wrong valid lane is an honest miss, an unknown lane/beat/duplicate is invalid. Explicit timed Cất đàn is `{kind:'complete',payload:{}}`. It follows the last scored beat as an actual user action and cannot finish before the job minimum. No padding event or 4-minute wait in QA. Missing beats retain weight; missing completion/action invalidates. G0 scoreLog alone applies minReaction/jitter/clamp. No venue task or pay path.

## Generated data and provenance

Run `node tools/v2/gen_g6_design.mjs --input /work/attach/G6a-in [--check]`. The pinned pack is required only for exact regeneration, not for committed-table tests. The tool verifies SHA256SUMS before reading retained shapes and records both slice sha256 and original upstream sourceSha256/selection. It extracts only landmark id/x/z/name using static declarations and map data; a shared rule never imports renderer-heavy landmarks. It extracts CHECKINS/FISHING_SPOTS and the exact NEAR_LANDMARKS map. Streets/unknown near names remain null, with no invented alias.

| Output | Schema |
|---|---|
| `jobs_service.json` | G0 envelope `{version:1,owner:'G6',schema,rowOwners,...}`. rows: six jobs with original loop/gauges/ranks/controls/props/sfx/layout reference plus parsed `beats[].tolerances`, weights labelled proposal. frame, groupTasks, explicit tourStops, source landmarks/checkins/fishingSpots, parsed parameters, marketGoods, mechanicFaults, weatherMap, periodHours, proposals, assetCopies and sources. Layout SVG/PNG inputs are not shipping art. |
| `fish_river.json` | Same envelope, key:'id', rows in exact fish.json order. Sixteen unique ids with soId/rare/weightG/catchRules/art/look/mesh/tex/icon/price/source records. Four rare; twelve price:null. Legacy art/price references are read-only. Rules join the ca suffix and existing namespace. |
| `design.js` | Exact generated header, deeply frozen SERVICE_DESIGN/RIVER_FISH/TOUR_ENTRIES. Runtime projection omits D5 authoring instructions, raw tolerance prose and Sổ prose. TOUR_ENTRIES have exactly id/zone/landmarkId. |

Tolerance audit records preserve raw text, exact file/JSON pointer/hash, explicit predicates and separately parsed numeric operands (including comma decimal and range conversion). Every predicate/operand has provenance; symbolic ordinals retain first/second in raw form. Known symbolic wording parses; unknown wording or unconsumed numeric text is a hard error. Parsed parameters also cover torque/ring/lost/appeal/scale, photo shot/zoom limits, guide rank/group counts, market slots/rounds/mood and net sink/crew size. rankContent carries parsed counts and source pointers; Chủ resolves to Thợ cả content for the other jobs, while musician has only its two permitted ranks. Extracted landmarks are available in SERVICE_DESIGN so guide rules need no renderer import.

Market D5 input has a goods-card prop reference, not a monetary catalogue: display-only normalized [0,1], currency:null and an explicit missing-price note. Mechanic D5 input has part/symptom vocabulary but no authored diagnosis/order mapping rows: mappings remain empty with missingMapping:true. Consumers must label added diagnostic tuning as proposals, never fabricate owner-authored rows or prices. D3/D4/N1 prop references are injectable ports. The boat's actual dimensions/budget come from port_props.river_boat_ghe.

The source pack supplies 12 fish PNG and 17 pose/light/freshness SVG byte copies only. No gap SVG or sprite is copied: G16a owns that merge. D2's six d2Unused.fish glyphs are reserved for sea and rejected for river rows. A future full sprite must contain the referenced D2/gap symbols; the stage uses labelled placeholders until then.

Editable proposals include grade/beat weights, common10/rare1 catch weights, ×2 best period/weather, quality catch count bands, dawn/dusk extra, max one rare, half-open period hours, weather aliases/wind threshold, 50ms stimulus consistency, normalized display band, null new-fish price, musician layout/beat-map. Fish weights are design ranges; sample min+(max-min)*u² and round grams downstream. Uncovered period hours carry no best-period multiplier. Dawn/dusk uses the job's existing peakHours, not the whole sang_som period. These are not economic owner decisions.

## Generic stage and downstream QA

`node tools/qa/g6_shots.mjs --jobs musician|photo,guide|mechanic,market|fishing --out DIR` starts exactly one browser **through `/opt/box/game-shot.mjs`**, attaches over CDP, and imports only selected clients/plugins. A missing unselected job is harmless. Stage ports supply G14 double, instanced boxes, silent SFX, explicit asset/bowEye placeholders and a fake runner. For photo/guide/fishing, the stage loads original Sổ JSON and maps its IDs through so_index; `prose.get` returns those records without rewriting their prose. `window.__g6Stage` exposes ready, selected, mountJob, advanceTo, dispose, getState, getPorts, plan, exportEvidence, budgetSnapshot, setSettings, holdProbe/holdRecords and the real-kit hooks above. `getPorts()` returns the current mount's injected ports for QA; gameplay controls should use their supplied ports directly.

Every mount used by this QA protocol must supply `qaPlan({input:'keyboard'|'touch'})`, a list of **UI instructions**, never event logs:

```js
{ cueAtMs, atMs, type:'key', code:'KeyF' }
{ cueAtMs, atMs, type:'tap', selector:'[data-service-action="..."]' }
{ cueAtMs, atMs, type:'drag', selector, from:[xFraction,yFraction], to:[xFraction,yFraction] }
{ cueAtMs, atMs, type:'input', selector, value }
{ cueAtMs, atMs, type:'select', selector, value }
{ cueAtMs, atMs, type:'pointerDown', selector, pointer:'touch' }
{ atMs, type:'pointerMove', selector, position:[xFraction,yFraction], pointer:'touch' }
{ atMs, type:'pointerUp', pointer:'touch' }
{ cueAtMs, atMs, type:'keyDown', code:'Space' }
{ atMs, type:'keyUp', code:'Space' }
```

Expose stable data-service-action targets. Primary buttons use class g6-action or data-service-primary="true" for the 48px geometry check; secondary buttons require 44px. Instructions may include poor-but-valid choices; the driver actually dispatches browser keyboard/touch/pointer actions, and only the mount calls runner.record. Each complete plan traverses the real stored schedule via the monotonic injected clock. An instruction can set `waitForLogCount:n` to wait for the mount to have recorded at least n events before advancing that clock again; photo captures should use it while encoding resolves. This waits for actual UI output and creates no log. For holds use separate pointerDown/pointerUp (or keyDown/keyUp) instructions at increasing stored times. pointer defaults to mouse; touch is explicit. An atomic drag is a single semantic action scored at its end; a scorer recording press/end separately uses separate timed instructions. The stage exports original-order logs, trusted input traces, byte counts and G0 score/replay results. Consumers c/d/e implement their mount/plan; they do not edit this shooter. Every selected job runs both keyboard and touch, then cancellation/disposal/remount, and all layouts in one session.

Snapshots are 1280×720,390×844,844×390 plus grayscale/reduced motion. Shared hold ergonomics are tested through actual touch, in normal/toggle modes. Budget snapshots in the same session cover T3/T2/T2M/T1/T0, including placeholder NPC/prop/boat counts, calls/tris/textures/particles/lights and TIER0_DROP. These are complete **QA placeholder scene** counts, not real world/actor budgets or GPU performance. The musician has no D5-specific layout; compare shared HUD slots and the fishing pull rhythm reference, keeping its own fallback visibly provisional.

`releaseBoxHarness()` installs a clearly labelled stage-only __hp readiness adapter so the box screenshot helper can finish. It cannot be cited as game boot, default/v2 wiring, real assets, real G14, real G2, Sổ confirmation or host GPU evidence. G6f owns those smokes. Earlier parts change no loaded world/render path; diag/tour/waterbfs world comparisons belong to G6f.

## Consumer stop conditions and I1 wiring

Fail closed on missing gated symbols, mismatching IDs, bad source hashes, absent owned assets, unknown D5 tolerance wording/numeric operands, unparseable static source declarations, insufficient explicitly mapped stops, or changes needed outside the part's allowlist. No shims for an absent G2/G14/G16 API. G6a does not depend on their future implementations.

I1 supplies service plugins to G2, mounts through the later G6f dispatcher only when v2 is enabled and hobbyActive is false, binds clocks/input/prose/scene/camera/assets/SFX/real G14 kit, maps station points, and packages these new tables/assets under its Pages ownership. I1 binds G5f bowEye and G16 onCatches later. G6f must verify real G2 log body/event limits and real G14 component behavior; G6c retains the G16a shotGeometry gate. Payment/XP/caps, passive venues, group persistence, real-customer premiums and street-event modifiers remain with their existing owners. No hobby/life2/fish.json edit is part of this foundation.
