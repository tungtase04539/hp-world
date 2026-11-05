G3_PORT_CONTRACTS_V1

# G3 port foundation (G3a)

Version 1, 2026-11-05. Downstream b–h consume these files; only G3a regenerates the
owned data. Dormant modules: no game, phone, manifest, server or registry wiring.
G0 remains the economy/clock/needs authority. I1 wires; H1 measures real GPUs.

## Public symbols and tables (one promise per line)

- `PORT_DESIGN`: deeply frozen `{version,source,ownerDefaults,frame,jobs,groupTasks,props,vehicles,materials,lamps,palettes,budgets,tuning}`.
- `content/v2/jobs_port.json`: the identical JSON data; does not extend G0 jobs.json.
- `portRandom(seed) -> frozen () => number`: finite integer or nonempty string, output [0,1); type-prefixed FNV-1a seed, Mulberry32 stream. Integer 7 and string "7" are distinct.
- `createRecorder({task,submit={},cueProvider,design=PORT_DESIGN,onEvent,isCaughtUp}) -> frozen {record,snapshot,releaseAll,body}`.
- `fixedStep({initialState,step,applyInput,design=PORT_DESIGN}) -> frozen {enqueue,advance,drainTo,snapshot}`.
- `gradeBeat(jobId,beatId,metrics={}, {design=PORT_DESIGN}={}) -> frozen {ok,beat,grade,value,weight,complete}` or `{ok:false,code}`.
- `qualityFromBeats(beats,{jobId,required=[],design=PORT_DESIGN}) -> frozen {quality,valid,flags}`.
- `validatePortEvents(events,task,{cueProvider,submit={},expectedTask,design=PORT_DESIGN,requireReleased=true}) -> frozen {ok,valid,flags,count,bytes}`.
- `createPortFrame({enabled,root,kit,profile,scene,camera,input,clock,design,needsEffects,onEvent,onCancel,signal}) -> frozen {root,update,resize,showFeedback,setEstimate,dispose}`.
- `createPortProps({profile,design,materialFactory,canvasFactory,remainingBudget}) -> frozen {root,container,quay,fenders,castingSockets,truckSlot,stats,dispose}`.

## Ingestion, provenance and tuning

`node tools/v2/gen_g3_design.mjs --input <packet>/design` writes both outputs;
`--check` compares both without writes. No timestamps, host paths, randomness or network.
`source.files` pins each delivered JSON SHA256 and its original unfiltered SHA256 from
the packet SOURCE_MANIFEST; `source.manifestSha256` pins that manifest. `source.pointers`
maps retained output subtrees to RFC6901 input pointers; child pointers extend that
mapping. D5 jobs, gauges, controls, rank text, dimensions and tolerances are preserved.
Only the five supplied job designs and three group tasks are retained; xe_tai is role
**design**, never a port economy row. Vehicle geometry/parts and river_boat_ghe are excluded.
Only matching XD1 materials/port palette/lamps are retained. No economy/rank/clock tables.

`ownerDefaults.approachDefaultKeys` identifies changeable approach defaults; source labels
separate owner decisions from those defaults. No steel-vessel bow-eye asset. D5 ceilings
win over D7's larger container triangle allowances. `tuning` preserves supplied TUNING
keys. Added coefficients/weights/heat ranges/task generation parameters are explicitly
engineering proposals; `tuning.provenance` labels this distinction. D5 normalized numeric
predicates in `tuning.beats` point to the unchanged source beat. Extra completion-only
operations are labelled. Cleaning coverage (1/.95) and corner first-try/correct boolean
grades are labelled engineering proposals for otherwise ungraded operations, not owner
tolerances. They add no pace grade. Existing D5 bands are unchanged, and no ok band is
invented. G3a owns this table;
b–h must not put private tuning literals in physics, role logic, polling or deadlines.

Crane acceleration/loaded factor, gravity, rope guard and wind bounds are in `tuning.crane`;
D5 speeds/damping are in its `design` member with source. Stevedore spring/damping,
weight/turn bias, speeds/glow/hold/task ranges are in `tuning.stevedore`. Pilot Nomoto K/T,
speed response/telegraph/current/tug/course proposal parameters are in `tuning.pilot`.
Weld a/b/c/target speed/heat thresholds and cleaning fraction are in `tuning.weld`;
D5 burn duration/bands/segments/counts are in `weld.design`. Role weights, NPC timing,
signal windows/milestone tolerances/disconnect/deadline/placeholder parameters are in
`shipShift`; polling in `lobby`; minimum standard time fraction in `scoring`.
G0 jobsTable **rows** supply shiftMinutes and real rank/window/economy rules. Minimum
duration = max(derived operation/distance seconds, standard seconds × tuning fraction).
Active chu uses tho_ca mechanics. Needs `effects(...).heavyTaskMul` changes animation only.

## Trusted task and cue schema

Task common header (owned/trusted by plugin/host, never accepted from a submit):

```js
{
  version: 1, kind: 'port_task', // or 'ca_tau_round' for private role scoring only
  jobId: 'boc_xep', role: 'to_truong', seed: 7, rank: 'hoc_viec', durationMs: 480000,
  controls: {
    keys: ['lift'], axes: ['move_x', 'move_z'],
    taps: { chock: ['gap_1', 'gap_2'] },
    pointer: { c: 'aim', hold: 'lift', bounds: [-200, -200, 200, 200] }
  },
  cues: [{ atMs: 200, c: 'lift', id: undefined }],
  requiredOperations: ['box_1_place', 'box_1_chock'],
  scenario: {}, weather: {}, gameHour: 12, anchor: {} // injected, no surveyed route claim
}
```

Omit optional cue `id` instead of serializing undefined. Controls are unique, bounded
ASCII identifiers, ≤24 total; tap IDs are exact allowlisted strings (≤64) or safe integers.
Pointer bounds are `[minX,minY,maxX,maxY]` in **fractional cm**, with optional holding key.
A task freezes all data. `validatePortEvents` validates controls/duration, not a future
plugin's whole task generator. Use `expectedTask` to pin jobId/role/seed/kind or other
trusted fields before replay; b–f additionally regenerate and compare their entire tasks.

Role-specific trusted extensions (not event payloads):

| Task / role | Required extension / operation model | Input controls |
|---|---|---|
| boc_xep to_truong/phu_a/phu_b | `pieces:[{id,kg,from,slot,yawDeg}], gaps:[{id,pieceId}], straps:[{id,pieceId}], assignments` | movement axes, lift key, aim pointer, rotate/chock/strap/assign taps with task IDs |
| lai_cau lai_cau | `crane:{kind,ropeM,start}, orders:[{id,size,from,to,loaded}], obstacles,windTrack` | gantry/trolley/hoist axes, fine key, lock/camera taps |
| hoa_tieu hoa_tieu | `vessel:{kind,start}, channel,buoys:[{id,position,side}], radio:[{id,choices,correct}], berth` | rudder axis/centre tap, telegraph taps, tug keys, buoy/radio/board taps |
| hoa_tieu tau_keo / tug_push | same authoritative vessel/channel + `pushOrders:[{id,side,cueAtMs}]` | push axes/keys, order taps |
| tho_han tho_chinh | `seams:[{id,pointsM,mode}], rustPatches,slag:[{id,seamId}], pipe` | arc key, torch pointer in cm, pipe axis, slag taps |
| tho_han tho_phu / weld_pair | `rhythm:[{id,peakAtMs,seamId}]`, shared seam IDs | hold key and rhythm taps |
| ca_tau ra_hieu | `shiftId,round,containerIds,craneTrack,signals:[{id,kind}]` | signal taps: nang/ha/dung/sang_trai/sang_phai |
| ca_tau chang_buoc | `shiftId,round,containerIds,corners:[{id,containerId,index:1..4}]` | corner taps in numbered order |
| ca_tau xe_tai | `shiftId,round,bay,route,tractorTrailer,containerSlots` | injected G5 steering/throttle/brake controls; forward drive-in/wait/drive-out |

These extension names fix the G3a handoff shape; b–f publish complete reducer-specific
state fields and validation in their own reports. Same-job roles are exactly
`tuning.tasks.roles`; ca_tau uses role→job mapping lai_cau→lai_cau,
ra_hieu/chang_buoc→boc_xep, xe_tai→xe_tai. Ordinary plugins reject ca_tau_round with
`valid:false,flags:['group_round_task']`. No public ca_tau pay plugin/row.

Cue provider signature:
`cueProvider({task,events,atMs,segmentStartMs,control,kind,payload}) -> Cue[]`.
`events` is the frozen **prior accepted** stream. Rebuild physics/prompts from it; never
use raw UI values or a client claimed cue time. Each cue is `{atMs,c,id?}` with finite
nonnegative time and matching control; optional ID narrows a tap cue. The latest matching
cue ≤ segment start is the anchor; none means 0. Seeded `task.cues` is the default provider.

Key segment = kd→ku. Axis segment = first nonzero→zero, including sign changes while
held. Releases and later held-axis samples keep the initial anchor, even if new cues
appear. Pointer uses its own matching cue at its holding key's press (which must be
reconstructable from the preceding stream); without a down holding key, each pt is its
own segment. Tap is a one-event segment. Every event's reactionMs = atMs − anchor.
Validator replays this proof with ±2ms inclusive tolerance; mismatches `reaction_forged`.
G0 scoreLog independently owns 120ms/order/jitter/duration; common does not replace it.

## Recorder, safety and complete submit bytes

Only wire envelope `{atMs,reactionMs,kind,payload}`. Kinds kd/ku `{c}`, ax `{c,v}`,
pt `{x,y}`, tap `{c,id}`. No completion/quality/error/heat/money fields. `record` takes
`{atMs,kind,payload}` from UI and returns `{ok:true,event}` or `{ok:false,code}`. It quantizes
axis to 0.25, preserves pointer fractions, sets atMs=max(raw,previous+1), derives reactions,
and calls onEvent **only for accepted events**. Live simulation only enqueues that event.
Rejected/unchanged/rate-limited raw input cannot mutate simulation or segment state.
Invalid raw axes/NaN/ranges/IDs/illegal press/release fail. There is no jitter fabrication.

Sampling is change-driven. ax/pt minimum spacing per control is 150ms; at event index
1800 onward, 400ms. **Axis zero is a release and bypasses sample spacing**; all key
releases bypass it too. This exception is necessary for physical pointercancel/blur to
release immediately, is identical on replay and cannot start a new segment. Repeated
kd/unmatched ku/axis zero and duplicate unchanged samples are rejected.

The `submit` template is the EXACT final JSON body without `events`, including real
shiftId/taskId/round/revision/reqId and any route metadata. It is cloned/frozen; JSON-only
values; caller must recreate the recorder if metadata changes. bytes = UTF-8 length of
`JSON.stringify({...submit,events})`, including punctuation and Unicode. The actual
transport must send this same body, not add a wrapper afterward. Limits: 256 bytes/event,
2000 events, 262144 complete bytes. At each admission reserve 1 event slot and **257 bytes**
for each held key/nonzero axis (max event bytes plus comma). This is conservative and
covers fractional timestamp digit growth; atMs is bounded to tuning maxAtMs (24 hours,
engineering safety limit). Also reserve one millisecond per held release below that
timestamp ceiling. Reject admission before consuming reserved slots/bytes/time headroom.

On overflow recorder becomes stopped+incomplete; further presses/samples/taps fail, while
real releases remain accepted. `snapshot()` returns frozen events/held/incomplete/stopped/
bytes/reservedBytes. `releaseAll(atMs)` is called ONLY for a real lifecycle release
(pointercancel, focus loss, disconnect, disposal); it emits all corresponding ku/axis-zero
inputs, with monotonically adjusted times. It is not a source of gameplay events to pad
a log. `body()` refuses incomplete/held runs, or `replay_pending` while isCaughtUp() is
false. No silently truncated log is submitted. `validatePortEvents` rejects original bad
order before G2 normalizeLog; does not sort, repair or infer completion. A poor completed
action and an unperformed required operation have distinct results.

## Time stepping and downstream reducer ports

`enqueue(events)` accepts increasing, frozen recorded events, rejects late inputs.
`advance(dtSeconds,events=[])` accumulates a finite positive target timeline; invalid or
negative dt adds zero. At most 30 × 1/120s steps run per call. `drainTo(targetMs,events=[])`
sets a nondecreasing absolute target and processes one bounded window; repeat
`advance(0)` until `snapshot().caughtUp`. Remaining elapsed time and events live outside
the ≤0.25s accumulator; a stall never drops a timed event or advances state without a
step. Snapshot includes state/tick/atMs/targetMs/queued/consumed/backlogSeconds/caughtUp.

A tick covers `[tick*1000/120,(tick+1)*1000/120)`; an input exactly on a boundary applies
at the **next** tick, and all events in a tick apply in original order before `step`.
Callback `applyInput(state,event) -> nextState`; `step(state,1/120,tick) -> nextState`.
States are frozen; reducers return new state. Parity stops at the same tick, not the
nearest render frame. Drain replay before permitting submit. Render deltas never grade.
When the last input is exactly the stop boundary, its containing tick is the next one:
drain through that tick too. Bind recorder `isCaughtUp` to both `caughtUp` and `queued===0`
for a complete submitted stream. `caughtUp` alone describes elapsed complete ticks;
it does not claim that a boundary input has already been applied.

- `stepCrane(state,input,dtS,task) -> frozen state`: velocity/acceleration limits and per-axis semi-implicit pendulum; task supplies design/tuning/weather.
- `replayCraneTrack(events,task) -> frozen {state,track,milestones,beats,valid,flags}`: fixed ticks, `track:[{atMs,x,y,z,vx,vy,vz,thetaX,thetaZ}]`, `milestones:[{kind,containerId,atMs}]`.
- `stepPilot(state,input,dtS,task) -> frozen state`: Nomoto yaw rate, rudder slew, first-order speed, drift from task; no wall time.
- `stepWeld(state,input,dtS,task) -> frozen state`: 2D torch, heat a·arc−b·H−c·v, burn-through after D5 overheat duration.
- `stepPortTruck(state,input,dtS,task,{stepTractorTrailer}) -> frozen state`: G5b reducer adapter only, no second trailer model.
- `makeStevedoreRoleTask(seed,role,ctx) -> frozen task`: ra_hieu/chang_buoc role schema above; `scoreStevedoreRole(events,task) -> {quality,valid,flags,milestones?}`.
- `planMixedSettlement({roleJobs,members,tables,...trustedContext})` is G3f's generic settlement port reused by G6g; G3a has no settlement implementation/authority.

## Beat grading

Metrics have the names in tuning.beats: distances in cm/mm/m as named, yaw degrees,
speed m/s, timing error milliseconds (absolute magnitude), predicates as booleans.
Max-error checks use absolute values. All bands are inclusive. In particular:
stevedore place 3cm/4° then 8cm/10°; crane lock 5/12cm and place
5cm/1°/.25 then 15cm/3°/.5; board 110/225ms; buoy inside and ≥15m then inside;
berth .15m/s/3° then .30/6°; weld strike 6mm and travel 4mm/20%/heatEnough then 8mm;
truck park .25m/3° then .6m/8°. Helper rhythm ±150ms comes from D5 weld_pair.
Only a D5-supplied band can yield ok; this slice supplies none. Missing metrics cannot
match a band, nonfinite metrics fail. Completion-only actions have weight 0, no pace grade.

`qualityFromBeats` takes `[{id,beat,grade,complete:true}]`; IDs identify operation instances,
not just beat classes. Required IDs missing or `complete:false` give incomplete; duplicate
IDs invalidate. Weights come from the table, never the caller's claimed weight/value.
Quality = sum(weight*grade)/sum(weight), grades 1.25/1/.9/.8/.8. A completed role with only
completion operations yields 1 (no animation-speed bonus). Empty log is incomplete.
The three all-perfect/all-good/all-miss *graded* fixtures yield 1.25/1/.8 ±.03. D5 roles
with binary or completion-only actions must construct their own honest mixed fixtures;
no tolerance widening or synthetic timing. Required operations remain the scorer's job.

## G14 render/update port and lifecycle

Attached upstream/G14_PROMISES.md:70 specifies render.Component(props)→HTMLElement,
`kit.update(el,props)`, and kit.ensureCss(). It does **not** enumerate component prop keys.
The following is the precise G3 consumer ABI fixed here and exercised by a strict
kit-port double; real createV2Kit acceptance belongs to G3h, and an ABI mismatch must be
reported there rather than wrapped invisibly.

| G14 call | Props used by G3a | Required rendering behavior |
|---|---|---|
| render.ShiftTimer | `{remainingS:number}` | localized remaining time, ≤60s warning |
| update(timer,props) | `{remainingS:number}` | updates same timer element |
| render.QualityMeter | `{quality:number,estimate:true,label:'Ước tính'}` | progressbar .8…1.25 and band word |
| update(meter,props) | `{quality,estimate:boolean,label:'Ước tính'|'Kết quả'}` | server result replaces estimate |
| render.MiniGameFrame | `{title:string,header:HTMLElement,body:HTMLElement}` | composes supplied slots; owns quiet 44px `button[data-action="leave"]` in footer |
| update(frame,props) | `{title:string}` | updates title, preserves injected nodes |
| ensureCss | no args | G14 owns its kit CSS link and its lifetime |

G3 adds `data-port-slot` stage/step/gauges/controls/hint/feedback inside the body, no
second timer/meter/frame/leave button. Mounts query these slots and own their contents.
Frame update `{title,remainingS,quality,authoritative,step,hint,gameHour,reducedMotion,nowMs}`;
resize `{width,height,safeArea:{top,right,bottom,left}}`; showFeedback(grade,{text,atMs});
setEstimate(quality,{authoritative=false}). Quality must stay .8…1.25. Word+shape feedback,
night tokens, safe-area env, portrait band and landscape hint; T0 DOM guides; no 3D overlay.
Action targets ≥48px, secondary ≥44px, gap ≥8px. Reduced motion disables rise/shake/flashes.

Clock `.nowMs()` is injected monotonic task-relative milliseconds. Input
`.acquire({owner:'port',root,onDisconnect})` and camera `.acquire({owner:'port',scene,root})`
return a function disposer or `{release,releaseHolds?,resize?}` lease. These restore prior
state; frame never saves global input/camera itself. `onEvent({type:'release_holds',reason,
atMs})` is a **local lifecycle notice**, not a wire event; mount calls recorder.releaseAll.
Blur/pointercancel release holds; Esc/leave/disconnect/abort release and cancel once.
Disposal is idempotent and releases holds, leases, listeners and its refcounted lazy
css/v2/port.css link even if another lease release throws. G14 retains its own CSS.
Disabled/aborted construction does zero DOM/listener/clock/lease work. Import does no DOM
work. Mount API for b–f: `{enabled,task,frame,host,...} -> {update,resize,dispose}`;
host owns recorder/event/result/cancel and optional N1 actor/audio hooks. No new audio.

## Props, dimensions, ownership and scene budgets

`container({size:'c20'|'c40'|'c40hc',instances:[{position:[x,y,z],yaw?,colour?}]})` returns
an owned Group, with one instance batch per invocation. Batch all boxes of a size together;
a normal c20/c40 stack is two calls. Origin is **box floor**, +Y up; yaw radians. One
12-triangle shell/instance meets every D5 profile cap (20ft 120/120/60/12/12;
40ft 140/140/70/12/12). Door bars/ribs/eight casting marks are original procedural albedo,
not extra T1/T0 geometry. Original 128² canvas wear atlas, two patches, no copied raster.
No normal-map claim. Individual jobs may substitute approved material via factory.

`castingSockets(size,{floor:[x,y,z]}) -> {size,floor,bottom:[4 xyz],top:[4 xyz]}` uses D5
ISO casting spacing, ordered −Z then +Z, within each −X then +X; Group attachment nodes
`casting-bottom-1..4` and `casting-top-1..4` match. 20ft 6.058×2.438×2.591m, spacing
5.853×2.259; 40ft 12.192×2.438×2.591m, spacing 11.985×2.259; HC height 2.896m.
`truckSlot('40ft'|'20ft_front'|'20ft_rear')` uses D7 slot floor y=**1.39**, deck **1.33**,
Z −5.35/−2.27/−8.43 relative to king pin. D7 approximate drawn twistlock mesh coordinates
are not substituted for exact ISO socket centres. G5b owns tractor/trailer geometry and
kinematics. No cranes, forklift, ships, weld kit or tractor geometry in this factory.

`quay({lengthM=48,widthM=6,withFenders=true,alreadyPresent=false})` builds common slab/edge
and fenders only. Pass alreadyPresent when the world already supplies the quay. Rails,
bollards and job-specific dressing are consumer-owned. `fenders({positions:[xyz]})` uses
Ø1×2m cylinders; no chains at T0. Cuts return empty Group with `userData.cut`; they never
silently exceed caps. `stats()` reports owned allocations/counts and remaining allowance.

Whole scene deltas (kit DOM adds zero GPU calls), **shared** with every consumer:

| Profile | Calls | Triangles | Texture MiB | Particles | Lights |
|---|---:|---:|---:|---:|---:|
| T3 | 60 | 300000 | 32 | 400 | 4 |
| T2 | 48 | 220000 | 24 | 240 | 2 |
| T2M | 26 | 120000 | 12 | 120 | 1 |
| T1 | 18 | 70000 | 6 | 60 | 0 |
| T0 | 10 | 25000 | 3 | 0 | 0 |

Consumer passes `remainingBudget` after subtracting its other scene allocations; this
is not a second allowance. Factory enforces the lesser of that share and whole limits;
per-prop D5 ceilings apply as well. All caps are allocations, not measured frame times.
Batch materials are shared per class; quay hard surfaces merged, fenders/containers
instanced. No shadow/reflection pipeline or lights/particles allocated by common props.
`materialFactory({id,profile,token,vertexColors:true,map}) -> {material,owned:false}` is the
I1/XB3 seam, no future static import. External material is never disposed; owned:true opts
in. Default preview uses XD1 MeshStandardMaterial tokens. `canvasFactory()` can supply an
original canvas; no canvas means untextured fallback. Factory owns created geometries,
materials, texture, groups. `dispose()` detaches/clears its group and releases only those
resources exactly once; calls after dispose fail except stats/dispose. Caller owns
renderer/camera/scene and must release them separately. Never pass a scene to dispose.

## Handoffs

I1: explicit enabled wiring, anchors, injected device profile/leases/XB3 materials,
real body metadata and eventModifiers→G2 settle; Pages manifest inclusion is outside G3a.
G3h: real G14 ABI, G2 online/solo integration and indices. G3g: mixed store migration238,
route authority and deadlines, no G3a live routes. G6g: consume G3f planMixedSettlement and
G3g mixed tables filtered by kind; G3a defines only the common envelope/scoring/time port.
H1: real GPU budgets/appearance/contrast and complete consumer scenes. CPU stage counts
and functional screenshots cannot certify frame time or final consumer budgets.
