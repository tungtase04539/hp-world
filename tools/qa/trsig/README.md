TRSIG uses the real R=1600 road network and the unchanged traffic observer. Set `OUT` to the job's evidence directory and create the deadline helper specified by the task there. Keep its detached base checkout at `$OUT/basewt` until all comparisons finish.

```sh
node --test tests/net/trsig_signals.test.mjs
node --import ./tests/net/register.mjs --test tests/net/trsig_signals.test.mjs
node tools/qa/trsig/jam_ab.mjs --base "$OUT/basewt" --out "$OUT" --jobs 4
node tools/qa/gpulock.mjs run -- node tools/qa/trsig/gpu_gates.mjs
node tools/qa/trsig/scene_audit.mjs "$OUT"
```

`base_junctions.json` is the pinned dispatch baseline. Plans retain their complete timing, phase and corridor fields; arm references are serialized to stable metadata because the original arm/node objects are cyclic. Only arm direction/origin context is rounded to ten decimal places to avoid ARM/libm one-ulp differences; timing and arm assignment remain exact. The Node tests compare every other junction's signal, zebra and canonical plan against that snapshot.

The GPU runner uses ephemeral loopback ports, one GPU lease, serial browsers, and local pinned Git asset objects with lazy fetch disabled. `shots.mjs` inserts an observation immediately before `freezeStatic`, so merging cannot hide the six baseline decorative lamp spheres. It keeps the production file unchanged and records its hash. Original screenshots, tier/GPU metadata, the four contact sheets, scene inventories and diagnostic logs remain in `OUT`.

The ray audit tests only the pole housing tree. It records visibility for every inbound lane, both driver heights, both figures, all three vehicle aspects and both heads. At every driver pose at least one own vehicle head must remain visible; incidental repeater occlusions are reported separately. Pedestrian visibility must reach 80% at each of the three opposite-kerb poses. It does not certify visibility through city trees, buildings or moving vehicles.

TRSIGFU supports targeted jam matrices without changing the observer:

```sh
node tools/qa/trsig/jam_ab.mjs --base "$OUT/basewt" --out "$OUT" --centers '-5,72;0,0' --tiers 1 --seeds 1,2,3 --minutes 15,30 --junctions --jobs 2
node tools/qa/trsig/jam_ab.mjs --base "$OUT/basewt" --out "$OUT/far" --centers '260,450' --tiers 3 --seeds 4,5 --minutes 15,30 --jobs 2
```

Each output directory needs its own `deadline.mjs`. Opera (`0,0`) retains the 15-minute D5 comparison. Other centres use the requested durations. Saved cells must match centre, tier, seed, duration and source hashes; `--junctions` additionally requires spatial diagnostics. Observer acceptance failures remain recorded even when the matched base/final comparison passes.

`shots.mjs` keeps the original 56 frames, adds four `driver-near` frames at 8 m and four diagnostic frames at 12 m. The original driver frame is at 25 m. The 12/25 m diagnostics keep the original J(357.5,-261.1) approach. The 8 m evidence frame uses the neighbouring approach at that same junction, 0.5 m into the approaching half of the road from its centre; the original canopy/parking placement remains open. `--near-only` limits capture to these twelve frames over day/night T3/T1. Every diagnostic records five triangle sightlines on the upper head and repeater, with blocker names/instance IDs; this includes environmental meshes and is separate from the pole-only ray gate. Shader-displaced foliage and alpha textures can differ from triangle intersections, so inspect the PNGs too. Placement clearance remains a world/TRJAM item.

The runner disables the pointer coach before boot, waits for the independent lesson control after Start, calls `resident.coach.setEnabled(false)` and pauses the lesson with Later. It records enabled=false, lessonPaused=true and visible=false before every frame, and blocks external requests. `shots_regression.mjs` executes the actual runner with Node page/server boundaries and real roadnet/THREE camera calculations; `sidecar_regression.test.mjs` separately checks environmental obstruction with real THREE geometry. Neither regression launches a browser.

The TRSIGFU Git baseline is the pinned post-TRSIG dispatch tree, `35f7005f8ab3305ea7126ab2e4c3a51d706ba183`. An `OWNER_SIGNALS=[]` diagnostic is a controlled input ablation, not a substitute Git baseline. Do not label its values as BASE.

CITYX's generator clones array dependencies and drops non-enumerable `OSM_SIGNALS.owner`. The explicit TRSIGFUFU contract retains 26 core signal junctions while direct runtime callers have 29; the new regression pins all three missing owner junctions. Future integration must pass `OWNER_SIGNALS` explicitly through the generator and independent oracle and hash that input; the cell input hash is outside this task. Wire version 2 rounds geometric metadata to ten decimals before hashing, retains exact Float32 values, graph storage and plan timings, and rejects noncanonical payloads. The existing oracle compares canonical metadata exactly and still compares graph arrays byte-for-byte.
