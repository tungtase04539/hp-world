# RHITCH V0a

This local QA tool measures the booted game's main thread after a ring worker
transfers decoded arrays. Ring publication remains OFF. Metal evidence is labelled
**Apple M5 Ultra Metal, not phone, not laptop**. RB1's T3 199.9 ms is harness time
and is not a main-thread hitch measurement.

Run the native Mac capture from this checkout:

```sh
node tools/qa/gfx/ring_hitch.mjs --inputs /Users/macstudio/hp-world-work/jobs-out/RB1/run/stream/stream-inputs.json --out /Users/macstudio/hp-world-work/jobs-out/RHITCH/run --gpu metal --profiles T3 --drive both
```

The RS9 command, on the physical NVIDIA Windows host, is:

```sh
HPW_GPU=dgpu node tools/qa/gfx/ring_hitch.mjs --inputs <RB1 stream-inputs.json> --out <RS9 evidence directory> --gpu d3d11 --base <integration checkout> --profiles T3,T2 --reps 3 --drive both
```

`--base` chooses the game tree served and measured. Tool routes always serve this
checkout's RHITCH code. The output records both HEADs, dirty states and SHA-256s
of the served worker, kit runtime, facade material and Three module, plus the four
tool sources. Both packing spans must also match the served base before GPU
acquisition. Input paths belong to the supplied manifest; every main/FULL payload
must match its recorded SHA before the single GPU lease is acquired. A copied
manifest on another host must point to its unchanged local payloads. No payload
is regenerated. One loopback server, one browser, 1280×720 and DPR 1 are used.

The game uses golden boot parameters, `qaTier`, `qaProfile`, `gfx2=1`, `cityx=1`
and `dynres=off`. After Start, landmark completion, kit readiness and CITYX idle,
the camera uses C8 walk with aerialOff, settles for 5 seconds, then marks the
program journal. A 10 second idle rAF baseline uses that same camera pose. Default
traffic, actors and the live render loop remain present.

The module worker fetches raw gzip bytes, inflates with DecompressionStream,
parses JSON and decodes packed dictionaries. Main and FULL share a buffer cache:
each referenced `$buffer` is decoded once and transferred once. T3/T2 select FULL
lod1 on the main dictionary; other profiles select main lod1. Main lod2 is always
retained. Byte shuffling reverses into typed array storage and preserves signed
zero. `from` uses Uint8Array.from(atob()); `fromBase64` calls the native browser
API. An absent native API produces explicit unavailable rows. The hermetic Node
comparison may inject a Buffer decoder; the browser never emulates this variant.

For every cell/variant/lod/repetition, `burst` creates the meshes together in one
JavaScript task; `paced` creates one mesh per rAF. Both retain genuine asynchronous
compile waits separately. The page wraps attributes exactly as the kit runtime,
computes box/sphere bounds, uses verbatim span-checked packGeometry and
packedMaterial copies, constructs card material/face tables or borrows the shared
lod2 material. Opaque roof feeds acquire the live core library's UID slots, retain
the transferred array bytes, and select the acquired pool for the measured
profile (a T3 wire pool can have a smaller T2 residency pool). Acquisition wait
is recorded separately; synchronous preparation is charged. Legacy replicas
borrow their live custom depth materials as well as their surface materials.
The page calls compileAsync with the live scene as its lighting target.
A 1×1 render forces each uncullable geometry to upload before attachment; the
renderer geometry counter must rise. The upload uses live light/shadow state.
Attachment, the first actual live-scene render, detachment and disposal are timed.
Compile initiation is synchronous cost; the promise wait is recorded separately.

Core card banks are found through live material uniforms. If none is reachable,
one core-catalogue preload and initTexture pass occurs before the journal mark.
Missing ring bank IDs use a core fallback with the same dimensions, depth and
layout; every substitution is recorded. No ring atlas is loaded. These choices
measure main-thread construction with core textures; they do not certify ring
appearance or residency.

| Phase | removableBy |
|---|---|
| fetch, inflate, parse, base64, unshuffle, assemble, bounds | RS2 |
| pack | RS3 |
| card material and faces table | RS6 |
| compile initiation / wait | RS1 |
| upload1x1, attach, first live frame, unattributed, receipt, wrap, disposal | three-internal |

The full output retains phases, task slices, compile waits, worker phases,
transfer latency, hashes of received buffers, long tasks, LoAF when supported,
rAF maximum/p95 and program events since the post-Start mark. Program hashes
include whether that cache key was already in the core before the mark. Hashing
is outside the measurement interval. The first-frame phase includes the whole
live scene render and is conservative; rAF and long-task observations also
include normal game work and shared-host scheduling. They are observations,
not a subtraction-based attribution of that work to the ring.

The real legacy driver teleports at least 600 m away, verifies retirement, then
teleports to each cell centre and waits for `cityx_<key>` plus 30 frames, at most
20 seconds. Reused/unpublished/missing cells and teleport clamping are flagged. Requested
centres and actual player coordinates are both retained. The replica uses the
unchanged js/cityx_worker.js and the live `cityx_<kind>` materials of that cell;
its worker time is explicitly a round-trip observation. Its receipt builds,
compile initiation/wait, 1×1 upload, first frame and cleanup are also recorded.
The authoritative comparison is the real driver. Ring drive visits the same
centres and records `not-published` while the ring remains OFF.

Summaries take the median of repetitions within each variant/lod/schedule, retain
observed maxima, then select the worst cohort for each cell/profile metric. They
do not pool unrelated variants into one median. K1 uses T3 Metal ring_9: branch
`a` when the paced maximum slice excluding compile exceeds 50 ms and the dominant
phase of that slice belongs to three-internal; otherwise `b` when burst main time
is at most 10 ms; otherwise `none`. Decisions c and d remain `RFRAME`. Legacy's
comparison limit is the p95 of per-drive rAF maxima ×1.15. No result authorizes
ring enablement, deployment, phone/laptop claims or an RFRAME decision.
